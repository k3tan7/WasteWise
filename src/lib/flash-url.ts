/** Keep existing filters while replacing stale action feedback. */
export function flashUrl(path: string, params: Record<string, string | undefined>): string {
  const url = new URL(path, "http://local.invalid");
  url.searchParams.delete("ok");
  url.searchParams.delete("error");
  for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
  return `${url.pathname}${url.search}${url.hash}`;
}
