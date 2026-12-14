import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Koshi Agri-Sync & E-Krishi Pass | नेपाल सरकार",
  description:
    "Sovereign Digital Agricultural Supply Chain & Municipal Revenue System for Koshi Province, Nepal",
  manifest: "/manifest.json",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#14532D",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-surface-canvas text-ink-primary antialiased">
        {children}
      </body>
    </html>
  );
}
