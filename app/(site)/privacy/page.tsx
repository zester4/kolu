import type { Metadata } from "next";
import Link from "next/link";
import { LegalContact } from "@/components/legal/legal-contact";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";
import { legalConfig } from "@/lib/legal/config";

export const metadata: Metadata = {
  description: "How Yed collects, uses, shares and protects your information.",
  title: "Privacy Policy | Yed",
};

const sections: LegalSection[] = [
  {
    body: [
      <p key="a">
        {legalConfig.entityName} ("Yed", "we", "us") operates the Yed website
        and app. This Privacy Policy explains what personal information we
        handle, why we handle it, and the choices you have. It applies to
        visitors, account holders, workspace members, and people whose
        information appears in a customer's workspace because the customer
        connected an app, placed a call, or joined a meeting.
      </p>,
      <p key="b">
        For customer workspace content, the customer is usually the controller
        and Yed is the processor. Our{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/dpa"
        >
          Data Processing Addendum
        </Link>{" "}
        covers that relationship. Our current{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/subprocessors"
        >
          sub-processor list
        </Link>{" "}
        names the providers that help us run the service.
      </p>,
    ],
    id: "who-we-are",
    title: "Who we are",
  },
  {
    body: [
      <ul className="list-disc space-y-1 pl-5" key="a">
        <li>
          <strong>Account details:</strong> name, email address, password
          (stored only as a hash), time zone, workspace role, and the business
          details you enter.
        </li>
        <li>
          <strong>Chat and workspace content:</strong> chats, messages, files,
          knowledge, memory, tasks, plans, workbook data, and the working hours
          and proactive settings you choose.
        </li>
        <li>
          <strong>Connected app data:</strong> information Yed reads or writes
          in apps you connect through Composio, including Google, Microsoft,
          Slack, and other catalog apps, plus calendar events if you connect
          Google Calendar or Microsoft Outlook for meeting scheduling.
        </li>
        <li>
          <strong>Channels:</strong> messages and attachments you send to Yed
          over Slack, Telegram, WhatsApp, or iMessage.
        </li>
        <li>
          <strong>Meetings:</strong> meeting audio, video, transcripts, chat,
          participant events, and screenshare frames when you ask Yed to join a
          meeting through Recall.ai. Transcription uses Deepgram.
        </li>
        <li>
          <strong>Calls:</strong> call audio, transcripts, recordings, phone
          numbers, and related telephony metadata when you use Twilio voice
          calling. Speech recognition and synthesis use Deepgram.
        </li>
        <li>
          <strong>Billing metadata:</strong> plan, subscription status, usage
          meters, invoices, and Polar customer identifiers. Polar handles
          payment card details. Yed does not store full card numbers.
        </li>
        <li>
          <strong>Technical data:</strong> sign-in sessions, device and browser
          details, IP address, error logs, and product analytics described
          below.
        </li>
      </ul>,
    ],
    id: "what-we-collect",
    title: "What we collect",
  },
  {
    body: [
      <ul className="list-disc space-y-1 pl-5" key="a">
        <li>
          to provide Yed, including chat, connected apps, channels, calls,
          meetings, the agent computer, and catalog lookups;
        </li>
        <li>
          to run proactive check-ins, daily digests, timers, recipes, and
          missions if you turn them on;
        </li>
        <li>to meter usage, bill plans, and send invoices through Polar;</li>
        <li>to secure accounts, prevent abuse, and fix problems;</li>
        <li>to answer support questions and send service messages.</li>
      </ul>,
      <p key="b">
        We use customer information, including conversations, files, connected
        app data, call and meeting content, and Google user data, only to
        provide, secure, and support Yed. We do not use that information to
        develop, improve, or train generalized AI or machine-learning models.
      </p>,
    ],
    id: "how-we-use",
    title: "How we use information",
  },
  {
    body: [
      <p key="a">
        Yed's use and transfer of information received from Google APIs adheres
        to the{" "}
        <a
          className="underline underline-offset-4 hover:text-foreground"
          href="https://developers.google.com/terms/api-services-user-data-policy"
          rel="noopener noreferrer"
          target="_blank"
        >
          Google API Services User Data Policy
        </a>
        , including the Limited Use requirements.
      </p>,
      <p key="b">
        When you connect Google Calendar, Yed requests read-only access to
        calendar events and your Google account email so it can see upcoming
        meetings and, if you turn auto-join on, schedule a meeting bot. We use
        that Google user data only to provide those user-facing meeting
        features, to keep the connection working, and to meet security or legal
        obligations.
      </p>,
      <p key="c">
        Google Workspace data is never used to develop, improve, or train
        generalized AI or machine-learning models. We do not sell Google user
        data, use it for advertising, or allow humans to read it except with
        your consent, for security, to comply with law, or as otherwise
        permitted by the Limited Use requirements.
      </p>,
    ],
    id: "google-api",
    title: "Google API Services User Data Policy",
  },
  {
    body: [
      <p key="a">
        We share information with service providers that help us run Yed, and
        only as far as they need it. The current list, including purpose, data
        processed, and location, is on the{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/subprocessors"
        >
          Sub-processors
        </Link>{" "}
        page. Those providers include hosting, databases, caches, model
        inference, connected-app execution, meetings, speech, telephony,
        billing, email, sandboxes, optional catalogs, and optional messaging
        channels.
      </p>,
      <p key="b">
        Model providers receive content through the Vercel AI Gateway for
        inference. We do not permit them to train on customer data.
      </p>,
      <p key="c">
        We may also disclose information if the law requires it, to protect
        rights and safety, or in a sale or merger of the business, with notice
        where the law requires it.
      </p>,
    ],
    id: "sharing",
    title: "Who we share it with",
  },
  {
    body: [
      <p key="a">
        While your account is open, we keep its data so Yed can work for you.
        You can delete information from within Yed at any time, including by
        downloading a copy or closing the account from profile settings.
      </p>,
      <p key="b">
        When you close your account, we stop using it for the service and purge
        the account data within 30 days of the request. We may keep a narrow set
        of records for longer where the law requires it, such as invoices, tax
        records, and billing records, or where we need a record to resolve a
        dispute or enforce our terms.
      </p>,
    ],
    id: "retention",
    title: "Retention and deletion",
  },
  {
    body: [
      <p key="a">
        Depending on where you live, including under the GDPR, UK GDPR, and
        CCPA, you may have the right to access, correct, delete, or receive a
        copy of your personal information, to object to or restrict certain
        processing, and to opt out of sale or sharing. Yed does not sell
        personal information and does not share it for cross-context behavioral
        advertising.
      </p>,
      <ul className="list-disc space-y-1 pl-5" key="b">
        <li>
          <strong>Download a copy:</strong> from profile settings, under "Your
          data".
        </li>
        <li>
          <strong>Close your account:</strong> from profile settings, under
          "Delete account".
        </li>
        <li>
          <strong>Access, correct, delete, port, or object:</strong> email{" "}
          {legalConfig.contactEmail}. We will respond within the period the
          applicable law requires.
        </li>
      </ul>,
      <p key="c">
        If Yed processes personal information on a customer's behalf, we will
        help that customer respond to the request. See the{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/dpa"
        >
          Data Processing Addendum
        </Link>
        .
      </p>,
    ],
    id: "your-rights",
    title: "Your rights",
  },
  {
    body: [
      <p key="a">
        Data is encrypted in transit with TLS 1.2 or higher. Production
        databases and object storage use encryption at rest provided by our
        hosting providers. Twilio subaccount tokens are encrypted with
        AES-256-GCM before they are stored. Access to production systems is
        limited to people who need it. More detail is on the{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/security"
        >
          Security
        </Link>{" "}
        page. No system is perfectly secure, so we cannot promise absolute
        security.
      </p>,
    ],
    id: "security",
    title: "Security",
  },
  {
    body: [
      <p key="a">
        Our providers may process information outside your country, including in
        the United States. Where the law requires it, we rely on appropriate
        safeguards, including Standard Contractual Clauses. See the{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/dpa"
        >
          Data Processing Addendum
        </Link>
        .
      </p>,
    ],
    id: "transfers",
    title: "Where information is processed",
  },
  {
    body: [
      <p key="a">
        Yed sets session cookies needed to keep you signed in and to protect the
        sign-in flow. The public site also loads Vercel Analytics
        (`@vercel/analytics`) so we can understand aggregate traffic and page
        performance. Vercel Analytics is not used for advertising, and we do not
        use advertising trackers.
      </p>,
    ],
    id: "cookies",
    title: "Cookies and analytics",
  },
  {
    body: [
      <p key="a">
        Yed is for adults. Do not create an account if you are under the age of
        majority where you live.
      </p>,
    ],
    id: "children",
    title: "Children",
  },
  {
    body: [
      <p key="a">
        We may update this policy. If the change is material, we will tell you
        before it applies. The effective date and last updated date appear at
        the top of this page.
      </p>,
    ],
    id: "changes",
    title: "Changes to this policy",
  },
  {
    body: [<LegalContact key="a" topic="privacy questions or requests" />],
    id: "contact",
    title: "Contact",
  },
];

export default function Page() {
  return (
    <LegalPage
      currentHref="/privacy"
      intro={
        <p>
          We collect what Yed needs to work for you, we do not train AI models
          on customer data, and we tell you who helps us run the service.
        </p>
      }
      sections={sections}
      title="Privacy Policy"
    />
  );
}
