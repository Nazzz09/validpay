export default function SetupNotice() {
  return (
    <div className="mt-6 border-2 border-[#111110] bg-amber-100 p-5">
      <p className="display-font text-2xl font-black uppercase">Setup Pending</p>
      <p className="mt-2 font-medium">
        Setup pending — Supabase me ek SQL chalana hai. Supabase Dashboard → SQL Editor me
        <code className="mx-1 bg-white px-1 font-bold">validpay-counter-migration.sql</code>
        file ka pura content paste karke <strong>Run</strong> dabao. Uske baad ye page
        apne aap kaam karega — koi aur setting nahi chahiye.
      </p>
      <p className="mt-2 text-sm opacity-70">
        (One-time database setup for Udhaar / Stock / Closing. Baaki ValidPay features bina iske bhi chalte hain.)
      </p>
    </div>
  );
}
