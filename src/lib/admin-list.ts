/** Default page size for admin client-side lists. */
export const ADMIN_PAGE_SIZE = 15;

export function matchesQuery(haystack: string, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return haystack.toLowerCase().includes(q);
}
