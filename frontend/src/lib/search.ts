import type { Node } from '@/types';

/**
 * Rank buildings for a search query. Matches the full name, any word in it,
 * or the building code (e.g. "EB", "MUC"). Best matches first:
 * exact code > name prefix > word prefix > substring.
 */
export function searchBuildings(nodes: Node[], query: string, limit = 12): Node[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored: { node: Node; score: number }[] = [];
  for (const node of nodes) {
    const name = node.name.toLowerCase();
    const code = node.shortName.toLowerCase();
    let score = 0;
    if (code === q) score = 4;
    else if (name.startsWith(q)) score = 3;
    else if (name.split(/[\s'.-]+/).some((w) => w.startsWith(q))) score = 2;
    else if (name.includes(q) || code.includes(q)) score = 1;
    if (score) scored.push({ node, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.node.name.localeCompare(b.node.name))
    .slice(0, limit)
    .map((s) => s.node);
}

/** Split `text` around the first case-insensitive match of `query` for highlighting. */
export function splitMatch(text: string, query: string): [string, string, string] {
  const q = query.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return [text, '', ''];
  return [text.slice(0, i), text.slice(i, i + q.length), text.slice(i + q.length)];
}
