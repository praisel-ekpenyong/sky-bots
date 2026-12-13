import { speechRatePreference } from "@sky-bots/core";
import { createStoredPreference } from "../preferences/stored-preference";

export const speechRate = createStoredPreference(speechRatePreference);
