import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  HOBBY_MAX_DURATION_SECONDS,
  maxDurationExportsInSource,
  maxDurationsOverLimitInVercelJson,
  scanAppMaxDurations,
  scanVercelJsonMaxDurations,
} from "./max-duration";

describe("Vercel Hobby maxDuration", () => {
  it("reads export const maxDuration values from route source", () => {
    assert.deepEqual(
      maxDurationExportsInSource("export const maxDuration = 800;\n"),
      [800]
    );
    assert.deepEqual(
      maxDurationExportsInSource("export const maxDuration = 300;\n"),
      [300]
    );
    assert.deepEqual(
      maxDurationExportsInSource("export const maxDuration = 280_000;\n"),
      [280_000]
    );
  });

  it("flags a route maxDuration over the Hobby cap", () => {
    const over = maxDurationExportsInSource(
      "export const maxDuration = 800;\n"
    ).filter((value) => value > HOBBY_MAX_DURATION_SECONDS);
    assert.deepEqual(over, [800]);
    const allowed = maxDurationExportsInSource(
      "export const maxDuration = 300;\n"
    ).filter((value) => value > HOBBY_MAX_DURATION_SECONDS);
    assert.deepEqual(allowed, []);
  });

  it("finds no app/ maxDuration over 300", () => {
    const hits = scanAppMaxDurations(join(process.cwd(), "app"));
    assert.deepEqual(hits, []);
  });

  it("flags vercel.json function maxDuration over 300", () => {
    assert.deepEqual(
      maxDurationsOverLimitInVercelJson(
        JSON.stringify({
          functions: {
            "app/api/discord/gateway/route.ts": { maxDuration: 800 },
          },
        })
      ),
      [
        {
          file: "functions.app/api/discord/gateway/route.ts.maxDuration",
          value: 800,
        },
      ]
    );
    assert.deepEqual(
      maxDurationsOverLimitInVercelJson(
        JSON.stringify({
          functions: {
            "app/api/**": { maxDuration: 300 },
          },
        })
      ),
      []
    );
  });

  it("finds no vercel.json maxDuration over 300", () => {
    const hits = scanVercelJsonMaxDurations(join(process.cwd(), "vercel.json"));
    assert.deepEqual(hits, []);
  });
});
