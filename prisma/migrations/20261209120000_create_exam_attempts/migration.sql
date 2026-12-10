-- Tentativas de simulado persistidas (REGRAS_DO_PRODUTO, seções 5, 8, 10 e 11).
-- Migration nova: as anteriores não foram alteradas. Os CHECK abaixo são escritos à mão (o Prisma não os modela).
-- CreateEnum
CREATE TYPE "AttemptOwnerKind" AS ENUM ('GENERAL', 'MENTOR');

-- CreateEnum
CREATE TYPE "ExamAttemptMode" AS ENUM ('STUDY', 'EXAM');

-- CreateEnum
CREATE TYPE "ExamAttemptFinishedBy" AS ENUM ('USER', 'TIMEOUT');

-- CreateTable
CREATE TABLE "exam_attempts" (
    "id" TEXT NOT NULL,
    "ownerKind" "AttemptOwnerKind" NOT NULL,
    "studentId" TEXT NOT NULL,
    "organizationId" TEXT,
    "certificationCode" TEXT NOT NULL,
    "guideVersion" TEXT NOT NULL,
    "mode" "ExamAttemptMode" NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "deadlineAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "finishedBy" "ExamAttemptFinishedBy",
    "answers" JSONB NOT NULL,
    "confirmed" JSONB NOT NULL,
    "profileSnapshot" JSONB NOT NULL,
    "questionsSnapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exam_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "exam_attempts_studentId_certificationCode_idx" ON "exam_attempts"("studentId", "certificationCode");

-- CreateIndex
CREATE INDEX "exam_attempts_organizationId_idx" ON "exam_attempts"("organizationId");


-- REGRAS 11 e CLAUDE.md regra 6: dois tipos explícitos de dono. O simulado geral nunca tem organização;
-- o do mentor sempre tem. Nada de organizationId "opcional".
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_owner_organization_check"
    CHECK (("ownerKind" = 'GENERAL' AND "organizationId" IS NULL) OR ("ownerKind" = 'MENTOR' AND "organizationId" IS NOT NULL));

-- Finalizar grava as duas colunas juntas; nunca só uma.
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_finished_check"
    CHECK (("finishedAt" IS NULL) = ("finishedBy" IS NULL));

-- Só a prova tem prazo.
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_deadline_check"
    CHECK (("mode" = 'EXAM') = ("deadlineAt" IS NOT NULL));
