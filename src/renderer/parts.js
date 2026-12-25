// Original line drawings of the garment details; several shapes per part, chosen with arrows.
(function (root) {
  const svg = (id, body) => `<svg data-part="${id}" viewBox="0 0 80 56" width="80" height="56" fill="none" stroke="#000" stroke-width="2">${body}</svg>`;
  const band = '<ellipse cx="40" cy="16" rx="30" ry="9"/><path d="M10 16v18c0 12 60 12 60 0V16"/>';
  const pointed = '<path d="M28 3h24v43l-12 8-12-8z"/><path d="M32 3v41l8 5 8-5V3"/>';
  const cuffBox = '<path d="M6 12h68M6 44h68M6 12v32"/>';
  const taper = '<path d="M24 4h32l9 48H15z"/>';
  const PARTS = {
    collar: [band + '<path d="M40 25v18"/><circle cx="46" cy="31" r="2.5" fill="#000"/><circle cx="46" cy="38" r="2.5" fill="#000"/>',
      band + '<path d="M40 25v18"/>',
      '<path d="M14 14l26-8 26 8-6 26-20-16-20 16zM40 6v18"/>',
      band + '<path d="M40 25v18"/><circle cx="46" cy="34" r="3" fill="#000"/>'],
    placket: [pointed + '<path d="M37 12h6M37 21h6M37 30h6M37 39h6" stroke-width="3"/>',
      pointed + '<path d="M40 6v38" stroke-width="7" stroke-dasharray="2 2"/>',
      '<path d="M28 3h24v50H28zM32 3v46h16V3"/><circle cx="40" cy="14" r="2"/><circle cx="40" cy="27" r="2"/><circle cx="40" cy="40" r="2"/>',
      pointed],
    cuff: [cuffBox + '<path d="M22 12v32"/>',
      cuffBox + '<path d="M22 12v32M34 28h22l6-3-6-3H34z"/><circle cx="14" cy="34" r="2.5"/>',
      '<path d="M6 16h68M6 40h68M60 16v24"/>',
      cuffBox + '<path d="M20 12v32M34 12v32"/><circle cx="13" cy="28" r="2.5"/><circle cx="27" cy="28" r="2.5"/>'],
    sleeve: [taper + '<path d="M40 14v22M36 14h8M36 36h8"/>', taper, taper + '<path d="M34 14v26M46 14v26"/>'],
    pocket: ['<path d="M18 5h44v38l-9 9H27l-9-9zM18 14h44"/>', '<path d="M18 5h44v47H18zM18 14h44"/>',
      '<path d="M18 5h44v35q0 12-12 12H30q-12 0-12-12zM18 14h44"/>', '<path d="M18 5h44v36L40 53 18 41zM18 14h44"/>'],
  };
  const PART_KEYS = Object.keys(PARTS);
  const variant = (key, i) => (((Number(i) || 0) % PARTS[key].length) + PARTS[key].length) % PARTS[key].length;
  const partSvg = (key, i) => svg(`${key}-${variant(key, i)}`, PARTS[key][variant(key, i)]);
  const api = { PART_KEYS, partSvg, variant };
  if (typeof module === 'object') module.exports = api; else root.parts = api;
})(this);
