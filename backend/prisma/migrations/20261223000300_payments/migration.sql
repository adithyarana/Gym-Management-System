-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'UPI');

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "gym_id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "paid_on" DATE NOT NULL,
    "renewal" DATE NOT NULL,
    "next_due" DATE NOT NULL,
    "plan_name" TEXT NOT NULL,
    "reference" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payments_gym_id_paid_on_idx" ON "payments"("gym_id", "paid_on");

-- CreateIndex
CREATE UNIQUE INDEX "payments_gym_id_member_id_renewal_key" ON "payments"("gym_id", "member_id", "renewal");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_gym_id_member_id_fkey" FOREIGN KEY ("gym_id", "member_id") REFERENCES "members"("gym_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "payments" ADD CHECK (amount > 0 AND next_due > renewal AND next_due > paid_on);
