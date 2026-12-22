// Four scenarios, one per kind of business. Each shows what came in, the work Yed
// finished, and the step that stays with a person. Original examples, written for Yed.

type Scenario = {
  id: string;
  sector: string;
  title: string;
  input: { from: string; text: string };
  work: string[];
  human: string;
  // Palette for the visual field only. Kept low-contrast so the text stays legible.
  tone: { a: string; b: string; c: string };
};

const scenarios: Scenario[] = [
  {
    human: "The front desk sees the booking in tasks and gets a notice",
    id: "clinic",
    input: {
      from: "Caller",
      text: "Can I come in tomorrow morning? I have a toothache.",
    },
    sector: "Clinics",
    title: "A patient calls after hours",
    tone: {
      a: "oklch(0.86 0.09 75)",
      b: "oklch(0.9 0.05 75)",
      c: "oklch(0.95 0.02 90)",
    },
    work: [
      "Checked tomorrow's calendar and offered two open times",
      "Booked 9:30, 30 minutes, with the caller's details",
      "Saved the reason for the visit and a note for the front desk",
    ],
  },
  {
    human: "You get a message on your phone and decide the Saturday slot",
    id: "salon",
    input: {
      from: "Customer",
      text: "Do you do braids on Saturday, and how much are they?",
    },
    sector: "Salons and boutiques",
    title: "A question while the team is with clients",
    tone: {
      a: "oklch(0.8 0.1 25)",
      b: "oklch(0.9 0.05 25)",
      c: "oklch(0.95 0.02 40)",
    },
    work: [
      "Quoted the price from your price list",
      "Saturday is not in the calendar, so Yed did not promise a slot",
      "Left a message for the team with the callback number",
    ],
  },
  {
    human: "A deposit request waits for your approval before anything is sent",
    id: "restaurant",
    input: {
      from: "Caller",
      text: "We need lunch for forty on Thursday. What can you do?",
    },
    sector: "Restaurants and cafes",
    title: "A catering enquiry",
    tone: {
      a: "oklch(0.84 0.09 280)",
      b: "oklch(0.9 0.04 260)",
      c: "oklch(0.95 0.02 250)",
    },
    work: [
      "Recorded the party size, the date and the time",
      "Logged the call as a catering lead with its outcome",
      "Added a follow-up task for Thursday morning",
    ],
  },
  {
    human: "Any change to price or terms waits for your approval",
    id: "founder",
    input: {
      from: "Client, in the meeting",
      text: "Can you send the revised quote by Friday, with two options?",
    },
    sector: "Founders and service firms",
    title: "A client meeting that ends with actions",
    tone: {
      a: "oklch(0.8 0.07 190)",
      b: "oklch(0.9 0.035 190)",
      c: "oklch(0.95 0.015 150)",
    },
    work: [
      "Joined the Google Meet link you shared",
      "Posted the agreed actions in the meeting chat",
      "Created a task for the revised quote, due Friday, with both options noted",
    ],
  },
];

function Card({ scenario }: { scenario: Scenario }) {
  const { tone } = scenario;
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-black/10 bg-card shadow-sm transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-md dark:border-white/10">
      <div aria-hidden="true" className="relative h-64 overflow-hidden">
        <div
          className="absolute inset-0 scale-110 blur-2xl"
          style={{
            background: `radial-gradient(circle at 25% 20%, ${tone.a}, transparent 55%), radial-gradient(circle at 80% 85%, ${tone.b}, transparent 60%), ${tone.c}`,
          }}
        />
        <div className="absolute top-5 left-5 max-w-[72%] rounded-xl border border-black/5 bg-white/90 p-3 text-[13px] leading-snug text-neutral-900 shadow-sm">
          <p className="mb-1 font-mono text-[10px] tracking-wider text-neutral-500 uppercase">
            {scenario.input.from}
          </p>
          {scenario.input.text}
        </div>
        <div className="absolute right-5 bottom-5 left-12 rounded-xl border border-black/5 bg-white/95 p-3 text-[13px] leading-snug text-neutral-900 shadow-md transition-transform duration-300 group-hover:-translate-y-1">
          <p className="mb-2 font-mono text-[10px] tracking-wider text-neutral-500 uppercase">
            Finished by Yed
          </p>
          <ul className="space-y-1.5">
            {scenario.work.map((step) => (
              <li className="flex gap-2" key={step}>
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-neutral-800" />
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <p className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
          {scenario.sector}
        </p>
        <h3 className="font-semibold text-lg leading-snug">{scenario.title}</h3>
        <p className="mt-auto flex items-start gap-2 rounded-xl border border-black/5 bg-muted/60 px-3 py-2.5 text-[13px] leading-snug text-secondary-foreground dark:border-white/10">
          <span className="mt-0.5 font-mono text-[10px] tracking-wider text-[var(--marketing-accent)] uppercase">
            You
          </span>
          {scenario.human}
        </p>
      </div>
    </article>
  );
}

export function HomeScenarios() {
  return (
    <section aria-labelledby="scenarios-title" className="mt-28">
      <div className="max-w-2xl">
        <p className="font-mono text-[11px] tracking-wider text-[var(--marketing-accent)] uppercase">
          Finished work
        </p>
        <h2
          className="mt-3 font-display text-balance text-3xl leading-tight tracking-tight sm:text-4xl"
          id="scenarios-title"
        >
          Yed takes the call, does the work, and leaves you the decision.
        </h2>
        <p className="mt-4 text-pretty text-base leading-relaxed text-secondary-foreground">
          Each conversation ends with work done: a booking made, a message
          logged, a task created. The steps that carry money or commitments wait
          for you.
        </p>
      </div>
      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {scenarios.map((scenario) => (
          <Card key={scenario.id} scenario={scenario} />
        ))}
      </div>
    </section>
  );
}
