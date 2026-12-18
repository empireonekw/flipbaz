/**
 * Absolute address on this site, for redirects from route handlers.
 *
 * Behind nginx, `request.url` holds the app's internal address (for example
 * http://localhost:4830), so a redirect built from it sends the visitor to a
 * page they can't open. The public address comes from NEXT_PUBLIC_SITE_URL
 * (https://flipbaz.com on the server); without it, the request's own address.
 *
 * @param {string} path      e.g. "/login?google=expired"
 * @param {Request} request
 * @returns {URL}
 */
export function siteUrl(path, request) {
  return new URL(path, process.env.NEXT_PUBLIC_SITE_URL || request.url);
}
