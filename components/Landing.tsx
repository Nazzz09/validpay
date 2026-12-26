"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { WALL_PHOTOS, HERO_PHOTOS, photoUrl } from "@/lib/photos";

/* ---------- scroll reveal ---------- */
function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal, .photo-mask");
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add("is-visible")),
      { threshold: 0.15 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

/* ---------- count-up ---------- */
function CountUp({ end, decimals = 0, prefix = "", suffix = "" }: { end: number; decimals?: number; prefix?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [val, setVal] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const io = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / 1600);
        setVal(end * (1 - Math.pow(1 - p, 3)));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [end]);
  return (
    <span ref={ref}>
      {prefix}
      {val.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
      {suffix}
    </span>
  );
}

/* ---------- marquee strip ---------- */
function Marquee({ items, dark = true }: { items: string[]; dark?: boolean }) {
  const row = [...items, ...items, ...items, ...items];
  return (
    <div className={`overflow-hidden py-3 ${dark ? "bg-[#111110] text-[#f4f1ea]" : "bg-[#ff7a1a] text-[#111110]"}`} aria-hidden="true">
      <div className="marquee-track">
        {[0, 1].map((half) => (
          <div key={half} className="flex shrink-0">
            {row.map((t, i) => (
              <span key={`${half}-${i}`} className="display-font whitespace-nowrap px-4 text-xl font-black uppercase sm:text-2xl">
                {t} <span className="text-[#ff7a1a]">✕</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- 100-tile transaction wall ---------- */
const AMOUNTS = [120, 250, 499, 500, 750, 999, 1250, 2000, 349, 80, 1500, 640];
const VERDICTS = [
  { label: "● सत्यापित", cls: "bg-green-600" },
  { label: "● सत्यापित", cls: "bg-green-600" },
  { label: "● सत्यापित", cls: "bg-green-600" },
  { label: "● जांचें", cls: "bg-amber-500" },
  { label: "● उच्च जोखिम", cls: "bg-red-600" },
];
const SHOPS = ["Kirana Store", "Mobile Shop", "Tea Stall", "Medical Store", "General Store", "Electronics", "Bakery", "Stationery"];

function Tile({ i }: { i: number }) {
  const photo = WALL_PHOTOS[i % WALL_PHOTOS.length];
  const verdict = VERDICTS[i % VERDICTS.length];
  const amount = AMOUNTS[(i * 7) % AMOUNTS.length];
  const shop = SHOPS[(i * 3) % SHOPS.length];
  const crop = ["object-center", "object-top", "object-bottom", "object-left", "object-right"][i % 5];
  return (
    <figure className="relative h-36 w-52 shrink-0 overflow-hidden bg-[#111110] sm:h-44 sm:w-64">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photoUrl(photo.id, 500)}
        alt={photo.alt}
        loading="lazy"
        className={`h-full w-full object-cover opacity-90 ${crop}`}
        style={{ filter: i % 4 === 0 ? "saturate(1.25)" : i % 4 === 2 ? "contrast(1.12)" : undefined }}
      />
      <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/80 to-transparent p-2 pt-6 text-white">
        <span className="text-[11px] font-semibold leading-tight">
          ₹{amount.toLocaleString("en-IN")}
          <span className="block font-normal opacity-80">{shop} · #{String(i + 1).padStart(3, "0")}</span>
        </span>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${verdict.cls}`}>{verdict.label}</span>
      </figcaption>
    </figure>
  );
}

function PhotoWall() {
  const rows = [0, 1, 2, 3];
  return (
    <div className="marquee-pause space-y-2 overflow-hidden" aria-label="100 transactions happening — illustrative photo wall">
      {rows.map((r) => {
        const tiles = Array.from({ length: 25 }, (_, k) => r * 25 + k);
        return (
          <div key={r} className="overflow-hidden">
            <div className={`marquee-track slow gap-2 pr-2 ${r % 2 ? "reverse" : ""}`} style={{ animationDuration: `${70 + r * 12}s` }}>
              {[0, 1].map((half) => (
                <div key={half} className="flex shrink-0 gap-2" aria-hidden={half === 1}>
                  {tiles.map((i) => <Tile key={`${half}-${i}`} i={i} />)}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}


/* ---------- hero photo slideshow: 10 photos, one by one ---------- */
const VERDICT_CHIP = {
  green: { label: "● सत्यापित", cls: "bg-green-600" },
  yellow: { label: "● जांचें", cls: "bg-amber-500" },
  red: { label: "● उच्च जोखिम", cls: "bg-red-600" },
} as const;

function HeroSlideshow() {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % HERO_PHOTOS.length), 4000);
    return () => clearInterval(t);
  }, [paused]);
  const photo = HERO_PHOTOS[idx];
  const chip = VERDICT_CHIP[photo.verdict];
  return (
    <figure
      className="relative aspect-[4/5] w-full overflow-hidden bg-[#111110] sm:aspect-[3/4] lg:aspect-auto lg:h-full lg:min-h-[560px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onClick={() => setIdx((i) => (i + 1) % HERO_PHOTOS.length)}
      aria-label="Indian shop transaction photos, cycling one by one. Tap for next photo."
    >
      {HERO_PHOTOS.map((ph, i) => (
        <div key={ph.id} className={`hero-photo absolute inset-0 ${i === idx ? "is-active" : ""}`} aria-hidden={i !== idx}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photoUrl(ph.id, 1000)} alt={ph.alt} loading={i === 0 ? "eager" : "lazy"} className="h-full w-full object-cover" />
        </div>
      ))}
      <div className="absolute inset-x-0 top-0 flex items-start justify-between p-4 text-white">
        <span className="bg-[#111110]/80 px-3 py-1 text-xs font-bold uppercase tracking-widest">(Live Counter)</span>
        <span className="display-font bg-[#ff7a1a] px-3 py-1 text-lg font-black text-[#111110]">
          {String(idx + 1).padStart(2, "0")}/{String(HERO_PHOTOS.length).padStart(2, "0")}
        </span>
      </div>
      <figcaption key={photo.id} className="caption-in absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pt-14 text-white">
        <div className="flex items-end justify-between gap-3">
          <span>
            <span className="display-font block text-4xl font-black leading-none">₹{photo.amount.toLocaleString("en-IN")}</span>
            <span className="mt-1 block text-sm font-semibold opacity-90">{photo.shop}</span>
          </span>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${chip.cls}`}>{chip.label}</span>
        </div>
        <div className="mt-3 h-1 w-full bg-white/30">
          {!paused && <div key={idx} className="progress-fill h-full bg-[#ff7a1a]" />}
        </div>
      </figcaption>
    </figure>
  );
}

/* ---------- large scroll photo card: mask reveal + parallax ---------- */
function ScrollPhoto({ photoIndex, label, title, desc, flip = false }: { photoIndex: number; label: string; title: string; desc: string; flip?: boolean }) {
  const photo = WALL_PHOTOS[photoIndex % WALL_PHOTOS.length];
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const p = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
        el.style.setProperty("--py", `${Math.max(-46, Math.min(46, p * -64))}px`);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div className={`grid items-center gap-6 sm:grid-cols-2 sm:gap-10 ${flip ? "sm:[direction:rtl]" : ""}`}>
      <div ref={ref} className="photo-mask relative aspect-[4/3] overflow-hidden bg-[#111110] [direction:ltr]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photoUrl(photo.id, 1100)} alt={photo.alt} loading="lazy" className="parallax-img h-full w-full object-cover" />
        <span className="absolute left-4 top-4 bg-[#f4f1ea] px-3 py-1 text-xs font-bold uppercase tracking-widest text-[#111110]">{label}</span>
      </div>
      <div className="[direction:ltr]">
        <h3 className="reveal display-font text-4xl font-black uppercase leading-[1.02] sm:text-5xl">{title}</h3>
        <p className="reveal mt-3 max-w-md font-medium">{desc}</p>
      </div>
    </div>
  );
}

/* ---------- landing ---------- */
export default function Landing() {
  useReveal();
  const heroLines = ["PAYMENT", "VALID HAI,", "YA SIRF PHOTO HAI?"];
  return (
    <div className="bg-[#f4f1ea] text-[#111110]">
      {/* header */}
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4 sm:px-8">
        <span className="display-font text-2xl font-black uppercase">ValidPay<sup className="text-sm">®</sup></span>
        <span className="hidden text-sm font-bold uppercase tracking-widest md:inline">(CODE &amp; CO.)</span>
        <nav className="flex items-center gap-3 text-sm font-semibold sm:gap-6">
          <a href="#problem" className="hidden hover:text-[#ff7a1a] sm:inline">(Problem)</a>
          <a href="#how" className="hidden hover:text-[#ff7a1a] sm:inline">(How it works)</a>
          <a href="#demo" className="hidden hover:text-[#ff7a1a] sm:inline">(Demo)</a>
          <Link href="/login" className="btn-fill border-2 border-[#111110] px-4 py-1.5 font-bold">
            Login <span className="arrow">→</span>
          </Link>
        </nav>
      </header>

      {/* hero */}
      <section className="grid gap-8 px-4 pb-10 pt-4 sm:px-8 sm:pt-10 lg:grid-cols-[1.35fr_1fr] lg:items-stretch">
        <div>
        <p className="mb-4 text-sm font-semibold uppercase tracking-widest">(CODE &amp; CO. — AI Fraud-Prevention Agent™ For Small Indian Retailers)</p>
        <h1 className="display-font font-black uppercase leading-[0.92]">
          {heroLines.map((line, i) => (
            <span key={line} className="mask-line text-[15vw] sm:text-[11vw] lg:text-[9.5rem]">
              <span style={{ animationDelay: `${i * 0.15}s` }}>
                {i === 2 ? <>YA SIRF <span className="text-[#ff7a1a]">PHOTO</span> HAI?</> : line}
              </span>
            </span>
          ))}
        </h1>
        <div className="mt-8 flex flex-wrap items-center gap-6">
          <Link href="/check" className="btn-fill bg-[#111110] px-8 py-4 text-lg font-extrabold text-[#f4f1ea]">
            Screenshot Check Karo <span className="arrow">→</span>
          </Link>
          <p className="max-w-md text-base font-medium">
            Kirana, mobile aur tea-stall shops ke liye — fake UPI &ldquo;Payment Successful&rdquo;
            screenshot ko seconds mein pakdo, samaan dene se pehle.
          </p>
        </div>
        </div>
        <HeroSlideshow />
      </section>

      <Marquee items={["Fake Screenshot", "Duplicate UTR", "Edited UI", "Wrong Amount", "Spelling Glitch"]} />

      {/* 100 transactions wall */}
      <section className="py-14">
        <div className="reveal px-4 sm:px-8">
          <p className="text-sm font-semibold uppercase tracking-widest">(Live Counter — Har Second)</p>
          <h2 className="display-font mt-2 text-5xl font-black uppercase leading-none sm:text-7xl">
            100 Transactions.<br />Har Ek Check Hota Hai.
          </h2>
          <p className="mt-3 max-w-xl font-medium">
            Har counter par, har payment par — ValidPay amount, UTR, spelling aur duplicate
            check karke Hindi verdict deta hai. Neeche ki wall illustrative hai.
          </p>
        </div>
        <div className="reveal mt-8">
          <PhotoWall />
        </div>
        <p className="px-4 pt-3 text-xs opacity-60 sm:px-8">
          Photos: Pexels photographers (Pexels License) — full credits in repo CREDITS.md. Tile amounts/verdicts illustrative hain.
        </p>
      </section>

      {/* problem */}
      <section id="problem" className="border-t-2 border-[#111110] px-4 py-14 sm:px-8">
        <p className="reveal text-sm font-semibold uppercase tracking-widest">(01 — The Problem)</p>
        <h2 className="reveal display-font mt-3 max-w-5xl text-4xl font-black uppercase leading-[1.02] sm:text-6xl">
          Customer screenshot dikhata hai. Samaan leke chala jata hai. Paisa aata hi nahi.
        </h2>
        <div className="mt-12 grid gap-10 sm:grid-cols-3">
          {[
            { node: <CountUp end={76000} prefix="₹" />, label: "Bengaluru mobile shop — 2 phones, ek fake screenshot (Feb 2026)" },
            { node: <CountUp end={16000} prefix="₹" />, label: "Kerala jewellery showroom — fake UPI success screen (Sep 2026)" },
            { node: <><CountUp end={19.45} decimals={2} /> lakh</>, label: "Overall UPI fraud cases, ₹1,701 crore lost (Apr–Nov 2026)" },
          ].map((s, i) => (
            <div key={i} className="reveal border-t border-[#111110] pt-4">
              <div className="display-font text-5xl font-black sm:text-6xl">{s.node}</div>
              <p className="mt-2 font-medium">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

            {/* scroll photos — one by one */}
      <section className="space-y-16 border-t-2 border-[#111110] px-4 py-14 sm:px-8">
        <p className="reveal text-sm font-semibold uppercase tracking-widest">(Har Counter — Har Din)</p>
        <ScrollPhoto photoIndex={2} label="(Kirana)" title="Counter busy hai. Screenshot fake hai." desc="Bheed mein shopkeeper bank app kholne ka time nahi nikaal pata — fraudster isi ka fayda uthata hai. ValidPay ek photo se verdict deta hai." />
        <ScrollPhoto photoIndex={0} label="(QR Scan)" title="Photo ek. Check chaar." desc="Amount match, UTR format, duplicate UTR aur edited-UI spelling — chaaron check ek saath, seconds mein." flip />
        <ScrollPhoto photoIndex={1} label="(Chai Stall)" title="₹40 ki chai ho ya ₹76,000 ka phone." desc="Chhoti dukaan, bada nuksaan — har payment par wahi suraksha, Hindi mein, bina extra staff ke." />
      </section>

      <Marquee dark={false} items={["Amount Match", "UTR Check", "Duplicate Detection", "Hindi Verdict", "Hisaab Ledger"]} />

      {/* how it works */}
      <section id="how" className="px-4 py-14 sm:px-8">
        <p className="reveal text-sm font-semibold uppercase tracking-widest">(02 — How It Works)</p>
        <div className="mt-8">
          {[
            ["01", "Amount Daalo", "Shopkeeper expected amount type karta hai — jaise ₹500."],
            ["02", "Screenshot Upload Karo", "Customer ke payment screen ki photo — ek button, bas."],
            ["03", "AI Check Karta Hai", "Gemini Vision amount, receiver, time, UTR padhta hai; system duplicate UTR, spelling aur edited-UI anomalies pakadta hai."],
            ["04", "Hindi Verdict, Seconds Mein", "Green सत्यापित → hisaab ledger. Red उच्च जोखिम → evidence packet + 1930 complaint draft."],
          ].map(([num, title, desc]) => (
            <div key={num} className="how-row reveal flex flex-col gap-1 border-t border-[#111110] py-6 sm:flex-row sm:items-baseline sm:gap-8">
              <span className="how-num display-font text-2xl font-black">{num}</span>
              <h3 className="display-font text-3xl font-black uppercase sm:w-1/3 sm:text-4xl">{title}</h3>
              <p className="max-w-xl font-medium">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* verdict */}
      <section className="border-t-2 border-[#111110] px-4 py-14 sm:px-8">
        <p className="reveal text-sm font-semibold uppercase tracking-widest">(03 — Verdict System)</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {[
            { cls: "bg-green-600 text-white", dot: "●", title: "सत्यापित", sub: "Verified — koi risk signal nahi. Hisaab ledger mein auto-entry." },
            { cls: "bg-amber-400 text-[#111110]", dot: "●", title: "बैंक ऐप में जांचें", sub: "Check Bank App — kuch gadbad hai, pehle bank app mein credit dekho." },
            { cls: "bg-red-600 text-white", dot: "●", title: "उच्च जोखिम", sub: "High Fake Risk — samaan mat do. Evidence packet + 1930 draft ready." },
          ].map((v) => (
            <div key={v.title} className={`verdict-block reveal p-6 ${v.cls}`}>
              <div className="text-3xl">{v.dot}</div>
              <h3 className="display-font mt-6 text-4xl font-black">{v.title}</h3>
              <p className="mt-2 font-medium">{v.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* counter agent */}
      <section className="border-t-2 border-[#111110] px-4 py-14 sm:px-8">
        <p className="reveal text-sm font-semibold uppercase tracking-widest">(Counter Agent — CODE &amp; CO.)</p>
        <h2 className="reveal display-font mt-3 max-w-5xl text-4xl font-black uppercase leading-[1.02] sm:text-6xl">
          Sirf screenshot nahi. Poora counter sambhalta hai.
        </h2>
        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          {[
            { href: "/udhaar", title: "Udhaar Khata", desc: "Bahi-khata phone me — baaki kitna, kitna purana, ek-tap WhatsApp reminder." },
            { href: "/closing", title: "Daily Closing", desc: "Raat ko UPI + cash + udhaar tally. Farak turant dikhta hai, summary share ready." },
            { href: "/stock", title: "Expiry Alert", desc: "Expiry paas ya stock kam — alert pehle, nuksaan kabhi nahi." },
          ].map((f) => (
            <Link key={f.href} href={f.href} className="verdict-block reveal border-2 border-[#111110] bg-white/60 p-6">
              <h3 className="display-font text-3xl font-black uppercase">{f.title}</h3>
              <p className="mt-2 font-medium">{f.desc}</p>
              <span className="mt-4 inline-block font-extrabold">Kholo <span className="arrow">→</span></span>
            </Link>
          ))}
        </div>
      </section>

      {/* demo */}
      <section id="demo" className="border-t-2 border-[#111110] px-4 py-14 sm:px-8">
        <p className="reveal text-sm font-semibold uppercase tracking-widest">(04 — Live Demo)</p>
        <h2 className="reveal display-font mt-3 text-5xl font-black uppercase leading-none sm:text-7xl">
          Judge Demo —<br />15 Seconds.
        </h2>
        <p className="reveal mt-4 max-w-xl font-medium">
          Login karke ek-tap sample screenshots try karo — genuine, fake amount, fake UI.
          Koi file dhundhne ki zaroorat nahi.
        </p>
        <div className="reveal mt-8 flex flex-wrap gap-3">
          {["Genuine Sample ₹500", "Fake Amount Sample", "Fake UI Sample"].map((label) => (
            <Link key={label} href="/check" className="btn-fill border-2 border-[#111110] px-6 py-3 font-extrabold">
              {label} <span className="arrow">→</span>
            </Link>
          ))}
        </div>
      </section>

      {/* footer */}
      <footer className="border-t-2 border-[#111110] px-4 pb-8 pt-10 sm:px-8">
        <div className="display-font text-[18vw] font-black uppercase leading-none lg:text-[13rem]">
          ValidPay<sup className="text-[4vw] lg:text-5xl">®</sup>
        </div>
        <div className="mt-6 flex flex-wrap justify-between gap-4 border-t border-[#111110] pt-4 text-sm font-medium">
          <span>CODE &amp; CO.® — Craftathon Team</span>
          <span>© 2026 ValidPay™</span>
        </div>
        <p className="mt-4 text-sm font-bold uppercase tracking-widest">(Built by CODE &amp; CO. — Craftathon)</p>
        <p className="mt-3 text-sm opacity-70">
          Screenshot akela bank credit साबित नहीं करता — Yellow/Red पर हमेशा bank app में जांचें।
        </p>
      </footer>
    </div>
  );
}
