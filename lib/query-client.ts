import { QueryClient } from "@tanstack/react-query";

import { isPermanentError } from "@/lib/api-client";

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Data dibagi lewat cache server; refetch saat fokus jendela hanya membuang kuota.
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => !isPermanentError(error) && failureCount < 2,
      },
    },
  });
}
