// Recall stops sending live transcript and chat once a real-time endpoint has failed its
// retries, and does not replay them. This message is shown on the meeting so the owner knows
// the live transcript is incomplete. The full transcript is still filled in after the meeting.
export function liveFailureMessage(subCode: unknown): string {
  const reason =
    typeof subCode === "string" && subCode.trim()
      ? ` (${subCode.trim().slice(0, 80)})`
      : "";
  return `Live transcript stopped because Recall's real-time connection failed${reason}. The full transcript will be filled in after the meeting ends.`;
}
