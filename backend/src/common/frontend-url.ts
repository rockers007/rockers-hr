/**
 * FRONTEND_URL is a comma-separated list of origins allowed by CORS. Links
 * sent to people need exactly one address: the first entry that is not a
 * wildcard. Put the public address first.
 */
export function primaryFrontendUrl(value: string | undefined): string {
  const first = (value ?? '')
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .find((entry) => entry && !entry.includes('*'));
  return first ?? 'http://localhost:3000';
}
