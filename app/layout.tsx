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
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-stone-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
