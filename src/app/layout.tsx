import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { product } from "@config";
import localFont from "next/font/local";
import "./globals.css";
// Loaded early, with a stand-in of the same width, so the page does not jump.
const face = localFont({ src: "../../node_modules/@fontsource-variable/familjen-grotesk/files/familjen-grotesk-latin-wght-normal.woff2", weight: "400 700", variable: "--face", adjustFontFallback: "Arial" });
export const metadata: Metadata = {
  title: { default: `${product.name}: security deposit statements with the photos to prove them`, template: `%s | ${product.name}` },
  description: "Compare move-in and move-out photos, decide what is damage and what is wear, and send an itemised deposit statement before your state's deadline.",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }] },
};
export const viewport: Viewport = { themeColor: "#f6b7c3" };
export default function Layout({ children }: { children: ReactNode }) { return <html lang="en" className={face.variable}><body>{children}</body></html>; }
