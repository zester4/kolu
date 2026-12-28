import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { LEGAL_PAGES } from "@/lib/legal/pages";

const PAGE_FILES: Record<(typeof LEGAL_PAGES)[number]["href"], string> = {
  "/acceptable-use": "app/(site)/acceptable-use/page.tsx",
  "/dpa": "app/(site)/dpa/page.tsx",
  "/privacy": "app/(site)/privacy/page.tsx",
  "/security": "app/(site)/security/page.tsx",
  "/subprocessors": "app/(site)/subprocessors/page.tsx",
  "/terms": "app/(site)/terms/page.tsx",
};

describe("legal page sources", () => {
  it("renders each legal route through the shared shell", () => {
    for (const page of LEGAL_PAGES) {
      const source = readFileSync(PAGE_FILES[page.href], "utf8");
      assert.match(source, /<LegalPage/);
      assert.match(source, new RegExp(`currentHref="${page.href}"`));
      assert.match(source, /export const metadata/);
    }
  });

  it("keeps the Google Limited Use and analytics disclosures on the privacy page", () => {
    const source = readFileSync(PAGE_FILES["/privacy"], "utf8");
    assert.match(source, /Google API Services User Data Policy/);
    assert.match(source, /Limited Use requirements/);
    assert.match(source, /never used to develop, improve, or train/);
    assert.match(source, /Vercel Analytics/);
    assert.match(source, /@vercel\/analytics/);
  });

  it("keeps the refund, recording-consent, and approval clauses on the terms page", () => {
    const source = readFileSync(PAGE_FILES["/terms"], "utf8");
    assert.match(source, /14 days of the initial purchase/);
    assert.match(source, /two-party and all-party consent/);
    assert.match(source, /payments, deletions, phone calls, and meeting joins/);
  });
});
