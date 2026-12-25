import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  other: { google: "notranslate" },
  title: "ValidPay® — Payment valid hai, ya sirf photo hai?",
  description:
    "AI fraud-prevention agent for small Indian retailers against fake UPI payment screenshots.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#111110" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi" translate="no" className="notranslate">
      <body className="min-h-screen bg-[#f4f1ea] text-[#111110]">{children}</body>
    </html>
  );
}
