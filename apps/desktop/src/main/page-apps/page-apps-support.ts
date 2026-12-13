import { app } from "electron";

/** The preload offers `pageApps` only to app windows started with this argument. */
export const PAGE_APPS_ARGUMENT = "--sky-bots-page-apps";

/** Installed page apps start from Sky Bots's own installed files, so only a packaged Sky Bots makes them. */
export function pageAppsSupported() {
  return app.isPackaged;
}
