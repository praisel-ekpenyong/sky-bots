import type { RunActivityRow } from "@sky-bots/contracts";
import type { ActivityListFilters } from "@sky-bots/core/activity-filters";
import {
  filterActivityRuns as filterRuns,
  runMatchesActivityFilters as matchesFilters,
} from "@sky-bots/core/activity-filters";
import { activityPreview } from "@sky-bots/i18n/activity";

export type { ActivityListFilters, ActivityStatusFilter } from "@sky-bots/core/activity-filters";
export {
  activityFiltersActive,
  clearActivityFilterField,
  emptyActivityFilters,
} from "@sky-bots/core/activity-filters";

export function runMatchesActivityFilters(run: RunActivityRow, filters: ActivityListFilters) {
  return matchesFilters(run, filters, activityPreview);
}

export function filterActivityRuns(runs: RunActivityRow[], filters: ActivityListFilters) {
  return filterRuns(runs, filters, activityPreview);
}
