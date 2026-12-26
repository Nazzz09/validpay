import AppShell from "@/components/AppShell";
import SetupNotice from "@/components/SetupNotice";
import UdhaarClient from "@/components/UdhaarClient";
import { getUdhaarData, requireShop } from "@/lib/counter-server";

export const dynamic = "force-dynamic";

export default async function UdhaarPage() {
  const ctx = await requireShop();
  const data = await getUdhaarData(ctx);
  return (
    <AppShell active="/udhaar">
      <p className="text-sm font-semibold uppercase tracking-widest">(Udhaar Khata — CODE &amp; CO.)</p>
      <h1 className="display-font mt-1 text-5xl font-black uppercase leading-none">Udhaar Khata</h1>
      <p className="mt-2 font-medium">
        Bahi-khata ab phone me — kisne kitna liya, kitna diya, kitna baaki. Ek tap WhatsApp reminder.
      </p>
      {data.setupPending ? (
        <SetupNotice />
      ) : (
        <UdhaarClient customers={data.customers} entries={data.entries} />
      )}
    </AppShell>
  );
}
