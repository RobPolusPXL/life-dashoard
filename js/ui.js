// Bouwstenen in de stijl van Verbruik thuis: tegels en kaarten.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// t: { label, waarde (HTML), detail, kleur, hoofd, href }
export function tegels(lijst) {
  return `<div class="tegels">${lijst.filter(Boolean).map((t) => {
    const tag = t.href ? 'a' : 'div';
    return `<${tag} class="tegel${t.hoofd ? ' hoofd' : ''}"${t.href ? ` href="${esc(t.href)}"` : ''}>
      <div class="tl">${t.kleur ? `<i style="background:${t.kleur}"></i>` : ''}${esc(t.label)}</div>
      <div class="tw">${t.waarde}</div>${t.detail ? `<div class="td">${t.detail}</div>` : ''}</${tag}>`;
  }).join('')}</div>`;
}

// Kaart met titel; opties: { sub, breed, href, id, extra }
export function kaart(titel, inhoud, { sub = '', breed = false, href = '', extra = '' } = {}) {
  if (!inhoud) return '';
  const tag = href ? 'a' : 'section';
  return `<${tag} class="kaart${breed ? ' breed' : ''}${extra ? ` ${extra}` : ''}"${href ? ` href="${esc(href)}"` : ''}>
    ${titel ? `<div class="kaart-kop"><h2>${esc(titel)}</h2>${sub ? `<span>${sub}</span>` : ''}</div>` : ''}
    ${inhoud}</${tag}>`;
}

// Op brede schermen (css/breed.css) telt een rij 4 vakken: een brede kaart neemt er 2, een gewone 1.
// Past een kaart niet meer, dan schuift een latere die wel past naar voren; wat overblijft, krijgen de laatste kaarten van de rij.
export function raster(...kaarten) {
  const rest = kaarten.filter((k) => k && k.trim()).map((html, i) => ({ html, i, b: /^\s*<\w+ class="kaart breed/.test(html) ? 2 : 1 }));
  const plaats = [];
  let volgorde = 0;
  while (rest.length) {
    const rij = []; let vrij = 4;
    for (let i = 0; i < rest.length && vrij;) { if (rest[i].b <= vrij) { vrij -= rest[i].b; rij.push(...rest.splice(i, 1)); } else i++; }
    for (let i = rij.length - 1; vrij; i = i ? i - 1 : rij.length - 1, vrij--) rij[i].b++;
    for (const k of rij) plaats[k.i] = k.html.replace(/^\s*<\w+/, (m) => `${m} style="--b:${k.b};--o:${volgorde++}"`);
  }
  return `<div class="raster">${plaats.join('')}</div>`;
}

export const terugKnop = (href, extra = '') => `<a class="terug" href="${esc(href)}" aria-label="Terug"${extra}>
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></a>`;
