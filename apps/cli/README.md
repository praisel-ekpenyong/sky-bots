# Sky Bots CLI

Chat with your [Sky Bots](https://sky-bots.com) bots and delegate tasks from a terminal or script.

## Install

Requires Node.js 24 or later.

```sh
npm install --global @sky-bots/cli
```

## Connect to Sky Bots

In Sky Bots, open **Settings → API keys** and create a key. Run `sky-bots login`
and enter your Sky Bots server URL and API key when prompted.

```sh
sky-bots login
sky-bots bots
```

## Chat and delegate tasks

Use a bot's exact name or the ID shown by `sky-bots bots`. The examples use a bot
named `Research`.

```sh
sky-bots chat Research "Summarize this week's release notes"
sky-bots task create Research "Compare these three vendors and report back"
sky-bots task get TASK_ID
sky-bots task wait TASK_ID
sky-bots task send TASK_ID "Include pricing in the comparison"
```

Replace `TASK_ID` with the ID printed by `sky-bots task create`. Add `--wait` to
`task create` or `task send` to wait in the same command. Add `--json` to bot,
chat, or task commands for machine-readable output. For scripts, set
`SKY_BOTS_URL` and `SKY_BOTS_API_KEY` to override the saved login.

Run `sky-bots --help` for command options. See the
[Sky Bots API documentation](https://github.com/elie222/rakazo/blob/main/docs/bot-api.md)
for more on authentication, tasks, and callbacks.
