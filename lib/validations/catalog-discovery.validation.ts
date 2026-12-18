import { z } from "zod";

// PostgreSQL text parameters cannot contain an embedded NUL.
export const catalogQueryText = z.string().trim().min(1)
  .refine((value) => !value.includes("\0"), "Invalid catalog text.");

export const catalogSearchQuerySchema = z.object({
  q: catalogQueryText.max(150),
  productLimit: z.coerce.number().int().min(1).max(12).default(6),
  categoryLimit: z.coerce.number().int().min(1).max(12).default(5),
});

export type CatalogSearchQuery = z.infer<typeof catalogSearchQuerySchema>;
