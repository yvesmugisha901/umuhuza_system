-- CreateTable
CREATE TABLE "Resident" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "nid" TEXT,
    "phone" TEXT,
    "dob" DATE,
    "sex" TEXT,
    "marital" TEXT,
    "household" TEXT,
    "cellId" TEXT NOT NULL,
    "villageId" TEXT NOT NULL,
    "isiboId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "deleteRequested" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Resident_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MoveRecord" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "place" TEXT,
    "cellId" TEXT NOT NULL,
    "villageId" TEXT NOT NULL,
    "isiboId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MoveRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncomingRecord" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "date" DATE NOT NULL,
    "fromPlace" TEXT,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "note" TEXT,
    "cellId" TEXT NOT NULL,
    "villageId" TEXT NOT NULL,
    "isiboId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IncomingRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseRecord" (
    "id" TEXT NOT NULL,
    "residentId" TEXT,
    "residentName" TEXT NOT NULL,
    "category" TEXT,
    "text" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "origin" TEXT NOT NULL DEFAULT 'VILLAGE',
    "cellId" TEXT NOT NULL,
    "villageId" TEXT NOT NULL,
    "isiboId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CaseRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CaseEvent" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "note" TEXT,
    "byId" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Resident_nid_key" ON "Resident"("nid");

-- CreateIndex
CREATE INDEX "Resident_cellId_idx" ON "Resident"("cellId");

-- CreateIndex
CREATE INDEX "Resident_villageId_idx" ON "Resident"("villageId");

-- CreateIndex
CREATE INDEX "Resident_isiboId_idx" ON "Resident"("isiboId");

-- CreateIndex
CREATE INDEX "MoveRecord_cellId_idx" ON "MoveRecord"("cellId");

-- CreateIndex
CREATE INDEX "MoveRecord_villageId_idx" ON "MoveRecord"("villageId");

-- CreateIndex
CREATE INDEX "MoveRecord_isiboId_idx" ON "MoveRecord"("isiboId");

-- CreateIndex
CREATE INDEX "IncomingRecord_cellId_idx" ON "IncomingRecord"("cellId");

-- CreateIndex
CREATE INDEX "IncomingRecord_villageId_idx" ON "IncomingRecord"("villageId");

-- CreateIndex
CREATE INDEX "IncomingRecord_isiboId_idx" ON "IncomingRecord"("isiboId");

-- CreateIndex
CREATE INDEX "CaseRecord_cellId_idx" ON "CaseRecord"("cellId");

-- CreateIndex
CREATE INDEX "CaseRecord_villageId_idx" ON "CaseRecord"("villageId");

-- CreateIndex
CREATE INDEX "CaseRecord_isiboId_idx" ON "CaseRecord"("isiboId");

-- CreateIndex
CREATE INDEX "CaseEvent_caseId_idx" ON "CaseEvent"("caseId");

-- AddForeignKey
ALTER TABLE "CaseEvent" ADD CONSTRAINT "CaseEvent_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "CaseRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
