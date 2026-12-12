-- One counter row per user per billing period. Chat and mission credits are added to
-- `used` in place, so the table holds one row per user per period, not one per step.
CREATE TABLE IF NOT EXISTS "ChatCreditPeriod" (
	"userId" uuid NOT NULL,
	"periodStart" timestamp with time zone NOT NULL,
	"used" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "ChatCreditPeriod_userId_periodStart_pk" PRIMARY KEY("userId","periodStart")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ChatCreditPeriod" ADD CONSTRAINT "ChatCreditPeriod_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
