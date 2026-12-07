import Link from "next/link";

const questions = [
  {
    answer:
      "Kolu is an AI teammate for a business. It helps you think, plan, remember, and move work forward, and it keeps the company's context instead of starting from zero each time.",
    question: "What is Kolu?",
  },
  {
    answer:
      "Founders, managers, companies, and solo operators. Anyone responsible for the work, not just for the chat.",
    question: "Who is it for?",
  },
  {
    answer:
      "Talk through a decision, break a goal into steps, keep documents close, and research a question. Calls, meetings, and a workbook sit next to the conversation, so the thread does not die when you leave the page.",
    question: "What can I do with it?",
  },
  {
    answer:
      "It can recommend the next move. It does not spend, send, or commit on your behalf. Anything that matters waits for you.",
    question: "Will it act without me?",
  },
  {
    answer:
      "Create an account and open a conversation. Sign in any time to pick it back up. There is no waitlist.",
    question: "How do I start?",
  },
];

export function FaqSection() {
  return (
    <section aria-labelledby="faq-title" className="landing-faq" id="faq">
      <div className="landing-faq-intro">
        <p className="landing-eyebrow">FAQ</p>
        <h2 className="landing-faq-title" id="faq-title">
          A few things
          <span> worth knowing.</span>
        </h2>
        <p className="landing-faq-contact">
          Ready when you are. <Link href="/register">Create an account</Link>
        </p>
      </div>
      <div className="landing-faq-list">
        {questions.map(({ question, answer }, index) => (
          <details
            className="landing-faq-item"
            key={question}
            open={index === 0}
          >
            <summary>
              <span>{question}</span>
              <span aria-hidden="true" className="landing-faq-icon" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
