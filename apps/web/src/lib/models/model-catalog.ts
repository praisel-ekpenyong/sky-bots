import type { ModelCatalogEntry, ModelCredential } from "@sky-bots/contracts";
import type { ConnectedModelChoice } from "@sky-bots/core";
import { connectedModelChoices } from "@sky-bots/core";
import { localizeModelEntry } from "@sky-bots/i18n/model-provider";

export { modelOptionKey, parseModelOptionKey } from "@sky-bots/core";

/** The models the connected credentials can run, as one list for a picker. */
export function connectedModelOptions(
  credentials: ModelCredential[],
  catalog: ModelCatalogEntry[],
): ConnectedModelChoice[] {
  return connectedModelChoices(credentials, catalog.map(localizeModelEntry));
}
