# Legal pages

Yed publishes six public legal pages. They share one config file, one layout,
and one footer. Logged-out visitors can open every page with no account and no
guest session. That includes Google OAuth reviewers, Polar reviewers, and
enterprise buyers.

| Route | Page |
| --- | --- |
| [`/terms`](../app/(site)/terms/page.tsx) | Terms of Service |
| [`/privacy`](../app/(site)/privacy/page.tsx) | Privacy Policy |
| [`/subprocessors`](../app/(site)/subprocessors/page.tsx) | Sub-processors |
| [`/acceptable-use`](../app/(site)/acceptable-use/page.tsx) | Acceptable Use Policy |
| [`/dpa`](../app/(site)/dpa/page.tsx) | Data Processing Addendum |
| [`/security`](../app/(site)/security/page.tsx) | Security overview |

Shared code:

- [`lib/legal/config.ts`](../lib/legal/config.ts) — product name, entity name, dates, contact email, postal address, governing law
- [`lib/legal/pages.ts`](../lib/legal/pages.ts) — the six routes and the public-route check used by [`proxy.ts`](../proxy.ts)
- [`lib/legal/subprocessors.ts`](../lib/legal/subprocessors.ts) — the sub-processor table
- [`components/legal/legal-page.tsx`](../components/legal/legal-page.tsx) — shared layout and pill navigation

The request gate lets these routes through before guest bootstrap. See
[`proxy.ts`](../proxy.ts) and `isPublicLegalRoute`.

## Plug in the remaining company details

Update [`lib/legal/config.ts`](../lib/legal/config.ts), or set the matching
environment variables, once the company details are final. One change updates
all six pages.

| Item | Config field | Environment override | Current placeholder |
| --- | --- | --- | --- |
| Registered entity name | `LEGAL_ENTITY_NAME` | `LEGAL_ENTITY_NAME` | `Yed` |
| Postal address | `LEGAL_POSTAL_ADDRESS` | `LEGAL_POSTAL_ADDRESS` | Available on request until a registered address is published |
| Governing law and courts | `LEGAL_GOVERNING_LAW` | `LEGAL_GOVERNING_LAW` | The place where Yed is operated |
| Public contact email | `LEGAL_CONTACT_EMAIL` | `LEGAL_CONTACT_EMAIL`, then `PLATFORM_OWNER_EMAIL` | `legal@yed.example` if neither env var is set |

`PLATFORM_OWNER_EMAIL` is the owner-dashboard address. Prefer a dedicated
mailbox such as `legal@<domain>` in `LEGAL_CONTACT_EMAIL` before launch.

Effective date and last updated date are both `December 28, 2026` until the
next material revision.

The Privacy Policy still describes closed accounts as purged within 30 days.
Live deletion stays off until `ACCOUNT_PURGE_ENABLED=true`. Confirm that flag
before treating the promise as live.

## Already decided

- Yed does not use customer information, including Google Workspace data, to
  train AI models. The Privacy Policy states the Google API Services User Data
  Policy Limited Use commitment.
- Users can delete their information at any time from within Yed.
- Closed accounts are described as purged within 30 days, with a narrow legal
  and billing-record exception. Confirm the real purge job still matches that
  statement.
- The Privacy Policy discloses session cookies and Vercel Analytics
  (`@vercel/analytics` in `app/layout.tsx`).
- The Terms include a 14-day refund window for unused initial subscriptions.
  Consumed usage and top-up credits stay non-refundable except for a verified
  billing error or where the law requires a refund.

## Tests

```bash
pnpm test:legal
pnpm test:auth
```

`lib/legal/public-routes.test.ts` checks that all six routes are public and
that guest bootstrap does not redirect them. Playwright coverage lives in
`tests/e2e/legal.test.ts`.
