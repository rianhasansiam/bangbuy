CREATE TABLE "OrderConfirmationEmail" (
    "orderId" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "lastFailure" TEXT,

    CONSTRAINT "OrderConfirmationEmail_pkey" PRIMARY KEY ("orderId")
);

CREATE INDEX "OrderConfirmationEmail_nextAttemptAt_idx" ON "OrderConfirmationEmail"("nextAttemptAt");

ALTER TABLE "OrderConfirmationEmail" ADD CONSTRAINT "OrderConfirmationEmail_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
