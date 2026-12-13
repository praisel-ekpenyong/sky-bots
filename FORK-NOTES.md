# Fork notes

This fork of Sky Bots (Apache-2.0, based on upstream `61caa42`) adds Oh My Pi (`omp`) as an agent
CLI engine next to OpenCode, and an app image that ships both CLIs. It is for one person's
single-account server: an Instabox trial first, then an Oracle Ampere A1 (arm64) box behind
Tailscale.

## What changed

Engine (in `packages/adapters`):

- `providers/agent-cli/omp/`: the `omp-cli` descriptor (command `omp`), its provider id and tests.
- `cli-models/agent-clis.ts`, `models/model-provider-registry.ts` and
  `models/model-provider-conformance.test.ts` register `omp-cli` wherever `opencode-cli` is wired.
  The deployment model `PI_DEFAULT_PROVIDER=omp-cli` routes to it with host credentials, and the
  same single-account gate applies (`cli-models/personal-access.ts`).
- `runtime/acp/acp-turn.ts`: a chat message that starts with `/` is sent as `[User]: /…`, so no
  agent CLI runs it as one of its own slash commands (see "Why the lockdown looks like this").

Image and deployment (`infra/compose`, fork-only files, the stock files are untouched):

- `Dockerfile.agent-clis`: the stock app image plus pinned, sha256-checked `opencode` 2.5.1 and
  `omp` 19.4.11 binaries in `/usr/local/bin`, for `linux/amd64` and `linux/arm64`.
- `docker-bake.fork.hcl`: builds the stock image and that layer in one `docker buildx bake`.
- `docker-compose.fork.override.yml`: runs the fork image (never pulled), puts the `node` user's
  home on the `agentclis` volume for the API and worker, and turns the updater off.
- `fork.env.example`: the `.env` keys for the fork image and `PI_DEFAULT_*`.

Settings → Models: OpenCode and Oh My Pi are also offered as connections there (**Add provider →
OpenCode (local CLI)** or **Oh My Pi (local CLI)**), so you pick their models in the app as
DuskBot does, instead of only one server-wide default in `.env`. Sky Bots lists a CLI's models by
opening an ACP session without sending a prompt. Upstream hides these connections inside Docker,
because its images have no CLIs; the fork image sets `SKY_BOTS_AGENT_CLIS_IN_IMAGE=1`
(`cli-models/personal-cli-connections.ts`), so they are offered there. The same single-account
rule applies. Antigravity is offered as well but is not in the image, so connecting it says it is
not installed.

## Why the lockdown looks like this

All of this was checked by hand against `omp` 19.4.11 over ACP:

- `omp acp --no-tools` removes every built-in tool but keeps the MCP servers the client passes in
  `session/new`. With `--no-extensions --no-skills --no-rules --no-context-files --no-lsp
  --no-title --offline` the model's only tools are the tool server's. omp never loads its own MCP
  config in ACP mode.
- omp names an MCP tool `mcp__<server>_<tool>`: one underscore, lowercased, other characters
  collapsed to `_`, a tool name that starts with `<server>_` loses that prefix. Past 64 characters
  the name is cut and given Bun's `Bun.hash` (wyhash, seed 0) in base 36. The descriptor's port
  matched `Bun.hash` (run through the omp binary itself with `BUN_BE_BUN=1`) for the empty string
  and for `mcp__rakazo_` names of 13 to 142 characters. Tool calls carry the name in `name`, so
  no `reportedToolName` is needed.
- `--system-prompt <file>` reads the file and replaces omp's default instruction block (about 670
  input tokens in all with one tool).
- Each turn gets its own `HOME`. Without that, omp loads `~/.env`, `~/.omp/.env`, the operator's
  `~/.omp` settings, plugins and other agents' folders. The profile `~/.rakazo-omp` holds the
  sign-in (`agent.db`), model cache (`models.db`), sessions and unpacked native addons; the turn's
  `~/.omp/agent` links to them. `XDG_*_HOME` are dropped so omp cannot find data outside the turn.
- omp encrypts stored credentials with a key in the desktop keyring, which a worker process
  cannot reach. Encrypted credentials then look like no sign-in: the session offers no models.
  The profile must be signed in with `OMP_AUTH_ENCRYPT=0`, and turns run with it too. Headless
  Linux never uses the keyring, so on the server this is the default anyway.
- omp still offers about 50 slash commands over ACP (`/share`, `/mcp`, `/plugins`, `/marketplace`,
  `/ssh`, `/add-dir`, `/model`…), and runs one when the prompt text starts with `/`. No setting
  turns them off, hence the change in `acp-turn.ts`.

