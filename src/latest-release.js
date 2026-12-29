const releaseEndpoint = 'https://api.github.com/repos/stokaro/hiewbie/releases/latest';
const releaseTag = /^v\d+\.\d+\.\d+$/;
const releaseDate = /^\d{4}-\d{2}-\d{2}T/;
const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

export async function latestReleaseLabel(fetchRelease = fetch) {
  try {
    const response = await fetchRelease(releaseEndpoint, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'hiewbie.com' },
      signal: AbortSignal.timeout(1500),
      cf: { cacheEverything: true, cacheTtlByStatus: { 200: 300, '400-599': 0 } },
    });
    if (!response.ok) return null;
    const release = await response.json();
    if (release?.draft !== false || release.prerelease !== false || !releaseTag.test(release.tag_name)) return null;
    if (!releaseDate.test(release.published_at)) return `Latest release ${release.tag_name}`;
    return `Latest release ${release.tag_name} · ${dateFormat.format(new Date(release.published_at))}`;
  } catch {
    return null;
  }
}
