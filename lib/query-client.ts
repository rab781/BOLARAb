import { QueryClient } from "@tanstack/react-query";

import { isPermanentError } from "@/lib/api-client";

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Polling berhenti saat tab di latar. Saat kembali ke tab, data yang sudah melewati staleTime
        // diambil ulang agar daftar laga tidak tertinggal; kuota aman karena dilayani cache server.
        // Detail laga memakai staleTime Infinity sehingga tidak ikut diambil ulang.
        refetchOnWindowFocus: true,
        retry: (failureCount, error) => !isPermanentError(error) && failureCount < 2,
      },
    },
  });
}
