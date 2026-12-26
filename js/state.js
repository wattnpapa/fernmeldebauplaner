// state.js – Datenmodell, Projektverwaltung, LocalStorage, Undo

import { neueStromangabe } from './strom.js';
import { neueRichtfunkangabe, BAND_ALIAS } from './richtfunk.js';
import { STANDARD_SYMBOL, symbolBekannt } from './symbols.js';
import {
  QUERUNG_STANDARD, BAUWEISE_STANDARD, QUERUNG_BAUWEISEN, materialById, PRUEFARTEN
} from './vorschrift.js';
import { flaechenartById } from './flaechen-vorlagen.js';
import {
  bosBandById, BAND_STANDARD as BOS_BAND, GEGENSTELLE_STANDARD, gegenstelleById
} from './bosfunk.js';
import { gueltigerUmkreis } from './ausbreitung.js';

export const SCHEMA = 22;
const KEY_PROJEKTE = 'fbp.projekte.v1';
const KEY_AKTIV    = 'fbp.aktiv.v1';
const KEY_VERLAUF  = 'fbp.verlauf.v1';   // Rückgängig-Verlauf, im Sitzungsspeicher
const VERLAUF_SICHERN = 15;
const KEY_DATEI    = 'fbp.dateisicherung.v1';

/** Grobes Kontingent, das Browser je Website für den localStorage bereitstellen */
export const SPEICHER_KONTINGENT = 5 * 1024 * 1024;

/* Trommellänge und Gewicht der vier Kabelarten des THW stehen im
   Ausbildungshandbuch Kabelbau, Kapitel 3.1 (Tabellen 1 bis 4). Sie sind
   Vorgabewerte für eine neue Strecke – maßgebend bleibt, was am Bau steht. */
export const KABELTYPEN = [
  { id: 'fk2',    name: 'Feldkabel 2-adrig (FK 1×2)', kurz: 'FK',      trommel: 800,  gewicht: 14,   zuschlag: 15, leistung: 900 },
  { id: 'ffk',    name: 'Feldfernkabel (FFK, auch FK 2×2)', kurz: 'FFK', trommel: 400, gewicht: 60, zuschlag: 15, leistung: 700 },
  { id: 'ak',     name: 'Anschlusskabel (AK 10×2)',   kurz: 'AK',      trommel: 230,  gewicht: 60,   zuschlag: 10, leistung: 500 },
  { id: 'vk',     name: 'Verbindungskabel (VK 10×2)', kurz: 'VK',      trommel: 200,  gewicht: 56,   zuschlag: 10, leistung: 500 },
  { id: 'lwl',    name: 'Lichtwellenleiter (LWL)',    kurz: 'LWL',     trommel: 500,  zuschlag: 20, leistung: 500 },
  { id: 'lan',    name: 'Netzwerkkabel (Cat.)',       kurz: 'LAN',     trommel: 100,  zuschlag: 15, leistung: 600 },
  { id: 'koax',   name: 'Koaxialkabel / Antennenzuleitung', kurz: 'Koax', trommel: 100, zuschlag: 15, leistung: 500 },
  { id: 'strom',  name: 'Stromleitung / Leitungsroller', kurz: 'Strom', trommel: 50,  zuschlag: 15, leistung: 600 },
  { id: 'sonst',  name: 'Sonstige Leitung',           kurz: 'Sonst.',  trommel: 500,  zuschlag: 15, leistung: 700 },
  /* Die Richtfunkstrecke ist eine Leitungsart ohne Leitung: sie führt wie ein
     Kabel von Punkt zu Punkt, wird aber nicht verlegt – kein Bauzuschlag, keine
     Trommel, keine Verlegeleistung. Als eigene Art statt eines eigenen
     Objekts, damit Liste, Undo, Bauauftrag und Export sie ohne zweiten Weg
     mitnehmen. Die Nullen sind die Vorgaben, die das Formular beim Wechsel der
     Art mitzieht. */
  { id: 'richtfunk', name: 'WLAN-Richtfunk (Funkstrecke)', kurz: 'Funk', funk: true, trommel: 0, zuschlag: 0, leistung: 0 }
];

export const VERLEGEARTEN = [
  { id: 'boden', name: 'Bodenverlegung (offen)' },
  { id: 'erd',   name: 'Erdverlegung / Graben' },
  { id: 'ober',  name: 'Oberirdisch / Abspannung' },
  { id: 'gem',   name: 'Gemischt' }
];

/* `zeichen` nennt das taktische Zeichen, das die Karte zusätzlich zur Punktmarke
   an den Punkt setzt. Der Verteiler ist die einzige Punktart, für die die
   Sammlung ein eigenes Zeichen führt – und die einzige, die im Lagebild einer
   Fernmeldeleitung eine Anlage und nicht bloß eine Stelle der Trasse ist. Das
   Buchstabenkürzel allein sagt das niemandem, der die Karte nicht geplant hat. */
export const PUNKTARTEN = [
  { id: 'start',     name: 'Anfangspunkt',              kurz: 'A'  },
  { id: 'punkt',     name: 'Trassenpunkt',              kurz: '·'  },
  { id: 'muffe',     name: 'Muffe / Verbindung',        kurz: 'M'  },
  { id: 'verteiler', name: 'Verteiler / Endverzweiger', kurz: 'V',  zeichen: 'fernmeldewesen/verteiler' },
  { id: 'querung',   name: 'Querung / Kreuzung',          kurz: 'Q'  },
  { id: 'mast',      name: 'Mast / Hochführung',        kurz: 'H'  },
  { id: 'reserve',   name: 'Kabelreserve',              kurz: 'R'  },
  /* „Sonstiges“ ist für den Bauort da: der Trupp nimmt auf, was am Ort steht,
     und nicht jede Stelle hat einen Namen im Plan – eine Erdung, eine Durchführung
     durch einen Zaun, ein Übergabepunkt an fremdes Gerät. Ohne diese Art landete
     all das als „Trassenpunkt“ mit Bemerkung, und der Bogen unterschied es nicht
     mehr von einem Punkt, an dem nichts weiter war. */
  { id: 'sonstiges', name: 'Sonstiges',                 kurz: 'S'  },
  { id: 'ziel',      name: 'Endpunkt',                  kurz: 'E'  },
  /* „Art noch offen“ gibt es nur am AUFGENOMMENEN Punkt, deshalb `nurIst`: die
     Planung kennt keinen Punkt ohne Art, dort setzt ihn jemand am Schreibtisch.
     Am Bauort ist es der Ausgangszustand jeder Aufnahme. Vorher stand dort
     „Trassenpunkt“ vorbelegt – wer an der Muffe steht, unterbrochen wird und
     „Fertig“ drückt, hatte damit eine Muffe als Trassenpunkt dokumentiert, und
     zwar als Aussage des Trupps. Dasselbe Argument, aus dem die Bauweise keine
     Vorgabe bekommt (siehe `neuerIstPunkt`): ein leeres Feld sagt „hier gehört
     etwas hin“, ein vorbelegtes behauptet etwas. Das Fragezeichen steht dafür
     auch auf der Marke – so ist am Verlauf abzulesen, wo noch etwas fehlt. */
  { id: 'offen',     name: 'Art noch offen',            kurz: '?', nurIst: true }
];

/** Die Arten, die ein GEPLANTER Punkt annehmen kann – ohne die des Bauorts */
export const PLANPUNKTARTEN = PUNKTARTEN.filter(a => !a.nurIst);

/* Die Reihenfolge, in der neue Strecken ihre Farbe bekommen. Zwei aufeinander
   folgende Farben unterscheiden sich im Farbton um mindestens 75° UND in der
   Helligkeit um mindestens 1,45:1. Vorher folgte auf Rot das Blau und dann das
   Grün – Rot und Grün liegen in der Helligkeit bei 1,21:1 und sind bei
   Rot-Grün-Schwäche, in Graustufen und bei Sonne auf dem Schirm dieselbe
   Linie. Gespeichert wird die Farbe an jeder Strecke selbst; die Reihenfolge
   gilt also nur für neu angelegte, eine bestehende Planung behält ihr Bild.
   Die Nummer der Strecke entlang der Linie zu wiederholen hätte dasselbe
   erreicht, aber eine weitere Schicht Beschriftung über Teillängen,
   Kabelzeichen und Schilder gelegt, die schon um Platz ringen. */
export const FARBEN = [
  '#d32f2f', '#7b1fa2', '#f57c00', '#388e3c', '#5d4037',
  '#1976d2', '#afb42b', '#c2185b', '#0097a7', '#455a64'
];

/* Wie weit der Bau dieser Strecke ist. Die vier Stufen folgen dem Ablauf des
   Handbuchs Feldfernkabelbau: gebaut wird gemeldet (3.5), übergeben ist die
   Leitung erst, wenn die Übernahmemessungen abgeschlossen sind – deshalb sind
   „gebaut“ und „übergeben“ zwei Stufen und nicht eine. */
export const BAUSTAENDE = [
  { id: 'offen',      name: 'noch nicht begonnen', kurz: 'offen' },
  { id: 'laeuft',     name: 'im Bau',              kurz: 'im Bau' },
  { id: 'gebaut',     name: 'gebaut',              kurz: 'gebaut' },
  { id: 'uebergeben', name: 'übergeben',           kurz: 'übergeben' }
];

/* Woher die Koordinate eines Ist-Punktes stammt. Die drei sind unterschiedlich
   genau – der Standort des Geräts auf etwa 5 bis 10 m unter freiem Himmel,
   unter Bewuchs deutlich schlechter –, und wer später eine Abweichung von 15 m
   beurteilt, muss wissen, ob sie gemessen oder getippt ist.

   „Standort“ und nicht „Peilung“: eine Peilung ist im Fernmeldebau die
   Richtung in Grad, mit der eine Antenne ausgerichtet wird (siehe
   `js/missweisung.js`). Für die Ortung durch das Gerät sagt der Bestand
   durchweg „Standort“ – am Werkzeug, in der Meldung und im Datenschutz. */
export const ISTQUELLEN = [
  { id: 'plan',     name: 'wie geplant bestätigt',  kurz: 'Plan' },
  { id: 'standort', name: 'Standort des Geräts',    kurz: 'Standort' },
  { id: 'karte',    name: 'auf der Karte gesetzt',  kurz: 'Karte' },
  /* Die vierte Herkunft kam mit dem Baunachweis auf Papier (Schema 19): fällt
     das Gerät aus, schreibt der Trupp die gebaute Lage als MGRS auf den Bogen,
     und abends wird sie abgetippt. Das ist weder gemessen noch getippt – es
     ist abgeschrieben, mit der Genauigkeit dessen, der draußen die Karte
     gelesen hat. Sie steht hinten, damit `istquelleById` für Unbekanntes
     weiter auf „Karte“ fällt. */
  { id: 'papier',   name: 'vom Baunachweis abgeschrieben', kurz: 'Papier' }
];

/* Früher wurde das Feldfernkabel zusätzlich als eigener Typ „FK 2×2“ geführt.
   Beides ist dasselbe Kabel, der alte Schlüssel bleibt nur als Verweis erhalten. */
export const KABEL_ALIAS = { fk4: 'ffk' };

/* Kartenkennungen, die es kurz gab und die in gespeicherten Planungen liegen
   können: „GeoPortal DE" hieß die basemap.de-Ebene zwei Tage lang, „DWD Topo"
   war nie lieferfähig und ist wieder draußen. Ein unbekannter Wert würde das
   Auswahlfeld leer lassen. */
const BASISKARTE_ALIAS = { geoportal_de: 'basemapde', dwd_topo: 'topplus' };

const kabelById = id => {
  const schluessel = KABEL_ALIAS[id] || id;
  return KABELTYPEN.find(k => k.id === schluessel) || KABELTYPEN[0];
};
export { kabelById };
export const punktartById = id => PUNKTARTEN.find(p => p.id === id) || PUNKTARTEN[1];
export const baustandById = id => BAUSTAENDE.find(b => b.id === id) || BAUSTAENDE[0];

/* Eine kurze Kennung des geplanten Verlaufs: Name, Leitungsart und Punkte.
   Sie steht im Kopf jedes Auftragsblatts und im Bau-Reiter – so sieht der
   Trupp am Bauort, ob Papier und Gerät denselben Plan tragen, und der Planer,
   ob der Trupp noch nach dem alten baut. Im Audit war eine Planänderung nach
   dem Druck am Papier unsichtbar („Stand –“ auf allen Blättern).
   Eine Prüfsumme (djb2), keine Sicherung: sie soll eine Änderung bemerken.

   Gerechnet wird auf den Koordinaten, die der Link trägt – erst auf sechs
   Stellen gerundet wie `rund` in teilen.js, dann auf fünf. Direkt auf fünf
   gerundet lag die Kennung beim Trupp neben der des Planers, sobald die
   sechste Stelle über die Rundungsgrenze kippte: 51,80375474 gab beim Planer
   51,80375, über den Link 51,803755 und damit 51,80376 – derselbe Plan mit
   zwei Kennungen, und der Trupp hielt seinen Auftrag für veraltet. Die zweite
   Rundung ändert die Kennung nur in genau diesen Fällen; alle anderen
   gedruckten Blätter behalten ihre. */
