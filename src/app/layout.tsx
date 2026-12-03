import type { Metadata } from "next";
import "./globals.css";
import "./share.css";
export const metadata: Metadata = { title: "SplitMate — One group. One ledger.", description: "A clear, shared expense ledger for your friend group." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
