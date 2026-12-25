// Looks for a newer release. No internet (or no public release) simply means no update bar.
const REPO = 'wahm785-dot/khayyati';
const RELEASES_PAGE = `https://github.com/${REPO}/releases/latest`;

function isNewer(candidate, current) {
  const parse = v => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v ?? '')?.slice(1).map(Number);
  const a = parse(candidate), b = parse(current);
  if (!a || !b) return false;
  const i = a.findIndex((n, k) => n !== b[k]);
  return i >= 0 && a[i] > b[i];
}
async function checkLatest(fetch, current) {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { 'User-Agent': 'khayyati' } });
    if (!r.ok) return null;
    const tag = (await r.json()).tag_name;
    return isNewer(tag, current) ? { version: tag.replace(/^v/, ''), url: RELEASES_PAGE } : null;
  } catch { return null; }
}
module.exports = { isNewer, checkLatest, RELEASES_PAGE };