OpenCode is the opposite shape for a proven reason: denying every harness tool (`"*": "deny"`,
only the tool server allowed) made the Zen gateway refuse its free models as a non-harness
session (`provider.free-limit`), while allowing all, and denying only the write/exec tools
(`bash`/`read`/`edit`/`write`/`task`/`lsp`), completed a turn in the same ablation. So the
OpenCode descriptor uses that subset-deny in both the global permission and the `rakazo` agent;
the runtime still refuses any tool call that is not a tool-server call.

### Session resume

omp's ACP `session/resume` and `session/load` look for sessions only under
`<agent dir>/sessions/<cwd bucket>/` and ignore `--session-dir`. With `--session-dir`, turn 2 and
every later turn of a chat failed with
`{"code":-32603,"message":"Internal error","data":{"details":"ACP session not found: <id>"}}`.
So the descriptor passes no `--session-dir` and links `<turn HOME>/.omp/agent/sessions` to
`<profile>/sessions`; a new process then resumes the chat's session (checked against omp 19.4.11:
turn 2 recalled a code word from turn 1). Its `isMissingSession` treats that `-32603` answer as a
missing session, so a session omp has lost (pruned, or a profile reset) starts over from the chat.

## Build the image

From the repository root, with Docker Buildx. The fastest path is a native build on the server
itself (on the Ampere box that is arm64):

```sh
PLATFORMS=linux/arm64 TAG=v0.1.0-omp.1 GIT_SHA=$(git rev-parse HEAD) \
  docker buildx bake -f infra/compose/docker-bake.fork.hcl --load
```

Use `PLATFORMS=linux/amd64` on an x86 box (the Instabox trial). For both architectures at once,
leave `PLATFORMS` at its default and replace `--load` with `--push` to a private registry you
control (set `IMAGE=<registry>/sky-bots/app`). Building the stock app for a foreign
architecture under QEMU is slow; upstream builds each architecture on a native runner.

Without Buildx (for example with Podman), build the two stages by hand:

```sh
podman build -f infra/compose/Dockerfile --build-arg GIT_SHA=$(git rev-parse HEAD) -t localhost/sky-bots/app-base:v0.1.0-omp.1 .
podman build -f infra/compose/Dockerfile.agent-clis \
  --build-context app=container-image://localhost/sky-bots/app-base:v0.1.0-omp.1 \
  -t sky-bots/app:v0.1.0-omp.1 .
```

To bump a CLI, change its version and both sha256 `ARG`s in `Dockerfile.agent-clis` (the digests
are on each GitHub release: `anomalyco/opencode`, `can1357/oh-my-pi`), rebuild, and run the
descriptor tests and one turn before deploying. The omp tool naming and flags above are only
checked for 19.4.11.

## Run it

In the deployment directory (where `install-images.sh` put `docker-compose.images.yml`):

1. Copy `infra/compose/docker-compose.fork.override.yml` there as `docker-compose.override.yml`.
2. Run `bash install-images.sh --prepare-only` once to get `.env`, then add the keys from
   `infra/compose/fork.env.example`.
3. Keep the updater off: do not answer yes to it in the installer, leave `COMPOSE_PROFILES`
   without `updater`, and keep `SKY_BOTS_AUTO_UPDATE_INTERVAL_HOURS=0`. The override also makes the
   updater exit at start. The updater would otherwise pull a newer stock image and recreate the
   stack with it.
4. Start it: `docker compose --env-file .env -f docker-compose.images.yml -f docker-compose.override.yml up -d`.

The fork image is local and `pull_policy: never`, so Compose never replaces it with a stock one.
Only one account may exist on the server (people who only message bots from chat apps do not
count), and model billing must stay off, or Sky Bots refuses CLI runs.

## Sign the CLIs in on the server

The API and worker share one home volume, so sign in once, as the `node` user, in the worker:

```sh
# Oh My Pi: sign in to the Sky Bots profile, unencrypted. Type /login, pick the provider, then /quit.
docker compose --env-file .env -f docker-compose.images.yml -f docker-compose.override.yml \
  exec -it worker sh -c 'PI_CODING_AGENT_DIR="$HOME/.rakazo-omp" OMP_AUTH_ENCRYPT=0 omp'

# Check the model id for PI_DEFAULT_MODEL:
docker compose … exec worker sh -c 'PI_CODING_AGENT_DIR="$HOME/.rakazo-omp" omp models'

# OpenCode (its free models need no sign-in):
docker compose … exec -it worker opencode auth login
```

The operator's own omp settings, MCP servers, skills and plugins are never used by bots, even
if added to `~/.rakazo-omp`: only the sign-in, model cache and sessions are shared with turns.
Signing in with the keyring on (without `OMP_AUTH_ENCRYPT=0`) on a desktop leaves the turn with
no models, and the run fails with "Oh My Pi offers no model choice for its sessions."

OpenCode's free models (`opencode/*-free`, `big-pickle`) work only through the OpenCode CLI, so
use `opencode-cli` for them (the default in `fork.env.example`). Through omp's `opencode-zen`
provider they are refused ("Free models work in OpenCode"). Use omp for providers you sign in to.

