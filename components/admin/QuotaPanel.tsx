"use client";

import { type FormEvent, useState } from "react";

import { useMutation } from "@tanstack/react-query";

import { fetchApi } from "@/lib/api-client";
import type { QuotaInfo } from "@/lib/types";
import { ErrorState } from "@/components/states/ErrorState";

/** task.md T3.8. Token hanya disimpan di memori tab ini, tidak di localStorage. */
export function QuotaPanel() {
  const [token, setToken] = useState("");
  const quota = useMutation({
    mutationFn: (adminToken: string) =>
      fetchApi<QuotaInfo>("/api/quota", undefined, { Authorization: `Bearer ${adminToken}` }),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (token) quota.mutate(token);
  }

  const info = quota.data?.data;

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1 text-sm">
          Token admin
          <input
            type="password"
            autoComplete="off"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            className="min-h-11 rounded-control border border-line bg-surface px-3 text-base"
          />
        </label>
        <button
          type="submit"
          disabled={!token || quota.isPending}
          className="min-h-11 rounded-control bg-accent px-4 font-semibold text-bg disabled:opacity-60"
        >
          {quota.isPending ? "Memuat…" : info ? "Muat ulang" : "Lihat kuota"}
        </button>
      </form>

      {quota.isError && <ErrorState message={quota.error.message} />}

      {info && (
        <section aria-labelledby="quota-heading" className="flex flex-col gap-4">
          <h2 id="quota-heading" className="sr-only">
            Kuota hari ini
          </h2>
          <div className="rounded-card border border-line bg-surface p-5">
            <p className="text-sm text-muted">Sisa request hari ini</p>
            <p className="font-score text-6xl font-bold tabular-nums">
              {info.remaining ?? "–"}
              {info.limitDaily !== null && (
                <span className="ml-2 font-sans text-base font-normal text-muted">
                  dari {info.limitDaily}
                </span>
              )}
            </p>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <Stat label="Terpakai" value={info.usageToday?.toString() ?? "–"} />
            <Stat label="Paket" value={info.plan ?? "–"} />
            <Stat
              label="Reset"
              value={`07:00 WIB${info.resetIn ? ` (${info.resetIn} lagi)` : ""}`}
            />
          </dl>
          {quota.data && (
            <p className="text-xs text-muted">
              Data per {new Date(quota.data.meta.cachedAt).toLocaleTimeString("id-ID")}; diperbarui
              paling cepat tiap 5 menit.
            </p>
          )}
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <dt className="text-muted">{label}</dt>
      <dd className="mt-1 font-medium">{value}</dd>
    </div>
  );
}
