import "server-only";

import { setTimeout as delay } from "node:timers/promises";

const EMAILJS_SEND_URL = "https://api.emailjs.com/api/v1.0/email/send";
const SEND_INTERVAL_MS = 1_100;
const MAX_WAIT_MS = 5_000;
const templateSettings = {
  contact: "EMAILJS_CONTACT_TEMPLATE_ID",
  order: "EMAILJS_ORDER_TEMPLATE_ID",
} as const;

type EmailJsTemplate = keyof typeof templateSettings;
type TemplateValue = string | number;
type TemplateParams = Record<string, TemplateValue | Record<string, TemplateValue>[]>;

let nextSendAt = 0;

function emailJsNotFoundReason(detail: string): string {
  if (detail.trimStart().startsWith("No records found.")) return "credential_lookup";
  if (/\bgmail(?:_api)?\b|requested entity/i.test(detail)) return "gmail_resource";
  return "unclassified";
}

export async function sendEmailJs(
  template: EmailJsTemplate,
  getParams: () => TemplateParams,
): Promise<void> {
  const templateSetting = templateSettings[template];
  const templateId = process.env[templateSetting]?.trim();
  if (!templateId) return;

  const logPrefix = `[${template}-email]`;
  const settings = {
    EMAILJS_SERVICE_ID: process.env.EMAILJS_SERVICE_ID?.trim() ?? "",
    EMAILJS_PUBLIC_KEY: process.env.EMAILJS_PUBLIC_KEY?.trim() ?? "",
    EMAILJS_PRIVATE_KEY: process.env.EMAILJS_PRIVATE_KEY?.trim() ?? "",
    [templateSetting]: templateId,
  };
  const invalidSettings = Object.entries(settings)
    .filter(([name, value]) => !(name.endsWith("_ID") ? /^[\w-]+$/ : /^[^\s"']+$/).test(value))
    .map(([name]) => name);
  if (invalidSettings.length > 0) {
    console.error(`${logPrefix} Invalid EmailJS configuration`, { invalidSettings });
    return;
  }

  const now = performance.now();
  const sendAt = Math.max(now, nextSendAt);
  const waitMs = sendAt - now;
  if (waitMs > MAX_WAIT_MS) {
    console.warn(`${logPrefix} EmailJS send limit reached`);
    return;
  }
  nextSendAt = sendAt + SEND_INTERVAL_MS;
  if (waitMs > 0) await delay(waitMs);

  try {
    const response = await fetch(EMAILJS_SEND_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: settings.EMAILJS_SERVICE_ID,
        template_id: templateId,
        user_id: settings.EMAILJS_PUBLIC_KEY,
        accessToken: settings.EMAILJS_PRIVATE_KEY,
        template_params: getParams(),
      }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    });

    if (response.status === 404) {
      const detail = await response.text().catch(() => "");
      console.error(`${logPrefix} EmailJS rejected the notification`, {
        status: response.status,
        reason: emailJsNotFoundReason(detail),
      });
      return;
    }

    void response.body?.cancel().catch(() => {});
    if (!response.ok) {
      console.error(`${logPrefix} EmailJS rejected the notification`, { status: response.status });
    }
  } catch {
    console.error(`${logPrefix} EmailJS request failed`);
  }
}
