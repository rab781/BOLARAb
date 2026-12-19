import type { Metadata } from "next";

import { QuotaPanel } from "@/components/admin/QuotaPanel";

export const metadata: Metadata = {
  title: "Kuota",
  robots: { index: false, follow: false },
};

export default function AdminQuotaPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <h1 className="text-xl font-semibold">Kuota SportSRC</h1>
      <QuotaPanel />
    </div>
  );
}
