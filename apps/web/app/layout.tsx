import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "Veil — private prediction pools settled by TxLINE",
  description:
    "Fan groups seal match picks so nobody can copy the crowd. TxLINE proves the score, Solana settles the pool, and losing picks can remain sealed.",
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
