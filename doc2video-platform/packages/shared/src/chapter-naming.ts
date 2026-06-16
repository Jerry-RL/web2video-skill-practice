/** `address-bar` → `AddressBar` */
export function slugToComponentName(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

/** `1` + `coldopen` → `01-coldopen` */
export function chapterFolderName(ordinal: number, slug: string): string {
  const pad = String(ordinal).padStart(2, "0");
  return `${pad}-${slug}`;
}

/** Short CSS prefix from slug: `coldopen` → `co`, `address-bar` → `ab` */
export function slugToCssPrefix(slug: string): string {
  const parts = slug.split("-").filter(Boolean);
  if (parts.length === 1) return parts[0]!.slice(0, 2);
  return parts.map((p) => p.charAt(0)).join("");
}
