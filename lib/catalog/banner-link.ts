/** Legacy banner links can be empty or contain a non-navigation URL. */
export function bannerHref(link: string | null, fallback: string): string {
  const value = link?.trim();
  if (!value || value.startsWith("//") || /[\\\t\r\n]/.test(value)) return fallback;
  if (value.startsWith("/") || value.startsWith("#") || value.startsWith("?")) return value;
  if (!/^https?:\/\//i.test(value)) return fallback;
  try {
    new URL(value);
    return value;
  } catch {
    return fallback;
  }
}