const wieImLink = n => (Math.round(n * 1e6) / 1e6).toFixed(5);
export function planKennung(strecken) {
  const text = JSON.stringify((strecken || []).map(s => [
    s.name, s.kabeltyp, (s.punkte || []).map(pt => [wieImLink(pt.lat), wieImLink(pt.lng), pt.art])
  ]));
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (((h << 5) + h) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36).toUpperCase().slice(-4).padStart(4, '0');
}
export const istquelleById = id => ISTQUELLEN.find(q => q.id === id) || ISTQUELLEN[2];

/* Aus dem Zufall des Betriebssystems und nicht aus `Math.random()`: an der
   Kennung hängt, welcher Punkt, welche Strecke und welche Meldung gemeint ist –
   auch über den Link zwischen zwei Geräten. Zwei Geräte, die dieselbe Folge
   würfeln, träfen sich sonst im selben Namen. Gestalt und Länge bleiben, an
   ihnen hängen gespeicherte Planungen. */
export function id() {
  const zufall = crypto.getRandomValues(new Uint8Array(7));
  return 'x' + Array.from(zufall, z => (z % 36).toString(36)).join('') +
    Date.now().toString(36).slice(-4);
}

const heute = () => new Date().toISOString().slice(0, 10);

export function neuesProjekt(name = 'Neue Planung') {
  return {
    version: SCHEMA,
    id: id(),
    name,
    erstellt: new Date().toISOString(),
    geaendert: new Date().toISOString(),
    kopf: {
      einsatz: '', ort: '', datum: heute(), ersteller: '',
      einheit: '', auftragNr: '', fernmeldezone: '',
      /* Kopfangaben der technischen Fernmeldeskizze nach KatS-Dv 861, Anlage 7:
         Datum-Zeit-Gruppe des Planungsstandes, „Für die Richtigkeit“, Einstufung. */
      stand: '', fdr: '', vsgrad: '',
      bemerkung: ''
    },
    ansicht: { lat: 51.1657, lng: 10.4515, zoom: 6, basemap: 'topplus' },
    optionen: {
      teillaengen: true, gesamtlaenge: true, punktnummern: true, punktnamen: true, gitter: false,
      bilder: true, koordformat: 'mgrs', symbolgroesse: 1,
      /* Das Streckenschild steht von Haus aus an der Trasse: abgerückt
         braucht es Platz, den eine Karte voller Strecken nicht überall hat.
         Wer eine eng geführte Trasse plant, rückt es ab (0, 1 oder 2). */
      beschriftungsabstand: 0
    },
    einsatzabschnitte: [],
    zeichengruppen: [],
    strecken: [],
    zeichen: [],
    flaechen: [],
    relaisstellen: [],
    bilder: []
  };
}

/* Einsatzabschnitte gliedern eine große Planung in Zuständigkeiten. Sie sind
   freiwillig: eine Planung ohne Abschnitte verhält sich wie bisher, jede
   Strecke steht dann für sich.

   Seit Schema 17 können sie ineinander liegen: `uebergeordnet` zeigt auf den
   Abschnitt darüber, `null` auf die oberste Ebene. Ein Elternverweis statt
   einer geschachtelten Liste, weil alles andere – Strecken, Zeichen, Flächen,
   Relaisstellen, der Link-Codec, die Migration – weiter nur EINE flache Liste
   von Abschnitten kennt und eine Kennung darin. Die Tiefe ist auf vier Ebenen
   begrenzt: das ist die Führungsorganisation eines Einsatzes (Einsatzleitung,
   Einsatzabschnitt, Unterabschnitt, Einsatzstelle), und eine Seitenleiste
   von 300 px trägt auch nicht mehr Einrückung. */
export const ABSCHNITT_EBENEN = 4;

export function neuerEinsatzabschnitt(projekt, uebergeordnet = null) {
  const alle = projekt.einsatzabschnitte || [];
  const geschwister = alle.filter(a => (a.uebergeordnet || null) === (uebergeordnet || null));
  return {
    id: id(),
    name: uebergeordnet
      ? `Unterabschnitt ${geschwister.length + 1}`
      : `Einsatzabschnitt ${geschwister.length + 1}`,
    leiter: '',
    farbe: FARBEN[alle.length % FARBEN.length],
    bemerkung: '',
    sichtbar: true,
    uebergeordnet: uebergeordnet || null
  };
}

export const abschnittById = (p, aid) =>
  (p && aid ? (p.einsatzabschnitte || []).find(a => a.id === aid) : null) || null;

/** Die Abschnitte unmittelbar unter `aid`; `null` liefert die oberste Ebene. */
export function unterabschnitte(p, aid) {
  return (p.einsatzabschnitte || []).filter(a => (a.uebergeordnet || null) === (aid || null));
}

/** Die Kette über einem Abschnitt, von der obersten Ebene bis zum Abschnitt
 *  unmittelbar darüber – ohne ihn selbst. Bricht bei einem Kreis ab, statt
 *  sich darin zu drehen: die Migration löst Kreise auf, aber ein Rückgängig
 *  kann einen Zwischenstand zurückholen, der nie durch sie gegangen ist. */
export function abschnittEltern(p, aid) {
  const kette = [];
  const gesehen = new Set([aid]);
  let ea = abschnittById(p, aid);
  while (ea && ea.uebergeordnet && !gesehen.has(ea.uebergeordnet)) {
    gesehen.add(ea.uebergeordnet);
    ea = abschnittById(p, ea.uebergeordnet);
    if (ea) kette.unshift(ea);
  }
  return kette;
}

/** Ebene eines Abschnitts: 1 ist die oberste. */
export const abschnittTiefe = (p, aid) => abschnittEltern(p, aid).length + 1;

/** Die Kennungen des Abschnitts und aller darunter – der ganze Ast. */
export function abschnittBaum(p, aid) {
  const baum = new Set();
  const stapel = [aid];
  while (stapel.length) {
    const k = stapel.pop();
    if (baum.has(k)) continue;
    baum.add(k);
    unterabschnitte(p, k).forEach(a => stapel.push(a.id));
  }
  return baum;
}

/** Wie tief der Ast unter `aid` reicht, den Abschnitt selbst mitgezählt. */
export function astHoehe(p, aid) {
  const unter = unterabschnitte(p, aid);
  return 1 + (unter.length ? Math.max(...unter.map(a => astHoehe(p, a.id))) : 0);
}

const nachNameDe = (a, b) =>
  (a.name || '').localeCompare(b.name || '', 'de', { numeric: true, sensitivity: 'base' });

/** Alle Abschnitte in Baumfolge: jeder gefolgt von seinem Ast, Geschwister
 *  alphabetisch. Das ist die Reihenfolge jeder Auswahlliste und jedes
 *  Ausdrucks – sonst stünde ein Unterabschnitt irgendwo zwischen fremden. */
export function abschnitteGeordnet(p, aid = null) {
  return unterabschnitte(p, aid).sort(nachNameDe)
    .flatMap(a => [a, ...abschnitteGeordnet(p, a.id)]);
}

/** Der volle Name mit allem darüber: „Nord › Unterabschnitt 2“. Am Bauauftrag
 *  und in der Datei sagt „Unterabschnitt 2“ allein nicht, wo er liegt. */
export function abschnittPfad(p, aid, trenner = ' › ') {
  const ea = abschnittById(p, aid);
  return ea ? [...abschnittEltern(p, aid), ea].map(a => a.name).join(trenner) : '';
}

/* Liegen zwei Abschnitte auf einer Linie – ist der eine der andere oder über
   ihm? `null` steht für das gemeinsame Lagebild und liegt auf jeder Linie.
   Das ist die Regel, nach der ein Zeichen zu einem Abschnitt gehört: was der
   Abschnitt darüber gesetzt hat, gilt für alle darunter, und was darunter
   steht, gehört mit zum Abschnitt darüber – nur der Nachbar bleibt draußen. */
export function aufEinerLinie(p, a, b) {
  if (!a || !b || a === b) return true;
  return abschnittEltern(p, a).some(x => x.id === b) ||
         abschnittEltern(p, b).some(x => x.id === a);
}

/* Elternverweise geraderücken: unbekannt, im Kreis oder tiefer als die
   erlaubten Ebenen wird zur obersten Ebene. Ein Kreis wäre eine Klammer, die
   nirgends in der Liste erscheint – ihre Strecken wären unsichtbar. */
export function abschnitteBereinigen(liste) {
  const bekannt = new Set(liste.map(a => a.id));
  for (const a of liste) if (!bekannt.has(a.uebergeordnet)) a.uebergeordnet = null;
  const p = { einsatzabschnitte: liste };
  for (const a of liste) {
    const gesehen = new Set([a.id]);
    let k = a.uebergeordnet;
    while (k && !gesehen.has(k)) { gesehen.add(k); k = (abschnittById(p, k) || {}).uebergeordnet; }
    if (k) a.uebergeordnet = null;
  }
  for (const a of liste) if (abschnittTiefe(p, a.id) > ABSCHNITT_EBENEN) a.uebergeordnet = null;
  return liste;
}

/* Zeichengruppen liegen quer zum Einsatzabschnitt: der sagt, wer zuständig ist,
   die Gruppe, was im Lagebild zusammengehört – „Kräfte“, „Gefahrenstellen“,
   „Fernmeldemittel“. Deshalb ein eigenes Feld statt einer zweiten Bedeutung des
   Abschnitts: ein Zeichen des Abschnitts Nord kann eine Gefahrenstelle sein, und
   beim Ausblenden aller Gefahrenstellen darf der Abschnitt nicht mitgehen.
   Sie sind ebenso freiwillig wie die Abschnitte – ohne sie bleibt die
   Zeichenliste, was sie war. */
export function neueZeichengruppe(projekt) {
  const n = (projekt.zeichengruppen || []).length;
  return {
    id: id(),
    name: `Zeichengruppe ${n + 1}`,
    farbe: FARBEN[n % FARBEN.length],
    bemerkung: '',
    sichtbar: true
  };
}

export const zeichengruppeById = (p, gid) =>
  (p && gid ? (p.zeichengruppen || []).find(g => g.id === gid) : null) || null;

/** Alle Zeichen einer Gruppe; `null` liefert die nicht gruppierten. */
export function zeichenInGruppe(p, gid) {
  return p.zeichen.filter(z => (z.gruppe || null) === (gid || null));
}

const gehoertZu = (x, aid) => (x.abschnitt || null) === (aid || null);

/** Alle Strecken eines Abschnitts; `null` liefert die nicht zugeteilten. */
export function streckenIm(p, aid) { return p.strecken.filter(s => gehoertZu(s, aid)); }

/** Ebenso für die taktischen Zeichen */
export function zeichenIm(p, aid) { return p.zeichen.filter(z => gehoertZu(z, aid)); }

/** Und für die Flächen */
export function flaechenIm(p, aid) { return (p.flaechen || []).filter(f => gehoertZu(f, aid)); }

/* Der ganze Ast: was dem Abschnitt selbst und allem darunter zugeteilt ist.
   Das ist der Umfang eines Sammelauftrags, einer Datei und einer Lagekarte –
   wer den Abschnitt Nord druckt, will dessen Unterabschnitte mit auf dem
   Blatt. `null` bleibt, was es war: die nicht zugeteilten. */
function imAst(p, liste, aid) {
  if (!aid) return liste.filter(x => gehoertZu(x, null));
  const baum = abschnittBaum(p, aid);
  return liste.filter(x => baum.has(x.abschnitt));
}
export function streckenUnter(p, aid) { return imAst(p, p.strecken, aid); }
export function zeichenUnter(p, aid) { return imAst(p, p.zeichen, aid); }
export function flaechenUnter(p, aid) { return imAst(p, p.flaechen || [], aid); }
export function relaisstellenUnter(p, aid) { return imAst(p, p.relaisstellen || [], aid); }

/** Nicht zugeteilt heißt: gehört allen. Ein Abschnitt bekommt seine eigenen
 *  Zeichen, die seines Astes, die der Abschnitte über ihm und dazu die des
 *  gemeinsamen Lagebildes – ohne Abschnitt alle. */
export function zeichenFuer(p, aid) {
  return aid ? p.zeichen.filter(z => aufEinerLinie(p, aid, z.abschnitt)) : p.zeichen;
}

/** Dieselbe Regel für die Flächen: nicht zugeteilt heißt, sie gehören allen. */
export function flaechenFuer(p, aid) {
  const alle = p.flaechen || [];
  return aid ? alle.filter(f => aufEinerLinie(p, aid, f.abschnitt)) : alle;
}

