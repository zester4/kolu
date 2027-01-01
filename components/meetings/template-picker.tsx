// biome-ignore-all lint/performance/noJsxPropsBind: template cards bind their own id on click.
"use client";

import { TEMPLATE_ICONS } from "@/components/agents/library-cards";
import { Label } from "@/components/ui/label";
import {
  MEETING_AGENT_TEMPLATES,
  type MeetingAgentTemplate,
} from "@/lib/meetings/agent-input";
import { ACCENT_STYLES } from "@/lib/ui/accents";
import { cn } from "@/lib/utils";

export function MeetingTemplatePicker({
  onChoose,
  selectedId,
}: {
  onChoose: (id: string) => void;
  selectedId: string | null;
}) {
  return (
    <div className="flex min-w-0 max-w-full flex-col gap-1.5">
      <Label id="meeting-agent-template-label">Use a template</Label>
      <p className="text-muted-foreground text-xs leading-5">
        Fills the role, rules, and background. Name, voice, and apps stay as
        they are.
      </p>
      <div
        aria-labelledby="meeting-agent-template-label"
        className="flex max-w-full min-w-0 snap-x snap-mandatory gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="listbox"
      >
        {MEETING_AGENT_TEMPLATES.map((template) => (
          <TemplateChoice
            key={template.id}
            onChoose={onChoose}
            selected={selectedId === template.id}
            template={template}
          />
        ))}
      </div>
    </div>
  );
}

function TemplateChoice({
  onChoose,
  selected,
  template,
}: {
  onChoose: (id: string) => void;
  selected: boolean;
  template: MeetingAgentTemplate;
}) {
  const Icon = TEMPLATE_ICONS[template.icon];
  const styles = ACCENT_STYLES[template.accent];
  return (
    <button
      aria-selected={selected}
      className={cn(
        "flex w-44 shrink-0 snap-start flex-col gap-2 rounded-xl border bg-card p-2.5 text-left shadow-[var(--shadow-card)] transition-colors duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        selected
          ? "border-primary/35 bg-primary/5 ring-1 ring-primary/20"
          : "border-border hover:bg-accent/40"
      )}
      onClick={() => onChoose(template.id)}
      role="option"
      type="button"
    >
      <span
        className={cn(
          "flex size-8 items-center justify-center rounded-full ring-1",
          styles.badge
        )}
      >
        <Icon aria-hidden className="size-3.5" />
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium text-sm">
          {template.name}
        </span>
        <span className="mt-0.5 line-clamp-2 text-muted-foreground text-xs leading-5">
          {template.summary}
        </span>
      </span>
    </button>
  );
}
