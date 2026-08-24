"use client";

import { useState, useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ITask,
  ILink,
  IApi,
  IMarker,
  IScheduleConfig,
  TID,
} from "@svar-ui/react-gantt";
import { Gantt, Toolbar, Willow, Editor } from "@svar-ui/react-gantt";
import { QueryRestProvider } from "@/lib/gantt/QueryRestProvider";
import SyncStatus from "./SyncStatus";
import "@svar-ui/react-gantt/all.css";

const apiUrl = "/api";

const scales = [
  { unit: "month", step: 1, format: "%M %Y" },
  { unit: "week", step: 1, format: "Week %w" },
];

// Gantt re-runs dataStore.init() on every render of this component, and its
// defaults for these three props are fresh literals each time, which would make
// the store drop the current selection. Stable references make that a no-op.
const NO_SELECTION: TID[] = [];
const NO_MARKERS: IMarker[] = [];
const SCHEDULE: IScheduleConfig = { type: "forward" };

const NO_TASKS: ITask[] = [];
const NO_LINKS: ILink[] = [];

export default function GanttChart() {
  const queryClient = useQueryClient();
  const [api, setApi] = useState<IApi | undefined>();

  const server = useMemo(
    () => new QueryRestProvider(apiUrl, queryClient),
    [queryClient]
  );

  // getData() still runs through the provider, so its date parsing stays in
  // place; only the fetch underneath it is ours.
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ["gantt"],
    queryFn: () => server.getData(),
  });

  const init = useCallback(
    (ganttApi: IApi) => {
      setApi(ganttApi);
      ganttApi.setNext(server);
    },
    [server]
  );

  if (isPending) {
    return (
      <div className="h-full w-full grid place-items-center text-zinc-500">
        Loading tasks…
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full w-full grid place-items-center gap-3 text-center">
        <p className="text-red-600">
          Could not load the project: {error.message}
        </p>
        <button
          onClick={() => refetch()}
          className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-600"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div style={{ height: "100%", width: "100%" }}>
      <Willow>
        <div
          style={{ display: "flex", flexDirection: "column", height: "100%" }}
        >
          <div
            style={{
              borderBottom: "1px solid #e0e0e0",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Toolbar api={api} />
            <SyncStatus />
          </div>
          <Gantt
            tasks={data?.tasks ?? NO_TASKS}
            links={data?.links ?? NO_LINKS}
            scales={scales}
            selected={NO_SELECTION}
            markers={NO_MARKERS}
            schedule={SCHEDULE}
            init={init}
          />
          <div style={{ flex: 1 }}>{api && <Editor api={api} />}</div>
        </div>
      </Willow>
    </div>
  );
}
