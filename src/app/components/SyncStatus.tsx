"use client";

import { useIsMutating, useMutationState } from "@tanstack/react-query";
import { GANTT_MUTATION_KEY } from "@/lib/gantt/QueryRestProvider";

const filters = { mutationKey: [GANTT_MUTATION_KEY] };

/**
 * Lives next to the Gantt rather than inside it: reading mutation state
 * re-renders the component that does it, and re-rendering GanttChart re-runs
 * dataStore.init().
 */
export default function SyncStatus() {
  const pending = useIsMutating(filters);
  const failed = useMutationState({
    filters: { ...filters, status: "error" },
    select: (mutation) => mutation.state.error?.message ?? "unknown error",
  });

  let label = "All changes saved";
  let tone = "text-zinc-500";

  if (failed.length) {
    label = `${failed.length} change${failed.length > 1 ? "s" : ""} not saved — reload to resync`;
    tone = "text-red-600";
  } else if (pending) {
    label = `Saving ${pending} change${pending > 1 ? "s" : ""}…`;
    tone = "text-amber-600";
  }

  return (
    <span className={`px-4 text-sm whitespace-nowrap ${tone}`} title={failed[0]}>
      {label}
    </span>
  );
}
