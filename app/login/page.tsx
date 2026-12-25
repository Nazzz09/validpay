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
        router.push("/");
        router.refresh();
      }
    } catch {
      setMessage("Login/Signup नहीं हो सका। Email/password जांचकर फिर कोशिश करें।");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-extrabold text-[#2e1065]">
        {mode === "login" ? "दुकान Login" : "नई दुकान Signup"}
      </h1>
      {setupNeeded && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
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
            className="mt-1 w-full rounded-xl border-2 border-[#4b1d8f]/30 bg-white px-4 py-3 outline-none focus:border-[#4b1d8f]"
          />
        </label>
      )}
      <label className="block">
        <span className="text-sm font-semibold">Email</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded-xl border-2 border-[#4b1d8f]/30 bg-white px-4 py-3 outline-none focus:border-[#4b1d8f]"
        />
      </label>
      <label className="block">
        <span className="text-sm font-semibold">Password</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-xl border-2 border-[#4b1d8f]/30 bg-white px-4 py-3 outline-none focus:border-[#4b1d8f]"
        />
      </label>
      <button
        type="button"
        onClick={onSubmit}
        disabled={loading}
        className="w-full rounded-xl bg-[#ff7a1a] px-4 py-3.5 text-lg font-extrabold text-white disabled:opacity-60"
      >
        {loading ? "रुकें…" : mode === "login" ? "Login करें" : "Signup करें"}
      </button>
      {message && (
        <div role="alert" className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm">
          {message}
        </div>
      )}
      <button
        type="button"
        onClick={() => setMode(mode === "login" ? "signup" : "login")}
        className="w-full text-sm font-semibold text-[#4b1d8f] underline"
      >
        {mode === "login" ? "नई दुकान? Signup करें" : "पहले से account है? Login करें"}
      </button>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
