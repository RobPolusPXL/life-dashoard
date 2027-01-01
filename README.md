# Mijn dashboard

Eén webapp voor verbruik, loon en sparen, met één Google-login. Voegt [verbruik-dashboard](https://github.com/RobPolusPXL/verbruik-dashboard)
en [loon-dashboard](https://github.com/RobPolusPXL/loon-dashboard) samen. Er staan geen persoonlijke gegevens in deze repo.

- `js/` – de schil: login (`kern.js`), menu en routes (`app.js`), startscherm (`overzicht.js`), gedeelde kaarten en grafieken
- `verbruik/`, `loon/`, `sparen/` – de onderdelen; elk exporteert `gebruiker(u)`, `toon()` en `samenvatting()`
- `css/` – `app.css` (schil), `basis.css` (Overzicht, Loon, Sparen), `verbruik.css`, `sparen.css`

## Data

Zelfde Firebase-project als de losse apps (`verbruik-dashboard`), alles onder `users/{uid}`:
`maanden`, `loonfiches`, `werk`, `instellingen` en `sparen`. De regels staan in `firestore.rules`.

`verbruik/js/indexen.js` wordt elke dag bijgewerkt door `.github/workflows/indexen.yml`.

## Online zetten

Settings → Pages → Deploy from a branch → `main` / `(root)`. De app staat dan op `https://robpoluspxl.github.io/life-dashoard/`.

## Lokaal testen

Testbestanden `verbruik.json`, `loon.json` en `sparen.json` in `demo/` (niet in git) zetten en openen met `?demo`.

## Lettertype voor vlaggen

`fonts/vlaggen.woff2`: [Twemoji Country Flags](https://github.com/talkjs/country-flag-emoji-polyfill), tekeningen van Twemoji (CC-BY 4.0).
