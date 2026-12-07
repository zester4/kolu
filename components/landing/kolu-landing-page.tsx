import { ArrowUpRightIcon, CheckIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CapabilitiesSection } from "./capabilities-section";
import { FaqSection } from "./faq-section";
import { FeaturePreview } from "./feature-preview";
import { LandingNav } from "./landing-nav";

export function KoluLandingPage() {
  return (
    <main className="kolu-landing bg-background text-foreground" id="top">
      <LandingNav />
      <div className="landing-container">
        <section
          aria-labelledby="landing-title"
          className="landing-hero landing-hero-plain"
        >
          <h1 className="landing-title text-balance" id="landing-title">
            <span>Your business</span>
            <span className="landing-title-second">teammate.</span>
          </h1>
          <p className="landing-lede">
            Researches, calls, and meetings until the work is done.
          </p>
          <div className="landing-hero-paths">
            <Link href="/register">For founders</Link>
            <span aria-hidden="true" />
            <Link href="/pricing">For teams</Link>
          </div>
        </section>

        <FeaturePreview />
        <CapabilitiesSection />

        <section
          aria-labelledby="mission-title"
          className="landing-mission-section"
        >
          <div className="landing-mission-copy">
            <p className="landing-eyebrow font-mono">Work with a destination</p>
            <h2 className="text-balance" id="mission-title">
              Give Kolu the outcome. Keep your hands on the bigger picture.
            </h2>
            <p>
              A mission can stay active for hours or days—working through steps,
              keeping context close, and continuing until the goal is reached.
            </p>
            <Link className="landing-text-link" href="/register">
              Put a goal in motion{" "}
              <ArrowUpRightIcon aria-hidden="true" size={15} />
            </Link>
          </div>
          <div className="landing-mission-board">
            <div className="landing-mission-board-head">
              <span className="font-mono">MISSION LOG</span>
              <span className="landing-mission-running">
                <i /> In progress
              </span>
            </div>
            <h3>Build a qualified lead list</h3>
            <p>Researching businesses that match your criteria</p>
            <div aria-hidden="true" className="landing-mission-track">
              <span />
            </div>
            <ol>
              <li className="is-complete">
                <span>
                  <CheckIcon size={12} />
                </span>{" "}
                Define the target profile
              </li>
              <li className="is-complete">
                <span>
                  <CheckIcon size={12} />
                </span>{" "}
                Search for promising leads
              </li>
              <li className="is-current">
                <span>03</span> Enrich useful details
              </li>
              <li>
                <span>04</span> Prepare the next action
              </li>
            </ol>
          </div>
        </section>

        <section
          aria-labelledby="landing-pricing-title"
          className="landing-pricing-callout"
        >
          <div>
            <p className="landing-eyebrow font-mono">
              Make it work for your business
            </p>
            <h2 className="text-balance" id="landing-pricing-title">
              Start with the right amount of help.
            </h2>
          </div>
          <Link className="landing-primary-action" href="/pricing">
            See plans from $59 / month{" "}
            <ArrowUpRightIcon aria-hidden="true" size={15} />
          </Link>
        </section>

        <FaqSection />

        <footer className="landing-footer">
          <div className="landing-footer-main">
            <Link aria-label="Kolu home" className="landing-brand" href="/">
              <Image alt="" height={32} src="/kolu-logo.png" width={32} />
              <span>Kolu</span>
            </Link>
            <p className="landing-footer-tagline">
              Your business teammate—ready to help work move forward.
            </p>
            <nav aria-label="Footer navigation" className="landing-footer-nav">
              <Link href="#capabilities">Capabilities</Link>
              <Link href="/pricing">Pricing</Link>
              <Link href="#faq">FAQ</Link>
              <Link href="/login">Sign in</Link>
            </nav>
          </div>
          <div className="landing-footer-meta font-mono">
            <span>© 2026 Kolu</span>
            <Link href="#top">Back to top</Link>
          </div>
        </footer>
      </div>
    </main>
  );
}
