import { HIDDEN_LEAGUES_SCRIPT } from "@/lib/hidden-leagues-script";

// SPEC-116 CA-4: inline and synchronous in <head>, after MomentScript, so
// <html> has its data-hidden-competitions before the first paint. No src,
// async, defer or module: the parser runs it where it stands.
export function HiddenLeaguesScript() {
  // biome-ignore lint/security/noDangerouslySetInnerHtml: a constant of the repo, never user input.
  return <script dangerouslySetInnerHTML={{ __html: HIDDEN_LEAGUES_SCRIPT }} />;
}
