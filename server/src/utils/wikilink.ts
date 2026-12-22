const WIKI_LINK_REGEX = /\[\[([^\]\n|]+?)(?:\|[^\]\n]+?)?\]\]/g;

/**
 * Extracts unique [[Wiki-Link]] target titles from Markdown content.
 * Empty/whitespace-only targets are discarded and targets are deduplicated
 * case-insensitively while preserving first-seen casing.
 */
export function extractWikiLinks(content: string): string[] {
  const seen = new Set<string>();
  const results: string[] = [];

  for (const match of content.matchAll(WIKI_LINK_REGEX)) {
    const raw = match[1]?.trim() ?? '';
    if (!raw) continue;
    const key = raw.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(raw);
  }

  return results;
}