/* Der Abschnitt schaltet seine Strecken und Zeichen gemeinsam ab, ohne ihren
   eigenen Schalter zu überschreiben – wird er wieder eingeblendet, steht jedes
   Element so da, wie es der Nutzer verlassen hat. Das Auge eines Abschnitts
   nimmt seinen ganzen Ast mit: sonst blieben die Unterabschnitte auf der
   Karte stehen, während ihre Klammer in der Liste zugeklappt und verborgen
   darüber liegt. */
const abschnittZeigt = (p, x) => {
  const ea = abschnittById(p, x.abschnitt);
  return !ea || (ea.sichtbar !== false &&
    abschnittEltern(p, ea.id).every(a => a.sichtbar !== false));
};

export function streckeSichtbar(p, s) {
  return s.sichtbar !== false && abschnittZeigt(p, s);
}

/* Eine Auswahl mehrerer Abschnitte, wie sie der Ausdruck der Lagekarte trifft.
   `null` heißt: keine Einschränkung. Der Eintrag `null` in der Menge meint das
   gemeinsame Lagebild, also alles ohne Abschnitt – es ist dort eine Wahl für
   sich und nicht an einen Abschnitt gebunden. */
export const abschnittGewaehlt = (auswahl, x) => !auswahl || auswahl.has(x.abschnitt || null);

/** Zeigt die Gruppe dieses Zeichens? Ohne Gruppe: immer. */
export function zeichengruppeZeigt(p, z) {
  const g = zeichengruppeById(p, z.gruppe);
  return !g || g.sichtbar !== false;
}

/* Drei Schalter können ein Zeichen verbergen: sein eigenes Auge, das seines
   Einsatzabschnitts und das seiner Gruppe. Jeder für sich genügt – sonst
   brächte das Ausblenden einer Gruppe die Zeichen wieder hervor, die einzeln
   schon abgeschaltet waren. */
export function zeichenSichtbar(p, z) {
  return z.sichtbar !== false && abschnittZeigt(p, z) && zeichengruppeZeigt(p, z);
}

/** Eine Fläche verbergen ihr eigenes Auge und das ihres Abschnitts. */
export function flaecheSichtbar(p, f) {
  return f.sichtbar !== false && abschnittZeigt(p, f);
}

export function neueStrecke(projekt) {
  const n = projekt.strecken.length;
  const k = KABELTYPEN[0];
  return {
    id: id(),
    name: `Strecke ${n + 1}`,
    von: '', nach: '',
    farbe: FARBEN[n % FARBEN.length],
    kabeltyp: k.id,
    verlegeart: 'boden',
    zuschlag: k.zuschlag,
    trommellaenge: k.trommel,
    /* `trommelnVorgabe` null heißt: die Trommelzahl wird gerechnet (Schema 11).
       Eine Zahl setzt die Rechnung außer Kraft – für Material, das aus der
       Trasse nicht hervorgeht. */
    trommelnVorgabe: null,
    verlegeleistung: k.leistung,
    strom: neueStromangabe(),
    richtfunk: neueRichtfunkangabe(),
    abschnitt: null,
    trupp: '',
    bemerkung: '',
    sichtbar: true,
    punkte: [],
    /* Was der Trupp am Bauort festgehalten hat. `null`, solange niemand im
       Baumodus etwas eingetragen hat – eine leere Struktur in jeder Planung
       verlängerte Speicher, Undo-Abzug und Link, ohne etwas auszusagen. */
    bau: null
  };
}

/* Querungsart, Bauweise und Kabelreserve sind jeweils nur bei einer Punktart von
   Bedeutung, werden aber an jedem Punkt mitgeführt: ein späterer Wechsel der
   Punktart soll die einmal getroffene Wahl nicht verlieren. `querungszeit` null
   heißt: der Richtwert der Bauweise gilt (Schema 6). `reserve` null ebenso: dann
   gilt der Vorgabewert aus der Vorschrift (Schema 9). */
export function neuerPunkt(lat, lng, art = 'punkt') {
  return {
    id: id(), lat, lng, art, name: '', bemerkung: '',
    querungsart: QUERUNG_STANDARD, bauweise: BAUWEISE_STANDARD, querungszeit: null,
    reserve: null
  };
}

/* Die Baudokumentation einer Strecke: was der Trupp am Bauort tatsächlich
   gebaut hat. Sie liegt NEBEN der Planung, nicht an ihrer Stelle – der
   Soll-Verlauf in `strecke.punkte` bleibt unangetastet. Ohne diese Trennung
   wäre die Abweichung nach dem ersten Antippen verschwunden, und genau die
   schuldet der Truppführer dem S 6 (Hdb Feldfernkabelbau, 1.3.2).

   `material`, `meldungen` und `pruefung` stehen von Anfang an im Bauplan
   (BAUDOKU.md) und bleiben zunächst leer: sie jetzt anzulegen kostet nichts –
   der Codec in `teilen.js` wirft weg, was der Vorgabe entspricht – und spart
   der nächsten Stufe eine zweite Schemaerhöhung. */
/* Der Zeitpunkt der Abschrift kommt aus derselben Fremde wie alles am
   Bau-Block. Er landet als Text auf dem Blatt; was keine Zeit ist, fällt weg. */
function nachtragZeit(roh) {
  const t = String(roh || '').slice(0, 40);
  return t && !Number.isNaN(Date.parse(t)) ? t : '';
}

/* Das Baudatum, von dem ein Eintrag abgeschrieben wurde (Schema 20), als
   „2026-10-03“ – sonst leer. `nachgetragen` sagt nur, WANN abgetippt wurde;
   ohne den Tag vom Blatt blieb einem Eintrag, dessen Uhrzeit noch fehlt, nach
   Neuladen oder Reiterwechsel nur „heute“ – und „14:20“ stand dann auf dem
   Tag der Abschrift statt auf dem Bautag. Ein Datum, das keines ist, fällt
   weg: der Eintrag stünde sonst mit einem Tag da, den niemand gemeint hat. */
function nachtragTagOderLeer(roh) {
  const t = String(roh || '');
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m) return '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 &&
    d.getDate() === Number(m[3]) ? t : '';
}

export function neuerBau() {
  return {
    stand: 'offen',
    abschnitte: [],
    punkte: [],
    material: [],
    meldungen: [],
    pruefung: null,
    abweichung: '',
    /* Was zuletzt an den Planer hinausging: `{ zeit, weg, abdruck }`, sonst
       `null`. Ohne diesen Vermerk war nach einer Unterbrechung nicht zu
       entscheiden, ob die Baumeldung schon abgesetzt ist – der Block sah vor
       und nach dem Absetzen gleich aus. Dann wird entweder doppelt gemeldet,
       und beim Planer ersetzt die zweite Meldung Eintragungen, oder gar nicht.

       Der `abdruck` ist der Fingerabdruck des Bau-Blocks zum Zeitpunkt des
       Absetzens (`bauAbdruck()` in `teilen.js`). Nur über ihn lässt sich
       „seither ist etwas dazugekommen“ von „unverändert abgesetzt“
       unterscheiden; eine Anzahl von Eintragungen bekäme eine geänderte Menge
       oder eine nachgetragene Bemerkung nicht mit.

       Er reist NICHT mit: für den Planer wäre er die Auskunft, wann der Trupp
       gemeldet hat – und die steht als `gemeldet` schon in der Meldung selbst,
       aus erster Hand. Der Codec in `teilen.js` wirft ihn deshalb weg. */
    abgesetzt: null,
    /* Die Gegenseite beim Planer: wer die zuletzt eingespielte Meldung
       geschickt hat. Die nächste Meldung an dieselbe Strecke nennt damit,
       WESSEN Aufnahme sie ersetzt – im Audit verschwand die Aufnahme eines
       zweiten Trupps, und der Empfangsdialog sagte nur „3 Punkte weichen“.
       Auch er bleibt am Gerät und reist nicht mit. */
    gemeldetVon: '',
    /* Wann das Gerät ausfiel und nach welchem geplanten Punkt (Schema 19). Ab
       da gilt der Baunachweis auf Papier, und was davor aufgenommen wurde,
       steht schon im Gerät – ohne die Angabe wird beim Nachtragen doppelt
       oder gar nicht übernommen. Der Bogen fragt seit der vierten Runde
       danach; das Gerät konnte es nicht aufnehmen. Hier steht der Fall ohne
       Bauabschnitt, mit Abschnitten trägt ihn jeder Abschnitt selbst. */
    ausfallZeit: '',
    ausfallNach: null,
    /* Und ihr Rückgabe-Code. Er stand beim Planer nur drei Sekunden in der
       Pille nach dem Einspielen; fragte der Trupp eine Stunde später über
       Funk „ist 5QVV angekommen?“, war er nirgends mehr nachzulesen. Kein
       neues Schema: ein Stand ohne das Feld öffnet mit leerem Code, und
       `bauNormalisieren()` stellt es her. */
    gemeldetCode: '',
    /* Je Absender der zuletzt eingespielte Code, Zeilen „CODE Absender“. Ein
       einziges Feld ließ zwei Trupps an einer Strecke einander den Code
       überschreiben. Auch dieses Feld braucht keine Schemaerhöhung: ein Stand
       ohne es öffnet leer, und der Codec in `teilen.js` lässt es zu Hause. */
    gemeldetCodes: '',
    /* Dass die zuletzt eingespielte Meldung eine Übergabe aufgehoben hat (ein
       durchgefallener Stamm neben „übergeben“), mit der Zeit des Einspielens
       und den Stämmen, eine je Zeile. Der Stand fiel dabei still auf „gebaut“
       zurück; die Liste nennt es, solange die Meldung als neu markiert ist.
       Wie die beiden Felder davor ohne Schemaerhöhung: ein Stand ohne sie
       öffnet leer, `bauNormalisieren()` stellt sie her, und der Codec lässt
       sie zu Hause – es ist eine Notiz des Planers über den Empfang. */
    uebergabeZurueckZeit: '',
    uebergabeZurueckStaemme: '',
    /* Was an der aufgehobenen Übergabe stand (an, durch, Zeit – je Zeile). Die
       Übergabe selbst gilt nicht mehr und wird in der Prüfung geleert; ohne
       diese Notiz wäre „an wen war übergeben?“ nach dem Einspielen weg. Wie die
       beiden Felder davor ohne Schemaerhöhung. */
    uebergabeZurueckWar: '',
    /* Die zuletzt eingespielte Meldung, die NICHTS übernommen hat (ihre Prüfung
       oder Übergabe wurde abgewiesen): `{ code, zeit, von }` oder `null`. Der Code
       gehört trotzdem an die Strecke, aber so gekennzeichnet – sonst sah die
       Strecke aus, als sei die Meldung angekommen und verbucht. Ohne
       Schemaerhöhung wie die Felder davor; der Codec lässt es zu Hause. */
    letzteMeldungNichtUebernommen: null
  };
}

/* Ein Bauabschnitt teilt EINE Strecke unter mehreren Trupps auf – der
   Regelfall beim längeren Bau: zwei Trupps bauen von beiden Enden aufeinander
   zu und treffen sich in der Mitte (Hdb Feldfernkabelbau, 3.6). Nicht zu verwechseln
   mit dem Einsatzabschnitt, der die ganze Planung in Zuständigkeiten gliedert.

   Anfang und Ende stehen als Punkt-KENNUNG und nicht als Punktnummer: Umkehren
   der Richtung, Löschen und Einfügen verschieben die Nummern, und der
   Bauabschnitt zeigte danach auf eine andere Stelle der Trasse. */
export function neuerBauabschnitt(bau) {
  const n = (bau.abschnitte || []).length;
  return {
    id: id(),
    name: `Bauabschnitt ${n + 1}`,
    trupp: '',
    fuehrer: '',
    vonPunkt: null,
    bisPunkt: null,
    beginn: '',
    ende: '',
    /* Der Geräteausfall dieses Trupps – wie `ausfallZeit`/`ausfallNach` am
       Bau-Block, nur je Abschnitt: beim abschnittsweisen Bau fällt das Gerät
       des einen Trupps aus und das des anderen nicht. */
    ausfallZeit: '',
    ausfallNach: null,
    farbe: FARBEN[n % FARBEN.length]
  };
}

/* Ein Punkt der gebauten Trasse. `sollPunkt` hält die Kennung des geplanten
   Punktes, den er bestätigt – der einzige Weg, „Punkt 7 liegt 40 m weiter
   westlich“ von „hier kam ein Punkt dazu“ zu unterscheiden. Über die
   Entfernung zu raten geht bei eng gesetzten Punkten daneben. */
