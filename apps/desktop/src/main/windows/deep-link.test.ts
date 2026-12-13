import { flush } from "@sky-bots/core/test-async";
import { getLogger } from "@sky-bots/logging";
import type { BrowserWindow } from "electron";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  extractDeepLinkFromArgv,
  navigateWindowToDeepLink,
  parseDeepLink,
  resolveDeepLinkTarget,
} from "./deep-link.js";

describe("parseDeepLink", () => {
  it("parses valid sky-bots://app/<botId> links with optional query and hash", () => {
    expect(parseDeepLink("sky-bots://app/c000000000000000000000001")).toEqual({
      botId: "c000000000000000000000001",
      search: "",
      hash: "",
    });
    expect(parseDeepLink("sky-bots://app/bot_1-Alpha?m=msg_42&routine=r1#bottom")).toEqual({
      botId: "bot_1-Alpha",
      search: "?m=msg_42&routine=r1",
      hash: "#bottom",
    });
    expect(parseDeepLink("SKY_BOTS://APP/BotCase123")).toEqual({
      botId: "BotCase123",
      search: "",
      hash: "",
    });
  });

  it.each([
    ["empty string", ""],
    ["non-sky-bots scheme", "https://example.com/app/bot-1"],
    ["javascript scheme", "javascript:alert(1)"],
    ["opaque sky-bots without slashes", "sky-bots:app/bot-1"],
    ["unknown host billing", "sky-bots://billing"],
    ["unknown host sign-in", "sky-bots://sign-in"],
    ["unknown host mcp-oauth", "sky-bots://mcp-oauth?code=123"],
    ["arbitrary origin host", "sky-bots://evil.example/app/bot-1"],
    ["missing bot id", "sky-bots://app"],
    ["empty bot id", "sky-bots://app/"],
    ["trailing slash", "sky-bots://app/bot-1/"],
    ["extra path segments", "sky-bots://app/bot-1/settings"],
    ["protocol-relative path", "sky-bots://app//evil.example"],
    ["dot traversal", "sky-bots://app/.."],
    ["nested dot traversal", "sky-bots://app/bot-1/../billing"],
    ["encoded traversal", "sky-bots://app/..%2Fbilling"],
    ["encoded slash", "sky-bots://app/bot%2Fother"],
    ["backslash in path", "sky-bots://app/bot\\other"],
    ["embedded credentials", "sky-bots://user:pass@app/bot-1"],
    ["embedded user only", "sky-bots://user@app/bot-1"],
    ["explicit port", "sky-bots://app:8443/bot-1"],
    ["reserved route board", "sky-bots://app/board"],
    ["reserved route artifacts", "sky-bots://app/artifacts"],
    ["reserved route group prefix", "sky-bots://app/g"],
    ["reserved route nav link prefix", "sky-bots://app/x"],
    ["reserved route case-insensitive", "sky-bots://app/BOARD"],
    ["control char newline", "sky-bots://app/bot-1\n"],
    ["control char null", "sky-bots://app/bot-1\u0000"],
    ["leading whitespace", " sky-bots://app/bot-1"],
    ["embedded space", "sky-bots://app/bot 1"],
    ["overlong bot id", `sky-bots://app/${"a".repeat(201)}`],
  ])("rejects %s", (_label, input) => {
    expect(parseDeepLink(input)).toBeNull();
  });
});

describe("extractDeepLinkFromArgv", () => {
  it("picks the last valid deep link and ignores invalid sky-bots links or flags", () => {
    expect(
      extractDeepLinkFromArgv([
        "/usr/bin/sky-bots",
        "sky-bots://app/bot-first",
        "sky-bots://billing",
        "--flag=sky-bots://app/ignored",
        "sky-bots://app/bot-second",
      ]),
    ).toEqual({
      botId: "bot-second",
      search: "",
      hash: "",
    });
  });

  it("returns null when no valid deep link is present", () => {
    expect(
      extractDeepLinkFromArgv([
        "Sky Bots.exe",
        "--headless",
        "sky-bots://billing",
        "https://x.test",
      ]),
    ).toBeNull();
  });
});

