
import { useInterfaceTranslations } from "@/components/i18n/translate";
import { generateHTML } from "@tiptap/core";
import type { JSONContent } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Link from "@tiptap/extension-link";

import type { RichTextBlock } from "@/lib/types/product-description-blocks";

/** Serialize the saved Tiptap document using the product editor's extensions. */
function tiptapToHtml(content: JSONContent): string {
  try {
    return generateHTML(content, [
      StarterKit,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Link.configure({
        openOnClick: false,
        protocols: ["https", "http"],
      }),
    ]);
  } catch {
    return "";
  }
}

function RichTextContent({ html }: { html: string }) {
  return (
    <div
      className="prose prose-sm min-w-0 max-w-none [overflow-wrap:anywhere] prose-headings:font-bold prose-a:text-brand-red prose-a:no-underline [&_img]:h-auto [&_img]:max-w-full [&_pre]:max-w-full [&_pre]:overflow-x-auto hover:prose-a:underline"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export default function RichTextBlockView({ block }: { block: RichTextBlock }) {
  const i18n = useInterfaceTranslations("InterfaceProductProductDescriptionBlocksRichTextBlockView");
  const html = tiptapToHtml(block.content);
  if (!html.trim()) return null;
  return (
    <section className="min-w-0" aria-label={i18n("Rich text content")}>
      <RichTextContent html={html} />
    </section>
  );
}
