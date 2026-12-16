import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { SITE } from "@/site";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.name, template: `%s | ${SITE.name}` },
  applicationName: SITE.name,
};

export const viewport: Viewport = { themeColor: "#fbf5f2", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO" className={figtree.variable}>
      <body>{children}</body>
    </html>
  );
}
