import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque/standard.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "./globals.css";
import { BRAND } from "@/shared/brand";

export const metadata: Metadata = {
  title: `${BRAND.products.directory.name}: perp DEX fees, funding and points`,
  description: BRAND.products.directory.blurb,
};
export const viewport: Viewport = { themeColor: "#eef1f5", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
