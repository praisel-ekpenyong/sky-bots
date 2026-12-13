import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hostCredentialSource, resolveDeploymentModel } from "../../../models/deployment-model.js";
import { ompAgent, ompToolName } from "./omp-agent.js";
import { OMP_CLI_PROVIDER_ID } from "./provider-id.js";

let operatorHome: string | undefined;

function useTestHome(): string {
  operatorHome = mkdtempSync(join(tmpdir(), "sky-bots-omp-test-"));
  vi.stubEnv(process.platform === "win32" ? "USERPROFILE" : "HOME", operatorHome);
  return operatorHome;
}

afterEach(() => {
  vi.unstubAllEnvs();
  if (operatorHome) rmSync(operatorHome, { recursive: true, force: true });
  operatorHome = undefined;
});

describe("ompAgent", () => {
  it.skipIf(process.platform === "win32")(
    "starts each turn in a home of its own with only the tool server's tools and Sky Bots's prompt",
    async () => {
      const home = useTestHome();
      const profile = join(home, ".rakazo-omp");
      mkdirSync(profile, { mode: 0o700 });
      writeFileSync(join(profile, "agent.db"), "");
      const files = join(home, "turn");
      mkdirSync(files);

      const launch = await ompAgent.launch({
        files,
        instructions: "You are Pip.",
        toolServer: "rakazo",
        env: { PATH: "/usr/bin", HOME: home, XDG_DATA_HOME: join(home, ".local/share") },
      });

      const turnHome = join(files, "omp-home");
      const systemPrompt = join(files, "system-prompt.md");
      expect(launch).toEqual({
        args: [
          "acp",
          "--no-tools",
          "--no-extensions",
          "--no-skills",
          "--no-rules",
          "--no-context-files",
          "--no-lsp",
          "--no-title",
          "--offline",
          "--system-prompt",
          systemPrompt,
        ],
        // The worker's own home, `.env` files and XDG folders stay out of the turn.
        env: {
          PATH: "/usr/bin",
          HOME: turnHome,
          PI_NATIVES_DIR: join(profile, "natives"),
          OMP_AUTH_ENCRYPT: "0",
        },
      });
      expect(readFileSync(systemPrompt, "utf8")).toBe("You are Pip.");
      // The sign-in, model cache and sessions are the profile's, so refreshed tokens persist and
      // a chat's next turn, in a new process, resumes its session.
      for (const shared of ["agent.db", "models.db", "sessions"]) {
        expect(readlinkSync(join(turnHome, ".omp", "agent", shared))).toBe(join(profile, shared));
      }
    },
  );

  it("refuses to start on Windows", async () => {
    const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
    Object.defineProperty(process, "platform", { value: "win32" });
    try {
      await expect(
        ompAgent.launch({ files: tmpdir(), instructions: "", toolServer: "", env: {} }),
      ).rejects.toThrow("only on macOS and Linux");
    } finally {
      Object.defineProperty(process, "platform", platform);
    }
  });

  it.skipIf(process.platform === "win32")(
    "says how to sign in when the profile has no sign-in",
    async () => {
      const home = useTestHome();

      await expect(
        ompAgent.launch({ files: home, instructions: "", toolServer: "", env: {} }),
      ).rejects.toThrow("Oh My Pi on this server is not signed in.");
    },
  );

  it.skipIf(process.platform === "win32")(
    "refuses a profile accessible to other users",
    async () => {
      const home = useTestHome();
      const profile = join(home, ".rakazo-omp");
      mkdirSync(profile);
      chmodSync(profile, 0o755);

      await expect(
        ompAgent.launch({ files: home, instructions: "", toolServer: "", env: {} }),
      ).rejects.toThrow("private directory before using Oh My Pi");
    },
  );

  it("names a tool the way omp reports it", () => {
    expect(ompToolName("rakazo", "get_weather")).toBe("mcp__rakazo_get_weather");
    expect(ompToolName("rakazo", "mcp__HubSpot__list-contacts")).toBe(
      "mcp__rakazo_mcp_hubspot_list_contacts",
    );
    expect(ompToolName("rakazo", "rakazo_search")).toBe("mcp__rakazo_search");
    // Past 64 characters omp shortens the name and adds Bun's hash of the whole of it, as omp
    // 19.4.11 named these tools.
    expect(ompToolName("rakazo", "a".repeat(60))).toBe(`mcp__rakazo_${"a".repeat(43)}_2hy32hgx`);
  });

  it("recognizes its answer for a session it no longer has", () => {
    expect(
      ompAgent.isMissingSession?.({
        code: -32603,
        message: "Internal error",
        data: { details: "ACP session not found: 01a263aa-0000-7000-8000-000000000000" },
      }),
    ).toBe(true);
    expect(
      ompAgent.isMissingSession?.({
        code: -32603,
        message: "Internal error",
        data: { details: "database is locked" },
      }),
    ).toBe(false);
  });

  it("is a deployment model the operator configures with the CLI's own sign-in", () => {
    const model = resolveDeploymentModel({
      PI_DEFAULT_PROVIDER: OMP_CLI_PROVIDER_ID,
      PI_DEFAULT_CREDENTIALS: "host",
      PI_DEFAULT_MODEL: "nvidia/minimaxai/minimax-m3.1-flash",
    });

    expect(model).toMatchObject({ configured: true, hostCredentials: true, key: undefined });
    expect(hostCredentialSource(OMP_CLI_PROVIDER_ID)).toBe("CLI");
  });
});
