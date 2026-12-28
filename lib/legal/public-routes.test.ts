import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shouldBootstrapGuest } from "@/lib/auth/public-webhook-routes";
import { isMemberOnlyPage } from "@/lib/guest-access";
import { legalConfig } from "@/lib/legal/config";
import {
  isPublicLegalRoute,
  isPublicStaticAsset,
  LEGAL_PAGES,
} from "@/lib/legal/pages";
import { SUBPROCESSORS } from "@/lib/legal/subprocessors";

const LEGAL_ROUTES = [
  "/terms",
  "/privacy",
  "/subprocessors",
  "/acceptable-use",
  "/dpa",
  "/security",
] as const;

describe("public legal routes", () => {
  it("lists the six public legal pages", () => {
    assert.deepEqual(
      LEGAL_PAGES.map((page) => page.href),
      [...LEGAL_ROUTES]
    );
  });

  it("treats every legal route as public", () => {
    for (const route of LEGAL_ROUTES) {
      assert.equal(isPublicLegalRoute(route), true, route);
      assert.equal(isMemberOnlyPage(route), false, route);
    }
  });

  it("does not treat app pages as legal routes", () => {
    assert.equal(isPublicLegalRoute("/"), false);
    assert.equal(isPublicLegalRoute("/chat"), false);
    assert.equal(isPublicLegalRoute("/settings"), false);
    assert.equal(isPublicLegalRoute("/privacy/extra"), false);
  });

  it("does not bootstrap a guest session for a legal page GET", () => {
    for (const route of LEGAL_ROUTES) {
      assert.equal(
        shouldBootstrapGuest({
          hasToken: false,
          method: "GET",
          routePath: route,
        }),
        false,
        route
      );
    }
  });

  it("lets public brand assets load with no session", () => {
    for (const path of [
      "/brand/yed-mono.svg",
      "/yed-logo.png",
      "/landing/hero-desk.png",
    ]) {
      assert.equal(isPublicStaticAsset(path), true, path);
      assert.equal(
        shouldBootstrapGuest({
          hasToken: false,
          method: "GET",
          routePath: path,
        }),
        false,
        path
      );
    }
    assert.equal(isPublicStaticAsset("/settings"), false);
  });

  it("still bootstraps a guest session for the homepage", () => {
    assert.equal(
      shouldBootstrapGuest({
        hasToken: false,
        method: "GET",
        routePath: "/",
      }),
      true
    );
  });
});

describe("legal config", () => {
  it("publishes the shared product, dates, and contact placeholders", () => {
    assert.equal(legalConfig.productName, "Yed");
    assert.equal(legalConfig.effectiveDate, "December 28, 2026");
    assert.equal(legalConfig.lastUpdated, "December 28, 2026");
    assert.ok(legalConfig.entityName.length > 0);
    assert.ok(legalConfig.contactEmail.includes("@"));
    assert.ok(legalConfig.postalAddress.length > 0);
    assert.ok(legalConfig.governingLaw.length > 0);
  });
});

describe("sub-processors", () => {
  it("names the providers the product actually uses", () => {
    const names = SUBPROCESSORS.map((processor) => processor.name);
    for (const required of [
      "Vercel",
      "Railway",
      "Neon",
      "Upstash",
      "AI model providers via Vercel AI Gateway",
      "Composio",
      "Recall.ai",
      "Deepgram",
      "Twilio",
      "Polar",
      "Resend",
      "Daytona",
      "Treg (Forge) and Monid (Reach)",
      "Photon, Meta, Slack, and Telegram",
    ]) {
      assert.equal(names.includes(required), true, required);
    }
  });
});
