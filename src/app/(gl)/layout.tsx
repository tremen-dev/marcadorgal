import type { ReactNode } from "react";
import { SiteAnalytics } from "@/analytics/SiteAnalytics";
import { Footer } from "@/components/layout/Footer";
import { HiddenLeaguesScript } from "@/components/layout/HiddenLeaguesScript";
import { MomentScript } from "@/components/layout/MomentScript";
import "../globals.css";
import { siteMetadata, siteViewport } from "../metadata";

export const metadata = siteMetadata("gl");
export const viewport = siteViewport;

export default function GlLayout({ children }: { children: ReactNode }) {
  return (
    // SPEC-115 CA-5: without JS the page wears noite; the inline script
    // changes the attributes before the first paint, hence the warning off.
    <html lang="gl" data-momento="noite" suppressHydrationWarning>
      <head>
        <MomentScript />
        <HiddenLeaguesScript />
      </head>
      <body>
        {children}
        <Footer locale="gl" />
        <SiteAnalytics />
      </body>
    </html>
  );
}
