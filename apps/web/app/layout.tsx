import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "Veil — proof-settled prediction privacy",
  description:
    "Seal a World Cup prediction locally, settle against TxLINE on Solana, and reveal only a winning ticket.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
