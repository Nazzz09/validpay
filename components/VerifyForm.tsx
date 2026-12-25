"use client";

import { useEffect, useRef, useState } from "react";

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

const VERDICT_UI: Record<Verdict, { label: string; banner: string; meter: string }> = {
  green: { label: "● सत्यापित — Verified", banner: "bg-green-600 text-white", meter: "bg-green-600" },
  yellow: { label: "● बैंक ऐप में जांचें — Check in Bank App", banner: "bg-amber-400 text-[#111110]", meter: "bg-amber-500" },
  red: { label: "● उच्च जोखिम — High Fake Risk", banner: "bg-red-600 text-white", meter: "bg-red-600" },
};

const MAX_BYTES = 3 * 1024 * 1024;
const STEPS = ["Screenshot padh rahe hain…", "UTR verify ho raha hai…", "Duplicate check…", "Verdict taiyaar…"];

/** Code-generated synthetic demo screenshot (no binary fixture needed). */
function makeSample(kind: "genuine" | "fake-amount" | "fake-ui"): Promise<File> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 960;
    const ctx = canvas.getContext("2d");
    if (!ctx) return reject(new Error("canvas unavailable"));
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 640, 960);
    ctx.fillStyle = kind === "fake-ui" ? "#5b21b6" : "#4b1d8f";
    ctx.fillRect(0, 0, 640, 130);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText(kind === "fake-ui" ? "DemoPayy" : "DemoPay", 36, 80);
    ctx.beginPath();
    ctx.arc(320, 300, 80, 0, Math.PI * 2);
    ctx.fillStyle = "#16a34a";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 72px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✓", 320, 328);
    ctx.fillStyle = "#111110";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText(kind === "fake-ui" ? "Payment Succesful" : "Payment Successful", 320, 470);
    ctx.font = "bold 56px sans-serif";
    ctx.fillText(kind === "fake-amount" ? "₹50" : "₹500", 320, 570);
    ctx.font = "30px sans-serif";
    ctx.fillText("Paid to Sharma Kirana Store", 320, 660);
    ctx.fillText(kind === "fake-ui" ? "UTR 12345" : "UTR 412345678901", 320, 730);
    ctx.fillText("25 Dec 2026, 10:30 AM", 320, 800);
    ctx.fillStyle = "#dc2626";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("SYNTHETIC DEMO SAMPLE - NOT A REAL PAYMENT", 320, 910);
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error("sample failed"));
      resolve(new File([blob], `validpay-demo-${kind}.png`, { type: "image/png" }));
    }, "image/png");
  });
}

