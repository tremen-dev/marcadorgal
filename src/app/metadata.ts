import type { Metadata, Viewport } from "next";
import { ICON_FILES } from "@/design/icon";
import { COLORS } from "@/design/tokens";
import { type Locale, t } from "@/i18n";
import { SOCIAL_PROFILES } from "@/lib/social-profiles";

// SPEC-033 CA-6: the icons of every page (/, /es, /xornada/[fecha], demos),
// from the root layouts; pages set their title and inherit these.
const ICONS: Metadata["icons"] = {
  icon: [
    { url: `/${ICON_FILES.favicon.path}`, sizes: "16x16 32x32" },
    { url: `/${ICON_FILES.icon.path}`, sizes: "32x32", type: "image/png" },
  ],
  apple: [
    { url: `/${ICON_FILES.apple.path}`, sizes: "180x180", type: "image/png" },
  ],
};

export const siteViewport: Viewport = {
  themeColor: COLORS.bg.value,
};

export function siteMetadata(locale: Locale): Metadata {
  return {
    metadataBase: new URL("https://marcador.gal"),
    title: t(locale, "common.title"),
    description: t(locale, "common.description"),
    robots: { index: false, follow: false },
    icons: ICONS,
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: t(locale, "common.title"),
    },
    // SPEC-109 CA-8: inherited by every page that declares no twitter.
    twitter: { site: SOCIAL_PROFILES.x.handle },
  };
}
