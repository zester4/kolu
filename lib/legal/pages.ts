export const LEGAL_PAGES = [
  { href: "/terms", label: "Terms of Service" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/subprocessors", label: "Sub-processors" },
  { href: "/acceptable-use", label: "Acceptable Use" },
  { href: "/dpa", label: "Data Processing Addendum" },
  { href: "/security", label: "Security" },
] as const;

export type LegalPageHref = (typeof LEGAL_PAGES)[number]["href"];

const LEGAL_PAGE_HREFS = new Set<string>(LEGAL_PAGES.map((page) => page.href));

export function isPublicLegalRoute(routePath: string): boolean {
  return LEGAL_PAGE_HREFS.has(routePath);
}

const PUBLIC_STATIC_PREFIXES = [
  "/brand/",
  "/images/",
  "/landing/",
  "/product/",
] as const;

const PUBLIC_STATIC_FILES = new Set([
  "/manifest.webmanifest",
  "/offline.html",
  "/preview.png",
  "/sw.js",
  "/yed-logo.png",
]);

const PUBLIC_STATIC_EXT = /\.(?:gif|ico|jpe?g|png|svg|wav|webmanifest|webp)$/i;

// Public files in /public must load on legal pages with no session. Otherwise
// the logo and other assets redirect through guest bootstrap.
export function isPublicStaticAsset(routePath: string): boolean {
  if (PUBLIC_STATIC_FILES.has(routePath)) {
    return true;
  }
  if (PUBLIC_STATIC_PREFIXES.some((prefix) => routePath.startsWith(prefix))) {
    return true;
  }
  return PUBLIC_STATIC_EXT.test(routePath);
}
