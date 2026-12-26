import AppShell from "@/components/AppShell";
import SetupNotice from "@/components/SetupNotice";
import { getStockData, requireShop } from "@/lib/counter-server";
import {
  daysBetween,
  sortStockByUrgency,
  stockAlertCounts,
  stockUrgency,
  todayIstYmd,
  type StockUrgency,
} from "@/lib/counter";
import { addStockItem, adjustStockQty, deleteStockItem } from "@/app/counter-actions";

export const dynamic = "force-dynamic";

const inputCls = "w-full border-2 border-[#111110] bg-white px-3 py-2.5 font-semibold outline-none focus:bg-amber-50";
const BADGE: Record<StockUrgency, { label: string; cls: string }> = {
  expired: { label: "EXPIRED", cls: "bg-red-600 text-white" },
  expiring: { label: "EXPIRY PAAS", cls: "bg-amber-400 text-[#111110]" },
  low: { label: "STOCK KAM", cls: "bg-[#ff7a1a] text-[#111110]" },
  ok: { label: "OK", cls: "bg-green-600 text-white" },
};

export default async function StockPage() {
  const ctx = await requireShop();
  const data = await getStockData(ctx);
  const today = todayIstYmd();
  const items = sortStockByUrgency(data.items, today);
  const alerts = stockAlertCounts(data.items, today);

  return (
    <AppShell active="/stock">
      <p className="text-sm font-semibold uppercase tracking-widest">(Stock + Expiry — CODE &amp; CO.)</p>
      <h1 className="display-font mt-1 text-5xl font-black uppercase leading-none">Stock Alert</h1>
      <p className="mt-2 font-medium">
        Expiry paas ho ya stock kam — pehle pata chalega, nuksaan baad me nahi hoga.
      </p>

      {data.setupPending ? (
        <SetupNotice />
      ) : (
        <>
          {alerts.total > 0 && (
            <div className="mt-6 border-2 border-[#111110] bg-red-100 p-4 font-extrabold">
              ⚠ {alerts.total} alert: {alerts.expired} expired · {alerts.expiring} expiry 7 din me ·{" "}
              {alerts.low} stock kam
            </div>
          )}

          <form action={addStockItem} className="mt-6 border-2 border-[#111110] bg-white/60 p-4">
            <h2 className="font-extrabold">Naya Item Jodo</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input name="name" required maxLength={100} placeholder="Item — jaise Amul Milk 500ml" className={inputCls} />
              <input name="qty" type="number" min="0" required placeholder="Qty (kitne hain)" className={inputCls} />
              <input name="lowThreshold" type="number" min="0" defaultValue={5} placeholder="Stock kam alert (qty ≤)" className={inputCls} />
              <label className="block">
                <span className="text-xs font-extrabold">Expiry date (optional)</span>
                <input name="expiryDate" type="date" className={`${inputCls} mt-1`} />
              </label>
            </div>
            <button className="btn-fill mt-3 bg-[#111110] px-6 py-2.5 font-extrabold text-[#f4f1ea]">
              Item Jodo <span className="arrow">→</span>
            </button>
          </form>

          {items.length === 0 ? (
            <p className="mt-4 border border-[#111110] bg-white/60 px-4 py-6 text-center text-sm">
              Abhi koi item nahi hai. Doodh, bread, biscuit jaise expiry wale item pehle jodo.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {items.map((item) => {
                const urgency = stockUrgency(item, today);
                const badge = BADGE[urgency];
                const expiryText = item.expiryDate
                  ? daysBetween(today, item.expiryDate) < 0
                    ? `Expiry ${item.expiryDate} — ${Math.abs(daysBetween(today, item.expiryDate))} din pehle khatam`
                    : `Expiry ${item.expiryDate} — ${daysBetween(today, item.expiryDate)} din baaki`
                  : "Expiry nahi di";
                return (
                  <li key={item.id} className="flex flex-wrap items-center gap-3 border-2 border-[#111110] bg-white/60 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-extrabold">{item.name}</div>
                      <div className="text-xs font-semibold opacity-60">
                        {expiryText} · Alert qty ≤ {item.lowThreshold}
                      </div>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge.cls}`}>{badge.label}</span>
                    <div className="flex items-center gap-1">
                      <form action={adjustStockQty}>
                        <input type="hidden" name="itemId" value={item.id} />
                        <input type="hidden" name="delta" value={-1} />
                        <button aria-label="Qty kam karo" className="h-9 w-9 border-2 border-[#111110] bg-white text-lg font-black">−</button>
                      </form>
                      <span className="display-font w-12 text-center text-2xl font-black">{item.qty}</span>
                      <form action={adjustStockQty}>
                        <input type="hidden" name="itemId" value={item.id} />
                        <input type="hidden" name="delta" value={1} />
                        <button aria-label="Qty badhao" className="h-9 w-9 border-2 border-[#111110] bg-[#ff7a1a] text-lg font-black">+</button>
                      </form>
                    </div>
                    <form action={deleteStockItem}>
                      <input type="hidden" name="itemId" value={item.id} />
                      <button className="text-xs font-bold text-red-700 underline">Hatao</button>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </AppShell>
  );
}
