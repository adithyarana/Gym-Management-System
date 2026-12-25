-- CreateEnum
CREATE TYPE "ReminderState" AS ENUM ('SENDING', 'ACCEPTED', 'DELIVERED', 'FAILED', 'UNKNOWN', 'SKIPPED');

-- CreateEnum
CREATE TYPE "ReminderKind" AS ENUM ('TRIAL', 'RENEWAL');

-- CreateTable
CREATE TABLE "reminder_settings" (
    "gym_id" UUID NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "qr" TEXT,

    CONSTRAINT "reminder_settings_pkey" PRIMARY KEY ("gym_id")
);

-- CreateTable
CREATE TABLE "reminder_logs" (
    "id" UUID NOT NULL,
    "gym_id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "kind" "ReminderKind" NOT NULL,
    "event_date" DATE NOT NULL,
    "state" "ReminderState" NOT NULL DEFAULT 'SENDING',
    "provider_id" TEXT,
    "reason" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reminder_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "reminder_logs_provider_id_key" ON "reminder_logs"("provider_id");

-- CreateIndex
CREATE INDEX "reminder_logs_state_updated_at_idx" ON "reminder_logs"("state", "updated_at");

-- CreateIndex
CREATE UNIQUE INDEX "reminder_logs_gym_id_member_id_kind_event_date_key" ON "reminder_logs"("gym_id", "member_id", "kind", "event_date");

-- AddForeignKey
ALTER TABLE "reminder_settings" ADD CONSTRAINT "reminder_settings_gym_id_fkey" FOREIGN KEY ("gym_id") REFERENCES "gyms"("gym_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminder_logs" ADD CONSTRAINT "reminder_logs_gym_id_member_id_fkey" FOREIGN KEY ("gym_id", "member_id") REFERENCES "members"("gym_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

