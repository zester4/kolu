import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

// Vercel Hobby rejects a Serverless Function maxDuration outside 1–300.
export const HOBBY_MAX_DURATION_SECONDS = 300;

export type MaxDurationHit = {
  file: string;
  value: number;
};

const SOURCE_FILE_PATTERN = /\.(?:ts|tsx|js|jsx)$/;

const MAX_DURATION_EXPORT_PATTERN =
  /export\s+(?:const|let|var)\s+maxDuration(?:\s*:\s*[^=]+)?\s*=\s*(\d[\d_]*)/g;

function parseDurationLiteral(literal: string): number {
  return Number.parseInt(literal.replaceAll("_", ""), 10);
}

export function maxDurationExportsInSource(source: string): number[] {
  const values: number[] = [];
  for (const match of source.matchAll(MAX_DURATION_EXPORT_PATTERN)) {
    const literal = match.at(1);
    if (!literal) {
      continue;
    }
    values.push(parseDurationLiteral(literal));
  }
  return values;
}

function walkSourceFiles(directory: string, files: string[]) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(path, files);
      continue;
    }
    if (entry.isFile() && SOURCE_FILE_PATTERN.test(entry.name)) {
      files.push(path);
    }
  }
}

export function scanAppMaxDurations(appDirectory: string): MaxDurationHit[] {
  const files: string[] = [];
  walkSourceFiles(appDirectory, files);
  const hits: MaxDurationHit[] = [];

  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const value of maxDurationExportsInSource(source)) {
      if (value > HOBBY_MAX_DURATION_SECONDS) {
        hits.push({
          file: relative(appDirectory, file),
          value,
        });
      }
    }
  }

  return hits;
}

function collectVercelMaxDurations(
  value: unknown,
  path: string,
  hits: MaxDurationHit[]
) {
  if (Array.isArray(value)) {
    for (const [index, entry] of value.entries()) {
      collectVercelMaxDurations(entry, `${path}[${index}]`, hits);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const [key, nested] of Object.entries(value)) {
    const nestedPath = path ? `${path}.${key}` : key;
    if (key === "maxDuration" && typeof nested === "number") {
      if (nested > HOBBY_MAX_DURATION_SECONDS) {
        hits.push({ file: nestedPath, value: nested });
      }
      continue;
    }
    collectVercelMaxDurations(nested, nestedPath, hits);
  }
}

export function maxDurationsOverLimitInVercelJson(
  source: string
): MaxDurationHit[] {
  const parsed: unknown = JSON.parse(source);
  const hits: MaxDurationHit[] = [];
  collectVercelMaxDurations(parsed, "", hits);
  return hits;
}

export function scanVercelJsonMaxDurations(
  vercelJsonPath: string
): MaxDurationHit[] {
  return maxDurationsOverLimitInVercelJson(
    readFileSync(vercelJsonPath, "utf8")
  );
}
