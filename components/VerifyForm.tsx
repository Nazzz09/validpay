"use client";

import { useRef, useState } from "react";

type Verdict = "green" | "yellow" | "red";

interface VerifyResponse {
  verdict: Verdict;
  riskScore: number;
  reasons: { code: string; en: string; hi: string }[];
  extracted: {
    amount: number;
    receiver: string;
    timestamp: string;
    status: string;
    ui_anomalies: string[];
    confidence: number;
    utrMasked: string;
  };
  evidencePacket: unknown | null;
  complaintDraft: string | null;
  ledgerAdded: boolean;
}

const VERDICT_UI: Record<Verdict, { label: string; dot: string; classes: string }> = {
  green: { label: "सत्यापित — Verified", dot: "text-green-600", classes: "border-green-600 bg-green-50 text-green-900" },
  yellow: { label: "बैंक ऐप में जांचें — Check in Bank App", dot: "text-amber-500", classes: "border-amber-500 bg-amber-50 text-amber-900" },
  red: { label: "उच्च जोखिम — High Fake Risk", dot: "text-red-600", classes: "border-red-600 bg-red-50 text-red-900" },
};

const MAX_BYTES = 3 * 1024 * 1024;

export default function VerifyForm({ shopName }: { shopName: string }) {
  const [amount, setAmount] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function onFileChange(selected: File | null) {
    setError(null);
    setResult(null);
    if (!selected) {
      setFile(null);
      setPreview(null);
      return;
    }
    if (!selected.type.startsWith("image/")) {
      setError("कृपया केवल image file चुनें (screenshot/photo)।");
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError("File 3MB से बड़ी है। कृपया छोटा screenshot अपलोड करें।");
      return;
    }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  }

  function fileToBase64(f: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(f);
    });
  }

  async function onSubmit() {
    setError(null);
    setResult(null);
    setCopied(false);
    const expectedAmount = Number(amount);
    if (!expectedAmount || expectedAmount <= 0) {
      setError("कृपया सही राशि (amount) डालें।");
      return;
    }
    if (!file) {
      setError("कृपया ग्राहक के payment screen की photo/screenshot चुनें।");
      return;
    }
    setLoading(true);
    try {
      const imageBase64 = await fileToBase64(file);
      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64, expectedAmount }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 401) {
          setError("Session खत्म हो गया है। कृपया फिर से login करें।");
        } else if (response.status === 429) {
          setError("बहुत ज़्यादा checks हो गए। कृपया थोड़ी देर बाद कोशिश करें।");
        } else if (response.status === 422) {
          setError("Screenshot साफ़ नहीं पढ़ा जा सका। साफ़ photo लें या bank app में जांचें।");
        } else {
          setError("कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें, या bank app में जांचें।");
        }
        return;
      }
      setResult(data as VerifyResponse);
    } catch {
      setError("Network समस्या है। Internet जांचकर फिर कोशिश करें।");
    } finally {
      setLoading(false);
    }
  }

  function downloadEvidence() {
    if (!result?.evidencePacket) return;
    const blob = new Blob([JSON.stringify(result.evidencePacket, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "validpay-evidence-packet.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copyDraft() {
    if (!result?.complaintDraft) return;
    await navigator.clipboard.writeText(result.complaintDraft);
    setCopied(true);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#2e1065]">
          Payment valid hai, ya sirf photo hai?
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {shopName} — राशि डालें, ग्राहक का payment screenshot चुनें, एक बटन दबाएं।
        </p>
      </div>

      <label className="block">
        <span className="text-sm font-semibold">अपेक्षित राशि (Expected Amount ₹)</span>
        <input
          type="number"
          inputMode="decimal"
          min="1"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="जैसे 500"
          className="mt-1 w-full rounded-xl border-2 border-[#4b1d8f]/30 bg-white px-4 py-3 text-lg outline-none focus:border-[#4b1d8f]"
        />
      </label>

      <div>
        <span className="text-sm font-semibold">Payment Screenshot / Photo</span>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="mt-1 flex w-full items-center justify-center rounded-xl border-2 border-dashed border-[#4b1d8f]/40 bg-white px-4 py-5 text-sm font-medium text-[#4b1d8f]"
        >
          {file ? `${file.name}` : "Screenshot चुनें / Camera से photo लें"}
        </button>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="Selected payment screenshot preview"
            className="mx-auto mt-3 max-h-64 rounded-xl border border-slate-200 object-contain"
          />
        )}
      </div>

      <button
        type="button"
        onClick={onSubmit}
        disabled={loading}
        className="w-full rounded-xl bg-[#ff7a1a] px-4 py-4 text-lg font-extrabold text-white shadow disabled:opacity-60"
      >
        {loading ? "जांच हो रही है…" : "Screenshot Check Karo"}
      </button>

      {error && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {result && (
        <section className={`rounded-2xl border-2 px-4 py-4 ${VERDICT_UI[result.verdict].classes}`}>
          <h2 className="text-xl font-extrabold"><span aria-hidden="true" className={VERDICT_UI[result.verdict].dot}>●</span> {VERDICT_UI[result.verdict].label}</h2>
          <p className="mt-1 text-sm">Risk score: {result.riskScore}/100</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
            {result.reasons.map((r) => (
              <li key={r.code}>{r.hi}</li>
            ))}
            {result.extracted.ui_anomalies.map((a) => (
              <li key={a}>Anomaly: {a}</li>
            ))}
          </ul>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <div>राशि: ₹{result.extracted.amount}</div>
            <div>UTR: {result.extracted.utrMasked}</div>
            <div>Receiver: {result.extracted.receiver || "—"}</div>
            <div>समय: {result.extracted.timestamp || "—"}</div>
          </dl>
          {result.ledgerAdded && (
            <p className="mt-3 text-sm font-semibold">Hisaab ledger में जोड़ दिया गया।</p>
          )}
          {result.verdict === "red" && (
            <div className="mt-4 flex flex-col gap-2">
              <p className="text-sm font-semibold">सामान न दें। Bank app में credit जांचें।</p>
              <button
                type="button"
                onClick={downloadEvidence}
                className="rounded-lg bg-red-700 px-4 py-2.5 font-bold text-white"
              >
                Evidence Packet Download करें
              </button>
              <button
                type="button"
                onClick={copyDraft}
                className="rounded-lg border-2 border-red-700 bg-white px-4 py-2.5 font-bold text-red-700"
              >
                {copied ? "Copy हो गया" : "1930 Complaint Draft Copy करें"}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
