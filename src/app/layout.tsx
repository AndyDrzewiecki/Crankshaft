import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Crankshaft",
  description:
    "Mobile game arcade — unique AI-powered playthroughs, $1 each.",
  manifest: "/manifest.json",
  themeColor: "#F97316",
  viewport: {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return (
    <html lang="en">
      <body className="min-h-screen bg-zinc-950 text-white antialiased">
        {children}
      </body>
    </html>
  );
}
