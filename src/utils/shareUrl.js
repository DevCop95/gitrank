/**
 * Link to a developer's static share page (`share/<login>/`, generated at deploy time).
 * Crawlers read that page's Open Graph tags (rank, country, stats, preview image);
 * people can read the static profile and open the developer dialog in the app.
 */
export function buildShareUrl(login, origin = window.location.origin, pathname = window.location.pathname) {
  const base = pathname.endsWith('/') ? pathname : pathname.replace(/[^/]*$/, '');
  return `${origin}${base}share/${encodeURIComponent(login)}/`;
}
