-- AlterTable
ALTER TABLE "gyms" ADD COLUMN     "join_code" UUID NOT NULL DEFAULT gen_random_uuid();

-- CreateTable
CREATE TABLE "trials" (
    "member_id" UUID NOT NULL,
    "start" DATE NOT NULL,
    "end" DATE NOT NULL,
    "converted_at" TIMESTAMPTZ,

    CONSTRAINT "trials_pkey" PRIMARY KEY ("member_id")
);

-- CreateTable
CREATE TABLE "whatsapp_consents" (
    "member_id" UUID NOT NULL,
    "opted_in" BOOLEAN NOT NULL,
    "recorded_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "whatsapp_consents_pkey" PRIMARY KEY ("member_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "gyms_join_code_key" ON "gyms"("join_code");

-- AddForeignKey
ALTER TABLE "trials" ADD CONSTRAINT "trials_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "whatsapp_consents" ADD CONSTRAINT "whatsapp_consents_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

