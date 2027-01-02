import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

// Cache Components rejects these route segment configs at `next build`.
// `maxDuration` stays allowed. Node.js is already the default runtime.
export const INCOMPATIBLE_CACHE_COMPONENTS_SEGMENT_CONFIGS = [
  "runtime",
  "dynamic",
  "revalidate",
  "fetchCache",
  "dynamicParams",
  "experimental_ppr",
] as const;

export type IncompatibleCacheComponentsSegmentConfig =
  (typeof INCOMPATIBLE_CACHE_COMPONENTS_SEGMENT_CONFIGS)[number];

export type IncompatibleSegmentConfigHit = {
  exportName: IncompatibleCacheComponentsSegmentConfig;
  file: string;
};

const SEGMENT_FILE_NAMES = new Set([
  "default.tsx",
  "default.ts",
  "layout.tsx",
  "layout.ts",
  "page.tsx",
  "page.ts",
  "route.ts",
  "route.tsx",
  "template.tsx",
  "template.ts",
]);

const EXPORT_CONST_PATTERN =
  /export\s+(?:const|let|var)\s+(runtime|dynamic|revalidate|fetchCache|dynamicParams|experimental_ppr)\b/g;

const EXPORT_LIST_PATTERN = /export\s*\{([^}]+)\}/g;

const INCOMPATIBLE_NAME_SET = new Set<string>(
  INCOMPATIBLE_CACHE_COMPONENTS_SEGMENT_CONFIGS
);

function isIncompatibleName(
  name: string
): name is IncompatibleCacheComponentsSegmentConfig {
  return INCOMPATIBLE_NAME_SET.has(name);
}

export function incompatibleSegmentConfigsInSource(
  source: string
): IncompatibleCacheComponentsSegmentConfig[] {
  const found = new Set<IncompatibleCacheComponentsSegmentConfig>();

  for (const match of source.matchAll(EXPORT_CONST_PATTERN)) {
    const name = match.at(1);
    if (name && isIncompatibleName(name)) {
      found.add(name);
    }
  }

  for (const match of source.matchAll(EXPORT_LIST_PATTERN)) {
    const list = match.at(1);
    if (!list) {
      continue;
    }
    for (const part of list.split(",")) {
      const exported = part
        .trim()
        .split(/\s+as\s+/)
        .at(0)
        ?.trim();
      if (exported && isIncompatibleName(exported)) {
        found.add(exported);
      }
    }
  }

  return INCOMPATIBLE_CACHE_COMPONENTS_SEGMENT_CONFIGS.filter((name) =>
    found.has(name)
  );
}

function walkSegmentFiles(directory: string, files: string[]) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      walkSegmentFiles(path, files);
      continue;
    }
    if (entry.isFile() && SEGMENT_FILE_NAMES.has(entry.name)) {
      files.push(path);
    }
  }
}

export function scanAppSegmentConfigs(
  appDirectory: string
): IncompatibleSegmentConfigHit[] {
  const files: string[] = [];
  walkSegmentFiles(appDirectory, files);
  const hits: IncompatibleSegmentConfigHit[] = [];

  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const exportName of incompatibleSegmentConfigsInSource(source)) {
      hits.push({
        exportName,
        file: relative(appDirectory, file),
      });
    }
  }

  return hits;
}