export function neuerIstPunkt(lat, lng, o = {}) {
  return {
    id: id(),
    lat, lng,
    /* Ohne Angabe bleibt die Art OFFEN und wird nicht „Trassenpunkt“: was der
       Trupp nicht angetippt hat, hat er nicht ausgesagt (siehe `PUNKTARTEN`).
       Die Bestätigung eines geplanten Punktes bringt ihre Art mit, die beiden
       anderen Wege nicht – dort steht die Frage „Was ist hier?“ auf dem Blatt,
       und sie ist der Grund, warum es aufschlägt. */
    art: PUNKTARTEN.some(a => a.id === o.art) ? o.art : 'offen',
    /* Die Bauweise gibt es nur an der Querung: Überbau, Unterbau, an einem
       Bauwerk entlang. Vorgabe ist `null` und nicht „wie die Trasse“ wie beim
       geplanten Punkt – am Bauort heißt kein Eintrag „nicht angegeben“, und
       eine Vorgabe stünde auf dem Bogen wie eine Aussage des Trupps. */
    bauweise: QUERUNG_BAUWEISEN.some(b => b.id === o.bauweise) ? o.bauweise : null,
    name: o.name || '',
    bemerkung: '',
    abschnitt: o.abschnitt || null,
    sollPunkt: o.sollPunkt || null,
    quelle: ISTQUELLEN.some(q => q.id === o.quelle) ? o.quelle : 'karte',
    /* Nur die Ortung durch das Gerät bringt eine Genauigkeit mit. Bei den anderen
       beiden
       bliebe eine Zahl eine Behauptung. */
    genauigkeit: Number.isFinite(o.genauigkeit) ? Math.round(o.genauigkeit) : null,
    zeit: o.zeit ?? new Date().toISOString(),
    /* Wann dieser Eintrag vom Papier abgeschrieben wurde, sonst leer (Schema
       19). Die Herkunft der Koordinate sagt das nicht: auch ein vom Bogen
       übernommenes „wie geplant“ trägt die Koordinate des Plans. Wer später
       eine Bauzeit liest, muss aber wissen, ob sie draußen gestempelt oder
       abends abgetippt wurde. */
    nachgetragen: nachtragZeit(o.nachgetragen),
    /* Der Bautag vom Blatt (Schema 20), solange die Uhrzeit noch fehlt: die
       Zeile bietet dann diesen Tag an und nie „heute“. */
    nachtragTag: nachtragTagOderLeer(o.nachtragTag)
  };
}

/* Eine Zeile des Materialnachweises: was an dieser Stelle wirklich verbraucht
   wurde. Die Menge fängt LEER an und nicht beim Bedarf aus der Planung – eine
   vorausgefüllte Zahl, die niemand ändert, ist keine Dokumentation, sondern
   eine Abschrift des Plans.

   Die Kennung steht hier, obwohl (Artikel, Bauabschnitt) die Zeile schon
   eindeutig macht: die freie Zeile „Sonstiges“ darf mehrfach vorkommen, und
   ohne Kennung liesse sich die zweite nicht von der dritten unterscheiden. Im
   Link reist sie nicht mit, dort wird sie neu vergeben. */
export function neueMaterialzeile(artikel, o = {}) {
  return {
    id: id(),
    artikel: materialById(artikel) ? artikel : 'sonstiges',
    menge: null,
    abschnitt: o.abschnitt || null,
    bemerkung: ''
  };
}

/* Eine Baumeldung: nach jeder Kabellänge oder nach befohlener Zeit an die
   Anfangsstelle durchzugeben (Hdb Feldfernkabelbau, 3.5). Wer sie hier
   mitschreibt, hat am Ende die Bauzeiten, die sonst niemand rekonstruiert –
   deshalb steht die Zeit vorn und der Text daneben, und nicht umgekehrt. */
export function neueBaumeldung(o = {}) {
  return {
    id: id(),
    zeit: o.zeit ?? new Date().toISOString(),
    text: String(o.text || ''),
    abschnitt: o.abschnitt || null,
    nachgetragen: nachtragZeit(o.nachgetragen),
    nachtragTag: nachtragTagOderLeer(o.nachtragTag)
  };
}

/* Eine Prüfzeile je Leitungsstamm. `bestanden` ist bewusst dreiwertig: `null`
   heisst „noch nicht geprüft“ und nicht „durchgefallen“. Zwei Werte zwängen
   eine ungeprüfte Leitung in eines der beiden Lager, und am Bauort ist der
   Unterschied zwischen „noch nicht“ und „nicht bestanden“ der ganze Punkt.

   Schema 22: `vonPunkt`/`bisPunkt` grenzen die Messung auf eine Teilstrecke
   ein (beide leer: ganze Leitung), und die drei Messgrößen stehen als Zahl für
   sich. `entstoerung` trägt bei einer Nachmessung nach der Übergabe den
   Zeitpunkt, zu dem ihre Zeile angelegt wurde, sonst ist es leer. Ein bloßes
   Ja/Nein reichte nicht: an diesem Stempel erkennt der Planer beim Einspielen
   dieselbe Zeile wieder, auch wenn sich Ergebnis und Uhrzeit geändert haben. */
export function neuePruefzeile(o = {}) {
  return {
    id: id(),
    stamm: String(o.stamm || ''),
    art: PRUEFARTEN.some(a => a.id === o.art) ? o.art : PRUEFARTEN[0].id,
    vonPunkt: o.vonPunkt || null,
    bisPunkt: o.bisPunkt || null,
    schleife: null,
    isolation: null,
    daempfung: null,
    ergebnis: '',
    entstoerung: String(o.entstoerung || ''),
    bestanden: null,
    zeit: o.zeit ?? new Date().toISOString(),
    pruefer: '',
    nachgetragen: nachtragZeit(o.nachgetragen),
    nachtragTag: nachtragTagOderLeer(o.nachtragTag)
  };
}

/* Prüfung und Übergabe. Beides zusammen, weil die Übergabe nach 3.5 erst
   beendet ist, wenn die befohlenen Übernahmemessungen abgeschlossen sind –
   zwei getrennte Blöcke liessen offen, worauf sich das „abgeschlossen“ bezieht. */
export function neuePruefung() {
  return { staemme: [], uebergabeAn: '', uebergabeZeit: '', uebergabeName: '' };
}

/* Ein Punkt der Teilstrecke, den es im Plan nicht mehr gibt, wird zur alten
   Nummer eingefroren („~4“). Ihn wie sonst auf `null` zu setzen hieße hier
   „ganze Leitung“ – der Messwert eines Stücks stünde dann als Wert der ganzen
   Strecke da, und genau danach sucht der Entstörtrupp den Fehler. */
export const alterPunkt = nr => '~' + (Number.isInteger(nr) && nr > 0 ? nr : '?');
export const istAlterPunkt = w => typeof w === 'string' && /^~(\d{1,5}|\?)$/.test(w);

/** Nur was zur Übergabe zählt: eine Nachmessung bei der Entstörung hebt eine
 *  geschehene Übergabe nicht auf (Hdb Feldfernkabelbau, 3.5). */
export const zaehltZurUebergabe = z => !!z && !z.entstoerung;

/** Trägt diese Prüfung überhaupt etwas? */
export const pruefungGehaltvoll = pr => !!(pr && ((pr.staemme || []).length ||
  pr.uebergabeAn || pr.uebergabeZeit || pr.uebergabeName));

/** Trägt diese Strecke überhaupt eine Baudokumentation? */
export const bauBegonnen = s => !!(s && s.bau &&
  ((s.bau.punkte || []).length || (s.bau.abschnitte || []).length ||
   (s.bau.material || []).length || (s.bau.meldungen || []).length ||
   pruefungGehaltvoll(s.bau.pruefung) ||
   s.bau.stand !== 'offen' || s.bau.abweichung || s.bau.ausfallZeit));

export function neuesZeichen(lat, lng, symbol = STANDARD_SYMBOL) {
  return {
    id: id(), lat, lng, symbol, abschnitt: null, gruppe: null,
    drehung: 0, groesse: 1, label: '', bemerkung: '', sichtbar: true
  };
}

/* Eine Fläche mit festen Maßen: Fahrzeug, Anhänger, Zelt oder ein freier
   Bereich. `lat`/`lng` ist die Mitte, `breite` und `laenge` stehen in Metern,
   `drehung` in Grad im Uhrzeigersinn. Die Maße kommen aus der Vorlage und
   bleiben am Eintrag: wer sie ändert, ändert nur diese Fläche. `verbund`
   fasst die Teile einer gemeinsam gesetzten Aufstellung zusammen – sie
   werden zusammen verschoben und gedreht (siehe `js/flaechen.js`). */
export function neueFlaeche(lat, lng, art = 'frei') {
  const vorlage = flaechenartById(art);
  return {
    id: id(), art: vorlage.id, name: '', lat, lng, drehung: 0,
    breite: vorlage.breite, laenge: vorlage.laenge, farbe: vorlage.farbe || '#003399',
    abschnitt: null, verbund: null, bemerkung: '', sichtbar: true,
    /* Nur bei Anschlüssen belegt (Schema 21): die Art der Kupplung oder
       Steckdose und, als freier Text, was dort abgeholt oder eingeleitet
       werden darf. */
    anschluss: '', kapazitaet: ''
  };
}

/* Eine Relaisstelle des BOS-Sprechfunks: der Ort, an dem der Mast steht, das
   Band, auf dem sie arbeitet, und die Höhe, in der die Antenne hängt. Sie ist
   kein taktisches Zeichen mit Zusatzfeldern, sondern ein eigenes Objekt, weil
   an ihr eine Rechnung hängt – die Ausbreitungsfläche –, deren Ergebnis von
   Ort, Band, Masthöhe und Gegenstelle zugleich abhängt. Als Zeichen mit
   Bemerkungsfeld wäre keine dieser Größen erreichbar.

   `grundhoehe` ist der Zwitter, den auch der Richtfunk kennt: sie käme aus
   derselben Quelle wie die Fläche, muss aber im Auftrag als Zahl
   festgeschrieben stehen. Sie wird deshalb geholt und dann gehalten.

   Was hier NICHT steht, ist die gerechnete Fläche. Sie ist ein Befund und kein
   Planungsinhalt: eine Fläche, die eine Planung überdauert, wäre irgendwann für
   eine andere Masthöhe gerechnet als die, die danebensteht. Sie liegt deshalb
   im Zwischenspeicher von relais.js und fällt beim Neuladen heraus – so wie das
   Geländeurteil der Richtfunkstrecke. */
export function neueRelaisstelle(projekt, lat, lng, band = BOS_BAND) {
  const n = (projekt.relaisstellen || []).length;
  const b = bosBandById(band);
  return {
    id: id(),
    name: `Relaisstelle ${n + 1}`,
    lat, lng,
    symbol: 'fernmeldewesen/fug-relais',
    band: b.id,
    kanal: '',
    /* 10 m ist der ausgefahrene Teleskopmast auf dem Fahrzeug – die Höhe, mit
       der eine Relaisstelle tatsächlich anfängt. Eine Vorgabe von 3 m wie beim
       Richtfunk führte auf eine Fläche, die niemand so aufbauen würde. */
    antennenhoehe: 10,
    mast: '',
    gegenstelle: GEGENSTELLE_STANDARD,
    /* Der Umkreis kommt vom Band: das 4-m-Band trägt weiter als DMO, und ein
       Umkreis über der Reichweite kostet Kacheln für nichts. */
    umkreis: b.umkreis,
    /* Bewuchs und Bebauung sind von vornherein AN. Im 2-m- und 4-m-Band ist der
       Wald kein Nebenumstand: bei λ = 1,77 m verdeckt eine Baumreihe von 25 m
       eine Verbindung, die über dem nackten Boden frei aussieht. Eine Fläche
       ohne ihn wäre die freundlichere und die falsche Vorgabe. */
    mitBewuchs: true,
    grundhoehe: null,
    farbe: FARBEN[n % FARBEN.length],
    abschnitt: null,
    trupp: '',
    bemerkung: '',
    sichtbar: true
  };
}

/** Eine Relaisstelle verbergen ihr eigenes Auge und das ihres Abschnitts. */
export function relaisstelleSichtbar(p, r) {
  return r.sichtbar !== false && abschnittZeigt(p, r);
}

/** Alle Relaisstellen eines Abschnitts; `null` liefert die nicht zugeteilten. */
export function relaisstellenIm(p, aid) {
  return (p.relaisstellen || []).filter(r => gehoertZu(r, aid));
}

/** Nicht zugeteilt heißt: gehört allen – dieselbe Regel wie bei Zeichen und Flächen. */
export function relaisstellenFuer(p, aid) {
  const alle = p.relaisstellen || [];
  return aid ? alle.filter(r => aufEinerLinie(p, aid, r.abschnitt)) : alle;
}

/* Ein Lichtbild vom Bauort. Hier steht nur, was das Bild zeigt und wo es
   aufgenommen wurde – die Bilddaten selbst liegen im Bildspeicher des Geräts
   (`js/bildspeicher.js`) und nicht im Projekt: sonst spränge jeder
   Undo-Abzug um das Vielfache an.

   `lat`/`lng` dürfen `null` sein: ein Bild ohne Ortsangabe der Kamera wird
   nicht verworfen, sondern wartet in der Liste darauf, auf der Karte gesetzt
   zu werden. */
