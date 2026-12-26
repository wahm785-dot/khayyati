// Point each download button at the newest release that has that file.
const REPO = 'wahm785-dot/khayyati';
const FILES = { win: /Setup.*\.exe$/, macArm: /Mac-AppleSilicon.*\.zip$/, macIntel: /Mac-Intel.*\.zip$/ };

async function links() {
  let releases = [];
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases`);
    if (r.ok) releases = (await r.json()).filter(x => !x.draft && !x.prerelease);
  } catch { /* offline: the buttons keep pointing at the releases page */ return; }
  if (!releases.length) return;
  for (const [key, pattern] of Object.entries(FILES)) {
    const button = document.getElementById(`dl-${key}`);
    const release = releases.find(x => x.assets.some(a => pattern.test(a.name)));
    if (!release) { // No href: a button with nothing to download must not be clickable by mouse or keyboard.
      button.removeAttribute('href'); button.classList.add('off'); button.setAttribute('aria-disabled', 'true');
      button.textContent = `${button.dataset.label} (قريباً)`; continue; }
    button.href = release.assets.find(a => pattern.test(a.name)).browser_download_url;
    button.textContent = `${button.dataset.label} · ${release.tag_name.replace('v', '')}`;
  }
}
links();
