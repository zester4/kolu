import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseSignedApprovalAction,
  signApprovalAction,
} from "@/lib/approvals/callback-sign";
import { canDecideFromChannel } from "@/lib/channels/approval-message";
import {
  isDiscordDmThreadId,
  isDiscordGuildThreadId,
} from "@/lib/channels/discord-ids";
import { parseChannelLinkCommand } from "@/lib/channels/link-code";
import { shouldHandleChannelInbound } from "@/lib/channels/slash-inbound";

const LINK_CODE = "A1B2C3D4E5F6";
const APPROVAL_ID = "9f1c2e4a-7b3d-4e5f-8a6b-0c1d2e3f4a5b";

describe("Discord linking", () => {
  it("accepts the DM command and the /link slash command", () => {
    assert.equal(parseChannelLinkCommand(`link ${LINK_CODE}`), LINK_CODE);
    assert.equal(parseChannelLinkCommand(`/link ${LINK_CODE}`), LINK_CODE);
  });

  it("answers an unlinked person only in a DM", () => {
    assert.equal(
      shouldHandleChannelInbound({ existing: false, isDM: true }),
      true
    );
    assert.equal(
      shouldHandleChannelInbound({ existing: false, isDM: false }),
      false
    );
  });

  it("treats @me guild ids as direct messages", () => {
    assert.equal(isDiscordDmThreadId("discord:@me:123"), true);
    assert.equal(isDiscordGuildThreadId("discord:guild:123"), true);
    assert.equal(isDiscordGuildThreadId("discord:@me:123"), false);
  });
});

describe("Discord approval buttons", () => {
  it("round-trips HMAC-signed Approve and Decline ids that fit Discord custom_id", () => {
    const secret = "test-approval-secret";
    const approve = signApprovalAction("approved", APPROVAL_ID, secret);
    const decline = signApprovalAction("rejected", APPROVAL_ID, secret);
    assert.ok(approve.length <= 100);
    assert.ok(decline.length <= 100);
    assert.deepEqual(parseSignedApprovalAction(approve, secret), {
      approvalId: APPROVAL_ID,
      decision: "approved",
      signed: true,
    });
    assert.deepEqual(parseSignedApprovalAction(decline, secret), {
      approvalId: APPROVAL_ID,
      decision: "rejected",
      signed: true,
    });
  });

  it("lets only the linked owner decide", () => {
    assert.equal(canDecideFromChannel("owner-1", "owner-1"), true);
    assert.equal(canDecideFromChannel("other", "owner-1"), false);
  });
});
