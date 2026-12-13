import type { BillingProvider } from "@sky-bots/adapter-kit";
import { StripeBillingProvider, stripeBillingConfigFromEnv } from "@sky-bots/adapters";
import type { AppEnv } from "../../env.js";

export function adminBillingProvider(env: AppEnv): BillingProvider | undefined {
  const config = stripeBillingConfigFromEnv(env);
  return config ? new StripeBillingProvider(config) : undefined;
}
