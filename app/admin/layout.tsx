import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "../globals.css";

// The admin area is its own root layout: English only, no locale prefix, and
// nothing from the public site's chrome. It guards nothing itself — the
// pages behind the sign-in are in the (panel) group, whose layout does.
const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Medistan admin" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">{children}</body>
    </html>
  );
}
