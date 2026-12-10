export const COMMENT_MAX = 500;

/** Characters as Postgres counts them (code points, so an emoji is 1, not 2). */
export function commentLength(text: string): number {
  return [...text].length;
}

/**
 * The text that gets stored: trimmed, 1–500 characters. Null if nothing is
 * left or it is too long. Mirrors the check on comments.text in the schema.
 */
export function normalizeComment(raw: string): string | null {
  const text = raw.trim();
  const length = commentLength(text);
  if (length < 1 || length > COMMENT_MAX) return null;
  return text;
}
