-- CreateTable
CREATE TABLE "DocumentRequest" (
    "id" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "issuer" TEXT NOT NULL DEFAULT 'SECTOR',
    "residentId" TEXT,
    "residentName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "note" TEXT,
    "cellId" TEXT NOT NULL,
    "villageId" TEXT NOT NULL,
    "isiboId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentEvent" (
    "id" TEXT NOT NULL,
    "docId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "note" TEXT,
    "byId" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DocumentRequest_ref_key" ON "DocumentRequest"("ref");

-- CreateIndex
CREATE INDEX "DocumentRequest_cellId_idx" ON "DocumentRequest"("cellId");

-- CreateIndex
CREATE INDEX "DocumentRequest_villageId_idx" ON "DocumentRequest"("villageId");

-- CreateIndex
CREATE INDEX "DocumentRequest_isiboId_idx" ON "DocumentRequest"("isiboId");

-- CreateIndex
CREATE INDEX "DocumentEvent_docId_idx" ON "DocumentEvent"("docId");

-- AddForeignKey
ALTER TABLE "DocumentEvent" ADD CONSTRAINT "DocumentEvent_docId_fkey" FOREIGN KEY ("docId") REFERENCES "DocumentRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
