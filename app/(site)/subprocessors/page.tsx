import type { Metadata } from "next";
import Link from "next/link";
import { LegalContact } from "@/components/legal/legal-contact";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";
import { SubprocessorTable } from "@/components/legal/subprocessor-table";

export const metadata: Metadata = {
  description:
    "The service providers Yed uses to host, process, and support customer data.",
  title: "Sub-processors | Yed",
};

const sections: LegalSection[] = [
  {
    body: [
      <p key="a">
        Yed uses the providers below to host the service, run background work,
        process customer content, and deliver connected features. Optional
        providers apply only when the matching feature is enabled or the
        customer connects that channel.
      </p>,
      <p key="b">
        This page is part of our{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/privacy"
        >
          Privacy Policy
        </Link>{" "}
        and{" "}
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
    body: [<SubprocessorTable key="a" />],
    id: "list",
    title: "Current sub-processors",
  },
  {
    body: [
      <p key="a">
        We will update this page before a new sub-processor starts processing
        customer personal data, or as soon as practicable after an urgent
        replacement needed to keep the service secure or available. Customers
        with a signed DPA may object as described in that addendum.
      </p>,
    ],
    id: "updates",
    title: "Advance notice of updates",
  },
  {
    body: [<LegalContact key="a" topic="sub-processor questions" />],
    id: "contact",
    title: "Contact",
  },
];

export default function Page() {
  return (
    <LegalPage
      currentHref="/subprocessors"
      intro={
        <p>
          These providers help Yed host, process, and support the service. We
          list what each one does and where it processes data.
        </p>
      }
      sections={sections}
      title="Sub-processors"
    />
  );
}
