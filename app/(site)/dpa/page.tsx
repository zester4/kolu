import type { Metadata } from "next";
import Link from "next/link";
import { LegalContact } from "@/components/legal/legal-contact";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";
import { legalConfig } from "@/lib/legal/config";

export const metadata: Metadata = {
  description:
    "The data processing terms that apply when Yed processes personal data for a customer.",
  title: "Data Processing Addendum | Yed",
};

const sections: LegalSection[] = [
  {
    body: [
      <p key="a">
        This Data Processing Addendum ("DPA") forms part of the{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/terms"
        >
          Terms of Service
        </Link>{" "}
        between the Customer and {legalConfig.entityName}. It applies when Yed
        processes personal data on the Customer's behalf under the GDPR or UK
        GDPR. If this DPA conflicts with the Terms on data-protection matters,
        this DPA controls.
      </p>,
    ],
    id: "scope",
    title: "Scope",
  },
  {
    body: [
      <p key="a">
        The Customer is the controller, or a processor acting for another
        controller. Yed is the processor. Each party will comply with the data
        protection laws that apply to its role.
      </p>,
    ],
    id: "roles",
    title: "Roles",
  },
  {
    body: [
      <p key="a">
        Yed processes personal data to provide the service described in the
        Terms: hosting the workspace, running the agent, connecting apps and
        channels, placing calls, joining meetings, metering usage, and
        supporting the Customer. Processing lasts for the term of the Customer's
        subscription and the deletion period in the Privacy Policy.
      </p>,
      <p key="b">
        Categories of data subjects may include the Customer's users, staff,
        customers, prospects, meeting participants, and callers. Categories of
        personal data may include account details, workspace content, connected
        app data, channel messages, call and meeting recordings and transcripts,
        and billing metadata. Payment card details are handled by Polar.
      </p>,
    ],
    id: "subject-matter",
    title: "Subject matter and duration",
  },
  {
    body: [
      <p key="a">
        Yed will process personal data only on documented instructions from the
        Customer, including the Terms, this DPA, the Customer's configuration,
        and the Customer's use of the product, unless the law requires
        otherwise. If the law requires other processing, Yed will tell the
        Customer unless the law prohibits that notice.
      </p>,
      <p key="b">
        Yed will tell the Customer if, in its opinion, an instruction infringes
        applicable data protection law.
      </p>,
    ],
    id: "instructions",
    title: "Processing instructions",
  },
  {
    body: [
      <p key="a">
        Yed will ensure that people authorized to process personal data are
        bound by confidentiality. Yed will not sell Customer personal data or
        use it to train generalized AI models.
      </p>,
    ],
    id: "confidentiality",
    title: "Confidentiality",
  },
  {
    body: [
      <p key="a">
        Yed will implement appropriate technical and organizational measures,
        including TLS 1.2 or higher in transit, encryption at rest from hosting
        providers, encrypted storage of Twilio subaccount tokens with
        AES-256-GCM, signed webhook verification, isolated Daytona sandboxes,
        approval gates for high-risk actions, and access limited to people who
        need it. More detail is on the{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/security"
        >
          Security
        </Link>{" "}
        page.
      </p>,
    ],
    id: "security",
    title: "Security measures",
  },
  {
    body: [
      <p key="a">
        The Customer gives general authorization for Yed to use the
        sub-processors listed at{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/subprocessors"
        >
          /subprocessors
        </Link>
        . Yed will impose data-protection obligations on each sub-processor that
        are no less protective than this DPA, and remains responsible for their
        performance.
      </p>,
      <p key="b">
        Yed will update that page before a new sub-processor starts processing
        Customer personal data. The Customer may object on reasonable
        data-protection grounds within 14 days of the update. If the parties
        cannot resolve the objection, the Customer may stop using the affected
        feature or terminate the affected service.
      </p>,
    ],
    id: "subprocessors",
    title: "Sub-processors",
  },
  {
    body: [
      <p key="a">
        Yed may transfer personal data outside the EEA, UK, or Switzerland to
        provide the service. Where required, Yed relies on an adequacy decision,
        Standard Contractual Clauses, or another lawful transfer mechanism. The
        UK Addendum applies to UK transfers where needed.
      </p>,
    ],
    id: "transfers",
    title: "International transfers",
  },
  {
    body: [
      <p key="a">
        Taking into account the nature of the processing, Yed will assist the
        Customer with data subject requests, data protection impact assessments,
        and prior consultation with a supervisory authority, so far as the
        Customer cannot reasonably fulfill those duties alone. If Yed receives a
        request directly, it will forward the request to the Customer unless the
        law requires Yed to respond.
      </p>,
    ],
    id: "data-subjects",
    title: "Data subject requests",
  },
  {
    body: [
      <p key="a">
        Yed will notify the Customer without undue delay, and in any event
        within 72 hours after becoming aware of a personal data breach affecting
        Customer personal data. The notice will describe the nature of the
        breach, the likely consequences, and the measures taken or proposed, so
        far as that information is available.
      </p>,
    ],
    id: "breach",
    title: "Personal data breach notification",
  },
  {
    body: [
      <p key="a">
        On termination, Yed will delete or return Customer personal data, at the
        Customer's choice, and delete existing copies, unless the law requires
        continued storage. Closed accounts are purged within 30 days, subject to
        the narrow legal and billing-record exception in the Privacy Policy. The
        Customer can export workspace data from profile settings before closure.
      </p>,
    ],
    id: "return",
    title: "Return and deletion",
  },
  {
    body: [
      <p key="a">
        Yed will make available information reasonably necessary to demonstrate
        compliance with this DPA and will allow audits, including inspections,
        conducted by the Customer or an independent auditor bound by
        confidentiality, no more than once a year unless a supervisory authority
        requires otherwise, on reasonable notice, and without disrupting the
        service or exposing another customer's data.
      </p>,
    ],
    id: "audits",
    title: "Audits",
  },
  {
    body: [<LegalContact key="a" topic="DPA questions" />],
    id: "contact",
    title: "Contact",
  },
];

export default function Page() {
  return (
    <LegalPage
      currentHref="/dpa"
      intro={
        <p>
          This addendum sets the GDPR and UK GDPR processing terms that apply
          when Yed handles personal data for a customer.
        </p>
      }
      sections={sections}
      title="Data Processing Addendum"
    />
  );
}
