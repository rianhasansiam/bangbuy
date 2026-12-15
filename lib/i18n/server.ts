import "server-only";

import { headers } from "next/headers";
import { DEFAULT_LOCALE, PATH_HEADER } from "./registry";

export async function getRequestLocale(): Promise<string> {
  return DEFAULT_LOCALE;
}

export async function getRequestPath(): Promise<string> {
  return (await headers()).get(PATH_HEADER) ?? "/";
}
