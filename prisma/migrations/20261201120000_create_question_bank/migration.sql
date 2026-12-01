-- CreateTable
CREATE TABLE "question_bank_questions" (
    "id" TEXT NOT NULL,
    "certificationCode" TEXT NOT NULL,
    "domainId" TEXT NOT NULL,
    "guideVersion" TEXT NOT NULL,
    "alternativesCount" INTEGER NOT NULL,
    "correctCount" INTEGER NOT NULL,
    "statement" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "approvedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "question_bank_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_bank_alternatives" (
    "questionId" TEXT NOT NULL,
    "letter" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,

    CONSTRAINT "question_bank_alternatives_pkey" PRIMARY KEY ("questionId","letter")
);

-- CreateIndex
CREATE INDEX "question_bank_questions_certificationCode_domainId_guideVer_idx" ON "question_bank_questions"("certificationCode", "domainId", "guideVersion");

-- AddForeignKey
ALTER TABLE "question_bank_alternatives" ADD CONSTRAINT "question_bank_alternatives_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "question_bank_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
