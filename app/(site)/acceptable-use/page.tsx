import type { Metadata } from "next";
import Link from "next/link";
import { LegalContact } from "@/components/legal/legal-contact";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  description: "The rules for using Yed lawfully and safely.",
  title: "Acceptable Use Policy | Yed",
};

const sections: LegalSection[] = [
  {
    body: [
      <p key="a">
        This Acceptable Use Policy applies to everyone who uses Yed. It is part
        of the{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/terms"
        >
          Terms of Service
        </Link>
        . You are responsible for activity under your account and for the
        instructions you give Yed.
      </p>,
    ],
    id: "scope",
    title: "Scope",
  },
  {
    body: [
      <p key="a">You must not use Yed to:</p>,
      <ul className="list-disc space-y-1 pl-5" key="b">
        <li>
          send unsolicited bulk email, SMS, or messages, place robocalls, or
          otherwise violate the TCPA, A2P 10DLC rules, CAN-SPAM, or similar
          messaging laws;
        </li>
        <li>
          record, transcribe, or monitor a meeting or call where the law
          requires consent and you have not obtained it, including in two-party
          or all-party consent jurisdictions;
        </li>
        <li>
          harass, threaten, defraud, or impersonate any person or organization;
        </li>
        <li>
          harvest credentials, bypass authentication, or gain unauthorized
          access to systems, accounts, or data;
        </li>
        <li>
          create, store, or distribute illegal content, including child sexual
          abuse material, or content that exploits or endangers a minor;
        </li>
        <li>
          abuse third-party APIs, evade rate limits, scrape in violation of a
          provider's terms, or interfere with Yed or another customer's use of
          the service;
        </li>
        <li>
          distribute malware, probe or attack systems, or attempt to extract
          model weights, secrets, or another customer's data;
        </li>
        <li>
          avoid usage limits or billing, or resell the service without
          permission.
        </li>
      </ul>,
    ],
    id: "prohibited",
    title: "Prohibited uses",
  },
  {
    body: [
      <p key="a">
        You must have the rights and permissions needed for the data, accounts,
        phone numbers, and meetings you connect. You must supervise AI actions
        taken on those accounts, including payments, deletions, calls, and
        meeting joins.
      </p>,
    ],
    id: "customer-duties",
    title: "Customer duties",
  },
  {
    body: [
      <p key="a">
        We may investigate suspected violations. We may remove content, block
        features, suspend an account, or terminate access. We may report
        unlawful activity to the authorities where the law requires it or where
        we reasonably believe there is a risk of harm. Serious or repeated
        violations can lead to immediate suspension.
      </p>,
    ],
    id: "enforcement",
    title: "Enforcement",
  },
  {
    body: [<LegalContact key="a" topic="acceptable-use reports" />],
    id: "contact",
    title: "Contact",
  },
];

export default function Page() {
  return (
    <LegalPage
      currentHref="/acceptable-use"
      intro={
        <p>
          Use Yed for lawful business work. Do not use it to spam, record people
          without required consent, or break into systems.
        </p>
      }
      sections={sections}
      title="Acceptable Use Policy"
    />
  );
}
