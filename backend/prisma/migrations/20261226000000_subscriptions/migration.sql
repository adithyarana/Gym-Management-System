-- CreateTable
CREATE TABLE "gym_subscriptions" (
    "gym_id" UUID NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "gym_subscriptions_pkey" PRIMARY KEY ("gym_id")
);

-- CreateTable
CREATE TABLE "subscription_payments" (
    "id" UUID NOT NULL,
    "gym_id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "paid_on" DATE NOT NULL,
    "period_start" DATE NOT NULL,
    "period_end" DATE NOT NULL,
    "reference" TEXT,
    "recorded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "subscription_payments_paid_on_idx" ON "subscription_payments"("paid_on");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_payments_gym_id_request_id_key" ON "subscription_payments"("gym_id", "request_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_payments_gym_id_period_start_key" ON "subscription_payments"("gym_id", "period_start");

-- AddForeignKey
ALTER TABLE "gym_subscriptions" ADD CONSTRAINT "gym_subscriptions_gym_id_fkey" FOREIGN KEY ("gym_id") REFERENCES "gyms"("gym_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_gym_id_fkey" FOREIGN KEY ("gym_id") REFERENCES "gyms"("gym_id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE gym_subscriptions ADD CHECK (ends_on >= starts_on AND revision > 0);
ALTER TABLE subscription_payments ADD CHECK (amount > 0 AND period_end >= period_start);
