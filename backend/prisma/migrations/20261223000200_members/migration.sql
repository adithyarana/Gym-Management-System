-- CreateTable
CREATE TABLE "members" (
    "id" UUID NOT NULL,
    "gym_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "mobile" VARCHAR(10) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership_plans" (
    "id" UUID NOT NULL,
    "gym_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "months" INTEGER NOT NULL,
    "fee" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "membership_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "memberships" (
    "member_id" UUID NOT NULL,
    "gym_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "fee" DECIMAL(10,2) NOT NULL,
    "joined" DATE NOT NULL,
    "due" DATE NOT NULL,

    CONSTRAINT "memberships_pkey" PRIMARY KEY ("member_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "members_gym_id_mobile_key" ON "members"("gym_id", "mobile");

-- CreateIndex
CREATE UNIQUE INDEX "members_gym_id_id_key" ON "members"("gym_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "membership_plans_gym_id_name_key" ON "membership_plans"("gym_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "membership_plans_gym_id_id_key" ON "membership_plans"("gym_id", "id");

-- CreateIndex
CREATE INDEX "memberships_gym_id_due_idx" ON "memberships"("gym_id", "due");

-- CreateIndex
CREATE UNIQUE INDEX "memberships_gym_id_member_id_key" ON "memberships"("gym_id", "member_id");

-- AddForeignKey
ALTER TABLE "members" ADD CONSTRAINT "members_gym_id_fkey" FOREIGN KEY ("gym_id") REFERENCES "gyms"("gym_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_plans" ADD CONSTRAINT "membership_plans_gym_id_fkey" FOREIGN KEY ("gym_id") REFERENCES "gyms"("gym_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_gym_id_member_id_fkey" FOREIGN KEY ("gym_id", "member_id") REFERENCES "members"("gym_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_gym_id_plan_id_fkey" FOREIGN KEY ("gym_id", "plan_id") REFERENCES "membership_plans"("gym_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "members" ADD CHECK ("mobile" ~ '^[6-9][0-9]{9}$');
ALTER TABLE "membership_plans" ADD CHECK ("fee" >= 0 AND "months" BETWEEN 1 AND 120);
ALTER TABLE "memberships" ADD CHECK ("fee" >= 0 AND "due" >= "joined");
