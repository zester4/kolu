// Which due autopilots the scheduler runs this hour. The ones that have waited longest go first, and
// owners without an active plan are skipped. Pure, so the order and the skip are tested.

export type DueCandidate = {
  id: string;
  lastRunAt: Date | null;
  userId: string;
};

export function pickDue(
  candidates: DueCandidate[],
  isEntitled: (userId: string) => boolean,
  limit: number
): DueCandidate[] {
  const ordered = [...candidates].sort((a, b) => {
    const at = a.lastRunAt ? a.lastRunAt.getTime() : Number.NEGATIVE_INFINITY;
    const bt = b.lastRunAt ? b.lastRunAt.getTime() : Number.NEGATIVE_INFINITY;
    if (at === bt) {
      return 0;
    }
    return at < bt ? -1 : 1;
  });
  const picked: DueCandidate[] = [];
  for (const candidate of ordered) {
    if (picked.length >= limit) {
      break;
    }
    if (isEntitled(candidate.userId)) {
      picked.push(candidate);
    }
  }
  return picked;
}
