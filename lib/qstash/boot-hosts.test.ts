import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { isBlockedQstashHost, qstashBootHostReport } from "./boot-hosts";

const ENV_KEYS = [
  "PUBLIC_API_BASE_URL",
  "QSTASH_WORKER_BASE_URL",
  "VERCEL_PROJECT_PRODUCTION_URL",
] as const;

const saved = new Map<string, string | undefined>();
for (const key of ENV_KEYS) {
  saved.set(key, process.env[key]);
}

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = saved.get(key);
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

describe("QStash boot hosts", () => {
  it("flags the old blocked Vercel host", () => {
    assert.equal(isBlockedQstashHost("https://kolu-sandy.vercel.app"), true);
    assert.equal(isBlockedQstashHost("https://yed.example.com"), false);
  });

  it("reports primary and worker origins", () => {
    process.env.PUBLIC_API_BASE_URL = "https://yed.example.com";
    process.env.QSTASH_WORKER_BASE_URL = "https://yed-worker.up.railway.app";
    assert.deepEqual(qstashBootHostReport(), {
      blocked: [],
      primary: "https://yed.example.com",
      worker: "https://yed-worker.up.railway.app",
    });
  });
});
