// Original line drawings of the thobe and its details. Each shape has a name.
// New shapes go at the end of a list: saved orders remember a shape by its position.
(function (root) {
  const svg = (id, body, w = 80, h = 56) => `<svg data-part="${id}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none" stroke="#000" stroke-width="2">${body}</svg>`;
  const dot = (x, y, r = 2.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#000"/>`;
  const band = '<ellipse cx="40" cy="16" rx="30" ry="9"/><path d="M10 16v18c0 12 60 12 60 0V16"/>';
  const low = '<ellipse cx="40" cy="20" rx="28" ry="9"/><path d="M12 20v9c0 12 56 12 56 0v-9"/>';
  // A turned-down collar: the neck line, then the two leaves.
  const neck = '<path d="M20 12c8-8 32-8 40 0M20 12c8 7 32 7 40 0"/>';
  const leaves = d => neck + d + '<path d="M40 17v37"/>' + dot(46, 46, 1.8);
  const pointed = '<path d="M28 3h24v43l-12 8-12-8z"/><path d="M32 3v41l8 5 8-5V3"/>';
  const square = '<path d="M28 3h24v50H28zM32 3v46h16V3"/>';
  const round = '<path d="M28 3h24v40q0 12-12 12T28 43zM32 3v39q0 9 8 9t8-9V3"/>';
  const ticks = '<path d="M37 12h6M37 21h6M37 30h6M37 39h6" stroke-width="3"/>';
  const buttons = dot(40, 12) + dot(40, 23) + dot(40, 34) + dot(40, 45);
  const cuffBox = '<path d="M6 12h68M6 44h68M6 12v32"/>';
  const link = '<path d="M34 28h22l6-3-6-3H34z"/>';
  const taper = '<path d="M24 4h32l9 48H15z"/>';
  const PARTS = {
    collar: [
      ['سادة بزرين', band + '<path d="M40 25v18"/>' + dot(46, 31) + dot(46, 38)],
      ['سادة بدون أزرار', band + '<path d="M40 25v18"/>'],
      ['قلاب', '<path d="M14 14l26-8 26 8-6 26-20-16-20 16zM40 6v18"/>'],
      ['سادة بزر واحد', band + '<path d="M40 25v18"/>' + dot(46, 34, 3)],
      ['قلاب ملكي', leaves('<path d="M20 12L6 44l20-6 14-21 14 21 20 6-14-32"/>')],
      ['قلاب رسمي قصير', leaves('<path d="M20 12l-4 18 14-1 10-12 10 12 14 1-4-18"/>')],
      ['قلاب مدور', leaves('<path d="M20 12L11 30q0 11 11 8l18-21 18 21q11 3 11-8L60 12"/>')],
      ['قلاب مفتوح واسع', leaves('<path d="M20 12L3 26l13 10 24-19 24 19 13-10-17-14"/>')],
      ['قلاب بأزرار', leaves('<path d="M20 12l-9 27 17-2 12-20 12 20 17 2-9-27"/>' + dot(17, 34, 1.8) + dot(63, 34, 1.8))],
      ['فرنسي', '<path d="M14 18c10-12 42-12 52 0v20q-18 2-22-16M14 18v20q18 2 22-16"/><path d="M14 18c12 9 40 9 52 0M40 25v24"/>' + dot(46, 36)],
      ['كويتي', low + '<path d="M40 29v22"/>' + dot(46, 36)],
      ['صيني', '<path d="M16 20q24-16 48 0v14q-18 8-22 2V23M16 20v14q18 8 22 2V23M40 38v16"/>'],
    ],
    cuff: [
      ['كفة سادة', cuffBox + '<path d="M22 12v32"/>'],
      ['كبك', cuffBox + '<path d="M22 12v32"/>' + link + '<circle cx="14" cy="34" r="2.5"/>'],
      ['بدون كبك', '<path d="M6 16h68M6 40h68M60 16v24"/>'],
      ['كفة بزرين', cuffBox + '<path d="M20 12v32M34 12v32"/><circle cx="13" cy="28" r="2.5"/><circle cx="27" cy="28" r="2.5"/>'],
      ['كبك مربع', '<path d="M74 12H6v32h68M28 12v32"/>' + dot(17, 28, 4)],
      ['كبك مشطوف', '<path d="M74 12H16L6 20v16l10 8h58M28 12v32"/>' + dot(17, 28, 4)],
      ['كبك دائري', '<path d="M74 12H22Q6 12 6 28t16 16h52M32 12v32"/>' + dot(19, 28, 4)],
      ['كبك فرنسي مقلوب', '<path d="M74 12H6v32h68M38 12v32M6 18h32M6 38h32"/>' + dot(22, 28, 4)],
      ['كفة بزر واحد', cuffBox + '<path d="M26 12v32"/>' + dot(16, 28, 3)],
      ['كبك مخفي', cuffBox + '<path d="M30 12v32"/><path d="M14 20v16M22 20v16" stroke-dasharray="3 3"/>'],
    ],
    placket: [
      ['مثلث بعراوي', pointed + ticks],
      ['مثلث بسحاب', pointed + '<path d="M40 6v38" stroke-width="7" stroke-dasharray="2 2"/>'],
      ['مربع بأزرار', square + '<circle cx="40" cy="14" r="2"/><circle cx="40" cy="27" r="2"/><circle cx="40" cy="40" r="2"/>'],
      ['مثلث مخفي', pointed],
      ['مربع مخفي', square],
      ['مثلث بأزرار', pointed + buttons],
      ['دائري مخفي', round],
      ['دائري بأزرار', round + buttons],
      ['رفيع بأزرار', '<path d="M34 3h12v50H34z"/>' + buttons],
    ],
    sleeve: [
      ['بكسرة وسط', taper + '<path d="M40 14v22M36 14h8M36 36h8"/>'],
      ['سادة', taper],
      ['بكسرتين', taper + '<path d="M34 14v26M46 14v26"/>'],
      ['ثلاث كسرات', taper + '<path d="M31 14v26M40 14v26M49 14v26"/>'],
      ['واسع', '<path d="M24 4h32l22 48H2z"/>'],
      ['ضيق', '<path d="M26 4h28l-4 48H30z"/>'],
    ],
    pocket: [
      ['جيب مشطوف', '<path d="M18 5h44v38l-9 9H27l-9-9zM18 14h44"/>'],
      ['جيب مربع', '<path d="M18 5h44v47H18zM18 14h44"/>'],
      ['جيب مدور', '<path d="M18 5h44v35q0 12-12 12H30q-12 0-12-12zM18 14h44"/>'],
      ['جيب مثلث', '<path d="M18 5h44v36L40 53 18 41zM18 14h44"/>'],
      ['جيب بغطاء', '<path d="M18 5h44v12L40 25 18 17zM20 20v32h40V20"/>'],
      ['جيب مع فتحة قلم', '<path d="M18 5h44v47H18zM18 14h44M30 14v38"/><path d="M24 2v22" stroke-width="4"/>'],
      ['جيب مخفي', '<path d="M22 8h36v40H22z" stroke-dasharray="4 4"/><path d="M26 14h28"/>'],
      ['بدون جيب', '<path d="M22 8h36v40H22z" stroke-dasharray="2 5"/><path d="M28 14l24 28M52 14L28 42"/>'],
    ],
  };
  // Whole garments, 80 x 110. Body with sleeves; each cut adds its collar and front.
  const robe = '<path d="M31 8L18 14 6 62l9 3 9-32-4 72h40l-4-72 9 32 9-3-12-48-13-6"/>';
  const stand = '<path d="M31 8V3q9 4 18 0v5q-9 4-18 0"/>';
  const front = (y, n) => `<path d="M37 9v${y}l3 4 3-4V9"/>` + Array.from({ length: n }, (_, i) => dot(40, 16 + i * 8, 1.4)).join('');
  const fold = '<path d="M31 7l-4 10 10-2 3-6 3 6 10 2-4-10q-9-5-18 0"/>';
  const THOBES = [
    ['سعودي', robe + stand + front(34, 3) + '<path d="M46 28h9v12l-4.5 3-4.5-3z"/>'],
    ['سعودي قلاب', robe + fold + front(34, 3) + '<path d="M46 28h9v12l-4.5 3-4.5-3z"/>'],
    ['سعودي عصري ضيق', '<path d="M31 8L20 14 11 63l7 2 9-32 1 22-2 50h28l-2-50 1-22 9 32 7-2-9-49-11-6"/>' + stand + front(30, 3)],
    ['مرودن نجدي', '<path d="M31 8L18 14 2 92l20-14 4-44-6 71h40l-6-71 4 44 20 14-16-78-13-6"/>' + stand + front(20, 2)],
    ['كويتي', robe + '<path d="M31 8q9 7 18 0q-9-7-18 0"/>' + front(30, 1) + '<path d="M46 28h9v9q-4.5 7-9 0z"/>'],
    ['قطري', robe + fold + front(42, 4)],
    ['بحريني', robe + stand + '<path d="M38 9v28h4V9"/><path d="M46 28h9v13h-9z"/>'],
  ];
  // How each seam looks, 60 x 14.
  const line = (y, dash = '5 3') => `<path d="M2 ${y}h56" stroke-dasharray="${dash}" stroke-width="1.6"/>`;
  const STITCHES = [
    ['حباكة', '<path d="M2 11l4-8 4 8 4-8 4 8 4-8 4 8 4-8 4 8 4-8 4 8 4-8 4 8 4-8 4 8" stroke-width="1.4"/>'],
    ['دعسة', line(7, '7 2')],
    ['جينز', line(4, '8 3') + line(10, '8 3') + '<path d="M2 7h56" stroke-width="4" opacity=".25"/>'],
    ['خيط واحد', line(7)],
    ['دبل (خيطين)', line(4) + line(10)],
    ['ثلاثة خيوط', line(2.5) + line(7) + line(11.5)],
    ['خياطة مخفية', line(7, '1 8')],
    ['دبل مع حشوة', line(3) + line(11) + '<path d="M2 7h56" stroke-width="3" stroke-dasharray="1 2" opacity=".5"/>'],
  ];
  const PART_KEYS = Object.keys(PARTS);
  const wrap = (list, i) => (((Number(i) || 0) % list.length) + list.length) % list.length;
  const variant = (key, i) => wrap(PARTS[key], i);
  const names = key => PARTS[key].map(([name]) => name);
  const partSvg = (key, i) => svg(`${key}-${variant(key, i)}`, PARTS[key][variant(key, i)][1]);
  const thobeNames = THOBES.map(([name]) => name);
  const thobeSvg = name => svg(`thobe-${thobeNames.indexOf(name)}`, (THOBES.find(x => x[0] === name) || [, ''])[1], 80, 110);
  const stitchNames = STITCHES.map(([name]) => name);
  const stitchSvg = name => svg(`stitch-${stitchNames.indexOf(name)}`, (STITCHES.find(x => x[0] === name) || [, ''])[1], 60, 14);
  const api = { PART_KEYS, partSvg, variant, names, thobeNames, thobeSvg, stitchNames, stitchSvg };
  if (typeof module === 'object') module.exports = api; else root.parts = api;
})(this);
