CREATE TABLE "BusinessBlueprint" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "userId" uuid NOT NULL REFERENCES "User"("id"),
  "data" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "status" varchar NOT NULL DEFAULT 'draft',
  "version" integer DEFAULT 1 NOT NULL,
  "approvedAt" timestamp with time zone,
  "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
  "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "BusinessBlueprint_status_check" CHECK ("status" IN ('draft', 'approved')),
  CONSTRAINT "BusinessBlueprint_version_check" CHECK ("version" > 0)
);
CREATE UNIQUE INDEX "BusinessBlueprint_userId_idx" ON "BusinessBlueprint" ("userId");

CREATE TABLE "BusinessBlueprintRevision" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "blueprintId" uuid NOT NULL REFERENCES "BusinessBlueprint"("id") ON DELETE CASCADE,
  "version" integer NOT NULL,
  "data" jsonb NOT NULL,
  "status" varchar NOT NULL,
  "createdBy" uuid NOT NULL REFERENCES "User"("id"),
  "createdAt" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "BusinessBlueprintRevision_status_check" CHECK ("status" IN ('draft', 'approved')),
  CONSTRAINT "BusinessBlueprintRevision_version_check" CHECK ("version" > 0)
);
CREATE INDEX "BusinessBlueprintRevision_blueprintId_idx" ON "BusinessBlueprintRevision" ("blueprintId");
CREATE UNIQUE INDEX "BusinessBlueprintRevision_blueprintId_version_idx" ON "BusinessBlueprintRevision" ("blueprintId", "version");
