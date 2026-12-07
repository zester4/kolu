import { ArrowUpRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { FaqSection } from "./faq-section";
import { FeaturePreview } from "./feature-preview";

const audiences = [
  {
    detail: "The company stays in one head, not a pile of tabs.",
    title: "Founders",
  },
  {
    detail: "Context that is still there after the meeting ends.",
    title: "Companies",
  },
  {
    detail: "A plan, a follow-up, and a clear next step.",
    title: "Managers",
  },
  {
    detail: "A second pair of hands that does not forget.",
    title: "Solo operators",
  },
];

export function KoluLandingPage() {
  return (
    <main className="kolu-landing" id="top">
      <header className="landing-header">
        <div className="landing-container landing-header-bar">
          <Link aria-label="Kolu home" className="landing-brand" href="/">
            <Image
              alt=""
              height={28}
              src="/kolu-logo.png"
              unoptimized
              width={28}
            />
            <span>Kolu</span>
          </Link>
          <nav aria-label="Main navigation" className="landing-nav">
            <Link className="landing-nav-link" data-nav="who" href="#who">
              Who
            </Link>
            <Link
              className="landing-nav-link"
              data-nav="product"
              href="#product"
            >
              Product
            </Link>
            <Link className="landing-nav-link" href="#faq">
              FAQ
            </Link>
            <Link className="landing-nav-link" href="/login">
              Sign in
            </Link>
            <Link className="landing-nav-cta" href="/register">
              Start
              <ArrowUpRightIcon aria-hidden="true" size={13} strokeWidth={2} />
            </Link>
          </nav>
        </div>
      </header>

      <div className="landing-container">
        <section aria-labelledby="landing-title" className="landing-hero">
          <p className="landing-eyebrow">For the people who run the business</p>
          <h1 className="landing-title" id="landing-title">
            <span>Meet your</span>
            <span className="landing-title-second">
              <Image
                alt=""
                aria-hidden="true"
                className="landing-title-mark"
                height={64}
                src="/kolu-logo.png"
                unoptimized
                width={64}
              />
              business teammate.
            </span>
          </h1>
          <p className="landing-lede">
            Kolu stays with the company. It remembers what matters, turns a goal
            into the next step, and keeps the work moving — while you approve
            anything that matters.
          </p>
          <div className="landing-actions">
            <Link className="landing-primary-action" href="/register">
              Create account
              <ArrowUpRightIcon aria-hidden="true" size={14} strokeWidth={2} />
            </Link>
            <Link className="landing-secondary-action" href="/login">
              Sign in
            </Link>
          </div>
          <p className="landing-note">
            Already with Kolu? <Link href="/chat">Open the workspace</Link>
          </p>
        </section>

        <section
          aria-label="Who Kolu is for"
          className="landing-audiences"
          id="who"
        >
          {audiences.map((audience) => (
            <article className="landing-audience" key={audience.title}>
              <h2>{audience.title}</h2>
              <p>{audience.detail}</p>
            </article>
          ))}
        </section>

        <FeaturePreview />
        <FaqSection />

        <footer className="landing-footer">
          <div className="landing-footer-main">
            <Link aria-label="Kolu home" className="landing-brand" href="/">
              <Image
                alt=""
                height={26}
                src="/kolu-logo.png"
                unoptimized
                width={26}
              />
              <span>Kolu</span>
            </Link>
            <p className="landing-footer-tagline">
              One teammate for founders, managers, companies, and solo
              operators.
            </p>
            <nav aria-label="Footer" className="landing-footer-nav">
              <Link href="/register">Create account</Link>
              <Link href="/chat">Workspace</Link>
              <Link href="/login">Sign in</Link>
            </nav>
          </div>
          <div className="landing-footer-meta">
            <span>© 2026 Kolu</span>
            <Link href="#top">Back to top</Link>
          </div>
        </footer>
      </div>

      <div aria-hidden="true" className="landing-wordmark">
        KOLU
      </div>
    </main>
  );
}