export default function VerifyForm({ shopName }: { shopName: string }) {
  const [amount, setAmount] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loading) return;
    setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1400);
    return () => clearInterval(t);
  }, [loading]);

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

  async function loadSample(kind: "genuine" | "fake-amount" | "fake-ui") {
    try {
      const sample = await makeSample(kind);
      setAmount("500");
      onFileChange(sample);
    } catch {
      setError("Demo sample नहीं बन सका। अपना screenshot चुनें।");
    }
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

  const ui = result ? VERDICT_UI[result.verdict] : null;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-semibold uppercase tracking-widest">(Check — {shopName})</p>
        <h1 className="display-font mt-1 text-4xl font-black uppercase leading-[0.95] sm:text-5xl">
          Payment valid hai,<br />ya sirf photo hai?
        </h1>
        <p className="mt-2 text-sm font-medium">
          राशि डालें, ग्राहक का payment screenshot चुनें, एक बटन दबाएं।
        </p>
      </div>

      <label className="block">
        <span className="text-sm font-bold">अपेक्षित राशि (Expected Amount ₹)</span>
        <input
          type="number"
          inputMode="decimal"
          min="1"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="500"
          className="display-font mt-1 w-full border-2 border-[#111110] bg-white px-4 py-3 text-4xl font-black outline-none focus:border-[#ff7a1a]"
        />
      </label>

      <div>
        <span className="text-sm font-bold">Payment Screenshot / Photo</span>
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
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            onFileChange(e.dataTransfer.files?.[0] ?? null);
          }}
          className={`mt-1 flex w-full items-center justify-center border-2 border-dashed px-4 py-6 text-sm font-bold transition ${
            dragging
              ? "border-[#ff7a1a] bg-[#ff7a1a]/10 shadow-[0_0_0_4px_rgba(255,122,26,0.35)]"
              : "border-[#111110]/50 bg-white/60"
          }`}
        >
          {file ? file.name : "Screenshot चुनें / Camera से photo लें / यहाँ drag करें"}
        </button>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="Selected payment screenshot preview"
            className="mx-auto mt-3 max-h-64 border border-[#111110] object-contain"
          />
        )}
      </div>

      <div>
        <p className="text-xs font-bold uppercase tracking-widest">(Demo Samples — Ek Tap)</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => loadSample("genuine")} className="btn-fill border-2 border-[#111110] px-4 py-2 text-sm font-extrabold">
            Genuine ₹500
          </button>
          <button type="button" onClick={() => loadSample("fake-amount")} className="btn-fill border-2 border-[#111110] px-4 py-2 text-sm font-extrabold">
            Fake Amount ₹50
          </button>
          <button type="button" onClick={() => loadSample("fake-ui")} className="btn-fill border-2 border-[#111110] px-4 py-2 text-sm font-extrabold">
            Fake UI
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={onSubmit}
        disabled={loading}
        className="btn-fill w-full bg-[#111110] px-4 py-4 text-lg font-extrabold text-[#f4f1ea] disabled:opacity-60"
      >
        {loading ? "जांच हो रही है…" : <>Screenshot Check Karo <span className="arrow">→</span></>}
      </button>

      {loading && (
        <ol className="space-y-1.5 border-2 border-[#111110] bg-white/60 px-4 py-3 text-sm font-semibold" aria-live="polite">
          {STEPS.map((s, i) => (
            <li key={s} className={i < step ? "opacity-50" : i === step ? "step-active" : "opacity-30"}>
              {i < step ? "✓" : "●"} {s}
            </li>
          ))}
        </ol>
      )}

      {error && (
        <div role="alert" className="border-2 border-red-600 bg-red-50 px-4 py-3 text-sm font-medium text-red-900">
          {error}
        </div>
      )}

      {result && ui && (
        <section className="verdict-in border-2 border-[#111110] bg-white">
          <div className={`px-4 py-4 ${ui.banner}`}>
            <h2 className="display-font text-3xl font-black leading-tight">{ui.label}</h2>
          </div>
          <div className="px-4 py-4">
            <div className="flex items-baseline justify-between text-sm font-bold">
              <span>Risk Score</span>
              <span className="display-font text-3xl font-black">{result.riskScore}<span className="text-base opacity-50">/100</span></span>
            </div>
            <div className="mt-1 h-4 w-full border border-[#111110] bg-[#f4f1ea]" role="img" aria-label={`Risk score ${result.riskScore} out of 100`}>
              <div className={`risk-fill h-full ${ui.meter}`} style={{ width: `${Math.min(100, Math.max(0, result.riskScore))}%` }} />
            </div>
            <ul className="mt-4 space-y-1.5 text-sm font-medium">
              {result.reasons.map((r, i) => (
                <li key={r.code} className="stagger-in" style={{ animationDelay: `${i * 0.08}s` }}>— {r.hi}</li>
              ))}
              {result.extracted.ui_anomalies.map((a, i) => (
                <li key={a} className="stagger-in" style={{ animationDelay: `${(result.reasons.length + i) * 0.08}s` }}>
                  — Anomaly: {a}
                </li>
              ))}
            </ul>
            <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-[#111110] pt-3 text-sm">
              <div>राशि: <strong>₹{result.extracted.amount}</strong></div>
              <div>UTR: <strong>{result.extracted.utrMasked}</strong></div>
              <div>Receiver: {result.extracted.receiver || "—"}</div>
              <div>समय: {result.extracted.timestamp || "—"}</div>
            </dl>
            {result.ledgerAdded && (
              <p className="mt-3 text-sm font-bold">Hisaab ledger में जोड़ दिया गया।</p>
            )}
            {result.verdict === "red" && (
              <div className="mt-4 flex flex-col gap-2">
                <p className="text-sm font-bold">सामान न दें। Bank app में credit जांचें।</p>
                <button
                  type="button"
                  onClick={downloadEvidence}
                  className="bg-red-700 px-4 py-2.5 font-bold text-white"
                >
                  Evidence Packet Download करें
                </button>
                <button
                  type="button"
                  onClick={copyDraft}
                  className="border-2 border-red-700 bg-white px-4 py-2.5 font-bold text-red-700"
                >
                  {copied ? "Copy हो गया" : "1930 Complaint Draft Copy करें"}
                </button>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
