import {
  CalendarClockIcon,
  ListChecksIcon,
  MessagesSquareIcon,
  NotebookPenIcon,
} from "lucide-react";

const capabilities = [
  { icon: NotebookPenIcon, label: "Remembers the business" },
  { icon: ListChecksIcon, label: "Plans the next step" },
  { icon: MessagesSquareIcon, label: "Research and follow-ups" },
  { icon: CalendarClockIcon, label: "Chat, calls, meetings" },
];

const threads = [
  "Follow up the stalled deal",
  "Hiring plan for the quarter",
  "Notes from Monday's meeting",
];

const prompts = [
  "Draft the follow-up",
  "Turn the goal into a plan",
  "What is overdue?",
  "Summarise the meeting",
];

export function FeaturePreview() {
  return (
    <section
      aria-labelledby="preview-title"
      className="landing-preview-section"
      id="product"
    >
      <div className="landing-preview-intro">
        <p className="landing-eyebrow">The workspace</p>
        <h2 className="landing-preview-title" id="preview-title">
          From the first ask to the next clear step.
        </h2>
      </div>
      <div className="landing-visual-wrap">
        <div className="landing-visual-badges">
          {capabilities.map(({ icon: Icon, label }) => (
            <span className="landing-feature-badge" key={label}>
              <Icon
                aria-hidden="true"
                className="shrink-0"
                size={14}
                strokeWidth={1.75}
              />
              {label}
            </span>
          ))}
        </div>
        <figure className="landing-product-frame">
          <div aria-hidden="true" className="landing-product-bar">
            <span />
            <span />
            <span />
            <p>kolu.app</p>
          </div>
          <div aria-hidden="true" className="landing-mock">
            <aside className="landing-mock-side">
              <p className="landing-mock-new">New chat</p>
              <p className="landing-mock-label">History</p>
              <ul>
                {threads.map((thread) => (
                  <li key={thread}>{thread}</li>
                ))}
              </ul>
            </aside>
            <div className="landing-mock-main">
              <div className="landing-mock-copy">
                <p>Today</p>
                <h3>What should we take on next?</h3>
                <p>A decision, a plan, or the work that is slipping.</p>
              </div>
              <ul className="landing-mock-prompts">
                {prompts.map((prompt) => (
                  <li key={prompt}>{prompt}</li>
                ))}
              </ul>
              <div className="landing-mock-composer">
                <span>Ask Kolu about the business</span>
                <span aria-hidden="true" className="landing-mock-send" />
              </div>
            </div>
          </div>
          <figcaption className="sr-only">
            A Kolu workspace with business conversations, a prompt, and the next
            step in front of you.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
