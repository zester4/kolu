import type { Metadata } from "next";
import Link from "next/link";
import { LegalContact } from "@/components/legal/legal-contact";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";
import { legalConfig } from "@/lib/legal/config";

export const metadata: Metadata = {
  description: "The terms that apply when you use Yed.",
  title: "Terms of Service | Yed",
};

const sections: LegalSection[] = [
  {
    body: [
      <p key="a">
        By creating an account or using Yed, you agree to these Terms, our{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/privacy"
        >
          Privacy Policy
        </Link>
        , and our{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/acceptable-use"
        >
          Acceptable Use Policy
        </Link>
        . If you use Yed for a business, you confirm you can bind that business
        to these Terms. "Customer" means the person or business that holds the
        account.
      </p>,
    ],
    id: "agreement",
    title: "Agreement",
  },
  {
    body: [
      <p key="a">
        Yed is a business teammate. It can research, follow up, join
        conversations, place calls, join meetings, use a browser, run work on an
        agent computer, and act inside the apps you connect. Features depend on
        your plan and on the connections you choose.
      </p>,
    ],
    id: "service",
    title: "The service",
  },
  {
    body: [
      <p key="a">
        You must be old enough to enter a contract where you live. Give accurate
        information when you sign up, keep your sign-in details private, and
        tell us if you think your account is being used without permission. You
        are responsible for activity under your account.
      </p>,
      <p key="b">
        The workspace owner controls billing, connected apps, and team access.
        Members act inside the owner's workspace. The owner is responsible for
        the workspace, including actions taken by members and by Yed on the
        owner's instructions.
      </p>,
    ],
    id: "accounts",
    title: "Eligibility, accounts, and workspace ownership",
  },
  {
    body: [
      <p key="a">
        When you connect an app, calendar, or channel, you authorize Yed to read
        and act in it on your behalf, within the permissions you grant. You are
        responsible for the instructions you give and for supervising what Yed
        does with them.
      </p>,
      <p key="b">
        Yed uses AI. Outputs can be inaccurate, incomplete, or unsuitable for
        your purpose. Review anything important before you rely on it,
        especially messages to customers, payments, legal or financial matters,
        and anything that cannot be undone.
      </p>,
      <p key="c">
        Yed provides human-in-the-loop approval gates for critical actions,
        including payments, deletions, phone calls, and meeting joins. Approval
        modes and product settings can change when those gates wait for a
        person. The Customer remains responsible for reviewing and supervising
        actions taken on connected accounts, including actions that run after
        approval or under an approval mode the Customer selected.
      </p>,
    ],
    id: "ai-autonomy",
    title: "AI autonomy, approvals, and accuracy",
  },
  {
    body: [
      <p key="a">
        If you use Recall.ai meeting bots, Twilio voice calls, or outbound
        messaging, you are solely responsible for complying with applicable
        recording-consent laws, including two-party and all-party consent
        jurisdictions, and with telecom and messaging laws, including the TCPA,
        A2P 10DLC, CAN-SPAM, and the GDPR.
      </p>,
      <p key="b">
        You must give any notice and obtain any consent the law requires before
        Yed records, transcribes, or joins a call or meeting, or sends a message
        or places a call. Yed does not determine whether a recording or outreach
        is lawful in your situation.
      </p>,
    ],
    id: "recording-consent",
    title: "Call and meeting recording, and telecom consent",
  },
  {
    body: [
      <p key="a">
        You must follow the{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/acceptable-use"
        >
          Acceptable Use Policy
        </Link>
        . We may suspend or end access if you break these Terms or that policy.
      </p>,
    ],
    id: "acceptable-use",
    title: "Acceptable use",
  },
  {
    body: [
      <p key="a">
        There is no free trial. You need an active paid plan to use Yed. Plans
        are billed monthly in advance through Polar, our merchant of record,
        which handles payment, invoices, and taxes. Billing starts the day you
        subscribe and renews on the same day each month unless you cancel.
      </p>,
      <p key="b">
        Each plan includes chat credits and allowances for calls, browser time,
        meetings, catalog lookups, and related usage, as listed on the pricing
        page. Usage above an allowance is billed through Polar meters, including
        call minutes, meeting minutes, browser time, catalog overage, and extra
        phone numbers. Third-party tool and catalog metering is part of usage
        billing. If we later offer usage or top-up credits, those credits are
        billed as described at purchase.
      </p>,
      <p key="c">
        You can cancel at any time in billing settings or the Polar customer
        portal. Cancellation takes effect at the end of the current billing
        period. You keep access until that period ends.
      </p>,
    ],
    id: "plans-and-billing",
    title: "Billing, subscriptions, and usage credits",
  },
  {
    body: [
      <p key="a">
        You can cancel anytime before renewal. Unused subscriptions are eligible
        for a refund within 14 days of the initial purchase. After that window,
        subscription fees already charged are non-refundable except where the
        law requires otherwise.
      </p>,
      <p key="b">
        Consumed usage and top-up credits are non-refundable, except for a
        verified billing error or where the law requires a refund. To request a
        refund, contact us with the account email and the Polar invoice details.
      </p>,
    ],
    id: "refunds",
    title: "Refund policy",
  },
  {
    body: [
      <p key="a">
        Yed, including its software, design, and brand, belongs to{" "}
        {legalConfig.entityName} and its licensors. You keep the rights to the
        content you give Yed. You grant us a limited license to process that
        content only to provide, secure, and support the service.
      </p>,
      <p key="b">
        As between you and Yed, you own Customer data. We do not use Customer
        data to train generalized AI models. See the Privacy Policy.
      </p>,
    ],
    id: "ownership",
    title: "Intellectual property and Customer data",
  },
  {
    body: [
      <p key="a">
        Yed relies on third-party services, including app connectors, messaging
        providers, telephony, meeting providers, AI model providers, and payment
        processing. We are not responsible for their availability or for changes
        they make. The current list is on the{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/subprocessors"
        >
          Sub-processors
        </Link>{" "}
        page.
      </p>,
    ],
    id: "third-parties",
    title: "Third-party services",
  },
  {
    body: [
      <p key="a">
        We work to keep Yed available, but we do not promise it will be
        uninterrupted or error-free. We may change or add features. If we make a
        material change that affects you, we will tell you before it applies.
      </p>,
    ],
    id: "changes",
    title: "Availability and changes",
  },
  {
    body: [
      <p key="a">
        You can close your account at any time from profile settings. We may
        suspend or end access if you break these Terms or the Acceptable Use
        Policy. When an account is closed, its data is handled as described in
        the Privacy Policy.
      </p>,
    ],
    id: "termination",
    title: "Termination",
  },
  {
    body: [
      <p key="a">
        Yed is provided as is, to the extent the law allows. We disclaim implied
        warranties of merchantability, fitness for a particular purpose, and
        non-infringement to the extent the law allows.
      </p>,
      <p key="b">
        To the extent the law allows, Yed is not liable for indirect,
        incidental, special, consequential, or punitive losses, or for lost
        profits, data, or goodwill. Our total liability is limited to the fees
        you paid in the 12 months before the claim.
      </p>,
    ],
    id: "liability",
    title: "Disclaimers and limitation of liability",
  },
  {
    body: [
      <p key="a">
        You agree to indemnify and hold harmless {legalConfig.entityName} from
        claims, losses, and costs arising out of your misuse of Yed, your
        Customer data, your connected accounts, your recording or outreach
        practices, or your breach of these Terms.
      </p>,
    ],
    id: "indemnity",
    title: "Indemnification",
  },
  {
    body: [
      <p key="a">
        These Terms are governed by the laws of {legalConfig.governingLaw},
        without regard to conflict-of-law rules. Disputes are resolved in the
        competent courts of that place, unless the law where you live requires
        otherwise.
      </p>,
    ],
    id: "law",
    title: "Governing law",
  },
  {
    body: [<LegalContact key="a" topic="questions about these Terms" />],
    id: "contact",
    title: "Contact",
  },
];

export default function Page() {
  return (
    <LegalPage
      currentHref="/terms"
      intro={
        <p>
          These terms explain how Yed works, how billing and refunds operate,
          and what we expect from you when you use the service.
        </p>
      }
      sections={sections}
      title="Terms of Service"
    />
  );
}
