/**
 * Minimal `{{dot.path}}` template renderer for skill pack prompts and shell args.
 * Not Handlebars — sufficient for M1b; v1.1 may add conditionals (`{{#if}}`).
 */
export function renderTemplate(
  template: string,
  context: Record<string, unknown>,
): string {
  return template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, expr: string) => {
    const value = resolvePath(context, expr.trim());
    if (value === undefined || value === null) return "";
    return String(value);
  });
}

function resolvePath(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split(".");
  let cur: unknown = obj;
  for (const part of parts) {
    if (cur === null || cur === undefined || typeof cur !== "object") {
      return undefined;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}
