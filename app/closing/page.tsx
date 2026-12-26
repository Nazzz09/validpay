import AppShell from "@/components/AppShell";
import SetupNotice from "@/components/SetupNotice";
import ClosingClient from "@/components/ClosingClient";
import { getUdhaarData, requireShop } from "@/lib/counter-server";
import { isTodayIst, todayIstYmd } from "@/lib/counter";
import { getShopTransactions } from "@/lib/transactions";

export const dynamic = "force-dynamic";

export default async function ClosingPage() {
  const today = todayIstYmd();
  const [{ entries }, ctx] = await Promise.all([getShopTransactions(500), requireShop()]);
  const udhaar = await getUdhaarData(ctx);

  const todayTx = entries.filter((e) => isTodayIst(e.createdAtIso, today));
  const sum = (v: string) =>
    todayTx.filter((e) => e.verdict === v).reduce((s, e) => s + (e.amount ?? 0), 0);
  const count = (v: string) => todayTx.filter((e) => e.verdict === v).length;
  const todayEntries = udhaar.entries.filter((e) => isTodayIst(e.createdAtIso, today));

  return (
    <AppShell active="/closing">
      <p className="text-sm font-semibold uppercase tracking-widest">(Daily Closing — CODE &amp; CO.)</p>
      <h1 className="display-font mt-1 text-5xl font-black uppercase leading-none">Din Ka Hisaab</h1>
      <p className="mt-2 font-medium">
        Raat ko dukaan band karne se pehle — UPI, cash aur udhaar, sab ek jagah tally.
      </p>
      {udhaar.setupPending && <SetupNotice />}
      <ClosingClient
        base={{
          greenTotal: sum("green"),
          greenCount: count("green"),
          yellowTotal: sum("yellow"),
          yellowCount: count("yellow"),
          redTotal: sum("red"),
          redCount: count("red"),
          udhaarGivenToday: todayEntries.filter((e) => e.kind === "udhaar").reduce((s, e) => s + e.amount, 0),
          udhaarCollectedToday: todayEntries.filter((e) => e.kind === "payment").reduce((s, e) => s + e.amount, 0),
          dateLabel: new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }),
          setupPending: udhaar.setupPending,
        }}
      />
    </AppShell>
  );
}
