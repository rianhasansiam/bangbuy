import "server-only";
import { prisma } from "@/lib/db/prisma";
import { Prisma, type LocaleLanguage } from "@/app/generated/prisma/client";

export type LocaleLanguageMetadata = Omit<LocaleLanguage,"interfaceCatalog"> & {hasInterfaceCatalog:boolean};
const CACHE_MS=30_000;
export class LanguageRegistryUnavailableError extends Error{
  constructor(){super("The language registry is temporarily unavailable. English remains available.");this.name="LanguageRegistryUnavailableError";}
}
let languageCache: { at: number; rows: LocaleLanguageMetadata[] | null;error?:LanguageRegistryUnavailableError } | undefined;
let lastSuccessfulRows:LocaleLanguageMetadata[]|undefined;
export function invalidateLanguageCache() { languageCache = undefined;lastSuccessfulRows=undefined; }
function missingLocaleTable(error:unknown):boolean{
  if(!error||typeof error!=="object"||!("code" in error))return false;
  if(error.code==="P2021")return true;
  const meta="meta" in error?error.meta:null;
  if(error.code!=="P2010"||!meta||typeof meta!=="object")return false;
  if("code" in meta&&meta.code==="42P01")return true;
  // Prisma 7's pg adapter preserves PostgreSQL SQLSTATE under the adapter
  // cause rather than meta.code. Only the confirmed undefined-table code is safe.
  const driver="driverAdapterError" in meta?meta.driverAdapterError:null;
  const cause=driver&&typeof driver==="object"&&"cause" in driver?driver.cause:null;
  return !!cause&&typeof cause==="object"&&"originalCode" in cause&&cause.originalCode==="42P01";
}
export async function getPublishedLanguageOverrides(): Promise<LocaleLanguageMetadata[] | null> {
  if (languageCache && Date.now() - languageCache.at < CACHE_MS){if(languageCache.error)throw languageCache.error;return languageCache.rows;}
  try {
    // Fixed SQL projects capability/publication metadata without loading catalogs.
    const rows = await prisma.$queryRaw<LocaleLanguageMetadata[]>(Prisma.sql`
      SELECT "code", "englishName", "nativeName", "direction", "fallbackLocale",
             "providerCode", "providerTargets", "available", "prepared", "published", "publicationOverride",
             "interfaceSourceHash", "catalogReviewedAt", "providerFetchedAt", "createdAt", "updatedAt",
             ("interfaceCatalog" IS NOT NULL AND jsonb_typeof("interfaceCatalog") = 'object') AS "hasInterfaceCatalog"
      FROM "LocaleLanguage" ORDER BY "englishName" ASC
    `);
    lastSuccessfulRows=rows;languageCache = { at: Date.now(), rows }; return rows;
  } catch(error) {
    // A known disable must never be discarded merely because the database is
    // temporarily unreachable. Explicit management invalidation drops this
    // snapshot because a successful write may have changed publication state.
    if(lastSuccessfulRows!==undefined){languageCache={at:Date.now(),rows:lastSuccessfulRows};return lastSuccessfulRows;}
    if(missingLocaleTable(error)){languageCache={at:Date.now(),rows:null};return null;}
    const unavailable=new LanguageRegistryUnavailableError();languageCache={at:Date.now(),rows:null,error:unavailable};throw unavailable;
  }
}
