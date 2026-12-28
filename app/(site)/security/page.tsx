import type { Metadata } from "next";
import Link from "next/link";
import { LegalContact } from "@/components/legal/legal-contact";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";
import { legalConfig } from "@/lib/legal/config";

export const metadata: Metadata = {
  description: "How Yed protects customer data and the service.",
  title: "Security | Yed",
};

const sections: LegalSection[] = [
  {
    body: [
      <p key="a">
        This page describes the security practices Yed uses today. It is an
        overview for customers and reviewers. It is not a certification, and it
        does not replace the{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/privacy"
        >
          Privacy Policy
        </Link>{" "}
        or the{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/dpa"
        >
          Data Processing Addendum
        </Link>
        .
      </p>,
    ],
    id: "overview",
    title: "Overview",
  },
  {
    body: [
      <p key="a">
        Traffic between browsers, Yed, and our providers uses TLS 1.2 or higher.
        Production databases and file storage use encryption at rest provided by
        Neon, Vercel Blob, and the other hosting providers named on the{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/subprocessors"
        >
          Sub-processors
        </Link>{" "}
        page.
      </p>,
    ],
    id: "encryption",
    title: "Encryption in transit and at rest",
  },
  {
    body: [
      <p key="a">
        Provider credentials stay on the server. They are not sent to the model
        or the browser. Twilio subaccount tokens are encrypted with AES-256-GCM
        before they are stored, using a dedicated encryption key. Passwords are
        stored only as hashes.
      </p>,
    ],
    id: "credentials",
    title: "Credential handling",
  },
  {
    body: [
      <p key="a">
        Incoming webhooks from QStash, Recall.ai, Polar, Twilio, and connected
        channels are verified with the provider's signature before Yed acts on
        them. Unsigned or invalid requests are rejected.
      </p>,
    ],
    id: "webhooks",
    title: "Signed webhook verification",
  },
  {
    body: [
      <p key="a">
        The agent computer runs in isolated Daytona sandboxes. Each workspace
        uses its own files and runtime. Sandboxes are separated from the main
        application and from other customers.
      </p>,
    ],
    id: "sandboxes",
    title: "Isolated sandboxes",
  },
  {
    body: [
      <p key="a">
        Payments, deletions, phone calls, and meeting joins wait for
        human-in-the-loop approval according to the owner's approval mode. A
        prompt-injection guard checks untrusted text before high-risk actions
        run. The Customer remains responsible for supervising actions on
        connected accounts.
      </p>,
    ],
    id: "approvals",
    title: "Approval gates and prompt-injection guard",
  },
  {
    body: [
      <p key="a">
        Yed does not use customer data, including Google Workspace data, to
        train generalized AI or machine-learning models. Model providers receive
        content for inference through the Vercel AI Gateway.
      </p>,
    ],
    id: "ai-training",
    title: "No AI training on customer data",
  },
  {
    body: [
      <p key="a">
        Access to production systems is limited to people who need it. We review
        access when roles change. Logs are used to operate and secure the
        service.
      </p>,
    ],
    id: "access",
    title: "Access control",
  },
  {
    body: [
      <p key="a">
        If you believe you have found a vulnerability, email{" "}
        <a
          className="underline underline-offset-4 hover:text-foreground"
          href={`mailto:${legalConfig.securityEmail}`}
        >
          {legalConfig.securityEmail}
        </a>{" "}
        with a description, the affected URL or component, and steps to
        reproduce. Please give us a reasonable time to investigate before public
        disclosure. Do not access other customers' data, disrupt the service, or
        run automated scans that degrade the service.
      </p>,
    ],
    id: "disclosure",
    title: "Responsible vulnerability disclosure",
  },
  {
    body: [<LegalContact key="a" topic="security questions" />],
    id: "contact",
    title: "Contact",
  },
];

export default function Page() {
  return (
    <LegalPage
      currentHref="/security"
      intro={
        <p>
          Yed encrypts data in transit, verifies signed webhooks, isolates
          computer work, and keeps a human approval gate on high-risk actions.
        </p>
      }
      sections={sections}
      title="Security"
    />
  );
}
