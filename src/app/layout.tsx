import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "BriefReady — Turn Unclear Client Messages Into Verified Project Briefs",
  description:
    "BriefReady by TwinTech helps freelancers and small dev teams transform messy client emails and chats into quote-verified, actionable project briefs. No quote, no confirmation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className="min-h-screen bg-[#f9f8fc] text-[#0f172a] font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