export function neuesBild(o = {}) {
  /* Nur der Weg über den EXIF-Block gibt hier Koordinaten mit. Ein Ort, den die
     Kamera beim Auslösen aufgezeichnet hat, ist eine Messung und keine Setzung –
     er wird auf der Karte gegen das Verschieben gesichert (siehe `js/bilder.js`).
     Für Bestandsplanungen fällt daraus zugleich die vorsichtige Annahme: ein
     Bild, das schon einen Ort hat, gilt als gemessen und ist geschützt. */
  const ausKamera = Number.isFinite(o.lat) && Number.isFinite(o.lng);
  return {
    id: o.id || id(),
    lat: ausKamera ? o.lat : null,
    lng: ausKamera ? o.lng : null,
    ortAusKamera: ausKamera,
    name: o.name || '',
    bemerkung: '',
    aufgenommen: o.aufgenommen || '',
    richtung: Number.isFinite(o.richtung) ? o.richtung : null,
    breite: o.breite || 0, hoehe: o.hoehe || 0,
    groesse: o.groesse || 0,
    sichtbar: true
  };
}

/** Ein Bild erscheint auf der Karte, sobald es einen Ort hat und sein Auge offen steht. */
export const bildAufKarte = b => b.sichtbar !== false && b.lat !== null && b.lng !== null;

/* Der Schalter in den Kartenoptionen nimmt alle Bildmarken auf einmal von der
   Karte, ohne die Augen der einzelnen Bilder anzurühren: wer vor dem Ausdruck
   oder zum Zeichnen der Trasse freie Sicht will, soll danach nicht zwanzig
   Augen einzeln wieder öffnen müssen. Ältere Stände kennen den Schlüssel
   nicht – dort gilt „an“, sonst verschwänden ihre Bilder beim Laden. */
export const bildmarkenAn = p => p.optionen.bilder !== false;

/** Belegter Platz aller Bilder einer Planung in Bytes */
export const bilderBelegung = p => (p.bilder || []).reduce((n, b) => n + (b.groesse || 0), 0);

// ---------------------------------------------------------------- Store

/* Der Vermerk, dass eine Baumeldung hinausging (`bau.abgesetzt`), ist eine
   Tatsache über das Gerät und keine Eintragung. Er entsteht ohne eigenen
   Rückgängig-Schritt (`aendern(…, { undo: false })`) – aber ein Schritt, der
   eine FRÜHERE Eintragung zurücknimmt, stellte einen Stand von vor dem
   Versand wieder her, und mit ihm „noch nicht gemeldet“, während der Link
   längst im Messenger lag. Rückgängig und Wiederherstellen tragen ihn deshalb
   je Strecke in den zurückgeholten Stand hinüber; der Abdruck darin sagt dann
   richtig, dass sich seit dem Versand etwas geändert hat. */
function absetzVermerke(projekt) {
  const m = new Map();
  for (const s of (projekt && projekt.strecken) || []) {
    if (s && s.bau && s.bau.abgesetzt) m.set(s.id, s.bau.abgesetzt);
  }
  return m;
}
function absetzVermerkeZurueck(projekt, vermerke) {
  for (const s of (projekt && projekt.strecken) || []) {
    if (s && s.bau && vermerke.has(s.id)) s.bau.abgesetzt = vermerke.get(s.id);
  }
}

class Store {
  constructor() {
    this.projekt = null;
    this.horcher = new Set();
    this.undoStapel = [];
    this.redoStapel = [];
    /* Zu jedem Schritt im Verlauf, in welchem Modus er getan wurde – parallel
       zu den Stapeln, nicht in den Ständen: ein Stand ist die Planung selbst
       und ginge so mit jeder Datei hinaus. Gebraucht wird das, weil „↶“ im
       Baumodus an der Grenze zur Planung halten muss (`rueckgaengig` in
       app.js); vorher nahm es nach zwei Aufnahmen beim dritten Tipp still den
       letzten geplanten Trassenpunkt weg. `herkunft` setzt app.js beim
       Umschalten; `null` heißt: unbekannt, etwa aus einem älteren Verlauf. */
    this.herkunft = null;
    this.undoHerkunft = [];
    this.redoHerkunft = [];
    this._speicherTimer = null;
    this._letzterSchnappschuss = null;
    /* Alle Verlaufsschritte, die etwas quittiert haben, das es nur einmal gibt
       (eingespielte Baumeldungen; gesetzt von ui.js, gelesen von
       `rueckgaengig` in app.js). Eine Liste und nicht der letzte: nach zwei
       Trupps nannte „↶“ die zweite Meldung, und der zweite Schritt zurück
       nahm die des ersten ohne ein Wort. Sie gehört nicht in die Planung: sie
       sagt, was am Funk gesagt wurde, nicht, was geplant ist. */
    this.quittungen = [];
    this.wirkungslos = false;
  }

  on(fn) { this.horcher.add(fn); return () => this.horcher.delete(fn); }

  melden(grund = 'aenderung') {
    for (const fn of this.horcher) fn(this.projekt, grund);
  }

  /** Änderung ausführen: Undo-Punkt setzen, mutieren, speichern, melden */
  aendern(fn, grund = 'aenderung', { undo = true } = {}) {
    if (undo) this.schnappschuss();
    fn(this.projekt);
    this.projekt.geaendert = new Date().toISOString();
    this.speichernVerzoegert();
    this.melden(grund);
  }

  /**
   * Wie `aendern`, aber gespeichert wird sofort, und das Ergebnis kommt zurück.
   *
   * Gebraucht wird das, wo etwas quittiert wird, das es nur einmal gibt: das
   * Einspielen einer Baumeldung. `aendern` speichert 400 ms später; war der
   * Speicher voll, stand der Code längst auf dem Schirm, die Meldung galt als
   * übernommen, und nach dem Neuladen war sie weg. Scheitert das Speichern,
   * wird die Änderung zurückgenommen – im selben Objekt, denn wer die Planung
   * vorher in der Hand hielt (ein offener Dialog), soll nichts Halbes sehen –
   * und der Undo-Schritt entfällt, als wäre nichts geschehen.
   *
   * `leerOhneSchritt`: ist die Änderung ohne Wirkung (Inhalt gleich oder die
   * Funktion sagt es), bleibt kein Verlaufsschritt zurück; `wirkungslos` zeigt es an.
   *
   * @returns {boolean} ob die Änderung gespeichert ist
   */
  aendernGesichert(fn, grund = 'aenderung', { leerOhneSchritt = false } = {}) {
    /* Was vor diesem Aufruf auf seine 400 ms wartete (eine Änderung von eben),
       steckt im Objekt und wäre mit gespeichert worden. `aendern` setzt den
       Zeitgeber neu, und das `clearTimeout` unten nimmt auch den alten – bei
       einem Fehlschlag blieb die Änderung von vorhin dann ungespeichert, ohne
       dass es jemand erfuhr. Deshalb wird er nach dem Rollback neu gesetzt. */
    const offenVorher = !!this._speicherOffen;
    this.wirkungslos = false;
    const vorher = JSON.stringify(this.projekt);
    const tiefe = this.undoStapel.length;
    const letzter = this._letzterSchnappschuss;
    /* `schnappschuss` leert den Redo-Stapel – bei einem Fehlschlag muss er samt
       Herkunftsmarken zurückkommen, sonst fehlt dem Planer nach einem
       Einspielen, das gar nicht stattfand, sein „↷“. */
    const redo = [...this.redoStapel], redoHerkunft = [...this.redoHerkunft];
    this.aendern(fn, grund);
    clearTimeout(this._speicherTimer);
    const zurueckNehmen = () => {
      const alt = JSON.parse(vorher);
      for (const k of Object.keys(this.projekt)) delete this.projekt[k];
      Object.assign(this.projekt, alt);
      while (this.undoStapel.length > tiefe) { this.undoStapel.pop(); this.undoHerkunft.pop(); }
      this.redoStapel.length = 0; this.redoHerkunft.length = 0;
      this.redoStapel.push(...redo);
      this.redoHerkunft.push(...redoHerkunft);
      this._letzterSchnappschuss = letzter;
      this._speicherOffen = offenVorher;
      if (offenVorher) this.speichernVerzoegert();
      /* Ein eigener Grund und nicht `undo`: die Oberfläche zeichnet wie nach
         einem Rückgängig, setzt aber die Speicheranzeige auf den Stand VOR dem
         Versuch zurück, statt „wird gespeichert …“ stehen zu lassen. */
      this.melden('zurueckgenommen');
    };
    /* Eine Einspielung, die nichts übernommen hat, ist kein Schritt: „↶“
       nähme sonst einen leeren Schritt zurück und nennte dabei die Meldung,
       die gar nichts bewirkte. Verglichen wird ohne die Änderungszeit – sie
       rückt bei jedem Aufruf vor. */
    if (leerOhneSchritt) {
      const ohneZeit = j => JSON.stringify(JSON.parse(j), (k, v) => (k === 'geaendert' ? undefined : v));
      /* Entweder ist der Inhalt gleich geblieben, oder der Aufrufer sagt es:
         die Einspielung vergleicht den Bau-Block der Strecke und weiß, was
         eine bloße Neuschreibung ist (Zeitmarken), die niemand zurücknehmen
         müsste. */
      if (ohneZeit(vorher) === ohneZeit(JSON.stringify(this.projekt)) ||
          (typeof leerOhneSchritt === 'function' && leerOhneSchritt())) {
        zurueckNehmen();
        this.wirkungslos = true;
        return true;
      }
    }
    /* Still: ein Fehlschlag HIER ist kein Verlust, denn die Änderung wird gleich
       zurückgenommen. Die Meldung `speicherfehler` ließ die Oberfläche
       „Aufnahmen nur im Fenster“ rechnen, wo nichts im Fenster stand. */
    if (this.speichern({ still: true })) return true;
    zurueckNehmen();
    return false;
  }

  /** Nur melden, ohne Undo-Punkt (z. B. Kartenausschnitt) */
  still(fn) {
    fn(this.projekt);
    this.speichernVerzoegert();
  }

  schnappschuss() {
    const s = JSON.stringify(this.projekt);
    /* Kein neuer Stand, aber ein neuer Schritt: der oberste Stand ist der, von
       dem die kommende Änderung ausgeht – also gehört er ihrem Modus. */
    if (s === this._letzterSchnappschuss) {
      if (this.undoHerkunft.length) this.undoHerkunft[this.undoHerkunft.length - 1] = this.herkunft;
      return;
    }
    this._letzterSchnappschuss = s;
    this.undoStapel.push(s);
    this.undoHerkunft.push(this.herkunft);
    if (this.undoStapel.length > 60) { this.undoStapel.shift(); this.undoHerkunft.shift(); }
    this.redoStapel.length = 0;
    this.redoHerkunft.length = 0;
  }

  /** In welchem Modus der Schritt getan wurde, den `undo()` bzw. `redo()` als
   *  Nächstes zurücknimmt oder wiederholt – `null`, wenn unbekannt */
  naechsterSchritt(richtung = 'undo') {
    const marken = richtung === 'redo' ? this.redoHerkunft : this.undoHerkunft;
    return marken.length ? marken[marken.length - 1] : null;
  }

  /** Der Stand, den `undo()` bzw. `redo()` als Nächstes herstellte – als
   *  Objekt, oder `null` */
  naechsterStand(richtung = 'undo') {
    const stapel = richtung === 'redo' ? this.redoStapel : this.undoStapel;
    try { return stapel.length ? JSON.parse(stapel[stapel.length - 1]) : null; }
    catch (e) { return null; }
  }

  undo() {
    if (!this.undoStapel.length) return false;
    this.redoStapel.push(JSON.stringify(this.projekt));
    this.redoHerkunft.push(this.undoHerkunft.length ? this.undoHerkunft.pop() : null);
    const vermerke = absetzVermerke(this.projekt);
    this.projekt = JSON.parse(this.undoStapel.pop());
    absetzVermerkeZurueck(this.projekt, vermerke);
    this._letzterSchnappschuss = null;
    this.speichernVerzoegert();
    this.melden('undo');
    return true;
  }

  redo() {
    if (!this.redoStapel.length) return false;
    this.undoStapel.push(JSON.stringify(this.projekt));
    this.undoHerkunft.push(this.redoHerkunft.length ? this.redoHerkunft.pop() : null);
    const vermerke = absetzVermerke(this.projekt);
    this.projekt = JSON.parse(this.redoStapel.pop());
    absetzVermerkeZurueck(this.projekt, vermerke);
    this._letzterSchnappschuss = null;
    this.speichernVerzoegert();
    this.melden('redo');
    return true;
  }

