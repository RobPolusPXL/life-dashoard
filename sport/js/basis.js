// Gedeeld door het overzicht en de detailpagina.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nf = (v, d = 0) => new Intl.NumberFormat('nl-BE', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
export const duur = (s) => { if (s == null) return ''; const m = Math.round(s / 60); return m >= 60 ? `${nf(Math.floor(m / 60))} u ${String(m % 60).padStart(2, '0')}` : `${m} min`; };
export const klok = (s) => { s = Math.round(s ?? 0); const u = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${u ? `${u}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`; };
export const datum = (d, o = { day: 'numeric', month: 'long', year: 'numeric' }) => new Intl.DateTimeFormat('nl-BE', o).format(new Date(String(d).replace(' ', 'T')));
export const GROEP = {
  fiets: { naam: 'Fietsen', kleur: '#338ced' }, binnen: { naam: 'Binnen fietsen', kleur: '#22d3ee' }, loop: { naam: 'Lopen', kleur: '#ec4899' }, wandel: { naam: 'Wandelen', kleur: '#84cc16' },
  zwem: { naam: 'Zwemmen', kleur: '#a855f7' }, kracht: { naam: 'Kracht en fitness', kleur: '#f2d14c' }, andere: { naam: 'Andere', kleur: '#7A828F' },
};
export const groepVan = (a) => {
  const s = a.s ?? '';
  if (/virtual_ride|indoor_cycling|spin/.test(s)) return 'binnen';
  if (/cycl|bik|bmx|ride/.test(s)) return 'fiets';
  if (/run/.test(s)) return 'loop';
  if (/walk|hik|mountaineer/.test(s)) return 'wandel';
  if (/swim/.test(s)) return 'zwem';
  if (/strength|fitness|cardio|yoga|pilates|hiit|elliptical|stair|rowing/.test(s)) return 'kracht';
  return 'andere';
};
