"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export default function Providers({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // The gantt store owns the data once it is loaded and applies every
            // change itself, so a background refetch would only replace the task
            // set with server rows whose ids no longer match the temp ids the
            // store handed out for tasks added in this session. Refreshing is an
            // explicit action, not something that happens on tab focus.
            staleTime: Infinity,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
