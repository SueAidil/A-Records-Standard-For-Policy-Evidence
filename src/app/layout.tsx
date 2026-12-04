import type { Metadata } from "next";
import { Suspense } from "react";

import { NavBar } from "@/components/NavBar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Policy Evidence Finder",
  description: "AI-ready records MVP: research demonstration, not an approved KPM system.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <Suspense fallback={<div className="h-12 border-b border-slate-200 bg-white" />}>
          <NavBar />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