  /* Der Rückgängig-Verlauf überlebt das Neuladen im selben Fenster. Am Telefon
     lädt der Browser eine Seite neu, sobald man aus dem Messenger oder der
     Funk-App zurückkommt – und danach war „↶“ leer, auch für eine Strecke, die
     eine Minute vorher versehentlich gelöscht wurde. Gesichert wird im
     Sitzungsspeicher des Fensters, nicht im Gerät: der Verlauf gehört zu dieser
     Arbeitssitzung, und ein Rückgängig über Tage wäre eine Überraschung und
     keine Hilfe. Die letzten fünfzehn Schritte, und weniger, wenn der Speicher
     sie nicht fasst – verloren ist dann nur der Verlauf, nie die Planung. */
  verlaufSichern() {
    let stapel = this.undoStapel.slice(-VERLAUF_SICHERN);
    while (true) {
      try {
        const herkunft = this.undoHerkunft.slice(-stapel.length);
        sessionStorage.setItem(KEY_VERLAUF,
          JSON.stringify({ pid: this.projekt.id, stapel, herkunft }));
        return;
      } catch (e) {
        if (!stapel.length) return;
        stapel = stapel.slice(Math.ceil(stapel.length / 2));
      }
    }
  }

  verlaufLaden() {
    try {
      const roh = JSON.parse(sessionStorage.getItem(KEY_VERLAUF) || 'null');
      if (roh && roh.pid === this.projekt.id && Array.isArray(roh.stapel)) {
        this.undoStapel = roh.stapel.filter(x => typeof x === 'string');
        /* Von hinten angeglichen: ein Verlauf von vor dieser Marke kennt sie
           nicht, und seine Schritte gelten dann als unbekannt. */
        const h = Array.isArray(roh.herkunft) ? roh.herkunft : [];
        this.undoHerkunft = this.undoStapel.map((_, i) => {
          const m = h[h.length - this.undoStapel.length + i];
          return m === 'bau' || m === 'planung' ? m : null;
        });
      }
    } catch (e) { /* ohne Verlauf beginnt „↶“ leer, wie vorher */ }
  }

  // -------------------------------------------------------------- Zugriffe

  strecke(sid) { return this.projekt.strecken.find(s => s.id === sid); }
  zeichen(zid) { return this.projekt.zeichen.find(z => z.id === zid); }
  flaeche(fid) { return (this.projekt.flaechen || []).find(f => f.id === fid); }
  relaisstelle(rid) { return (this.projekt.relaisstellen || []).find(r => r.id === rid); }

  // -------------------------------------------------------------- Speicher

  speichernVerzoegert() {
    clearTimeout(this._speicherTimer);
    this._speicherOffen = true;
    this._speicherTimer = setTimeout(() => this.speichern(), 400);
  }

  /* Was noch auf seine 400 ms wartet, wird gespeichert, bevor eine andere
     Planung an die Stelle tritt: der Zeitgeber schriebe sonst die NEUE Planung,
     und die letzte Änderung der alten bliebe im Speicher aus. */
  offenesSpeichern() {
    if (!this._speicherOffen || !this.projekt) return;
    clearTimeout(this._speicherTimer);
    this.speichern();
  }

  speichern({ still = false } = {}) {
    this._speicherOffen = false;
    try {
      const alle = ladeAlle();
      alle[this.projekt.id] = this.projekt;
      localStorage.setItem(KEY_PROJEKTE, JSON.stringify(alle));
      localStorage.setItem(KEY_AKTIV, this.projekt.id);
      this.verlaufSichern();
      this.melden('gespeichert');
      return true;
    } catch (e) {
      console.error('Speichern fehlgeschlagen', e);
      /* Was nicht geschrieben ist, bleibt offen – sonst hielt `offenesSpeichern`
         die Planung für gesichert. */
      if (!still) { this._speicherOffen = true; this.melden('speicherfehler'); }
      return false;
    }
  }

  laden(pid) {
    this.offenesSpeichern();
    const alle = ladeAlle();
    const p = alle[pid];
    if (!p) return false;
    this.projekt = migrieren(p);
    this.undoStapel.length = 0; this.redoStapel.length = 0;
    this.undoHerkunft.length = 0; this.redoHerkunft.length = 0;
    this.quittungen = [];
    localStorage.setItem(KEY_AKTIV, pid);
    this.melden('geladen');
    return true;
  }

  neu(name) {
    this.projekt = neuesProjekt(name);
    this.undoStapel.length = 0; this.redoStapel.length = 0;
    this.undoHerkunft.length = 0; this.redoHerkunft.length = 0;
    this.quittungen = [];
    this.speichern();
    this.melden('geladen');
  }

  uebernehmen(projekt) {
    this.projekt = migrieren(projekt);
    this.projekt.id = this.projekt.id || id();
    this.undoStapel.length = 0; this.redoStapel.length = 0;
    this.undoHerkunft.length = 0; this.redoHerkunft.length = 0;
    this.quittungen = [];
    this.speichern();
    this.melden('geladen');
  }

  loeschen(pid) {
    const alle = ladeAlle();
    delete alle[pid];
    localStorage.setItem(KEY_PROJEKTE, JSON.stringify(alle));
    if (this.projekt && this.projekt.id === pid) {
      const rest = Object.values(alle);
      if (rest.length) this.uebernehmen(rest.sort((a, b) => (b.geaendert || '').localeCompare(a.geaendert || ''))[0]);
      else this.neu('Neue Planung');
    }
    this.melden('projektliste');
  }

  starten() {
    /* Der Erststart-Schalter des früheren Begrüßungsdialogs. Der Dialog ist
       fort; in Browsern, die ihn einmal gesehen haben, liegt der Schlüssel
       noch. Er wird beim nächsten Start still weggeräumt. */
    try { localStorage.removeItem('fbp.begruessung'); } catch (e) { /* ohne Belang */ }
    const alle = ladeAlle();
    /* Ob dieses Gerät die Anwendung zum ersten Mal öffnet, entscheidet über
       die Ansicht (`js/sicht.js`) und den Begrüßungsdialog. Gemessen an den
       abgelegten Planungen und nicht an einem eigenen Schalter: der wäre bei
       allen, die schon planen, nicht gesetzt, und sie bekämen den Einstieg
       eines Neulings.

       Gezählt werden nur Planungen mit Inhalt. Die leere „Neue Planung“ wird
       gleich unten gespeichert; zählte sie mit, sah den Begrüßungsdialog nur,
       wer ihn beim allerersten Öffnen auch las. Im Audit war er nach einem
       unterbrochenen ersten Aufruf fort, samt dem Hinweis auf den Link vom
       Planer. */
    this.erststart = !Object.values(alle).some(p => { try { return istGehaltvoll(p); } catch (e) { return true; } });
    const aktiv = localStorage.getItem(KEY_AKTIV);
    if (aktiv && alle[aktiv]) this.projekt = migrieren(alle[aktiv]);
    else {
      const liste = Object.values(alle).sort((a, b) => (b.geaendert || '').localeCompare(a.geaendert || ''));
      this.projekt = liste.length ? migrieren(liste[0]) : neuesProjekt('Neue Planung');
    }
    /* Eine Strecke ohne Punkt bleibt übrig, wenn das Fenster mitten im
       Zeichnen zugeht – „Fertig“ und „Abbrechen“ räumen sie weg, das Schließen
       nicht. Im Audit stand danach „Strecke 1 · 0 m“ dauerhaft in der Liste,
       und im Bauauftrag eines Trupps eine zweite, leere „Strecke 2“. */
    this.projekt.strecken = this.projekt.strecken.filter(s => (s.punkte || []).length || bauBegonnen(s));
    this.verlaufLaden();
    this.speichern();
    return this.projekt;
  }
}

export function ladeAlle() {
  try {
    const roh = localStorage.getItem(KEY_PROJEKTE);
    return roh ? JSON.parse(roh) : {};
  } catch (e) {
    console.error('Projektliste unlesbar', e);
    return {};
  }
}

/**
 * Eine Planung im Browserspeicher ablegen, ohne sie zu öffnen.
 *
 * Der Abgleich mit einem angebundenen Speicher braucht das: kommt von dort ein
 * neuerer Stand einer Planung, an der gerade nicht gearbeitet wird, darf er
 * still einziehen. Über `laden()` zu gehen hieße, dem Nutzer mitten in der
 * Arbeit die Karte umzuschalten.
 */
export function projektAblegen(projekt) {
  try {
    const alle = ladeAlle();
    alle[projekt.id] = projekt;
    localStorage.setItem(KEY_PROJEKTE, JSON.stringify(alle));
    return true;
  } catch (e) {
    console.error('Ablegen fehlgeschlagen', e);
    return false;
  }
}

/* Was einen Eintrag der Planungsliste von einem gleichnamigen unterscheidet.
   Ein zweimal geöffneter Bauauftrag stand im Audit zweimal als „Neue Planung
   – Strecke 1“ in der Liste, gleich lang, gleich alt – welche die Aufnahme
   trug, war nur durch Öffnen herauszufinden. Plan-Kennung, Baustand und die
   Zahl der aufgenommenen Punkte sagen es ohne. */
export function baustandDerPlanung(p) {
  const strecken = Array.isArray(p.strecken) ? p.strecken : [];
  let istPunkte = 0, zuletzt = '';
  const staende = {};
  for (const s of strecken) {
    if (!bauBegonnen(s)) continue;
    const stand = typeof s.bau.stand === 'string' ? s.bau.stand : 'offen';
    staende[stand] = (staende[stand] || 0) + 1;
    for (const x of [...(s.bau.punkte || []), ...(s.bau.meldungen || [])]) {
      if (x && typeof x.zeit === 'string' && x.zeit > zuletzt) zuletzt = x.zeit;
    }
    istPunkte += (s.bau.punkte || []).length;
  }
  let kennung = '';
  try { kennung = planKennung(strecken); } catch (e) { /* ein unlesbarer Stand bleibt ohne */ }
  return { istPunkte, zuletzt, staende, kennung };
}

export function projektListe() {
  return Object.values(ladeAlle())
    .map(p => ({
      id: p.id, name: p.name, geaendert: p.geaendert,
      strecken: (p.strecken || []).length, zeichen: (p.zeichen || []).length,
      bilder: (p.bilder || []).length,
      ...baustandDerPlanung(p)
    }))
    .sort((a, b) => (b.geaendert || '').localeCompare(a.geaendert || ''));
}

/** Belegter LocalStorage-Platz in Bytes (grobe Schätzung) */
export function speicherBelegung() {
  try { return (localStorage.getItem(KEY_PROJEKTE) || '').length * 2; } catch (e) { return 0; }
}

// ---------------------------------------------------------------- Dateisicherung

/* Wann eine Planung zuletzt als Datei gesichert wurde. Bewusst außerhalb des
   Projekts abgelegt: der Zeitpunkt darf nicht mit Rückgängig verschwinden und
   gehört nicht in die exportierte Datei. Fehlt der Eintrag – bei allen
   Bestandsplanungen –, gilt „noch nie gesichert“. */

function ladeDateisicherungen() {
  try { return JSON.parse(localStorage.getItem(KEY_DATEI) || '{}') || {}; } catch (e) { return {}; }
}

/** ISO-Zeitpunkt der letzten Dateisicherung oder null */
export function dateisicherung(pid) {
  return ladeDateisicherungen()[pid] || null;
}

/** Dateisicherung vermerken (wird beim Export der Planungsdatei aufgerufen) */
export function dateisicherungVermerken(pid) {
  try {
    const alle = ladeDateisicherungen();
    alle[pid] = new Date().toISOString();
    localStorage.setItem(KEY_DATEI, JSON.stringify(alle));
  } catch (e) { /* ohne Vermerk gilt weiter „nie gesichert“ – die sichere Seite */ }
}

/** Enthält die Planung genug Arbeit, dass ein Verlust weh täte?
 *  Maßstab ist die geleistete Arbeit, nicht die Zahl der Strecken: der
 *  häufigste Auftrag ist eine einzige lange Trasse von der Führungsstelle zum
 *  Abschnitt – zählte man Strecken, wäre gerade sie von jeder Warnung
 *  ausgenommen. Eine Strecke mit einem einzelnen Punkt bleibt ein Versehen
 *  und zählt gar nicht mit. */
export function istGehaltvoll(p) {
  if (!p) return false;
  const punkte = p.strecken.reduce(
    (n, s) => n + ((s.punkte || []).length >= 2 ? s.punkte.length : 0), 0);
  /* Auch aufgenommene Lichtbilder sind geleistete Arbeit: sie sind vom Bauort
     mitgebracht und in keiner Kamerarolle wiederzufinden, wenn der
     Browserspeicher fällt. */
  /* Eine einzelne Relaisstelle zählt schon: hinter ihr steht eine Erkundung des
     Standorts und eine Entscheidung über die Masthöhe, und beides ist nicht in
     zwei Minuten wiederhergestellt. */
  /* Und die Baudokumentation zählt von der ersten Zeile an: sie ist am Bauort
     entstanden und dort nicht zu wiederholen. Eine Planung, deren ganzer Wert
     die Dokumentation eines fertigen Baus ist, liefe sonst ohne Mahnband und
     ohne Nachfrage beim Schließen des Fensters. */
  return punkte >= 4 || (p.zeichen || []).length >= 3 || (p.bilder || []).length >= 2 ||
    (p.flaechen || []).length >= 2 || (p.relaisstellen || []).length >= 1 ||
    p.strecken.some(bauBegonnen);
}

