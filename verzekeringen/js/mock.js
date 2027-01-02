// Verzonnen gegevens voor de proef. Echte polissen komen hier nooit in: deze code is openbaar.
export const MENSEN = ['Rob', 'Partner'];
// verval = 'mm-dd'; let = aandachtspunt; stop = opgezegd
export const VERZEKERINGEN = [
  { id: 'auto', groep: 'Auto', naam: 'Auto met omnium', wie: 'samen', bij: 'Voorbeeld A', premie: 1200, per: 'jaar', verval: '03-15', kleur: '#338CED', dekt: ['Verplichte aansprakelijkheid', 'Omnium', 'Rechtsbijstand', 'Pechverhelping'], weten: [['Franchise', '€ 300'], ['Kilometers', 'tot 10.000 km per jaar']], tel: [['Pechdienst', '000 00 00 00']], let: 'Voorbeeld: kijk na of alle bestuurders op de polis staan.' },
  { id: 'brand', groep: 'Wonen', naam: 'Brandverzekering woning', wie: 'samen', bij: 'Voorbeeld A', premie: 480, per: 'jaar', verval: '06-01', kleur: '#FF8A4C', dekt: ['Brand', 'Storm en hagel', 'Waterschade'], weten: [['Franchise', '€ 300']], tel: [['Schade melden', '000 00 00 00']] },
  { id: 'fam', groep: 'Wonen', naam: 'Familiale verzekering', wie: 'samen', bij: 'Voorbeeld A', premie: 90, per: 'jaar', verval: '11-20', kleur: '#F5C542', dekt: ['Schade die jullie aan anderen veroorzaken'], weten: [['Franchise', '€ 300']], tel: [] },
  { id: 'hosp-1', groep: 'Gezondheid', naam: 'Hospitalisatie', wie: 'Rob', bij: 'Voorbeeld B', premie: 60, per: 'kwartaal', verval: '12-01', kleur: '#5BD68A', dekt: ['Eenpersoonskamer'], weten: [['Wachttijd', 'voorbij']], tel: [] },
  { id: 'hosp-2', groep: 'Gezondheid', naam: 'Hospitalisatie', wie: 'Partner', bij: 'Voorbeeld C', premie: 15, per: 'maand', verval: '01-31', kleur: '#3FC7C0', dekt: ['Tweepersoonskamer'], weten: [], tel: [] },
  { id: 'ssv-1', groep: 'Lening', naam: 'Schuldsaldo', wie: 'Rob', bij: 'Voorbeeld A', premie: 12, per: 'maand', verval: null, kleur: '#A78BFA', dekt: ['Betaalt (een deel van) de lening af bij overlijden'], weten: [['Polis eindigt op', '412'], ['Verzekerd', '50%']], tel: [] },
  { id: 'ssv-2', groep: 'Lening', naam: 'Schuldsaldo', wie: 'Partner', bij: 'Voorbeeld A', premie: 12, per: 'maand', verval: null, kleur: '#C084FC', dekt: ['Betaalt (een deel van) de lening af bij overlijden'], weten: [['Polis eindigt op', '738'], ['Verzekerd', '50%']], tel: [], let: 'Voorbeeld: kijk na aan welke lening de polis gekoppeld is.' },
  { id: 'reis', groep: 'Andere', naam: 'Reisverzekering', wie: 'samen', bij: null, premie: null, per: 'jaar', verval: null, kleur: '#F472B6', dekt: [], weten: [], tel: [] },
  { id: 'rb', groep: 'Andere', naam: 'Rechtsbijstand', wie: 'Rob', bij: 'Voorbeeld D', premie: null, per: 'jaar', verval: null, stop: true, kleur: '#9AA3AE', dekt: [], weten: [], tel: [], let: 'Voorbeeld: opgezegd, bevestiging nog niet ontvangen.' },
];
// hoe = waaraan de verzekering herkend is
export const AFSCHRIJVINGEN = [
  ['28 dec', 'Voorbeeld C', 15, 'hosp-2', 'bedrag en datum'], ['15 dec', 'Voorbeeld A, polis …738', 12.18, 'ssv-2', 'einde polisnummer'], ['15 dec', 'Voorbeeld A, polis …412', 11.84, 'ssv-1', 'einde polisnummer'],
  ['8 dec', 'Voorbeeld A, polis …905', 34.5, null, ''], ['1 dec', 'Voorbeeld B', 60, 'hosp-1', 'bedrag en datum'], ['28 nov', 'Voorbeeld C', 15, 'hosp-2', 'bedrag en datum'],
  ['20 nov', 'Voorbeeld A', 90, 'fam', 'bedrag en datum'], ['15 nov', 'Voorbeeld A, polis …738', 12.11, 'ssv-2', 'einde polisnummer'], ['15 nov', 'Voorbeeld A, polis …412', 11.79, 'ssv-1', 'einde polisnummer'],
].map(([dag, tekst, bedrag, v, hoe], i) => ({ i, dag, tekst, bedrag, v, hoe }));
