import "server-only";

import type { Metadata } from "next";
import { getInterfaceTranslations } from "@/components/i18n/server";
import { buildMetadata, type PageMetadataInput } from "./metadata";

/** Use the same interface copy for English page metadata and content. */
export async function buildLocalizedMetadata(
  input: PageMetadataInput,
  namespace: string,
): Promise<Metadata> {
  const translate = await getInterfaceTranslations(namespace);
  return buildMetadata({
    ...input,
    title: translate(input.title),
    description: translate(input.description),
  });
}