/* Farben und Artkennungen aus fremden Planungen werden auf ihre erlaubte Form
   zurückgeschnitten. Beide landen im Bestand unmaskiert in einem `style`- oder
   `class`-Attribut – `--farbe:${st.farbe}` und `art-${pt.art}` in `strecken.js`,
   ebenso im Bauauftrag. Ein präparierter Wert wie `red" onmouseover="…` bräche
   dort aus dem Attribut aus und schleuste eigenes Markup ein. Geprüft wird
   deshalb hier, an der einen Stelle, durch die jede fremde Planung läuft: die
   geladene Datei ebenso wie der geteilte Link. */
const farbeOderVorgabe = (wert, vorgabe) =>
  /^#[0-9a-f]{3,8}$/i.test(String(wert ?? '')) ? wert : vorgabe;

/**
 * Doppelte Materialzeilen zu einer zusammenziehen.
 *
 * Eine Katalogzeile gibt es je Bauabschnitt genau einmal – darauf beruht die
 * Addition über mehrere Trupps, für die der feste Katalog überhaupt da ist
 * (`MATERIALKATALOG` in `vorschrift.js`). Zwei Wege brechen das trotzdem: das
 * Löschen eines Bauabschnitts hängt seine Zeilen auf „ohne Abschnitt“ um, wo
 * schon eine gleiche stehen kann, und eine fremde Datei kann von Hause aus
 * doppelte tragen. Die zweite Zeile wäre danach über die Oberfläche nicht mehr
 * erreichbar – `materialzeile()` findet immer nur die erste –, zählte in der
 * Summe aber mit und reiste in Datei und Link weiter. Der Bogen zeigte dann
 * eine andere Menge, als der Trupp meldet.
 *
 * Die freie Zeile ist ausgenommen: sie darf mehrfach vorkommen, und zwei
 * verschiedene Gegenstände unter „Sonstiges“ zusammenzuziehen wäre der
 * schlimmere Fehler.
 */
export function materialZusammenfassen(material) {
  const raus = [];
  const platz = new Map();
  for (const z of material || []) {
    const katalog = materialById(z.artikel);
    if (katalog && katalog.mehrfach) { raus.push(z); continue; }
    const schluessel = z.artikel + '\u0000' + (z.abschnitt || '');
    const erste = platz.get(schluessel);
    if (!erste) { platz.set(schluessel, z); raus.push(z); continue; }
    /* Zwei „nichts eingetragen“ bleiben nichts – eine 0 daraus zu machen hiesse
       „nachweislich nichts verbraucht“, und das hat niemand behauptet. */
    if (Number.isFinite(z.menge)) {
      erste.menge = Number.isFinite(erste.menge) ? erste.menge + z.menge : z.menge;
    }
    /* Von Hand geschriebene Bemerkungen gehen nicht verloren, auch nicht die
       der zweiten Zeile. */
    if (z.bemerkung && z.bemerkung !== erste.bemerkung) {
      erste.bemerkung = erste.bemerkung ? erste.bemerkung + ' · ' + z.bemerkung : z.bemerkung;
    }
  }
  return raus;
}

/* Was als Menge gelten darf. Nicht nur in der Weißliste gebraucht: die
   Oberfläche prüft mit derselben Funktion, sonst schriebe sie Werte in die
   Planung, die das nächste Laden still wieder herauswirft. */
