import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { product } from "@config";
import { Brand } from "@/client/brand";
import { SiteMenu } from "@/client/site-menu";
// Made on request, because the public address is only known when the server runs.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? `http://127.0.0.1:${product.port}`),
  openGraph: { siteName: product.name, type: "website", images: [{ url: "/share.png", width: 1200, height: 630, alt: "Nailhole. A wall with a hole marked, and the deposit statement beside it." }] },
  twitter: { card: "summary_large_image" },
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="site-top"><Link href="/" aria-label="Nailhole home"><Brand /></Link><SiteMenu /></header>
      <main id="main" className="site">{children}</main>
      <footer className="site-end"><nav aria-label="More"><Link href="/method">How we work it out</Link><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav><p>Nailhole helps you prepare a statement. It isn&apos;t a law firm, and nothing here is legal advice. You decide every charge.</p></footer>
    </>
  );
}
