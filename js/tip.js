// Tooltip bij aanraken of muis, voor elk element met data-tip.
const tip = document.getElementById('tip');
export const tipStaat = { aanwijzer: 'mouse', doel: null }; // doel: element waarvan de tooltip na een tik openstaat
let actief = null;

export function verbergTip() { tip.hidden = true; tipStaat.doel = null; actief?.classList.remove('actief'); actief = null; }

function toonTip(e) {
  const el = e.target.closest?.('[data-tip]');
  if (actief !== el) actief?.classList.remove('actief');
  actief = el;
  if (!el) { tip.hidden = true; return; }
  // Kolommen in een SVG-grafiek: altijd 8 pixels afgerond, hoe de grafiek ook uitgerekt is.
  if (el.matches('rect.kolom')) { const m = el.getScreenCTM(); el.setAttribute('rx', 8 / m.a); el.setAttribute('ry', 8 / m.d); }
  el.classList.add('actief');
  tip.textContent = el.dataset.tip;
  tip.hidden = false;
  // Eerst linksboven zetten: anders meet je alleen de restruimte tot de rand.
  tip.style.left = '0px'; tip.style.top = '0px';
  const w = tip.offsetWidth;
  const x = e.clientX + 14 + w + 8 > innerWidth ? e.clientX - 14 - w : e.clientX + 14;
  const y = e.clientY - tip.offsetHeight - 14;
  tip.style.left = Math.max(8, x) + 'px';
  tip.style.top = (y < 8 ? e.clientY + 18 : y) + 'px';
}
document.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') toonTip(e); });
document.addEventListener('pointerdown', (e) => {
  tipStaat.aanwijzer = e.pointerType;
  if (!e.target.closest?.('[data-tip]')) tipStaat.doel = null;
  toonTip(e);
});
document.addEventListener('focusin', (e) => {
  const el = e.target.closest?.('[data-tip]');
  if (!el) return;
  const r = el.getBoundingClientRect();
  toonTip({ target: el, clientX: r.left + r.width / 2, clientY: r.top });
});
document.addEventListener('scroll', verbergTip, { passive: true });
