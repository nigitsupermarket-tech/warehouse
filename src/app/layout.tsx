import type { Metadata } from "next";
import "./globals.css";
import Shell from "@/components/Shell";
import { Toaster } from "@/components/ui";

export const metadata: Metadata = { title: "NigitTriple Warehouse", description: "Warehouse, purchasing and stock control", manifest: "/manifest.webmanifest", icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }, { url: "/favicon.ico", sizes: "48x48" }], apple: "/apple-touch-icon.png" }, robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body><Shell>{children}</Shell><Toaster /></body>
    </html>
  );
}
