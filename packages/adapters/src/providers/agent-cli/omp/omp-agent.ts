import { access, mkdir, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { privateProfile } from "../../../cli-models/cli-process.js";
import type { AcpAgentDescriptor } from "../../../runtime/acp/acp-agent.js";
import { OMP_CLI_PROVIDER_ID } from "./provider-id.js";

const PROFILE_DIRECTORY = ".rakazo-omp";

/** Signs the profile in. Unencrypted, because the worker cannot reach a desktop keyring. */
export const OMP_SIGN_IN_COMMAND = `PI_CODING_AGENT_DIR="$HOME/${PROFILE_DIRECTORY}" OMP_AUTH_ENCRYPT=0 omp`;

const SIGN_IN = `Run \`${OMP_SIGN_IN_COMMAND}\` as the user that runs the Sky Bots worker, then \`/login\`.`;

/**
 * Every built-in tool, extension, skill, rule, context file and LSP server stays off; MCP servers
 * the client gives the session are still loaded, so only the tool server's tools are left.
 */
const LOCKDOWN = [
  "--no-tools",
  "--no-extensions",
  "--no-skills",
  "--no-rules",
  "--no-context-files",
  "--no-lsp",
  "--no-title",
  // Helper calls (judges and the like) use the turn's own provider, never another sign-in.
  "--offline",
];

/** Where omp would find settings outside the turn's home, were they left in place. */
const OUTSIDE_DIRECTORIES = [
  "XDG_CONFIG_HOME",
  "XDG_DATA_HOME",
  "XDG_STATE_HOME",
  "XDG_CACHE_HOME",
];

/**
 * omp starts each turn in a home of its own, so the worker user's `.env` files, omp settings,
 * plugins and other agents' config folders stay out of it. The profile's sign-in and model cache
 * are linked in, sessions are kept with the profile so a chat's next turn resumes its session, and
 * native addons are unpacked there once.
 */
export const ompAgent: AcpAgentDescriptor = {
  id: OMP_CLI_PROVIDER_ID,
  label: "Oh My Pi",
  command: "omp",
  acceptsImages: true,
  notInstalled:
    "Oh My Pi is not installed on this server. Install it for the user that runs the Sky Bots worker.",
  signIn: SIGN_IN,
  async launch({ files, instructions, env }) {
    // A turn links the profile's database files, which Windows allows only with extra privilege.
    if (process.platform === "win32") {
      throw new Error("Oh My Pi runs bots only on macOS and Linux servers.");
    }
    const profile = await privateProfile(PROFILE_DIRECTORY, "Oh My Pi");
    try {
      await access(join(profile, "agent.db"));
    } catch {
      throw new Error(`Oh My Pi on this server is not signed in. ${SIGN_IN}`);
    }
    const home = join(files, "omp-home");
    const agentDir = join(home, ".omp", "agent");
    await mkdir(agentDir, { recursive: true, mode: 0o700 });
    for (const shared of ["agent.db", "models.db"]) {
      await symlink(join(profile, shared), join(agentDir, shared));
    }
    for (const shared of ["sessions", "natives"]) {
      await mkdir(join(profile, shared), { recursive: true, mode: 0o700 });
    }
    // omp resumes a session only from its own sessions folder, whatever `--session-dir` says.
    // A junction on Windows, which needs no extra privilege; a plain link elsewhere.
    await symlink(join(profile, "sessions"), join(agentDir, "sessions"), "junction");
    // Read as a file when the flag's value is a path, so the prompt is not on the command line.
    const systemPrompt = join(files, "system-prompt.md");
    await writeFile(systemPrompt, instructions, { mode: 0o600 });
    const turnEnv = Object.fromEntries(
      Object.entries(env).filter(([key]) => !OUTSIDE_DIRECTORIES.includes(key)),
    );
    return {
      args: ["acp", ...LOCKDOWN, "--system-prompt", systemPrompt],
      env: {
        ...turnEnv,
        HOME: home,
        PI_NATIVES_DIR: join(profile, "natives"),
        OMP_AUTH_ENCRYPT: "0",
      },
    };
  },
  toolCallName: ompToolName,
  // omp answers a resume of a session it no longer has with an internal error naming it.
  isMissingSession: ({ code, data }) =>
    code === -32603 &&
    typeof data === "object" &&
    data !== null &&
    typeof (data as { details?: unknown }).details === "string" &&
    (data as { details: string }).details.startsWith("ACP session not found"),
};

/**
 * omp's name for an MCP server's tool: lowercased parts with other characters collapsed to `_`,
 * the server's name dropped from the front of the tool's, and past 64 characters cut short with a
 * hash of the whole name.
 */
export function ompToolName(server: string, tool: string): string {
  const part = (text: string, fallback: string) =>
    text
      .toLowerCase()
      .replaceAll(/[^a-z0-9_]+/g, "_")
      .replaceAll(/_+/g, "_")
      .replaceAll(/^_+|_+$/g, "") || fallback;
  const serverPart = part(server, "server");
  const toolPart = part(tool, "tool");
  const name = `mcp__${serverPart}_${toolPart.startsWith(`${serverPart}_`) ? toolPart.slice(serverPart.length + 1) : toolPart}`;
  if (name.length <= 64) return name;
  const hash = wyhash(name).toString(36).slice(0, 8);
  return `${name.slice(0, 64 - hash.length - 1)}_${hash}`;
}

const MASK = (1n << 64n) - 1n;
const SECRET = [0xa0761d6478bd642fn, 0xe7037ed1a0b428dbn, 0x8ebc6af09c88c6e3n, 0x589965cc75374cc3n];

function multiply(a: bigint, b: bigint): [bigint, bigint] {
  const product = a * b;
  return [product & MASK, product >> 64n];
}

function mix(a: bigint, b: bigint): bigint {
  const [low, high] = multiply(a, b);
  return low ^ high;
}

/** Wyhash with seed 0, as Bun's `Bun.hash`, which omp runs on, computes it. */
function wyhash(text: string): bigint {
  const input = new TextEncoder().encode(text);
  const view = new DataView(input.buffer);
  const read8 = (at: number) => view.getBigUint64(at, true);
  const read4 = (at: number) => BigInt(view.getUint32(at, true));
  const length = input.length;
  let state = [mix(SECRET[0]!, SECRET[1]!)];
  state = [state[0]!, state[0]!, state[0]!];
  let a = 0n;
  let b = 0n;
  if (length <= 16) {
    if (length >= 4) {
      const end = length - 4;
      const quarter = (length >> 3) << 2;
      a = (read4(0) << 32n) | read4(quarter);
      b = (read4(end) << 32n) | read4(end - quarter);
    } else if (length > 0) {
      a =
        (BigInt(input[0]!) << 16n) |
        (BigInt(input[length >> 1]!) << 8n) |
        BigInt(input[length - 1]!);
    }
  } else {
    let at = 0;
    if (length >= 48) {
      for (; at + 48 < length; at += 48) {
        for (let lane = 0; lane < 3; lane++) {
          state[lane] = mix(
            read8(at + 16 * lane) ^ SECRET[lane + 1]!,
            read8(at + 16 * lane + 8) ^ state[lane]!,
          );
        }
      }
      state[0] = state[0]! ^ state[1]! ^ state[2]!;
    }
    for (; at + 16 < length; at += 16)
      state[0] = mix(read8(at) ^ SECRET[1]!, read8(at + 8) ^ state[0]!);
    a = read8(length - 16);
    b = read8(length - 8);
  }
  [a, b] = multiply(a ^ SECRET[1]!, b ^ state[0]!);
  return mix(a ^ SECRET[0]! ^ BigInt(length), b ^ SECRET[1]!);
}
