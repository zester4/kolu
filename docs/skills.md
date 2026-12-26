# Skills

Skills are step-by-step playbooks the agent loads when a task needs them. They are runtime content for the model. Developer docs for the loader live here.

## Source and build

Source: [`.yed/skills/<name>/`](../.yed/skills/). Each skill has `SKILL.md` and optional `references/`, `examples/`, `assets/`, or `scripts/`.

Build:

```bash
pnpm exec tsx scripts/build-skills.ts
```

That command checks every skill and writes [`lib/skills/generated.ts`](../lib/skills/generated.ts). Commit the generated file. Do not edit it by hand. Drift is tested in `lib/skills/build.test.ts`.

Parser rules ([`lib/skills/parse.ts`](../lib/skills/parse.ts), [`lib/skills/build.ts`](../lib/skills/build.ts)):

- Frontmatter: `name`, `description`, optional `always: true`, optional `tools` list
- Folder name must match `name`
- Body at most 500 lines
- Description at most 1,024 characters
- Resource files at most 50,000 bytes

## Runtime

[`lib/skills/catalog.ts`](../lib/skills/catalog.ts) loads the generated catalog.

- Always-on skills are inlined in every prompt.
- Other skills are listed by name and description only as needed. The agent uses `find_skill`, `list_skills`, `load_skill`, and `read_skill_resource`.
- Ordinary tool calls the model already knows do not need a skill lookup first.
- Resource paths must stay inside the skill's own folders.

When decisions are on, Jev may pre-load one skill body into the instructions. See [decisions.md](decisions.md).

## Mission operator skill

Missions use a separate skill at [`lib/missions/skills/mission-operator/`](../lib/missions/skills/mission-operator/). It is read from disk and is **not** part of the `.yed/skills` build. `next.config.ts` traces those files into `/api/workflows/missions`.

## What not to change here

Do not rewrite `.yed/skills` playbooks as part of a documentation pass. Change a skill when the agent's procedure should change, then rebuild the catalog.

`skills-lock.json` pins an external Composio skill used by coding agents. It is not the Yed skill corpus.