describe("resolveDeepLinkTarget", () => {
  it("resolves against the configured server origin and never lets the link pick an origin", () => {
    const link = parseDeepLink("sky-bots://app/bot-123?m=msg-9#top");
    expect(link).not.toBeNull();
    expect(resolveDeepLinkTarget(link!, "https://sky-bots.example:8443/some/old/path")).toBe(
      "https://sky-bots.example:8443/app/bot-123?m=msg-9#top",
    );
    expect(resolveDeepLinkTarget(link!, "http://127.0.0.1:45173")).toBe(
      "http://127.0.0.1:45173/app/bot-123?m=msg-9#top",
    );
  });

  it("returns null when no valid http(s) target server is configured", () => {
    const link = parseDeepLink("sky-bots://app/bot-123")!;
    expect(resolveDeepLinkTarget(link, null)).toBeNull();
    expect(resolveDeepLinkTarget(link, "")).toBeNull();
    expect(resolveDeepLinkTarget(link, "not-a-url")).toBeNull();
    expect(resolveDeepLinkTarget(link, "file:///tmp/index.html")).toBeNull();
    expect(resolveDeepLinkTarget(link, "data:text/html,hi")).toBeNull();
  });
});

describe("navigateWindowToDeepLink", () => {
  function fakeWindow(currentUrl = "https://sky-bots.example/app/other") {
    const loadURL = vi.fn(() => Promise.resolve());
    return {
      isDestroyed: vi.fn(() => false),
      webContents: {
        getURL: vi.fn(() => currentUrl),
        isLoadingMainFrame: vi.fn(() => false),
        loadURL,
      },
    } as unknown as BrowserWindow & {
      webContents: {
        isLoadingMainFrame: ReturnType<typeof vi.fn>;
        loadURL: ReturnType<typeof vi.fn>;
      };
    };
  }

  it("loads the resolved in-app URL on the existing window", () => {
    const win = fakeWindow("https://sky-bots.example/app/other");
    const link = parseDeepLink("sky-bots://app/bot-42")!;
    expect(navigateWindowToDeepLink(win, link, "https://sky-bots.example")).toBe(true);
    expect(win.webContents.loadURL).toHaveBeenCalledWith("https://sky-bots.example/app/bot-42");
  });

  it("skips reloading when the window is already on the exact target URL", () => {
    const win = fakeWindow("https://sky-bots.example/app/bot-42");
    const link = parseDeepLink("sky-bots://app/bot-42")!;
    expect(navigateWindowToDeepLink(win, link, "https://sky-bots.example")).toBe(true);
    expect(win.webContents.loadURL).not.toHaveBeenCalled();
  });

  it("loads the latest target when a navigation is already in progress", () => {
    const win = fakeWindow("https://sky-bots.example/app/bot-42");
    win.webContents.isLoadingMainFrame.mockReturnValue(true);
    const link = parseDeepLink("sky-bots://app/bot-42")!;
    expect(navigateWindowToDeepLink(win, link, "https://sky-bots.example")).toBe(true);
    expect(win.webContents.loadURL).toHaveBeenCalledWith("https://sky-bots.example/app/bot-42");
  });

  it("returns false when the window is destroyed or no target server is set", () => {
    const destroyed = fakeWindow();
    (destroyed.isDestroyed as ReturnType<typeof vi.fn>).mockReturnValue(true);
    const link = parseDeepLink("sky-bots://app/bot-42")!;
    expect(navigateWindowToDeepLink(destroyed, link, "https://sky-bots.example")).toBe(false);
    expect(destroyed.webContents.loadURL).not.toHaveBeenCalled();

    const alive = fakeWindow();
    expect(navigateWindowToDeepLink(alive, link, null)).toBe(false);
    expect(alive.webContents.loadURL).not.toHaveBeenCalled();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("ignores ERR_ABORTED navigation aborts without logging a warning", async () => {
    const warn = vi.spyOn(getLogger(), "warn").mockImplementation(() => undefined);
    const win = fakeWindow();
    const aborted = Object.assign(new Error("ERR_ABORTED"), { code: "ERR_ABORTED", errno: -3 });
    win.webContents.loadURL.mockRejectedValueOnce(aborted);
    const link = parseDeepLink("sky-bots://app/bot-42")!;
    expect(navigateWindowToDeepLink(win, link, "https://sky-bots.example")).toBe(true);
    await flush();
    expect(warn).not.toHaveBeenCalled();
  });

  it("logs unexpected load failures through bestEffort", async () => {
    const warn = vi.spyOn(getLogger(), "warn").mockImplementation(() => undefined);
    const win = fakeWindow();
    const failure = new Error("ERR_CONNECTION_REFUSED");
    win.webContents.loadURL.mockRejectedValueOnce(failure);
    const link = parseDeepLink("sky-bots://app/bot-42")!;
    expect(navigateWindowToDeepLink(win, link, "https://sky-bots.example")).toBe(true);
    await vi.waitFor(() => {
      expect(warn).toHaveBeenCalledWith("best effort failed: navigate to desktop deep link", {
        error: failure,
      });
    });
  });
});