## Rebase on upstream

```sh
git fetch upstream
git rebase upstream/main
```

Conflicts, if any, are in the few shared lines: the `agentClis` list, the provider registry entry,
the conformance list and the slash-command line in `acp-turn.ts`. The `infra/compose` fork files
are new files and never conflict. After a rebase:

- If upstream changed `infra/compose/Dockerfile`'s final stage (user, home, workdir),
  check `Dockerfile.agent-clis` still matches it (it assumes user `node` with home `/home/node`).
- If upstream changed the `docker-compose.images.yml` service names or the updater, update the
  override to match.
- Run `pnpm --filter @sky-bots/adapters check`, the adapters tests, `pnpm lint` and `pnpm checks`,
  then rebuild the image and run one turn.

## Brand rename to Sky Bots

This fork's brand is now Sky Bots: display name "Sky Bots" in the web and mobile UI, titles,
emails and docs; slug `sky-bots`; npm packages `@sky-bots/*` (package directories on disk keep
their names); environment keys `SKY_BOTS_*` (code, Compose files, `fork.env.example` and this
file); the fork image `sky-bots/app`; the CLI binary `sky-bots`; sandbox computer scripts and
systemd units renamed to `sky-bots-*`. The logo is the robot-head mark James supplied, recreated
as SVG (`packages/ui-tokens/assets/sky-bots-logo.svg`: thick black rounded-rectangle head outline,
antenna pill on top, teal `#14C8C0` band along the left and bottom inside edges, white face offset
up and right, two black pill eyes; linked as `sky-bots-mark.svg` in `apps/web/public` and
`apps/www/public/brand`, with wordmark variants in the brand kit). `export-brand.ts` rasterizes it
to the web/www favicons and touch icons, the desktop icon and ICO, and the mobile favicon, splash
and notification icons; the mobile app icon, adaptive/monochrome icons, app mark and macOS icon
were rasterized from the same SVG. The old orange-bot artwork is gone except the marketing
`og-image.png` and in-app bot avatar artwork, which are pictures, not the logo.

Rename exceptions — every remaining `rakazo` hit after the rename (`grep -ri rakazo`, lockfile
excluded) is one of these, on purpose:

- Upstream attribution: `LICENSE`/`NOTICE`, README badges and links to `github.com/elie222/rakazo`,
  `ghcr.io/elie222/rakazo/*` stock-image defaults, package `repository` fields, and the in-app
  links that still point at the upstream repo and docs (the auth page and sidebar-footer docs
  links, the GitHub star prompt). The fork is credited as based on Rakazo in the README.
- Database identity: the Postgres role `rakazo_app`, the schema `rakazo_private`, and the
  database/user name `rakazo` (Compose `POSTGRES_USER`/`POSTGRES_DB` defaults and the database
  segment of example `DATABASE_URL`s). Renaming any of these would point the app at a database
  that does not exist.
- Stored values: the bot avatar-set value `"rakazo"` (a column value, with its label now
  "Sky Bots") and the whole migration history under `packages/db/prisma/migrations/`, unchanged.
- Compose project names `rakazo` / `rakazo-prod`: volumes and containers keep their existing
  names, so an upgrade keeps its data; a renamed project would start with empty volumes.
- Internal protocol names that never reach the UI: the MCP tool server and OpenCode/claude agent
  name `rakazo` and its tool names (`mcp__rakazo_…`, the `rakazo_*` permission glob). The omp
  tool-name hashing was verified against the binary under this name.
- On-disk native/package names: the other `apps/mobile/modules/rakazo-*` directories and the
  `Rakazo*.swift`/`.kt` module files inside them (the app-icon module was renamed to
  `sky-bots-app-icon` with its `SkyBotsAppIcon*` files, and `Rakazo.icon` became `SkyBots.icon`).
  Java/Kotlin packages became `com.skybots.*` in source (a hyphen is not valid there) while their
  directories stayed.
- The omp profile directory `~/.rakazo-omp`, which holds the existing sign-in.
- Historical text: `CHANGELOG.md` entries, the binary fixture
  `apps/exact/fixtures/account-backup.zip`, and case-sensitivity test inputs such as
  `rakazO/computer:edge`.

Judgment calls in the mechanical sweep: `rakazo.dev`/`rakazo.com` domains and example hosts became
`sky-bots.*` equivalents (no such domains are live yet); App Store/Google Play links were rewritten
to the sky-bots ids mechanically and do not resolve to the upstream apps; the deep-link scheme
became `sky-bots` and the desktop app id `dev.sky-bots.desktop`; mobile storage keys
(`sky-bots.space_id` and friends) and the CLI config directory (`sky-bots/config.json`) moved, so
those clients sign in fresh after updating — the web/server deployment keeps its account, bots
and database untouched.
