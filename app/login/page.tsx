"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setupNeeded = searchParams.get("setup") === "1";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shopName, setShopName] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const supabase = createSupabaseBrowserClient();

  async function onSubmit() {
    if (!supabase) {
      setMessage("Supabase configure नहीं है। README के setup steps पूरे करें।");
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { shop_name: shopName || "My Shop" } },
        });
        if (error) throw error;
        setMessage("Account बन गया। Email confirm करके login करें (अगर confirmation ON है)।");
        setMode("login");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/check");
        router.refresh();
      }
    } catch {
      setMessage("Login/Signup नहीं हो सका। Email/password जांचकर फिर कोशिश करें।");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-sm space-y-4 px-4 py-10">
      <p className="text-sm font-semibold uppercase tracking-widest">(CODE & CO. — ValidPay® Shop Access)</p>
      <h1 className="display-font text-5xl font-black uppercase leading-none">
        {mode === "login" ? "दुकान Login" : "नई दुकान Signup"}
      </h1>
      {setupNeeded && (
        <div className="border-2 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Setup अधूरा है: Supabase env vars configure करें (README देखें)।
        </div>
      )}
      {mode === "signup" && (
        <label className="block">
          <span className="text-sm font-semibold">दुकान का नाम (Shop Name)</span>
          <input
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder="जैसे Sharma Kirana Store"
            className="mt-1 w-full border-2 border-[#111110] bg-white px-4 py-3 outline-none focus:border-[#ff7a1a]"
          />
        </label>
      )}
      <label className="block">
        <span className="text-sm font-semibold">Email</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full border-2 border-[#111110] bg-white px-4 py-3 outline-none focus:border-[#ff7a1a]"
        />
      </label>
      <label className="block">
        <span className="text-sm font-semibold">Password</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full border-2 border-[#111110] bg-white px-4 py-3 outline-none focus:border-[#ff7a1a]"
        />
      </label>
      <button
        type="button"
        onClick={onSubmit}
        disabled={loading}
        className="btn-fill w-full bg-[#111110] px-4 py-3.5 text-lg font-extrabold text-[#f4f1ea] disabled:opacity-60"
      >
        {loading ? "रुकें…" : mode === "login" ? "Login करें" : "Signup करें"}
      </button>
      {message && (
        <div role="alert" className="border-2 border-[#111110] bg-white px-4 py-3 text-sm">
          {message}
        </div>
      )}
      <button
        type="button"
        onClick={() => setMode(mode === "login" ? "signup" : "login")}
        className="w-full text-sm font-bold underline underline-offset-4"
      >
        {mode === "login" ? "नई दुकान? Signup करें" : "पहले से account है? Login करें"}
      </button>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f4f1ea] text-[#111110]">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b-2 border-[#111110] px-4 py-3 sm:px-8">
        <a href="/" className="display-font text-2xl font-black uppercase">ValidPay<sup className="text-xs">®</sup></a>
        <span className="hidden text-sm font-semibold sm:inline">(Payment valid hai, ya sirf photo hai?)</span>
      </header>
      <main className="flex flex-1 items-start justify-center">
        <Suspense>
          <LoginForm />
        </Suspense>
      </main>
      <footer className="px-4 pb-6 text-center text-xs opacity-60">
        Screenshot akela bank credit साबित नहीं करता — Yellow/Red पर हमेशा bank app में जांचें।
      </footer>
    </div>
  );
}
