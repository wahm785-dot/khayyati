function toAsciiDigits(s) {
  return String(s ?? '')
    .replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x0660)
    .replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x06f0)
    .replace(/٫/g, '.').replace(/٬/g, ',');
}
function normalizePhone(s) {
  let d = toAsciiDigits(s).replace(/\D/g, '').replace(/^00/, '');
  if (d.startsWith('9660')) d = '966' + d.slice(4);
  if (/^05\d{8}$/.test(d)) return '966' + d.slice(1);
  if (/^5\d{8}$/.test(d)) return '966' + d;
  return d;
}
module.exports = { toAsciiDigits, normalizePhone };
