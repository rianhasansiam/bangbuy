import { getRequestConfig } from "next-intl/server";
import { loadBundledMessages } from "./catalogs";
import { DEFAULT_LOCALE } from "./registry";

export default getRequestConfig(async () => ({
  locale: DEFAULT_LOCALE,
  messages: await loadBundledMessages(),
  timeZone: "Asia/Dhaka",
  onError(error) { console.error("Translation rendering failed:", error.code); },
  getMessageFallback() { return "Content unavailable"; },
}));
