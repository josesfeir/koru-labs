-- CreateTable
CREATE TABLE "MetaPixelConfig" (
    "id" TEXT NOT NULL,
    "communityId" TEXT NOT NULL,
    "pixelId" TEXT NOT NULL,
    "accessTokenEnc" TEXT,
    "testEventCode" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastEventAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MetaPixelConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MetaPixelConfig_communityId_key" ON "MetaPixelConfig"("communityId");

-- AddForeignKey
ALTER TABLE "MetaPixelConfig" ADD CONSTRAINT "MetaPixelConfig_communityId_fkey" FOREIGN KEY ("communityId") REFERENCES "Community"("id") ON DELETE CASCADE ON UPDATE CASCADE;
