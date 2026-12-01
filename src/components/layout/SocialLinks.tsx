import { type Locale, t } from "@/i18n";
import { SOCIAL_PROFILES } from "@/lib/social-profiles";
import styles from "./Footer.module.css";

// SPEC-109: marcador.gal's own accounts, in the footer's top row right before
// gl·es. Plain links with an inline monochrome glyph each (currentColor),
// named by aria-label; nothing of X or Instagram is loaded or embedded.
// A Server Component: no client JS (CA-6).

function XGlyph() {
  return (
    <svg
      className={styles.socialIcon}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="currentColor"
    >
      <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
    </svg>
  );
}

function InstagramGlyph() {
  return (
    <svg
      className={styles.socialIcon}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <rect x="2" y="2" width="20" height="20" rx="5.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="17.6" cy="6.4" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SocialLinks({ locale }: { locale: Locale }) {
  return (
    <div className={styles.social} data-testid="footer-social">
      <a
        href={SOCIAL_PROFILES.x.url}
        target="_blank"
        rel="me noopener"
        className={styles.socialLink}
        aria-label={t(locale, "footer.social.x")}
        data-testid="social-x"
      >
        <XGlyph />
      </a>
      <a
        href={SOCIAL_PROFILES.instagram.url}
        target="_blank"
        rel="me noopener"
        className={styles.socialLink}
        aria-label={t(locale, "footer.social.instagram")}
        data-testid="social-instagram"
      >
        <InstagramGlyph />
      </a>
    </div>
  );
}