export const mengeOderNichts = roh => {
  if (roh === null || roh === undefined || roh === '') return null;
  const n = Number(roh);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/* Prüfung und Übergabe. `null` bleibt `null`: eine leere Struktur in jede
   Planung zu schreiben verlängerte Speicher und Link, ohne etwas auszusagen. */
function pruefungNormalisieren(roh) {
  if (!roh || typeof roh !== 'object') return null;
  const v = neuePruefung();
  return {
    ...v,
    staemme: (Array.isArray(roh.staemme) ? roh.staemme : []).map(z => ({
      ...neuePruefzeile(z),
      id: z?.id || id(),
      vonPunkt: typeof z?.vonPunkt === 'string' && z.vonPunkt ? z.vonPunkt : null,
      bisPunkt: typeof z?.bisPunkt === 'string' && z.bisPunkt ? z.bisPunkt : null,
      schleife: mengeOderNichts(z?.schleife),
      isolation: mengeOderNichts(z?.isolation),
      daempfung: mengeOderNichts(z?.daempfung),
      ergebnis: String(z?.ergebnis || ''),
      entstoerung: String(z?.entstoerung || '').slice(0, 40),
      bestanden: z?.bestanden === true ? true : (z?.bestanden === false ? false : null),
      zeit: String(z?.zeit || ''),
      pruefer: String(z?.pruefer || ''),
      /* Wessen Messung das ist – vom Planer beim Einspielen gesetzt, am Gerät
         leer. Ohne Schemaerhöhung: ein Stand ohne das Feld öffnet leer, und
         dann gilt wie bisher der letzte Absender an der Strecke. */
      von: String(z?.von || '').slice(0, 120)
    })),
    uebergabeAn: String(roh.uebergabeAn || ''),
    uebergabeZeit: String(roh.uebergabeZeit || ''),
    uebergabeName: String(roh.uebergabeName || '')
  };
}

/* Der Bau-Block kommt aus derselben Fremde wie alles andere: aus einer Datei,
   einem Link oder dem angebundenen Speicher. Er wird deshalb als WEISSLISTE
   wieder aufgebaut und nicht durchgereicht – wie die Einsatzabschnitte und die
   Zeichengruppen, aus demselben Grund: `bau.punkte[].art` landet unmaskiert in
   einem Klassennamen und `bau.abschnitte[].farbe` in einem `style`-Attribut.
   Ein präparierter Wert bräche dort aus dem Attribut aus.

   Was hier nicht bekannt ist, fällt weg. Eine spätere Fassung, die ein Feld
   ergänzt, trägt es hier nach – das ist der Preis der Weißliste und billiger
   als die Lücke. */
export function bauNormalisieren(roh) {
  if (!roh || typeof roh !== 'object') return null;
  const v = neuerBau();
  const abschnitte = (Array.isArray(roh.abschnitte) ? roh.abschnitte : []).map((a, i) => ({
    id: a.id || id(),
    name: String(a.name || `Bauabschnitt ${i + 1}`),
    trupp: String(a.trupp || ''),
    fuehrer: String(a.fuehrer || ''),
    vonPunkt: a.vonPunkt || null,
    bisPunkt: a.bisPunkt || null,
    beginn: String(a.beginn || ''),
    ende: String(a.ende || ''),
    ausfallZeit: String(a.ausfallZeit || ''),
    ausfallNach: a.ausfallNach || null,
    farbe: farbeOderVorgabe(a.farbe, FARBEN[i % FARBEN.length])
  }));
  const punkte = (Array.isArray(roh.punkte) ? roh.punkte : [])
    .filter(pt => Number.isFinite(pt?.lat) && Number.isFinite(pt?.lng))
    .map(pt => ({
      ...neuerIstPunkt(pt.lat, pt.lng, pt),
      id: pt.id || id(),
      bemerkung: String(pt.bemerkung || ''),
      zeit: String(pt.zeit || '')
    }));
  return {
    ...v,
    stand: BAUSTAENDE.some(b => b.id === roh.stand) ? roh.stand : 'offen',
    abschnitte,
    punkte,
    material: materialZusammenfassen((Array.isArray(roh.material) ? roh.material : []).map(z => ({
      ...neueMaterialzeile(z?.artikel, z),
      id: z?.id || id(),
      /* Eine Menge, die keine Zahl ist, wird zu „nichts eingetragen“ und nicht
         zu 0: null heisst „noch offen“, 0 hiesse „nachweislich nichts
         verbraucht“, und das ist eine andere Aussage. Eine negative Menge ist
         aus demselben Grund kein 0, sondern ebenfalls „nichts eingetragen“ –
         verbaut wurde sie jedenfalls nicht. */
      menge: mengeOderNichts(z?.menge),
      bemerkung: String(z?.bemerkung || '')
    }))),
    meldungen: (Array.isArray(roh.meldungen) ? roh.meldungen : []).map(m => ({
      ...neueBaumeldung(m),
      id: m?.id || id(),
      zeit: String(m?.zeit || '')
    })),
    pruefung: pruefungNormalisieren(roh.pruefung),
    abweichung: String(roh.abweichung || ''),
    abgesetzt: abgesetztNormalisieren(roh.abgesetzt),
    gemeldetVon: String(roh.gemeldetVon || '').slice(0, 120),
    ausfallZeit: String(roh.ausfallZeit || ''),
    ausfallNach: roh.ausfallNach || null,
    gemeldetCode: String(roh.gemeldetCode || '').slice(0, 8),
    gemeldetCodes: String(roh.gemeldetCodes || '').slice(0, 420),
    uebergabeZurueckZeit: String(roh.uebergabeZurueckZeit || '').slice(0, 40),
    uebergabeZurueckStaemme: String(roh.uebergabeZurueckStaemme || '').slice(0, 400),
    uebergabeZurueckWar: String(roh.uebergabeZurueckWar || '').slice(0, 300),
    letzteMeldungNichtUebernommen: (() => {
      const n = roh.letzteMeldungNichtUebernommen;
      if (!n || typeof n !== 'object' || Array.isArray(n) || !n.code) return null;
      return { code: String(n.code).slice(0, 8), zeit: String(n.zeit || '').slice(0, 40),
        von: String(n.von || '').slice(0, 120) };
    })()
  };
}

/* Der Absetz-Vermerk kommt aus derselben Fremde wie der Rest und wird deshalb
   ebenso aufgebaut. `weg` landet in einem Satz auf dem Schirm und ist auf die
   beiden Wege begrenzt, die es gibt – ein fremder Wert stünde sonst als
   Tatsache im Block. */
function abgesetztNormalisieren(roh) {
  if (!roh || typeof roh !== 'object' || Array.isArray(roh)) return null;
  const zeit = String(roh.zeit || '');
  if (!zeit) return null;
  return {
    zeit,
    weg: roh.weg === 'datei' ? 'datei' : 'link',
    abdruck: String(roh.abdruck || ''),
    /* Der verschickte Rückgabe-Code (`absetzenVermerken` in baudoku.js). Ein
       Vermerk von vor seiner Einführung trägt keinen – dann steht eben nur
       der von jetzt da. */
    code: String(roh.code || '').slice(0, 8)
  };
}

/** Stammt der Stand von einer neueren Version dieser Anwendung? `migrieren()`
 *  setzt die Version still auf die eigene, und Felder, die diese Version nicht
 *  kennt, gehen beim nächsten Speichern verloren – wer den Stand dann an den
 *  Planer zurückgibt, gibt eine beschnittene Planung zurück. Die Oberfläche
 *  fragt deshalb VOR dem Öffnen und sagt es. Gilt die Zahl nicht (kein
 *  Version-Feld), ist es kein neuerer Stand. */
export const stammtVonNeuerer = roh =>
  !!roh && typeof roh === 'object' && Number.isFinite(Number(roh.version)) && Number(roh.version) > SCHEMA;

/** Ältere/fremde Projektdateien auf das aktuelle Schema heben */
export function migrieren(p) {
  const v = neuesProjekt(p.name || 'Import');
  const ansicht = { ...v.ansicht, ...(p.ansicht || {}) };
  ansicht.basemap = BASISKARTE_ALIAS[ansicht.basemap] || ansicht.basemap;
  const out = {
    ...v, ...p,
    version: SCHEMA,
    kopf: { ...v.kopf, ...(p.kopf || {}) },
    ansicht,
    optionen: { ...v.optionen, ...(p.optionen || {}) },
    /* Schema 17 hat den Elternverweis eingeführt. Ältere Stände bringen ihn
       nicht mit und öffnen mit allen Abschnitten auf der obersten Ebene –
       genau so, wie sie angelegt waren. */
    einsatzabschnitte: abschnitteBereinigen((p.einsatzabschnitte || []).map((a, i) => ({
      id: a.id || id(),
      name: a.name || `Einsatzabschnitt ${i + 1}`,
      leiter: a.leiter || '',
      farbe: farbeOderVorgabe(a.farbe, FARBEN[i % FARBEN.length]),
      bemerkung: a.bemerkung || '',
      sichtbar: a.sichtbar !== false,
      uebergeordnet: typeof a.uebergeordnet === 'string' && a.uebergeordnet ? a.uebergeordnet : null
    }))),
    /* Schema 2 hat die Zeichengruppen eingeführt. Ältere Stände bringen das
       Feld nicht mit – sie öffnen dann ungegliedert, so wie sie zuletzt
       aussahen. */
    zeichengruppen: (p.zeichengruppen || []).map((g, i) => ({
      id: g.id || id(),
      name: g.name || `Zeichengruppe ${i + 1}`,
      farbe: farbeOderVorgabe(g.farbe, FARBEN[i % FARBEN.length]),
      bemerkung: g.bemerkung || '',
      sichtbar: g.sichtbar !== false
    })),
    strecken: (p.strecken || []).map(s => {
      const v = neueStrecke({ strecken: [] });
      return {
        ...v, ...s,
        id: s.id || id(),
        farbe: farbeOderVorgabe(s.farbe, v.farbe),
        kabeltyp: KABEL_ALIAS[s.kabeltyp] || s.kabeltyp || v.kabeltyp,
        strom: { ...v.strom, ...(s.strom || {}) },
        /* Schema 7 hat die Angaben der Richtfunkstrecke eingeführt, Schema 8
           die Leistungsangaben für die EIRP-Prüfung. Ältere Stände bringen sie
           nicht mit und öffnen mit dem leeren Formular – die beiden
           Aufbauplätze müssen dabei einzeln aufgefüllt werden, sonst stünde
           dort ein Feld ohne Standorte. Neue Felder brauchen hier nichts: sie
           kommen über die Vorgabewerte oben mit. */
        richtfunk: (() => {
          const rf = { ...v.richtfunk, ...(s.richtfunk || {}) };
          /* Das Band wird beim Öffnen umgeschrieben, nicht nur beim Anzeigen
             übersetzt: die Prüfung gegen die Allgemeinzuteilung schlägt in
             js/frequenzen.js auf die Kennung an, und eine alte Sammelkennung
             fiele dort auf ein Ersatzband zurück – der Grenzwert stünde dann
             für ein Band, das gar nicht gewählt ist. */
          rf.band = BAND_ALIAS[rf.band] || rf.band;
          rf.standorte = v.richtfunk.standorte.map((leer, i) =>
            ({ ...leer, ...(((s.richtfunk || {}).standorte || [])[i] || {}) }));
          return rf;
        })(),
        /* Schema 9 hat der Kabelreserve eine Länge gegeben. Ältere Stände
           bringen sie nicht mit und öffnen mit dem Vorgabewert – ein Plan mit
           Reservepunkten weist danach mehr Kabelbedarf aus als sein
           ausgedrucktes Blatt. Das ist gewollt: die Reserve war vorher nirgends
           gerechnet, das alte Blatt nennt zu wenig Kabel. */
        /* Geprüft wird gegen die PLANPUNKTARTEN und nicht gegen alle: „Art noch
           offen“ gibt es nur am aufgenommenen Punkt (Schema 16). Stünde sie an
           einem geplanten, trüge der Bauauftrag einen Punkt ohne Art – und den
           kann niemand ansteuern. */
        punkte: (s.punkte || []).map(pt => ({
          ...neuerPunkt(pt.lat, pt.lng), ...pt, id: pt.id || id(),
          art: PLANPUNKTARTEN.some(a => a.id === pt.art) ? pt.art : 'punkt'
        })),
        /* Schema 13 hat die Baudokumentation eingeführt. Ältere Stände bringen
           sie nicht mit und öffnen ohne sie – eine Planung, an der noch nicht
           gebaut wurde, sieht genauso aus wie vorher. Schema 15 hat dem
           aufgenommenen Punkt die Bauweise gegeben und die Punktart
           „Sonstiges“; `bauNormalisieren()` füllt beides aus der Vorgabe auf,
           ein Stand von 13 oder 14 braucht deshalb keinen eigenen Schritt.

           Schema 16 hat die Art „noch offen“ und den Absetz-Vermerk ergänzt.
           Beide brauchen ebenfalls keinen Schritt, und zwar mit Bedacht: ein
           aufgenommener Punkt aus einem älteren Stand trägt „Trassenpunkt“,
           weil die Oberfläche das damals eingetragen hat – ihn nachträglich auf
           „offen“ zu setzen machte aus einer dokumentierten Aussage eine Lücke,
           die nie eine war. Und wer vor dem Wechsel gemeldet hat, bekommt den
           Block ohne Vermerk zu sehen: „nicht bekannt, ob abgesetzt“ ist die
           richtige Auskunft, nicht „nie abgesetzt“.

           Schema 18 hat `gemeldetVon` ergänzt. Ältere Stände öffnen ohne
           Absender – woher eine früher eingespielte Meldung kam, weiß die
           Planung nicht, und ein geratener Name wäre schlimmer als keiner.

           Schema 19 hat die Herkunft „Papier“, den Zeitpunkt der Abschrift
           (`nachgetragen`) und den Geräteausfall ergänzt. Auch hier kein
           Schritt: was vorher vom Papier nachgetragen wurde, ist nicht als
           solches erkennbar, und es nachträglich so zu nennen wäre geraten.

           Schema 20 hat `nachtragTag` ergänzt, den Bautag vom Blatt am
           abgeschriebenen Eintrag. Ältere Einträge tragen keinen – eine Zeile
           von 19 ohne Uhrzeit bekommt den Tag aus ihrer Nachbarschaft
           (`tagFuerEintrag` in `ui.js`), nicht aus der Migration: dort wäre er
           geraten.

           Schema 22 hat der Prüfzeile Teilstrecke, Messgrößen und den Vermerk
           der Entstörung gegeben. Kein Schritt: „96 Ω“ im Bemerkungsfeld
           bleibt dort stehen. Welche Messgröße gemeint war, steht nicht dabei. */
        bau: bauNormalisieren(s.bau)
      };
    }),
    // Die Zeichen kamen früher aus einem selbst gezeichneten Satz mit eigenen
    // Kennungen. Wer so einen Plan lädt, bekommt statt eines leeren Markers das
    // Standardzeichen — Ort, Beschriftung und Bemerkung bleiben erhalten.
    zeichen: (p.zeichen || []).map(z => {
      const { org, staerke, ...rest } = z;
      return {
        ...neuesZeichen(z.lat, z.lng), ...rest, id: z.id || id(),
        symbol: symbolBekannt(z.symbol) ? z.symbol : STANDARD_SYMBOL
      };
    }),
    /* Schema 5 hat die Flächen eingeführt. Ältere Stände bringen das Feld
       nicht mit und öffnen ohne Flächen; was da ist, wird auf die Vorgaben
       gelegt, damit kein Eintrag ohne Maß auf die Karte kommt. */
    flaechen: (p.flaechen || []).map(f => ({
      ...neueFlaeche(f.lat, f.lng, f.art), ...f, id: f.id || id(),
      art: flaechenartById(f.art).id,
      farbe: farbeOderVorgabe(f.farbe, neueFlaeche(0, 0, f.art).farbe),
      breite: Number(f.breite) > 0 ? Number(f.breite) : neueFlaeche(0, 0, f.art).breite,
      laenge: Number(f.laenge) > 0 ? Number(f.laenge) : neueFlaeche(0, 0, f.art).laenge,
      /* Schema 21 hat die Anschlüsse gebracht. Ältere Stände öffnen mit
         leeren Feldern; eine fremde Datei darf hier nur Text ablegen. */
      anschluss: typeof f.anschluss === 'string' ? f.anschluss : '',
      kapazitaet: typeof f.kapazitaet === 'string' ? f.kapazitaet : ''
    })),
    /* Schema 10 hat die Relaisstellen eingeführt. Ältere Stände bringen das
       Feld nicht mit und öffnen ohne sie. Band, Gegenstelle und Umkreis werden
       auf zulässige Werte gezogen: eine fremde Datei kann eine Bandkennung
       tragen, die es hier nicht gibt, und ein Umkreis jenseits des Höchstmaßes
       zöge beim Rechnen mehr Höhenkacheln, als der Cache hält. */
    relaisstellen: (p.relaisstellen || []).map(r => {
      const v = neueRelaisstelle({ relaisstellen: [] }, r.lat, r.lng, r.band);
      return {
        ...v, ...r,
        id: r.id || id(),
        band: bosBandById(r.band).id,
        gegenstelle: gegenstelleById(r.gegenstelle).id,
        umkreis: gueltigerUmkreis(r.umkreis),
        farbe: farbeOderVorgabe(r.farbe, v.farbe),
        symbol: symbolBekannt(r.symbol) ? r.symbol : v.symbol,
        /* Eine Masthöhe von 0 ist keine Angabe, sondern eine verlorene: mit ihr
           stünde die Antenne im Boden und die Fläche wäre durchweg Schatten. */
        antennenhoehe: Number(r.antennenhoehe) > 0 ? Number(r.antennenhoehe) : v.antennenhoehe,
        mitBewuchs: r.mitBewuchs !== false
      };
    }),
    /* Schema 3 hat die Lichtbilder eingeführt, Schema 4 den Vermerk, woher ihr
       Ort stammt – für ältere Stände setzt ihn `neuesBild` aus den vorhandenen
       Koordinaten. `daten` und `mini` tragen sie
       nur in der Sicherungsdatei; im Browserspeicher haben sie nichts zu
       suchen – dort liegen die Bilddaten im Bildspeicher, und der localStorage
       wäre mit dem ersten Bild voll. */
    bilder: (p.bilder || []).map(b => {
      const { daten, mini, ...rest } = b;
      return { ...neuesBild(rest), ...rest, id: b.id || id(),
        lat: Number.isFinite(b.lat) ? b.lat : null,
        lng: Number.isFinite(b.lng) ? b.lng : null };
    })
  };
  out.id = p.id || id();
  /* Eine Teilplanung kann Strecken und Zeichen mitbringen, deren Abschnitt
     nicht in der Datei steht. Ein Verweis ins Leere wäre eine unsichtbare
     Gruppe – sie gelten dann als nicht zugeteilt. */
  const bekannt = new Set(out.einsatzabschnitte.map(a => a.id));
  out.strecken.forEach(s => { if (!bekannt.has(s.abschnitt)) s.abschnitt = null; });
  out.zeichen.forEach(z => { if (!bekannt.has(z.abschnitt)) z.abschnitt = null; });
  out.flaechen.forEach(f => { if (!bekannt.has(f.abschnitt)) f.abschnitt = null; });
  out.relaisstellen.forEach(r => { if (!bekannt.has(r.abschnitt)) r.abschnitt = null; });
  // Ebenso für die Gruppen: ein Verweis ins Leere wäre ein Zeichen, das kein
  // Auge mehr erreicht.
  const gruppen = new Set(out.zeichengruppen.map(g => g.id));
  out.zeichen.forEach(z => { if (!gruppen.has(z.gruppe)) z.gruppe = null; });
  /* Und dieselbe Regel innerhalb der Baudokumentation. Ein `sollPunkt`, der auf
     einen inzwischen gelöschten Trassenpunkt zeigt, wäre keine Bestätigung
     mehr, sondern eine falsche: der Ist-Punkt gälte als „wie geplant“, ohne
     dass es den Plan dazu noch gibt. Er wird dann zum eigenständigen Punkt. */
  out.strecken.forEach(s => {
    if (!s.bau) return;
    const eigene = new Set(s.punkte.map(pt => pt.id));
    const abschnitte = new Set(s.bau.abschnitte.map(a => a.id));
    s.bau.punkte.forEach(pt => {
      if (!eigene.has(pt.sollPunkt)) pt.sollPunkt = null;
      if (!abschnitte.has(pt.abschnitt)) pt.abschnitt = null;
    });
    s.bau.abschnitte.forEach(a => {
      if (!eigene.has(a.vonPunkt)) a.vonPunkt = null;
      if (!eigene.has(a.bisPunkt)) a.bisPunkt = null;
      if (!eigene.has(a.ausfallNach)) a.ausfallNach = null;
    });
    if (!eigene.has(s.bau.ausfallNach)) s.bau.ausfallNach = null;
    ((s.bau.pruefung && s.bau.pruefung.staemme) || []).forEach(z => {
      for (const f of ['vonPunkt', 'bisPunkt']) {
        if (z[f] && !eigene.has(z[f]) && !istAlterPunkt(z[f])) z[f] = alterPunkt();
      }
    });
    /* Material und Meldungen tragen dieselbe Zuordnung. Ein Verweis ins Leere
       machte die Zeile unsichtbar – der Bogen zeigt je Abschnitt, und zu einem
       Abschnitt, den es nicht gibt, gehört kein Bogen –, während sie in der
       Summe mitzählte. Danach kann eine Zeile doppelt auf „ohne Abschnitt“
       liegen, deshalb gleich wieder zusammenziehen. */
    s.bau.material.forEach(z => { if (!abschnitte.has(z.abschnitt)) z.abschnitt = null; });
    s.bau.meldungen.forEach(m => { if (!abschnitte.has(m.abschnitt)) m.abschnitt = null; });
    s.bau.material = materialZusammenfassen(s.bau.material);
  });
  return out;
}

export const store = new Store();
