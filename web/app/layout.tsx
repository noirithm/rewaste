import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Public_Sans } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";

const display = Big_Shoulders({ variable: "--font-bigsh", subsets: ["latin"] });
const body = Public_Sans({ variable: "--font-pubsans", subsets: ["latin"] });

export const metadata: Metadata = {
  applicationName: "ReWaste",
  appleWebApp: { capable: true, title: "ReWaste", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  title: "ReWaste",
  description: "Photograph your waste. See what each item is, how to dispose of it, and who can reuse it.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#eef1ed",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-dvh antialiased">
        <Nav />
        <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4 md:pb-16 md:pt-6">{children}</div>
      </body>
    </html>
  );
}
