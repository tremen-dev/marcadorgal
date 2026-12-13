import { MOMENT_SCRIPT } from "@/design/moment-script";

// SPEC-115 CA-5 (ADR-045 §5): inline and synchronous in <head>, so <html>
// has its data-momento before the first paint. No src, async, defer or
// module: the parser runs it where it stands.
export function MomentScript() {
  // biome-ignore lint/security/noDangerouslySetInnerHtml: a constant of the repo, never user input.
  return <script dangerouslySetInnerHTML={{ __html: MOMENT_SCRIPT }} />;
}
