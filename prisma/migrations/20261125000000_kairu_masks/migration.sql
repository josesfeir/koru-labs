-- CreateTable
CREATE TABLE "MemberMask" (
    "memberId" TEXT NOT NULL,
    "mask" TEXT NOT NULL,
    "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),

    CONSTRAINT "MemberMask_pkey" PRIMARY KEY ("memberId","mask")
);

-- AddForeignKey
ALTER TABLE "MemberMask" ADD CONSTRAINT "MemberMask_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CommunityMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
