-- AlterTable
ALTER TABLE "Gallery" ADD COLUMN     "accessSentAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ClientLoginToken" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientLoginToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClientLoginToken_tokenHash_key" ON "ClientLoginToken"("tokenHash");

-- CreateIndex
CREATE INDEX "ClientLoginToken_email_idx" ON "ClientLoginToken"("email");

-- CreateIndex
CREATE INDEX "Gallery_clientEmail_idx" ON "Gallery"("clientEmail");

