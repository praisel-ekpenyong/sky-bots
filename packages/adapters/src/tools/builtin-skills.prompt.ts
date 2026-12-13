import { buildSkillMd } from "@sky-bots/core";

const SKY_BOTS_DOCS: ReadonlyArray<readonly [topics: string, url: string]> = [
  ["Getting started, first bot, what Sky Bots does", "https://sky-bots.com/docs.md"],
  [
    "Creating bots, chatting, bot settings, sidebar, search",
    "https://sky-bots.com/docs/bots-and-chats.md",
  ],
  [
    "Importing an OpenClaw, Hermes, Grok Bot or ChatGPT agent",
    "https://sky-bots.com/docs/import-an-agent.md",
  ],
  [
    "Connecting apps and integrations (Gmail, GitHub, MCP tools)",
    "https://sky-bots.com/docs/integrations.md",
  ],
  ["Slack, Telegram, WhatsApp and other chat apps", "https://sky-bots.com/docs/messaging-apps.md"],
  ["Routines, schedules and triggers", "https://sky-bots.com/docs/routines.md"],
  ["The bot's computer, files, using your own computer", "https://sky-bots.com/docs/computer.md"],
  ["Memory", "https://sky-bots.com/docs/memory.md"],
  ["Skills", "https://sky-bots.com/docs/skills.md"],
  ["Approvals, Allow and Block lists", "https://sky-bots.com/docs/approvals.md"],
  ["Group chats, bots working together, subagents", "https://sky-bots.com/docs/groups.md"],
  ["Voice, calls, spoken replies", "https://sky-bots.com/docs/voice-and-calls.md"],
  ["Models, providers, API keys, fallbacks, usage", "https://sky-bots.com/docs/models.md"],
  ["Spaces", "https://sky-bots.com/docs/spaces.md"],
  ["Saved credentials and website logins", "https://sky-bots.com/docs/bot-secrets.md"],
  [
    "Account, preferences, data export, credits, plans, billing",
    "https://sky-bots.com/docs/account.md",
  ],
  ["Desktop app", "https://sky-bots.com/docs/desktop-app.md"],
  ["Mobile app", "https://sky-bots.com/docs/mobile-app.md"],
  ["Bots that create and manage bots", "https://sky-bots.com/docs/fleet-management.md"],
  ["Building a plugin", "https://sky-bots.com/docs/build-a-plugin.md"],
  ["Self-hosting", "https://sky-bots.com/docs/self-host.md"],
  ["Self-hosted server configuration", "https://sky-bots.com/docs/self-host-configuration.md"],
  ["Release notes, what changed in each version", "https://sky-bots.com/changelog.md"],
];

/** Fixed URLs, so fetching one can't carry anything out of a run. */
export const SKY_BOTS_DOCS_URLS = SKY_BOTS_DOCS.map(([, url]) => url);

/**
 * Built-in Agent Skills (SKILL.md recipes) available to every user.
 * Only generic how-tos; no account-specific content.
 * Descriptions show in the / picker (truncated at 72) and inject every turn in the skills catalog.
 */
const SKILLS: Array<{ name: string; description: string; body: string }> = [
  {
    name: "Grill Me",
    description: "Interview me relentlessly about a plan or design until we align.",
    body: `Interview the user relentlessly about every aspect of their plan or design until you reach a shared understanding. Walk down each branch of the decision tree, resolving dependencies between decisions one by one. For each question, provide your recommended answer.

Ask one question at a time.

If a question can be answered by exploring the codebase or available context, explore it instead of asking.`,
  },
  {
    name: "Sky Bots",
    description: "What Sky Bots is and how to use it: chat, computers, billing, hosting",
    body: `Answer questions about Sky Bots itself from its docs. Fetch the matching page with web_fetch before answering, then answer briefly in your own words and link the page. If fetching fails or is unavailable, answer only what this index says and link the page. Never invent menus, buttons, or steps the page doesn't show. Account-specific facts (credit balance, plan, usage) aren't in the docs: point to the screen that shows them.

${SKY_BOTS_DOCS.map(([topics, url]) => `- ${topics}: ${url}`).join("\n")}

In the release notes, entries under Unreleased are not in a release yet, and a self-hosted server may run an older release than the newest one listed.

Sky Bots is open source; its code is at github.com/elie222/rakazo.`,
  },
];

export const BUILTIN_AGENT_SKILLS: Array<{
  name: string;
  description: string;
  content: string;
}> = SKILLS.map(({ name, description, body }) => ({
  name,
  description,
  content: buildSkillMd({ name, description, body }),
}));
