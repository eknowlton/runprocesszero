/**
 * Central site domain & contact configuration for Process Zero (proc0).
 * Update DEFAULT_SITE_DOMAIN (or set NEXT_PUBLIC_SITE_DOMAIN) when switching
 * to runprocesszero.com in the future.
 */
const DEFAULT_SITE_DOMAIN = "runprocesszero.01a.in";

export const SITE_DOMAIN = (
  process.env.NEXT_PUBLIC_SITE_DOMAIN ||
  process.env.SITE_DOMAIN ||
  DEFAULT_SITE_DOMAIN
)
  .trim()
  .replace(/^https?:\/\//, "")
  .replace(/\/+$/, "");

export const SITE_URL = `https://${SITE_DOMAIN}`;
export const CONTACT_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL || `hello@${SITE_DOMAIN}`;
export const NOREPLY_FROM_EMAIL = `Process Zero <noreply@${SITE_DOMAIN}>`;
