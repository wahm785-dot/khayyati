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

// Download buttons show after sign-up or sign-in. This only hides them: the release files are public.
const AUTH = 'https://zaogpmpzakazwvyfyxuq.supabase.co/auth/v1';
const SIGNUP = 'https://zaogpmpzakazwvyfyxuq.supabase.co/functions/v1/signup';
const KEY = 'sb_publishable_0x2_PZlT5fucILrQZiGV4w_xNxWZxg2'; // meant to be public
const ERRORS = {
  user_already_exists: 'هذا الإيميل مسجل. اضغط «عندي حساب، دخول».',
  invalid_credentials: 'الإيميل أو كلمة المرور غير صحيحة.',
  email_not_confirmed: 'أكّد إيميلك من الرسالة اللي وصلتك، ثم ادخل.',
  weak_password: 'كلمة المرور ضعيفة، اختر أطول.',
  email_address_invalid: 'الإيميل غير صحيح.',
  over_email_send_rate_limit: 'محاولات كثيرة. جرّب بعد ساعة.',
  over_request_rate_limit: 'محاولات كثيرة. جرّب بعد دقائق.',
};
const $ = id => document.getElementById(id);
let signingUp = true;
const stored = () => { try { return localStorage.getItem('khayyati-account'); } catch { return null; } };
const store = email => { try { email ? localStorage.setItem('khayyati-account', email) : localStorage.removeItem('khayyati-account'); } catch { /* private browsing: ask again next visit */ } };

function show(email) {
  $('account').hidden = !!email;
  $('dl-sub').hidden = !!email;
  $('files').hidden = !email;
  $('who').textContent = email || '';
}
function mode(up) {
  signingUp = up;
  $('submit').textContent = up ? 'إنشاء حساب' : 'دخول';
  $('switch').textContent = up ? 'عندي حساب، دخول' : 'ما عندي حساب';
  $('password').autocomplete = up ? 'new-password' : 'current-password';
  $('msg').textContent = '';
}
$('switch').onclick = () => mode(!signingUp);
$('logout').onclick = () => { store(''); $('password').value = ''; mode(false); show(''); };
$('account').onsubmit = async e => {
  e.preventDefault();
  const email = $('email').value.trim();
  $('submit').disabled = true;
  $('msg').textContent = 'لحظة…';
  try {
    const body = JSON.stringify({ email, password: $('password').value });
    const post = url => fetch(url, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body });
    // Sign-up goes through our function, which creates the account already confirmed; then sign in.
    let r = signingUp ? await post(SIGNUP) : null;
    if (!r || r.ok) r = await post(`${AUTH}/token?grant_type=password`);
    if (!r.ok) $('msg').textContent = ERRORS[(await r.json()).error_code] || 'ما تمت العملية. تأكد من البيانات وجرّب مرة ثانية.';
    else { store(email); $('msg').textContent = ''; show(email); }
  } catch { $('msg').textContent = 'ما فيه اتصال، جرّب مرة ثانية.'; }
  $('submit').disabled = false;
};
show(stored());
