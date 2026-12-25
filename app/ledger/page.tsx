import AppShell from "@/components/AppShell";
import LedgerClient from "@/components/LedgerClient";
import { getShopTransactions } from "@/lib/transactions";

export const dynamic = "force-dynamic";

export default async function LedgerPage() {
  const { shopName, entries } = await getShopTransactions(100);
  return (
    <AppShell active="/ledger" shopName={shopName}>
      <p className="text-sm font-semibold uppercase tracking-widest">(Hisaab Ledger — {shopName})</p>
      <h1 className="display-font mb-6 mt-1 text-5xl font-black uppercase leading-none">Hisaab</h1>
      <LedgerClient entries={entries} />
    </AppShell>
  );
}
