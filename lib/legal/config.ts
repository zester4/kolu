// Single source of truth for the public legal pages. Update this file when the
// registered company name, postal address, contact email, or governing law is
// ready. See docs/legal-pages.md.

function firstNonEmpty(
  primary: string | undefined,
  secondary: string | undefined,
  fallback: string
): string {
  const first = primary?.trim();
  if (first) {
    return first;
  }
  const second = secondary?.trim();
  if (second) {
    return second;
  }
  return fallback;
}

export const LEGAL_PRODUCT_NAME = "Yed";

// Placeholder until the registered legal entity is confirmed. Override with
// LEGAL_ENTITY_NAME once the company is registered.
export const LEGAL_ENTITY_NAME = firstNonEmpty(
  process.env.LEGAL_ENTITY_NAME,
  undefined,
  "Yed"
);

export const LEGAL_EFFECTIVE_DATE = "December 28, 2026";
export const LEGAL_LAST_UPDATED = "December 28, 2026";

// Public contact for privacy, legal, and security mail. Prefer
// LEGAL_CONTACT_EMAIL, then PLATFORM_OWNER_EMAIL, then this documented
// placeholder until a domain mailbox is published.
export const LEGAL_CONTACT_EMAIL_PLACEHOLDER = "legal@yed.example";

export const LEGAL_CONTACT_EMAIL = firstNonEmpty(
  process.env.LEGAL_CONTACT_EMAIL,
  process.env.PLATFORM_OWNER_EMAIL,
  LEGAL_CONTACT_EMAIL_PLACEHOLDER
);

// Placeholder until a registered postal address is published. Override with
// LEGAL_POSTAL_ADDRESS.
export const LEGAL_POSTAL_ADDRESS = firstNonEmpty(
  process.env.LEGAL_POSTAL_ADDRESS,
  undefined,
  "Postal address available on request at the contact email above, until a registered address is published."
);

// Placeholder until the company is registered and a jurisdiction is chosen.
// Override with LEGAL_GOVERNING_LAW.
export const LEGAL_GOVERNING_LAW = firstNonEmpty(
  process.env.LEGAL_GOVERNING_LAW,
  undefined,
  "the place where Yed is operated"
);

export const LEGAL_SECURITY_EMAIL = LEGAL_CONTACT_EMAIL;

export const legalConfig = {
  contactEmail: LEGAL_CONTACT_EMAIL,
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  entityName: LEGAL_ENTITY_NAME,
  governingLaw: LEGAL_GOVERNING_LAW,
  lastUpdated: LEGAL_LAST_UPDATED,
  postalAddress: LEGAL_POSTAL_ADDRESS,
  productName: LEGAL_PRODUCT_NAME,
  securityEmail: LEGAL_SECURITY_EMAIL,
} as const;
