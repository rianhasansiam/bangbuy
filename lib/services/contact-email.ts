import "server-only";

import type { ContactMessage } from "@/app/generated/prisma/client";
import { sendEmailJs } from "@/lib/services/emailjs";

const receivedAt = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

type SavedContact = Pick<ContactMessage, "name" | "email" | "phone" | "subject" | "message" | "createdAt">;

/** The contact template has a fixed store recipient. The visitor can only set Reply-To. */
export function sendContactEmail(contact: SavedContact): Promise<void> {
  return sendEmailJs("contact", () => ({
    title: contact.subject.replace(/[\r\n]+/g, " "),
    name: contact.name.replace(/[\r\n]+/g, " "),
    email: contact.email,
    from_name: contact.name,
    user_email: contact.email,
    subject: contact.subject,
    phone: contact.phone ?? "Not provided",
    message: contact.message,
    visit_time: receivedAt.format(contact.createdAt),
  }));
}
