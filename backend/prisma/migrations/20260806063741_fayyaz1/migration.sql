-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "contractorEmail" TEXT,
ADD COLUMN     "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "onboardingStep" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "vapiAssistantId" TEXT,
ADD COLUMN     "vapiPhoneNumberId" TEXT;
