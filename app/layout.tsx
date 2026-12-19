import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Year-in-Review Analyst",
  description:
    "Analyze your year from journals, calendars, and expenses with evidence-backed insights, challenge mode, year-ahead planning, and privacy-filtered storytelling.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-stone-50 text-stone-900 font-sans selection:bg-amber-200 selection:text-stone-950">
        {children}
      </body>
    </html>
  );
}
