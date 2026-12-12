# Chat credits

Chat and mission work draw from a monthly pool of credits. Each plan gets a pool, and it resets at each renewal.

## Plans

| Plan | Credits / month | Models |
|---|---|---|
| Starter | 800 | Cheap tier only |
| Growth | 2,000 | Cheap, mid and premium |
| Business | 5,000 | All tiers, including frontier |

Source: `PLAN_CREDITS` and `PLAN_TIERS` in `lib/billing/credit-rules.ts`.

## Tiers and costs

| Tier | Credits per message or model step | Selector label |
|---|---|---|
| cheap | 1 | none |
| mid | 7 | 7× |
| premium | 14 | 14× |
| frontier | 27 | 27× |

A mission cycle costs 12 credits, whichever model it uses.

Tiers are set in `lib/ai/models.ts`. A model with no tier is not on any plan, and chat refuses it. This is deliberate: a new model is off until someone prices it.

## When credits are charged

- **Durable chat:** each model step is checked before it runs and charged after it succeeds. A step that fails is not charged.
- **Non-tool chat:** a reply is charged once, when it finishes.
- **Missions:** a cycle is charged once its plan has run. A cycle that fails before planning is not charged. A cycle that already acted is charged, even if a later step errors.

## Adding a model

1. Add an entry to `chatModels` in `lib/ai/models.ts`, with `id`, `name`, `provider`, `description` and `tier`.
2. Pick the tier by its cost. If you're not sure, use the tier of the nearest priced model, and check its price against the table above.
3. If the model's price is not known, leave out `tier`. It will be listed but not usable until priced.
4. Run `pnpm test:workflows` and `lib/billing/credit-rules.test.ts`. Add a test if the model is a new kind of case.

No other file needs to change. The selector shows the label, and the gate enforces the plan.

## Where the code lives

- `lib/billing/credit-rules.ts`: plan credits, tier costs, plan access, period dates. Pure, with tests.
- `lib/billing/credits.ts`: reads the balance and records spending. Server-only.
- `lib/workflows/credit-steps.ts`: the per-step check and charge used by durable chat.
- `lib/workflows/chat-turn.ts`: calls those steps before and after each model step.
- `app/(chat)/api/chat/route.ts`: the gate before each chat turn, and the charge for non-tool replies.
- `lib/missions/steps.ts`: the check and charge for each mission cycle.
- `components/chat/chat-credits.tsx`: the balance on the usage page.

## Known limits

- Spending is stored as one usage row per charge. That grows with use. See the open item below.
- Balances are checked before each step, so two turns running at once can go slightly over the pool.
- Top-ups are not built. A user with no credits left waits for the reset.

## Open item

Storing one row per step is a database cost. It should become one counter row per user per period, updated in place. That needs a new table, so it is not done yet.
