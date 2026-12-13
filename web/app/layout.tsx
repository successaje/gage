import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "@/styles/globals.css";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { InlineScript } from "@/components/layout/inline-script";
import { themeScript } from "@/lib/theme-script";
import { Providers } from "./providers";

const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Gage: stake on your code", template: "%s · Gage" },
  description:
    "Gage lets a Gno developer back a claim about their code with GNOT. Anyone who finds an input that breaks the claim is paid automatically by the chain.",
  openGraph: { siteName: "Gage", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0d10" },
    { media: "(prefers-color-scheme: light)", color: "#f6f4f1" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <InlineScript html={themeScript} />
      </head>
      <body className="relative">
        <div className="backdrop" aria-hidden="true" />
        <div className="grain" aria-hidden="true" />
        <Providers>
          <Header />
          <main id="main" className="mx-auto min-h-[60dvh] max-w-6xl px-4 pb-8 pt-8 sm:px-6">
            {children}
          </main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
