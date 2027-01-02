import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  incompatibleSegmentConfigsInSource,
  scanAppSegmentConfigs,
} from "./cache-components-segment-config";

describe("Cache Components route segment config", () => {
  it("flags runtime, dynamic, revalidate, fetchCache, and dynamicParams", () => {
    assert.deepEqual(
      incompatibleSegmentConfigsInSource('export const runtime = "nodejs";\n'),
      ["runtime"]
    );
    assert.deepEqual(
      incompatibleSegmentConfigsInSource(
        'export const dynamic = "force-dynamic";\n'
      ),
      ["dynamic"]
    );
    assert.deepEqual(
      incompatibleSegmentConfigsInSource("export const revalidate = 60;\n"),
      ["revalidate"]
    );
    assert.deepEqual(
      incompatibleSegmentConfigsInSource(
        'export const fetchCache = "force-cache";\n'
      ),
      ["fetchCache"]
    );
    assert.deepEqual(
      incompatibleSegmentConfigsInSource(
        "export const dynamicParams = false;\n"
      ),
      ["dynamicParams"]
    );
    assert.deepEqual(
      incompatibleSegmentConfigsInSource("export { runtime };\n"),
      ["runtime"]
    );
  });

  it("allows maxDuration and the default Node.js runtime", () => {
    assert.deepEqual(
      incompatibleSegmentConfigsInSource("export const maxDuration = 300;\n"),
      []
    );
    assert.deepEqual(
      incompatibleSegmentConfigsInSource(
        "export async function POST() {\n  return new Response(null);\n}\n"
      ),
      []
    );
  });

  it("finds no incompatible segment config under app/", () => {
    const hits = scanAppSegmentConfigs(join(process.cwd(), "app"));
    assert.deepEqual(hits, []);
  });
});
