import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import Sidebar from "@/components/Sidebar";

export const metadata: Metadata = {
  title: "Trading AI Assistant — Only_Korean's Personal Trading Coach",
  description: "Personal ICT/SMC trading journal, risk engine, analytics, and AI coaching assistant.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#0b0f17] text-slate-100 antialiased">
        <Sidebar />
        <main className="min-h-screen md:pl-64">
          <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-8">{children}</div>
        </main>
      </body>
    </html>
  );
}
