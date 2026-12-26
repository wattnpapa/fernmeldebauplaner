// bauauftrag.js – Druckfertige Erzeugnisse: der Bauauftrag je Strecke und als
//                 Sammelauftrag (A4/A3), die Lagekarte der Führungsstelle
//                 (bis A0 und in freiem Maß) und die Baudokumentation des Trupps

import {
  store, punktartById, kabelById, VERLEGEARTEN, abschnittById, abschnittGewaehlt, streckenUnter,
  abschnitteGeordnet, abschnittTiefe, abschnittPfad, abschnittBaum, aufEinerLinie, planKennung,
  BAUSTAENDE, zaehltZurUebergabe
} from './state.js';
import {
  StreckenLayer, kennzahlen, gesamtKennzahlen, segmentLaengen, kumuliert, escapeHtml, kabelzeichen,
  standmarkeKurz, ueberfaelligSeit, ausfallNachfrageSeit, AUSFALL_NACHFRAGE_MIN, swMuster
} from './strecken.js';
import { ZeichenLayer, gezeichneteZeichen } from './zeichen.js';
import { FlaechenLayer, flaechenEcken } from './flaechen.js';
import { RelaisLayer, gezeichneteRelaisstellen, befundLesen, relaisTitel } from './relais.js';
import { ZONEN_ERKLAERUNG, ausbreitungText } from './ausbreitung.js';
import { bosBandById } from './bosfunk.js';
import { GitterLayer } from './gitter.js';
import { setzeBasiskarte, grauVariante, warteAufKacheln, basiskarteById, dopQuellenangabe, MAX_ZOOM } from './map.js';
import { toMGRS, toDDM, peilung, himmelsrichtung, formatLaenge, meter, distanz } from './geo.js';
import {
  bauBegonnen, baukennzahlen, istPunkte, bauabschnitte, bauabschnittById, sollZuIst,
  punktartText, istKurz,
  materialzeilen, materialSumme, materialSoll, meldungenNachZeit, pruefzeilen,
  teilstreckeText, messwertText, uebergabewertZu, MESSGROESSEN,
  quelleText, uhrzeit, ABWEICHUNG_SCHWELLE, bilderAnStrecke, BILD_KORRIDOR, truppAmGeraet,
  auftragsTrupps, baumeldungen, uebergabestand, bauzeile
} from './baudoku.js';
import { bildUrl } from './bildspeicher.js';
import { MATERIALKATALOG, MATERIALGRUPPEN, pruefartById, dtg, PRUEFART_JE_KABEL } from './vorschrift.js';
import { HOEHEN_QUELLE } from './hoehe.js';
import { OBERFLAECHEN_QUELLE } from './oberflaeche.js';
import {
  querschnittText, stromText, leistungText, prozentText, grenzText, massgebendText, MAX_QUERSCHNITT
} from './strom.js';
import {
  massText, bauweiseById, BAUREGELN, SCHUTZABSTAENDE, fundstelleText,
  SCHUTZABSTAND_ERWEITERT_MIN, SCHUTZABSTAND_ERWEITERT_STURM, kabelreserve,
  MINDESTABSTAND_MAST, MINDESTABSTAND_UMSPANNWERK, HOECHSTSPANNUNG_KV,
  QUERUNG_HOECHSTSPANNUNG_BEIDSEITIG, REICHWEITE_OB
} from './vorschrift.js';
import {
  bandById, polarisationById, modulationById, MIMO_ARTEN,
  datenrateText, funkstrecke, azimutText
} from './richtfunk.js';
import { peilungText, nordbezugText, MISSWEISUNG_QUELLE } from './missweisung.js';
import { urteilLesen, meterText } from './funkrechnung.js';
import { profilSVG, profilLegendeHTML, profilVorbehalt } from './hoehenprofil.js';
import { hinweis } from './ui.js';
import { VERSION } from './version.js';
import qrcode from '../vendor/qrcode-generator.esm.js';
import { alsLink, kannPacken } from './teilen.js';
import { streckeAlsProjekt } from './io.js';

const FORMATE = {
  a4: [210, 297], a3: [297, 420], a2: [420, 594], a1: [594, 841], a0: [841, 1189]
};
const MM_PX = 96 / 25.4;         // CSS-Pixel je Millimeter
/* Unter dieser Größe ist die Blattschrift am Telefon nicht mehr zu lesen –
   dieselbe Zusage, die PRODUCT.md und DESIGN.md für die Oberfläche führen.
   Sie entscheidet, ob der Hinweis auf die Lupe stehen bleibt. */
const LESBAR_PX = 11;
const SCHAERFE = 2;              // Karte doppelt rendern und halbieren -> ~192 dpi

/* Der Bauauftrag geht in der Tasche zum Bauplatz – dort sind A4 und A3 die
   Formate, und mehr wäre dort nur unhandlich. Das große Papier gibt es
   ausschließlich bei der Lagekarte. */
const PAPIERE_AUFTRAG = [['a4', 'A4'], ['a3', 'A3']];
const PAPIERE_LAGE = [
  ['a4', 'A4'], ['a3', 'A3'], ['a2', 'A2'], ['a1', 'A1'], ['a0', 'A0'], ['frei', 'Freies Maß']
];

/* Grenzen des freien Maßes. Nach unten das kleinste sinnvolle Blatt, nach oben
   knapp über A0: darüber wird die Karte zu einem Bild, das kein Browser mehr
   zeichnet (siehe blattmasse). 1200 mm decken A0 und die üblichen
   Plotterrollen ab. */
const FREI_MIN = 100, FREI_MAX = 1200;

/* Strichstärke der Karteninhalte: Strecken, Flächenumrisse und
   Koordinatengitter. 1 ist die erprobte Stärke der Arbeitskarte; von dort
   geht der Regler nach beiden Seiten. Nach unten bis auf ein Drittel: laufen
   zwei Trassen dieselbe Straße entlang, wachsen sie sonst zu einem Balken
   zusammen, und auf einem kleinen Maßstab deckt der Strich die Straße zu, an
   der gebaut wird. Nach oben bis zum Doppelten für das Plotterblatt an der
   Wand der Führungsstelle und für den Ausdruck, der bei Regen im Halbdunkel
   gelesen wird. Feine Schritte statt einiger Stufen, weil die richtige Stärke
   an Blattmaß und Dichte der Trassen hängt und am Bild getroffen wird. */
const STRICH_MIN = 0.3, STRICH_MAX = 2, STRICH_SCHRITT = 0.05;

/* Zuvor stand dort eines von vier Kennwörtern. Sie werden weiter verstanden:
   im localStorage der Nutzer liegt die Einstellung ihres letzten Ausdrucks. */
const STRICH_ALT = { duenn: 0.7, normal: 1, kraeftig: 1.45, stark: 2 };

function strichbreite(opt) {
  const wert = STRICH_ALT[opt.strichstaerke] ?? Number(opt.strichstaerke);
  if (!isFinite(wert) || wert <= 0) return 1;
  return Math.min(STRICH_MAX, Math.max(STRICH_MIN, wert));
}

/* Längste Kante der gerenderten Karte in Bildpunkten. Ein A0-Blatt mit dem
   vollen Schärfefaktor wären rund 57 Millionen Bildpunkte und über 900
   Kacheln – so viel hält kein Browser durch. Bei dieser Schranke bleiben auf
   A0 noch gut 100 dpi, und aus zwei Metern sieht man den Unterschied nicht. */
const KARTE_MAX_PX = 4800;

const STANDARD_AUFTRAG = {
  format: 'a4', ausrichtung: 'quer', farbe: 'farbe',
  punkttabelle: true, uebersicht: true, unterschrift: true,
  /* Gespeicherte Optionen werden über den Standard gelegt; neue Haken erben so
     ihren Standard, statt bei bisherigen Nutzern als „aus“ zu erscheinen. */
  querungen: true, laengenverbindungen: true,
  /* Der Einzelauftrag der Funkstrecke ist bei ihr das eigentliche Datenblatt –
     er steht deshalb an und gleich hinter dem Kartenblatt. Bei jeder anderen
     Leitungsart bleibt der Haken ohne Wirkung und ohne Anzeige. */
  richtfunk: true,
  /* Die Prüfanweisung gilt nur der Funkstrecke und steht bei ihr an: sie ist
     der Teil des Auftrags, der am Mast abgearbeitet wird. Bei jeder anderen
     Leitungsart bleibt der Haken ohne Wirkung und ohne Anzeige. */
  pruefanweisung: true,
  /* Der Geländeschnitt steht an, sobald er geholt wurde – er ist das eine
     Bild, das die Freigabeentscheidung trägt. Ohne geholte Höhen erscheint er
     nicht und der Haken bleibt ohne Wirkung. */
  profil: true,
  material: true, hinweise: true, bemerkungen: true,
  /* Der Baunachweis zum Ausfüllen ist die Rückfallebene: fällt das Telefon
     aus, schreibt der Trupp auf diesem Blatt mit – in denselben Feldern, die
     der Baumodus später hat, damit das Nachtragen eine Abschrift ist und keine
     Zuordnungsarbeit. */
  baunachweis: true,
  /* Beides gehört auf den Bauauftrag und ist deshalb an. Abschalten lohnt
     erst, wenn die Trasse eng geführt ist: dann liegen Zahl an Zahl und
     verdecken den Verlauf, den der Trupp auf dem Blatt sucht. */
  zwischenpunkte: true, teillaengen: true, punktnamen: true,
  /* Das taktische Zeichen des Verteilers steht zusätzlich zur Punktmarke auf
     der Karte und ist deshalb an: es sagt, dass dort eine Anlage steht, und
     nicht bloß, der wievielte Punkt der Trasse das ist. Liegen mehrere
     Verteiler dicht beieinander, decken die Kästchen den Verlauf zu – dann
     nimmt der Haken sie vom Blatt, ohne die Punkte selbst zu entfernen. */
  punktzeichen: true,
  /* Das Gitter ist im Ausdruck von vornherein an: auf dem Bauplatz ist es
     neben der Punkttabelle der einzige Weg, eine beliebige Stelle der Karte
     als MGRS-Angabe durchzugeben. */
  andereStrecken: true, zeichen: true, flaechen: true, relais: true, gitter: true,
  zoomVersatz: 0, strichstaerke: 1,
  // nur im Sammeldruck von Belang
  deckblatt: true, verzeichnis: true, einzelblaetter: true
};

/* Die Baudokumentation merkt sich ihre Einstellungen ebenfalls getrennt. Sie
   wird am Bauort ausgefüllt und beim Trupp abgelegt, der Bauauftrag geht an die
   Führung – wer beides druckt, will dafür nicht dasselbe Papier.

   Hoch statt quer: das Blatt ist eine Aufstellung und keine Karte. Die
   Punkttabelle, der Materialbogen und die Prüfzeilen sind schmal und lang, und
   im Querformat stünden neben ihnen vier leere Zentimeter. */
const STANDARD_BAUDOKU = {
  format: 'a4', ausrichtung: 'hoch', farbe: 'farbe',
  uebersicht: true, gitter: true, punktzeichen: true, zeichen: false,
  flaechen: false, relais: false, andereStrecken: false,
  zwischenpunkte: false, teillaengen: false, punktnamen: true,
  istpunkte: true, materialbogen: true, meldungen: true, pruefung: true,
  abweichungen: true, lichtbilder: true, unterschrift: true,
  zoomVersatz: 0, strichstaerke: 1
};

/* Die Lagekarte merkt sich ihre Einstellungen getrennt vom Bauauftrag. Sonst
   stünde nach einer A0-Lagekarte auch der nächste Bauauftrag auf A0 – und der
   soll in die Tasche passen. */
const STANDARD_LAGE = {
  format: 'a1', ausrichtung: 'quer', farbe: 'farbe',
  freiBreite: 900, freiHoehe: 600,
  strecken: true, zeichen: true, flaechen: true, relais: true, beschriftung: true, gitter: true,
  punktnummern: false, punktnamen: false, punktzeichen: true,
  /* Das Schild steht auf dem Blatt an der Trasse, bis es jemand abrückt –
     abgerückt braucht es Platz, den eine volle Lage nicht überall hat. */
  beschriftungsabstand: '0',
  zoomVersatz: 0, strichstaerke: 1,
  /* Die gerechnete Ausbreitungsfläche ist auf dem Blatt von vornherein AUS.
     Sie ist kein Planungsinhalt, sondern ein Befund über nacktem Gelände, und
     gedruckt sieht sie aus wie eine Zusage – auf einem Blatt, das am Bauplatz
     ohne den Satz daneben gelesen wird, ist das die gefährlichere Voreinstellung.
     Wer sie will, schaltet sie ein und bekommt die Zeichenerklärung dazu. */
  relaisflaeche: false,
  /* Leer heißt: der Ausschnitt umfasst die ganze Auswahl. Steht hier die
     Kennung eines Einsatzabschnitts, zieht allein dessen Inhalt den Ausschnitt
     auf – gedruckt wird trotzdem das ganze Lagebild. */
  ausschnittAbschnitt: '',
  /* Welche Einsatzabschnitte überhaupt auf das Blatt kommen, steht als Liste
     der ABGEWÄHLTEN darin – `ohne` meint dabei alles, was keinem Abschnitt
     zugeteilt ist. Andersherum, als Liste der gewählten, fehlte ein später
     angelegter Abschnitt stillschweigend auf jedem Ausdruck. */
  abschnitteAus: [],
  /* Jeder Streifen um die Karte lässt sich einzeln abräumen – alle fünf aus
     ergibt das nackte Kartenblatt, auf dem nur noch die Lage steht. */
  kopf: true, stammdaten: true, legende: true, kennzahlen: true, fuss: true
};

/* Zoomstufe für ein Lageblatt, dessen ganzer Inhalt an einem einzigen Punkt
   liegt. 14 zeigt auf A3 rund vier Kilometer Blattbreite – genug, dass der Ort
   in seiner Umgebung steht, und weit genug entfernt von der höchsten Stufe,
   auf die ein `fitBounds` ohne Ausdehnung sonst springt. */
const LAGE_EINZELPUNKT_ZOOM = 14;

const PROFILE = {
  auftrag: { schluessel: 'fbp.druck.v1', standard: STANDARD_AUFTRAG },
  lage: { schluessel: 'fbp.lagekarte.v1', standard: STANDARD_LAGE },
  baudoku: { schluessel: 'fbp.baudoku.v1', standard: STANDARD_BAUDOKU }
};

const profilVon = auftrag =>
  PROFILE[auftrag.modus === 'lage' ? 'lage'
    : auftrag.modus === 'baudoku' ? 'baudoku' : 'auftrag'];

function gespeichertesFormat(profil) {
  try { return JSON.parse(localStorage.getItem(profil.schluessel) || '{}').format; }
  catch (e) { return undefined; }
}

/* A4 für eine kleine Lage, A3 für eine mittlere, A1 erst, wenn es nicht anders
   geht. Die Schwellen folgen dem, was auf dem Blatt Platz hat: auf A4 quer
   stehen neun Schilder ohne Überdeckung (Prüfung `baumodus-pruefen`), auf A3
   gut doppelt so viele; darüber und bei mehr als 15 km Ausdehnung braucht das
   Blatt die Fläche. Gewählt wird nur der Vorschlag – ein einmal gewähltes
   Format bleibt, wie bei jeder Einstellung. */
function lageFormatVorschlag(auftrag) {
  const punkte = auftrag.strecken.flatMap(s => s.punkte).map(pt => L.latLng(pt.lat, pt.lng));
  const n = auftrag.strecken.length;
  const ausdehnung = punkte.length > 1
    ? L.latLngBounds(punkte).getNorthEast().distanceTo(L.latLngBounds(punkte).getSouthWest()) : 0;
  if (n <= 9 && ausdehnung <= 6000) return 'a4';
  if (n <= 20 && ausdehnung <= 15000) return 'a3';
  return 'a1';
}

function ladeOptionen(profil) {
  try { return { ...profil.standard, ...JSON.parse(localStorage.getItem(profil.schluessel) || '{}') }; }
  catch (e) { return { ...profil.standard }; }
}
function speicherOptionen(profil, o) {
  /* Ein Format, das nur der Vorschlag war, wird nicht mitgemerkt: sonst stünde
     die Lagekarte nach dem ersten Haken für immer auf A4, auch wenn die Lage
     inzwischen auf zwanzig Strecken gewachsen ist. */
  const rest = profil === PROFILE.lage && o.format === lageVorschlagWert
    ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'format')) : o;
  try { localStorage.setItem(profil.schluessel, JSON.stringify(rest)); } catch (e) { /* egal */ }
}
let lageVorschlagWert = null;

let aktiv = null;   // {wurzel, karten:[], opt, auftrag}

export function bauauftragOffen() { return !!aktiv; }

/** Das für den Bauauftrag gesetzte @page-Format wieder aufheben.
 *  Ohne das bliebe z. B. A3 quer für jeden weiteren Druck im selben Tab stehen. */
export function entferneSeitenformat() {
  document.getElementById('druck-seitenformat')?.remove();
}

export function schliesseBauauftrag() {
  if (!aktiv) return;
  aktiv.karten.forEach(k => { try { k.remove(); } catch (e) {} });
  aktiv.wurzel.remove();
  document.body.classList.remove('druckansicht');
  window.removeEventListener('resize', aktiv.anpassen);
  entferneSeitenformat();
  aktiv = null;
}

export function oeffneBauauftrag(sid) {
  const strecke = store.strecke(sid);
  if (!strecke) return;
  if (strecke.punkte.length < 2) {
    hinweis('Für den Bauauftrag werden mindestens zwei Trassenpunkte gebraucht.', 'warnung');
    return;
  }
  oeffneDruckansicht({ modus: 'einzel', strecken: [strecke], abschnitt: null, umfang: 'strecke' });
}

/**
 * Die Baudokumentation einer Strecke – das vierte Blatt.
 *
 * Sie ersetzt die Technische Fernmeldeskizze für den Kabelbau (Hdb
 * Feldfernkabelbau, 1.3.2) und verbleibt beim Trupp. Anders als die drei
 * anderen Erzeugnisse zeigt sie nicht den Auftrag, sondern die Ausführung:
 * die gebaute Trasse kräftig, die geplante als feine Punktreihe daneben.
 *
 * Verlangt wird eine begonnene Baudokumentation und keine Mindestzahl an
 * Trassenpunkten: ein Trupp, der eine Strecke ohne Plan gebaut hat, soll sein
 * Blatt bekommen.
 */
export function oeffneBaudoku(sid) {
  const strecke = store.strecke(sid);
  if (!strecke) return;
  if (!bauBegonnen(strecke)) {
    hinweis('An dieser Strecke ist noch nichts aufgenommen – die Baudokumentation ' +
      'entsteht im Baumodus.', 'warnung');
    return;
  }
  oeffneDruckansicht({ modus: 'baudoku', strecken: [strecke], abschnitt: null, umfang: 'strecke' });
}

/**
 * Sammel-Bauauftrag über mehrere Strecken in einem Dokument.
 * `aid` = Einsatzabschnitt, `null` die nicht zugeteilten Strecken,
 * ohne Angabe die ganze Planung.
 */
export function oeffneSammeldruck(aid) {
  const p = store.projekt;
  const ganzeplanung = aid === undefined;
  const ea = ganzeplanung ? null : abschnittById(p, aid);
  if (!ganzeplanung && aid && !ea) return;

  const quelle = ganzeplanung ? p.strecken : streckenUnter(p, aid);
  const strecken = sortiertNachAbschnitt(p, quelle.filter(s => s.punkte.length >= 2));
  if (!strecken.length) {
    hinweis(quelle.length
      ? 'Für den Sammelauftrag wird mindestens eine Strecke mit zwei Trassenpunkten gebraucht.'
      : 'In dieser Auswahl liegt noch keine Strecke.', 'warnung');
    return;
  }
  oeffneDruckansicht({
    modus: 'sammel', strecken, abschnitt: ea,
    umfang: ganzeplanung ? 'projekt' : (ea ? 'abschnitt' : 'ohne')
  });
}

/**
 * Lagekarte: ein einziges großes Blatt für die Führungsstelle.
 * `aid` = Einsatzabschnitt, `null` die nicht zugeteilten Strecken,
 * ohne Angabe die ganze Planung.
 */
export function oeffneLagekarte(aid) {
  const p = store.projekt;
  const ganzeplanung = aid === undefined;
  const ea = ganzeplanung ? null : abschnittById(p, aid);
  if (!ganzeplanung && aid && !ea) return;

  const quelle = ganzeplanung ? p.strecken : streckenUnter(p, aid);
  const strecken = sortiertNachAbschnitt(p, quelle.filter(s => s.punkte.length >= 2));
  const auftrag = {
    modus: 'lage', strecken, abschnitt: ea,
    umfang: ganzeplanung ? 'projekt' : (ea ? 'abschnitt' : 'ohne')
  };
  /* Anders als der Bauauftrag darf die Lagekarte aus Zeichen allein bestehen:
     zu Beginn einer Lage steht dort oft nur, wo die Führungsstelle und die
     Abschnitte liegen – die Trassen kommen erst. Für die Relaisstellen gilt
     dasselbe, und für sie sogar deutlicher: das Funklagebild einer Übung kann
     ganz aus Relaisstellen bestehen, und dann ist gerade dieses Blatt gemeint. */
  if (!strecken.length && !lageZeichen(auftrag).length && !lageFlaechen(auftrag).length &&
      !lageRelais(auftrag).length) {
    hinweis('Für die Lagekarte wird mindestens eine Strecke, ein taktisches Zeichen, ' +
      'eine Fläche oder eine Relaisstelle gebraucht.', 'warnung');
    return;
  }
  oeffneDruckansicht(auftrag);
}

/** Die taktischen Zeichen, die auf dieser Lagekarte erscheinen – dieselbe
 *  Auswahl, die auch die Kartenebene zeichnet. */
function lageZeichen(auftrag) {
  return gezeichneteZeichen(store.projekt, {
    nurAbschnitt: auftrag.abschnitt ? auftrag.abschnitt.id : undefined,
    nurAbschnitte: auftrag.auswahl,
    abschnittSchaltet: false
  });
}

/* Trägt eine der gedruckten Strecken einen Punkt, an dem ein taktisches
   Zeichen steht? Nur dann steht der Haken dafür in der Leiste – ein
   Bedienelement, das auf dem Blatt nichts ändern kann, macht die Leiste
   länger und die Entscheidung schwerer. */
function hatPunktzeichen(strecken) {
  return strecken.some(s => s.punkte.some(pt => !!punktartById(pt.art).zeichen));
}

/** Ebenso die Flächen – geprüft wird über eine Ebene ohne Karte, denn die
 *  Auswahlregel steht nur dort; gezeichnet wird damit nichts. */
function lageFlaechen(auftrag) {
  const p = store.projekt;
  const aid = auftrag.abschnitt ? auftrag.abschnitt.id : undefined;
  return (p.flaechen || []).filter(f =>
    f.sichtbar !== false && abschnittGewaehlt(auftrag.auswahl, f) &&
    (!aid || aufEinerLinie(p, aid, f.abschnitt)));
}

/** Und die Relaisstellen – dieselbe Auswahl, die auch die Kartenebene zeichnet. */
function lageRelais(auftrag) {
  return gezeichneteRelaisstellen(store.projekt, {
    nurAbschnitt: auftrag && auftrag.abschnitt ? auftrag.abschnitt.id : undefined,
    nurAbschnitte: auftrag ? auftrag.auswahl : undefined,
    abschnittSchaltet: false
  });
}

/** Reihenfolge des Sammeldrucks: nach Einsatzabschnitten in Baumfolge – jeder
 *  Abschnitt, dann seine Unterabschnitte –, die nicht zugeteilten Strecken
 *  zuletzt. */
function sortiertNachAbschnitt(p, strecken) {
  const rang = new Map(abschnitteGeordnet(p).map((a, i) => [a.id, i]));
  return [...strecken].sort((a, b) => {
    const ra = rang.has(a.abschnitt) ? rang.get(a.abschnitt) : Number.MAX_SAFE_INTEGER;
    const rb = rang.has(b.abschnitt) ? rang.get(b.abschnitt) : Number.MAX_SAFE_INTEGER;
    if (ra !== rb) return ra - rb;
    return p.strecken.indexOf(a) - p.strecken.indexOf(b);
  });
}

/** Überschrift des ganzen Dokuments – sie steht im Kopf jedes Blattes. */
function auftragTitel(auftrag) {
  if (auftrag.modus === 'einzel' || auftrag.modus === 'baudoku') return auftrag.strecken[0].name;
  if (auftrag.umfang === 'abschnitt') return abschnittPfad(store.projekt, auftrag.abschnitt.id);
  if (auftrag.umfang === 'ohne') return 'Strecken ohne Einsatzabschnitt';
  return store.projekt.name;
}

const streckenzahl = n => `${n} ${n === 1 ? 'Strecke' : 'Strecken'}`;

function doktyp(auftrag) {
  if (auftrag.modus === 'lage') return 'Lagekarte Fernmeldebau';
  if (auftrag.modus === 'baudoku') return 'Baudokumentation Fernmeldebau';
  return auftrag.modus === 'sammel' ? 'Sammel-Bauauftrag Fernmeldebau' : 'Bauauftrag Fernmeldebau';
}

/** Name des Erzeugnisses in der Steuerleiste und im Dateinamen */
function erzeugnis(auftrag) {
  return auftrag.modus === 'lage' ? 'Lagekarte'
    : auftrag.modus === 'baudoku' ? 'Baudokumentation'
    : auftrag.modus === 'sammel' ? 'Sammel-Bauauftrag' : 'Bauauftrag';
}

// ---------------------------------------------------------------- Druckansicht

function oeffneDruckansicht(auftrag) {
  schliesseBauauftrag();
  const sammel = auftrag.modus === 'sammel';
  const lage = auftrag.modus === 'lage';
  const baudoku = auftrag.modus === 'baudoku';
  const profil = profilVon(auftrag);
  const opt = ladeOptionen(profil);
  /* Hat noch niemand ein Format gewählt, richtet es sich nach der Lage: die
     Lagekarte öffnete im Review jedes Mal auf A1 – für drei Strecken am
     Ortsrand ein Plakat, das keiner Druckerei im Ortsverband passt. */
  lageVorschlagWert = null;
  if (lage && gespeichertesFormat(profil) === undefined) {
    opt.format = lageVorschlagWert = lageFormatVorschlag(auftrag);
  }
  /* Die Kennung eines Einsatzabschnitts gilt nur in der Planung, in der sie
     vergeben wurde. Aus dem Ausdruck einer anderen stammt sie ins Leere und
     würde den Ausschnitt auf nichts einengen. */
  if (lage && opt.ausschnittAbschnitt && !abschnittById(store.projekt, opt.ausschnittAbschnitt)) {
    opt.ausschnittAbschnitt = '';
  }
  /* Aus dem früheren Haken „Nur dieser Abschnitt“ wird die Abwahl aller
     anderen – wer ihn gesetzt hatte, findet sein Blatt unverändert vor. */
  if (lage && opt.nurAbschnitt) {
    if (opt.ausschnittAbschnitt) {
      opt.abschnitteAus = (store.projekt.einsatzabschnitte || [])
        .map(a => a.id).filter(id => id !== opt.ausschnittAbschnitt);
    }
    delete opt.nurAbschnitt;
  }

  const wurzel = document.createElement('div');
  wurzel.id = 'druck';
  wurzel.innerHTML = `
    <div class="druck-steuerung" role="group" aria-label="Druckeinstellungen">
      <div class="ds-titel">${steuerTitelHTML(auftrag)}</div>
      <div class="ds-felder"></div>
      <div class="ds-tasten">
        <button class="knopf" data-akt="schliessen">Schließen</button>
        <div class="ds-drucken">
          <button class="knopf primaer" data-akt="drucken" aria-describedby="ds-format">Drucken / Als PDF speichern</button>
          <p class="ds-format" id="ds-format"></p>
        </div>
      </div>
    </div>
    <div class="druck-flaeche">
      <div class="druck-buehne"><div class="druck-doku"></div></div>
      <p class="druck-lupe" hidden></p>
    </div>`;
  document.body.appendChild(wurzel);
  document.body.classList.add('druckansicht');
  /* Die Zurück-Taste schließt die Druckvorschau (siehe `fbp:ebene` in app.js). */
  document.dispatchEvent(new CustomEvent('fbp:ebene'));

  /* Die Einstellungen stehen in benannten Gruppen, geordnet nach den Fragen,
     die man sich beim Drucken stellt: im Sammeldruck zuerst, welche Blätter
     überhaupt entstehen, dann das Papier, wessen Lage auf dem Blatt steht, was
     auf der Karte liegt, wie sie aussieht, und was das Datenblatt oder der
     Blattrand trägt. Inhalt und Darstellung waren früher eine Gruppe „Karte“ –
     Haken, Auswahlfeld, Tasten und Regler brachen darin je nach Fensterbreite
     an anderer Stelle um. */
  const felder = wurzel.querySelector('.ds-felder');
  if (sammel) {
    felder.appendChild(gruppe('Blätter', [
      haken('Deckblatt', 'deckblatt', opt, neuAufbau),
      haken('Streckenverzeichnis', 'verzeichnis', opt, neuAufbau),
      haken('Blätter je Strecke', 'einzelblaetter', opt, neuAufbau)
    ]));
  }

  /* Freies Maß und Ausrichtung schließen einander aus: zwei Kantenlängen sagen
     bereits, wie das Blatt liegt. Es steht deshalb immer nur eines der beiden
     Felder in der Leiste – sichtbar gemacht wird das in neuAufbau. */
  const ausrichtungFeld = auswahl('Ausrichtung', 'ausrichtung',
    [['quer', 'Quer'], ['hoch', 'Hoch']], opt, neuAufbau);
  const masseFeld = lage ? freiesMassFeld(opt, neuAufbau) : null;

  if (baudoku) {
    /* Eine eigene Leiste statt eines dritten Zweigs in der bestehenden: die
       Baudokumentation teilt mit dem Bauauftrag nur das Papier. Was auf ihr
       steht, ist durchweg anderes – und drei Fragezeichen in derselben
       verschachtelten Bedingung liest niemand mehr. */
    felder.append(
      gruppe('Papier', [
        auswahl('Format', 'format', PAPIERE_AUFTRAG, opt, neuAufbau),
        ausrichtungFeld,
        auswahl('Farbe', 'farbe', [['farbe', 'Farbe'], ['sw', 'Schwarz-Weiß']], opt, neuAufbau)
      ]),
      gruppe('Kartenblatt', [
        haken('Übersichtskarte', 'uebersicht', opt, neuAufbau),
        haken('Punktbezeichnungen', 'punktnamen', opt, neuAufbau),
        ...(hatPunktzeichen(auftrag.strecken)
          ? [haken('Verteilerzeichen', 'punktzeichen', opt, neuAufbau)] : []),
        haken('Taktische Zeichen', 'zeichen', opt, neuAufbau),
        haken('Koordinatengitter', 'gitter', opt, neuAufbau)
      ]),
      gruppe('Darstellung', [zoomFeld(opt, neuAufbau), strichFeld(opt, neuAufbau)]),
      /* In der Reihenfolge, in der die Teile auf dem Blatt stehen – und das
         ist die Reihenfolge des Bauens: aufnehmen, verbrauchen, melden,
         prüfen, abweichen, unterschreiben. */
      gruppe('Nachweise', [
        haken('Aufgenommene Punkte', 'istpunkte', opt, neuAufbau),
        haken('Materialnachweis', 'materialbogen', opt, neuAufbau),
        haken('Baumeldungen', 'meldungen', opt, neuAufbau),
        haken('Prüfung und Übergabe', 'pruefung', opt, neuAufbau),
        haken('Abweichungen', 'abweichungen', opt, neuAufbau),
        haken('Lichtbilder', 'lichtbilder', opt, neuAufbau),
        haken('Unterschriften', 'unterschrift', opt, neuAufbau)
      ])
    );
  } else felder.append(
    gruppe('Papier', [
      auswahl('Format', 'format', lage ? PAPIERE_LAGE : PAPIERE_AUFTRAG, opt, neuAufbau),
      ...(masseFeld ? [masseFeld] : []),
      ausrichtungFeld,
      auswahl('Farbe', 'farbe', [['farbe', 'Farbe'], ['sw', 'Schwarz-Weiß']], opt, neuAufbau)
    ]),
    /* Die Einsatzabschnitte stehen für sich und nicht bei den Karteninhalten:
       sie sagen nicht, wie das Blatt aussieht, sondern wessen Lage darauf
       steht. Deshalb auch vor den Inhalten – erst die Wahl des Abschnitts
       entscheidet, welche Strecken und Relaisstellen es überhaupt gibt. */
    ...(ausschnittWaehlbar(auftrag) ? [gruppe('Einsatzabschnitte', [
      ...abschnitteGeordnet(store.projekt)
        .map(a => abschnittHaken(a.name, a.id, auftrag, opt, neuAufbau,
          abschnittTiefe(store.projekt, a.id))),
      /* Das gemeinsame Lagebild – Führungsstelle, Bereitstellungsraum – ist
         keinem Abschnitt zugeteilt und deshalb eine Wahl für sich. */
      abschnittHaken('Ohne Abschnitt', OHNE_ABSCHNITT, auftrag, opt, neuAufbau),
      ausschnittFeld(auftrag, opt, neuAufbau)
    ])] : []),
    /* Was an einem anderen Haken hängt, steht eingerückt darunter. Verstreut
       in der Reihe sah man nur ein blasses Feld, nicht, woran es hängt. */
    lage
      ? gruppe('Auf der Karte', [
          /* Ohne die Strecken bestimmen Zeichen und Flächen den Ausschnitt
             allein – so entsteht das Kartenblatt eines Platzes, ohne dass die
             Trassen den Ausschnitt aufziehen. */
          haken('Strecken', 'strecken', opt, neuAufbau),
          unter([
            /* Nimmt Name und Trassenlänge zusammen von der Karte – beide
               stehen in einem Schild, und wer die Namen loswerden will, will
               kein Schild mit einer nackten Zahl darin behalten. */
            haken('Streckenbeschriftung', 'beschriftung', opt, neuAufbau, () => !opt.strecken),
            unter([
              /* Auf eng geführten Trassen deckte das Schild den Verlauf zu,
                 den der Trupp auf dem Blatt sucht. Abgerückt steht es daneben
                 und ein Pfeil zeigt zurück auf seine Trasse. */
              auswahl('Schild', 'beschriftungsabstand',
                [['0', 'an der Strecke'], ['1', 'abgerückt'], ['2', 'weit abgerückt']],
                opt, neuAufbau, () => !opt.strecken || !opt.beschriftung)
            ]),
            haken('Trassenpunkte', 'punktnummern', opt, neuAufbau, () => !opt.strecken),
            /* Die Bezeichnung hängt an der Punktmarke: ohne Trassenpunkte gibt
               es nichts, worunter sie stehen könnte. */
            unter([
              haken('Punktbezeichnungen', 'punktnamen', opt, neuAufbau,
                () => !opt.strecken || !opt.punktnummern)
            ]),
            /* Hängt allein an den Strecken, nicht an den Trassenpunkten: das
               Zeichen des Verteilers steht auch auf dem Blatt ohne Punktmarken –
               dort rückt es auf den Punkt und zeigt die Anlage. */
            ...(hatPunktzeichen(auftrag.strecken)
              ? [haken('Verteilerzeichen', 'punktzeichen', opt, neuAufbau, () => !opt.strecken)] : [])
          ]),
          haken('Taktische Zeichen', 'zeichen', opt, neuAufbau),
          haken('Flächen', 'flaechen', opt, neuAufbau),
          haken('Relaisstellen', 'relais', opt, neuAufbau),
          /* Nur was gerechnet ist, kann gedruckt werden – die Fläche entsteht
             nicht beim Drucken. Der Haken bleibt deshalb gesperrt, solange für
             keine Relaisstelle ein Befund vorliegt. */
          unter([
            haken('Ausbreitungsflächen', 'relaisflaeche', opt, neuAufbau,
              () => !opt.relais || !lageRelais(lagekarteBlatt(auftrag, opt)).some(befundLesen))
          ]),
          haken('Koordinatengitter', 'gitter', opt, neuAufbau)
        ])
      : gruppe('Kartenblatt', [
          haken('Übersichtskarte', 'uebersicht', opt, neuAufbau),
          haken('Andere Strecken', 'andereStrecken', opt, neuAufbau),
          /* „Zwischenpunkte“ meint nur die durchnumerierten Knicke der Trasse.
             Muffe, Verteiler, Querung, Mast, Reserve, Anfang und Ende bleiben
             stehen – die werden am Bauplatz gesucht und dürfen nicht mit
             einem Haken vom Blatt verschwinden. */
          haken('Zwischenpunkte', 'zwischenpunkte', opt, neuAufbau),
          haken('Teillängen', 'teillaengen', opt, neuAufbau),
          haken('Punktbezeichnungen', 'punktnamen', opt, neuAufbau),
          /* Führt nur der Verteiler ein eigenes Zeichen, heißt der Haken auch
             danach – „Punktzeichen“ sagt am Bauplatz niemandem etwas. Kommt
             eine zweite Punktart mit Zeichen dazu, gehört die Beschriftung
             hier auf den Oberbegriff umgestellt. */
          ...(hatPunktzeichen(auftrag.strecken)
            ? [haken('Verteilerzeichen', 'punktzeichen', opt, neuAufbau)] : []),
          haken('Taktische Zeichen', 'zeichen', opt, neuAufbau),
          haken('Flächen', 'flaechen', opt, neuAufbau),
          haken('Relaisstellen', 'relais', opt, neuAufbau),
          haken('Koordinatengitter', 'gitter', opt, neuAufbau)
        ]),
    gruppe('Darstellung', [zoomFeld(opt, neuAufbau), strichFeld(opt, neuAufbau)]),
    lage
      /* In der Reihenfolge, in der die Streifen auf dem Blatt liegen –
         von der Titelzeile oben bis zur Fußzeile unten. */
      ? gruppe('Blattrand', [
          haken('Titelzeile', 'kopf', opt, neuAufbau),
          haken('Kopfdaten', 'stammdaten', opt, neuAufbau),
          haken('Zeichenerklärung', 'legende', opt, neuAufbau, () => !opt.strecken),
          haken('Kennzahlen', 'kennzahlen', opt, neuAufbau),
          haken('Fußzeile', 'fuss', opt, neuAufbau)
        ])
      : gruppe('Datenblatt', [
          ...(auftrag.strecken.some(st => kabelById(st.kabeltyp).funk)
            ? [haken('Einzelauftrag Richtfunk', 'richtfunk', opt, neuAufbau),
               haken('Geländeschnitt', 'profil', opt, neuAufbau),
               haken('Prüfanweisung Aufbau', 'pruefanweisung', opt, neuAufbau)] : []),
          haken('Punkttabelle', 'punkttabelle', opt, neuAufbau),
          haken('Querungstabelle', 'querungen', opt, neuAufbau),
          haken('Längenverbindungen', 'laengenverbindungen', opt, neuAufbau),
          haken('Materialbedarf', 'material', opt, neuAufbau),
          haken('Hinweise', 'hinweise', opt, neuAufbau),
          haken('Baunachweis zum Ausfüllen', 'baunachweis', opt, neuAufbau),
          haken('Bemerkungen', 'bemerkungen', opt, neuAufbau),
          haken('Unterschriften', 'unterschrift', opt, neuAufbau)
        ])
  );

  wurzel.querySelector('[data-akt="schliessen"]').onclick = schliesseBauauftrag;
  const druckKnopf = wurzel.querySelector('[data-akt="drucken"]');
  const formatHinweis = wurzel.querySelector('#ds-format');
  druckKnopf.onclick = () => drucken(auftrag, opt);

  aktiv = { wurzel, karten: [], opt, auftrag, anpassen: () => passeVorschauAn(wurzel, opt) };
  window.addEventListener('resize', aktiv.anpassen);

  /* Ein Tipp auf das Blatt schaltet zwischen eingepasst und Originalgröße um.
     Kein eigenes Bedienelement: die Geste liegt auf dem Ding, um das es geht. */
  wurzel.querySelector('.druck-buehne').addEventListener('click', e => {
    const doku = wurzel.querySelector('.druck-doku');
    if (!doku || !doku.contains(e.target)) return;
    doku.classList.toggle('gross');
    passeVorschauAn(wurzel, opt);
  });

  if (sammel && auftrag.strecken.length > 8) {
    hinweis(`${streckenzahl(auftrag.strecken.length)} – der Aufbau der Kartenblätter dauert einen Augenblick.`);
  }
  /* Ein A1- oder A0-Blatt zieht ein paar hundert Kartenkacheln. Das dauert
     spürbar länger als bei einem A4-Bauauftrag, und wer nicht weiß, warum,
     hält es für einen Fehler. */
  if (lage && Math.max(...seitenmasse(opt)) > 594) {
    hinweis('Großes Blatt – die Karte wird in vielen Kacheln geladen, das dauert einen Augenblick.');
  }

  function neuAufbau() {
    speicherOptionen(profil, opt);
    felder.querySelectorAll('.ds-feld').forEach(h => h.aktualisieren && h.aktualisieren());
    /* „Nur dieser Abschnitt“ macht aus dem Blatt der Planung das Blatt eines
       Abschnitts – die Leiste nennt danach denselben Gegenstand wie das Blatt. */
    if (lage) wurzel.querySelector('.ds-titel').innerHTML = steuerTitelHTML(lagekarteBlatt(auftrag, opt));
    formatHinweis.textContent = druckHinweisText(opt);
    if (masseFeld) {
      masseFeld.hidden = opt.format !== 'frei';
      ausrichtungFeld.hidden = opt.format === 'frei';
    }
    aktiv.karten.forEach(k => { try { k.remove(); } catch (e) {} });
    aktiv.karten = [];
    aufbauen(wurzel.querySelector('.druck-doku'), auftrag, opt, aktiv.karten, druckKnopf);
    passeVorschauAn(wurzel, opt);
  }
  neuAufbau();
}

// ---------------------------------------------------------------- Bedienelemente

/** Beschriftete Gruppe von Bedienelementen in der Steuerleiste.
 *  Bewusst kein fieldset/legend: die Legende lässt sich in einem Flex-Kasten
 *  nicht zuverlässig neben die Bedienelemente setzen. */
let gruppenZaehler = 0;
function gruppe(titel, teile) {
  const el = document.createElement('div');
  el.className = 'ds-gruppe';
  el.setAttribute('role', 'group');
  const tid = 'ds-gruppe-' + (++gruppenZaehler);
  el.setAttribute('aria-labelledby', tid);
  const t = document.createElement('span');
  t.className = 'ds-gruppen-titel';
  t.id = tid;
  t.textContent = titel;
  el.appendChild(t);
  const box = document.createElement('div');
  box.className = 'ds-gruppen-felder';
  teile.forEach(x => box.appendChild(x));
  el.appendChild(box);
  return el;
}

/** Eingerückter Block unter dem Haken, an dem seine Felder hängen. Die Sperre
 *  tragen weiter die Felder selbst – der Block zeigt nur die Zugehörigkeit. */
function unter(teile) {
  const el = document.createElement('div');
  el.className = 'ds-unter';
  teile.forEach(x => el.appendChild(x));
  return el;
}

function auswahl(titel, schluessel, werte, opt, aendern, sperre = null) {
  const el = document.createElement('label');
  el.className = 'ds-feld';
  el.innerHTML = `<span>${titel}</span>`;
  const sel = document.createElement('select');
  werte.forEach(([w, t]) => {
    const o = document.createElement('option');
    o.value = w; o.textContent = t; o.selected = String(opt[schluessel]) === w;
    sel.appendChild(o);
  });
  sel.onchange = () => { opt[schluessel] = sel.value; aendern(); };
  /* Wie beim Haken: die Sperre kommt als Funktion, weil die Leiste nur einmal
     gebaut wird. Der gewählte Wert bleibt dabei stehen und gilt wieder, sobald
     der Oberhaken zurückkommt. */
  if (sperre) {
    el.aktualisieren = () => {
      const gesperrt = !!sperre();
      el.classList.toggle('gesperrt', gesperrt);
      sel.disabled = gesperrt;
    };
    el.aktualisieren();
  }
  el.appendChild(sel);
  return el;
}

/* `sperre` für Haken, die von einem anderen abhängen: die Beschriftung einer
   Strecke ist nicht zu haben, wenn die Strecke selbst nicht auf dem Blatt
   steht. Die Bedingung kommt als Funktion, weil die Leiste nur einmal gebaut
   wird und der Zustand sich bei jedem Umschalten ändert – `aktualisieren`
   holt ihn nach. Der gespeicherte Wert bleibt dabei stehen und gilt wieder,
   sobald der Oberhaken zurückkommt. */
function haken(titel, schluessel, opt, aendern, sperre = null) {
  const el = document.createElement('label');
  el.className = 'ds-feld ds-haken';
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.onchange = () => { opt[schluessel] = cb.checked; aendern(); };
  el.append(cb, Object.assign(document.createElement('span'), { textContent: titel }));
  el.aktualisieren = () => {
    const gesperrt = !!(sperre && sperre());
    el.classList.toggle('gesperrt', gesperrt);
    cb.disabled = gesperrt;
    cb.checked = !!opt[schluessel] && !gesperrt;
  };
  el.aktualisieren();
  return el;
}

/* Freies Blattmaß in Millimetern. Zwei Zahlen statt einer Formatliste: wer
   auf eine Plotterrolle druckt, kennt deren Breite und will die Länge selbst
   bestimmen. Übernommen wird erst beim Verlassen des Feldes – bei jedem
   Tastendruck neu aufzubauen hieße, die Karte für „9“, „90“ und „900“
   dreimal zu rendern. */
function freiesMassFeld(opt, aendern) {
  const el = document.createElement('div');
  el.className = 'ds-feld ds-masse';
  el.innerHTML = '<span>Blattmaß</span>';
  const box = document.createElement('div');
  box.className = 'ds-massefelder';

  const zahl = (schluessel, titel) => {
    const e = document.createElement('input');
    e.type = 'number'; e.min = FREI_MIN; e.max = FREI_MAX; e.step = 10;
    e.value = opt[schluessel];
    e.title = titel;
    e.setAttribute('aria-label', titel);
    e.onchange = () => {
      const wert = grenzeMM(e.value, opt[schluessel]);
      e.value = wert;
      if (wert === opt[schluessel]) return;
      opt[schluessel] = wert;
      aendern();
    };
    return e;
  };

  box.append(zahl('freiBreite', 'Blattbreite in Millimetern'),
    Object.assign(document.createElement('span'), { className: 'ds-mal', textContent: '×' }),
    zahl('freiHoehe', 'Blatthöhe in Millimetern'),
    Object.assign(document.createElement('span'), { className: 'ds-einheit', textContent: 'mm' }));
  el.appendChild(box);
  return el;
}

/** Eine Kantenlänge auf das Machbare bringen; unbrauchbare Eingaben behalten
 *  den bisherigen Wert, statt das Blatt auf 0 mm zu setzen. */
function grenzeMM(wert, bisher) {
  const n = Math.round(Number(wert));
  if (!isFinite(n) || n <= 0) return bisher;
  return Math.min(FREI_MAX, Math.max(FREI_MIN, n));
}

/* Der Ausschnitt lässt sich auf einen Einsatzabschnitt einengen, obwohl das
   Blatt weiter die ganze Lage zeigt: die Führungsstelle druckt dieselbe
   Planung einmal je Abschnitt, jedes Blatt auf seinen Abschnitt eingemittet,
   die Nachbarschaft ringsum bleibt darauf sichtbar. Ein Blatt, das schon auf
   einen Abschnitt beschnitten ist, braucht die Wahl nicht – dort zieht dessen
   Inhalt den Ausschnitt ohnehin allein auf. */
function ausschnittWaehlbar(auftrag) {
  return auftrag.modus === 'lage' && auftrag.umfang === 'projekt' &&
    (store.projekt.einsatzabschnitte || []).length > 0;
}

/** Der in der Leiste gewählte Einsatzabschnitt – oder `null`. */
function gewaehlterAbschnitt(auftrag, opt) {
  return ausschnittWaehlbar(auftrag) ? abschnittById(store.projekt, opt.ausschnittAbschnitt) : null;
}

/** Sinnbild für „ohne Einsatzabschnitt“ in der gespeicherten Abwahl. */
const OHNE_ABSCHNITT = 'ohne';

/**
 * Welche Einsatzabschnitte auf dem Blatt stehen – als Menge ihrer Kennungen,
 * `null` darin für das gemeinsame Lagebild ohne Abschnitt. `null` als Ergebnis
 * heißt: alle, dann greift überhaupt kein Filter und die Ebenen zeichnen wie
 * eh und je.
 */
function abschnittAuswahl(auftrag, opt) {
  if (!ausschnittWaehlbar(auftrag)) return null;
  const aus = new Set(opt.abschnitteAus || []);
  if (!aus.size) return null;
  /* Ein abgewählter Abschnitt nimmt seinen Ast mit: wer Nord vom Blatt nimmt,
     will dessen Unterabschnitte nicht als Reste darauf stehen sehen. Die
     Haken der Unterabschnitte bleiben, wie sie waren – wird Nord wieder
     angehakt, stehen sie so da wie zuvor. */
  for (const k of [...aus]) {
    if (k === OHNE_ABSCHNITT) continue;
    abschnittBaum(store.projekt, k).forEach(u => aus.add(u));
  }
  const alle = [...(store.projekt.einsatzabschnitte || []).map(a => a.id), null];
  const drauf = alle.filter(k => !aus.has(k === null ? OHNE_ABSCHNITT : k));
  return drauf.length === alle.length ? null : new Set(drauf);
}

/** Die Namen der gewählten Abschnitte für die Kopfdaten */
function auswahlText(p, auswahl) {
  const namen = abschnitteGeordnet(p).filter(a => auswahl && auswahl.has(a.id)).map(a => a.name);
  if (auswahl && auswahl.has(null)) namen.push('ohne Abschnitt');
  return namen.join(', ');
}

/**
 * Die Auswahl, die das Lageblatt zeigt.
 *
 * Sind Abschnitte abgewählt, fällt alles weg, was zu ihnen gehört: Strecken,
 * Zeichen, Flächen und Relaisstellen. Bleibt genau ein Abschnitt übrig, ist
 * das Blatt seine Lagekarte – es bekommt denselben Auftrag, den „Lagekarte“
 * am Einsatzabschnitt erzeugt, und damit stimmen Titel, Kopfdaten,
 * Zeichenerklärung und Kennzahlen ohne weiteres Zutun mit der Karte überein.
 *
 * Das gemeinsame Lagebild ohne Abschnitt ist eine Wahl für sich: es gehört
 * jedem Abschnitt und bleibt deshalb stehen, bis es eigens abgewählt wird.
 */
function lagekarteBlatt(auftrag, opt) {
  const auswahl = abschnittAuswahl(auftrag, opt);
  if (!auswahl) return auftrag;
  const eigene = [...auswahl].filter(Boolean);
  const einer = eigene.length === 1 ? abschnittById(store.projekt, eigene[0]) : null;
  return {
    ...auftrag, auswahl,
    strecken: auftrag.strecken.filter(st => auswahl.has(st.abschnitt || null)),
    abschnitt: einer,
    umfang: einer ? 'abschnitt' : (!eigene.length && auswahl.has(null)) ? 'ohne' : 'auswahl'
  };
}

/** Erzeugnis, Gegenstand und Umfang in der Kopfzeile der Steuerleiste */
function steuerTitelHTML(auftrag) {
  const umfang = (auftrag.modus === 'einzel' || auftrag.modus === 'baudoku')
    ? '' : umfangText(auftrag);
  return `${erzeugnis(auftrag)} · <b>${escapeHtml(auftragTitel(auftrag))}</b>` +
    (umfang ? ` <span class="ds-umfang">${escapeHtml(umfang)}</span>` : '');
}

/* Ein Abschnitt auf dem Blatt oder nicht. Gespeichert wird die Abwahl (siehe
   `abschnitteAus`), angezeigt der gewohnte Haken: abgehakt heißt „steht
   darauf“. */
function abschnittHaken(titel, kennung, auftrag, opt, aendern, tiefe = 1) {
  const el = document.createElement('label');
  el.className = 'ds-feld ds-haken';
  /* Unterabschnitte rücken ein wie in der Seitenleiste – flach untereinander
     wäre nicht zu sehen, dass der Haken an „Nord“ auch sie vom Blatt nimmt. */
  if (tiefe > 1) el.style.paddingLeft = `${(tiefe - 1) * 14}px`;
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.onchange = () => {
    const aus = new Set(opt.abschnitteAus || []);
    if (cb.checked) aus.delete(kennung); else aus.add(kennung);
    opt.abschnitteAus = [...aus];
    const auswahl = abschnittAuswahl(auftrag, opt);
    if (auswahl && !auswahl.size) {
      hinweis('Ohne einen Abschnitt bleibt das Blatt leer.', 'warnung');
    }
    aendern();
  };
  el.append(cb, Object.assign(document.createElement('span'), { textContent: titel }));
  el.aktualisieren = () => {
    cb.checked = !(opt.abschnitteAus || []).includes(kennung);
    /* Hängt ein Abschnitt darüber am abgewählten Haken, ist dieser hier ohne
       Wirkung – er zeigt es, statt einen Haken vorzutäuschen, der zieht. */
    const auswahl = abschnittAuswahl(auftrag, opt);
    const entzogen = kennung !== OHNE_ABSCHNITT && cb.checked && auswahl && !auswahl.has(kennung);
    cb.disabled = !!entzogen;
    el.classList.toggle('gesperrt', !!entzogen);
  };
  el.aktualisieren();
  return el;
}

function ausschnittFeld(auftrag, opt, aendern) {
  const el = document.createElement('label');
  el.className = 'ds-feld';
  el.title = 'Blattmitte und Maßstab richten sich allein nach dem Inhalt dieses ' +
    'Einsatzabschnitts; gezeichnet wird weiter alles, was auf dem Blatt steht.';
  el.innerHTML = '<span>Eingemittet auf</span>';
  const sel = document.createElement('select');
  const werte = [['', 'ganze Auswahl'],
    ...abschnitteGeordnet(store.projekt)
      .map(a => [a.id, '\u2003'.repeat(abschnittTiefe(store.projekt, a.id) - 1) + a.name])];
  werte.forEach(([w, t]) => {
    const o = document.createElement('option');
    o.value = w; o.textContent = t; o.selected = (opt.ausschnittAbschnitt || '') === w;
    sel.appendChild(o);
  });
  sel.onchange = () => {
    opt.ausschnittAbschnitt = sel.value;
    /* Ein Abschnitt ohne eigene Strecken, Zeichen, Flächen und Relaisstellen
       ergäbe ein Blatt ohne Ausschnitt. Es bleibt dann bei der ganzen
       Auswahl – gesagt wird das, sonst sieht es nach einem Fehler aus. */
    if (sel.value && !eigeneEcken(auftrag, opt, sel.value).length) {
      hinweis('Diesem Einsatzabschnitt ist noch nichts zugeteilt – der Ausschnitt ' +
        'umfasst weiter die ganze Auswahl.', 'warnung');
    }
    aendern();
  };
  /* Ein abgewählter Abschnitt steht nicht auf dem Blatt – auf ihn einzumitten
     hieße, auf eine leere Stelle der Karte zu zeigen. Er scheidet deshalb aus
     der Liste aus, und war er gewählt, gilt wieder die ganze Auswahl. */
  el.aktualisieren = () => {
    const auswahl = abschnittAuswahl(auftrag, opt);
    [...sel.options].forEach(o => {
      o.hidden = !!(o.value && auswahl && !auswahl.has(o.value));
      o.disabled = o.hidden;
    });
    if (opt.ausschnittAbschnitt && auswahl && !auswahl.has(opt.ausschnittAbschnitt)) {
      opt.ausschnittAbschnitt = '';
    }
    sel.value = opt.ausschnittAbschnitt || '';
  };
  el.aktualisieren();
  el.appendChild(sel);
  return el;
}

/* Strichstärke als Schieberegler: getroffen wird sie am Bild, nicht an einer
   Zahl – deshalb steht der Regler über der Vorschau und nicht im Druckdialog.
   Übernommen wird erst beim Loslassen, wie beim freien Blattmaß: bei jedem
   Schritt des Ziehens die Karte neu aufzubauen, machte den Regler
   unbedienbar. Der Prozentwert daneben läuft dagegen beim Ziehen mit, sonst
   zöge man ins Blinde. */
function strichFeld(opt, aendern) {
  const el = document.createElement('label');
  el.className = 'ds-feld ds-strich';
  el.innerHTML = '<span>Strichstärke</span>';
  const regler = document.createElement('input');
  regler.type = 'range';
  regler.min = STRICH_MIN; regler.max = STRICH_MAX; regler.step = STRICH_SCHRITT;
  regler.value = strichbreite(opt);
  regler.setAttribute('aria-label', 'Strichstärke der Karteninhalte');
  const anzeige = Object.assign(document.createElement('span'), { className: 'ds-strichwert' });
  const schreib = () => {
    anzeige.textContent = Math.round(regler.value * 100) + ' %';
    /* Vorgelesen wird der Prozentwert, nicht die Rohzahl 0,65 – die sagt
       niemandem, wie stark der Strich wird. */
    regler.setAttribute('aria-valuetext', anzeige.textContent);
  };
  regler.oninput = schreib;
  regler.onchange = () => { opt.strichstaerke = Number(regler.value); aendern(); };
  schreib();
  el.append(regler, anzeige);
  return el;
}

function zoomFeld(opt, aendern) {
  const el = document.createElement('div');
  el.className = 'ds-feld ds-zoom';
  el.innerHTML = `<span>Ausschnitt</span>`;
  const box = document.createElement('div');
  box.className = 'ds-zoomtasten';
  const minus = Object.assign(document.createElement('button'), { className: 'knopf klein', textContent: '−', title: 'Ausschnitt vergrößern' });
  const plus = Object.assign(document.createElement('button'), { className: 'knopf klein', textContent: '+', title: 'Näher heranzoomen' });
  const anzeige = Object.assign(document.createElement('span'), { className: 'ds-zoomwert' });
  const schreib = () => { anzeige.textContent = opt.zoomVersatz > 0 ? `+${opt.zoomVersatz}` : String(opt.zoomVersatz); };
  minus.onclick = () => { opt.zoomVersatz = Math.max(-4, opt.zoomVersatz - 1); schreib(); aendern(); };
  plus.onclick = () => { opt.zoomVersatz = Math.min(4, opt.zoomVersatz + 1); schreib(); aendern(); };
  schreib();
  box.append(minus, anzeige, plus);
  el.appendChild(box);
  return el;
}

// ---------------------------------------------------------------- Dokument

/* Die Karten entstehen erst, wenn die Blätter im Dokument liegen und ihre
   Bühnen vermessen sind. Ein verborgenes Fenster – ein Hintergrundtab, ein
   Fenster im Druckvorgang – liefert aber keine Animationsbilder, und der
   Aufbau bliebe für immer bei „Karte wird geladen …“ stehen. Dort tut es der
   nächste Zeitgeber: das Layout steht zu dem Zeitpunkt ohnehin. */
function nachLayout(fn) {
  if (document.hidden) setTimeout(fn, 0);
  else requestAnimationFrame(fn);
}

function seitenmasse(opt) {
  /* Beim freien Maß steckt die Ausrichtung schon in den beiden Zahlen –
     sie noch einmal zu drehen, würde die Eingabe umdeuten. */
  if (opt.format === 'frei') {
    return [grenzeMM(opt.freiBreite, STANDARD_LAGE.freiBreite),
      grenzeMM(opt.freiHoehe, STANDARD_LAGE.freiHoehe)];
  }
  const [b, h] = FORMATE[opt.format] || FORMATE.a4;
  return opt.ausrichtung === 'quer' ? [h, b] : [b, h];
}

/**
 * Die beiden Maßzahlen, mit denen ein Blatt gezeichnet wird.
 *
 * `schaerfe` – um diesen Faktor wird die Karte überzeichnet und per CSS wieder
 * verkleinert; das ergibt den schärferen Ausdruck. Auf großem Papier muss der
 * Faktor sinken, sonst entsteht ein Bild, das kein Browser mehr zeichnet.
 *
 * `blatt` – um diesen Faktor wächst auf der Lagekarte alles Sichtbare:
 * Schrift, Kartenbeschriftung, Strichstärken, Zier am Kartenrand. Ein
 * A0-Blatt hängt an der Wand der Führungsstelle und wird aus zwei Metern
 * gelesen, ein A4-Bauauftrag liegt in der Hand. Bezugsmaß ist die kurze
 * Blattkante gegen die kurze A4-Kante – so bleibt der Faktor gleich, ob das
 * Blatt hoch oder quer liegt. Der Bauauftrag bleibt bei 1: A4 und A3 werden
 * beide aus der Hand gelesen, und ihr Satzspiegel ist erprobt.
 */
function blattmasse(auftrag, opt) {
  const [bmm, hmm] = seitenmasse(opt);
  if (auftrag.modus !== 'lage') return { schaerfe: SCHAERFE, blatt: 1, bmm, hmm };
  const langePx = Math.max(bmm, hmm) * MM_PX;
  return {
    schaerfe: Math.max(1, Math.min(SCHAERFE, KARTE_MAX_PX / langePx)),
    blatt: Math.max(1, Math.min(bmm, hmm) / 210),
    bmm, hmm
  };
}

/** Rand, den fitBounds um die Strecken frei lässt, in Kartenbildpunkten.
 *  Er hält die Beschriftung von der Blattkante fern und wächst deshalb mit
 *  ihr – aber nur bis zum Doppelten: auf großem Papier gehört die Fläche der
 *  Karte, nicht dem Rand. */
function kartenrand(mass, grund = 50) {
  return Math.round(grund * mass.schaerfe * Math.min(2, mass.blatt));
}

/** Kartenebenen in Blattgröße: Striche und Symbole werden überzeichnet wie
 *  die Karte selbst und wachsen zusätzlich mit dem Blatt. */
function strichFaktor(mass) {
  return mass.schaerfe * mass.blatt;
}

function zeichenOptionen(p, mass) {
  /* Taktische Zeichen bemisst die Ebene über `symbolgroesse`. Der Faktor
     bezieht sich auf den vollen Schärfefaktor, mit dem die Größen abgestimmt
     sind – bei A4 und A3 kommt genau 1 heraus und nichts ändert sich. */
  return { ...p.optionen, symbolgroesse: (p.optionen.symbolgroesse || 1) * strichFaktor(mass) / SCHAERFE };
}

/** Wie lange auf die Kacheln gewartet wird. Ein A0-Blatt zieht ein paar
 *  hundert Kacheln – die acht Sekunden des Bauauftrags reichen dafür nicht,
 *  und ein zu früh freigegebener Druck hätte weiße Flecken. */
function kachelfrist(mass) {
  const megapixel = mass.bmm * mass.hmm * MM_PX * MM_PX * mass.schaerfe * mass.schaerfe / 1e6;
  return Math.min(45000, Math.round(8000 + megapixel * 1600));
}

/**
 * Baut das ganze Dokument neu auf. Die Karten entstehen erst danach: sie
 * brauchen die Maße ihrer Bühne, und die stehen erst fest, wenn die Blätter
 * im Dokument liegen.
 */
function aufbauen(ziel, auftrag, opt, karten, druckKnopf) {
  const p = store.projekt;
  const sw = opt.farbe === 'sw';
  const sammel = auftrag.modus === 'sammel';
  const lage = auftrag.modus === 'lage';
  const baudoku = auftrag.modus === 'baudoku';
  const mass = blattmasse(auftrag, opt);
  // Im Sammeldruck meint „andere Strecken“ die übrigen der Sammlung,
  // nicht alles, was sonst noch in der Planung liegt.
  const sammlung = sammel || lage ? auftrag.strecken.map(s => s.id) : null;

  ziel.style.setProperty('--seite-b', mass.bmm + 'mm');
  ziel.style.setProperty('--seite-h', mass.hmm + 'mm');
  ziel.style.setProperty('--schaerfe', mass.schaerfe.toFixed(4));
  ziel.style.setProperty('--blattfaktor', mass.blatt.toFixed(4));
  /* Die Lagekarte trägt kein Formatkennwort: die Regeln zu `.a3` gelten dem
     Satzspiegel des Bauauftrags, und auf dem Lageblatt richtet sich alles
     nach dem Blattfaktor. */
  /* Die Kennwörter austauschen, statt `className` zu überschreiben: das
     Überschreiben nahm `gross` mit, und jede geänderte Einstellung warf das
     Blatt mitten im Lesen aus der Originalgröße zurück in die Einpassung.
     Der Rollstand steht in Bildpunkten und zeigte danach auf ein ganz anderes
     Blatt – im Versuch aus „Blatt 1 von 16“ ein „Blatt 4 von 12“. */
  for (const k of [...ziel.classList]) {
    if (k !== 'druck-doku' && k !== 'gross') ziel.classList.remove(k);
  }
  ziel.classList.add(lage ? 'lage' : opt.format, opt.ausrichtung);
  if (sw) ziel.classList.add('sw');
  ziel.innerHTML = '';

  const kartenbau = [];

  if (lage) {
    lageblatt(ziel, auftrag, opt, mass, sw, karten, kartenbau);
  }
  if (sammel) {
    if (opt.deckblatt) deckblatt(ziel, auftrag, opt, mass, sw, karten, kartenbau);
    if (opt.verzeichnis) verzeichnisblaetter(ziel, auftrag, opt);
  }
  if (baudoku) {
    for (const s of auftrag.strecken) {
      baudokublaetter(ziel, s, opt, mass, sw, karten, kartenbau);
    }
    if (opt.lichtbilder) kartenbau.push(() => lichtbilderLaden(ziel));
  }
  if (auftrag.modus === 'einzel' || (sammel && opt.einzelblaetter)) {
    for (const s of auftrag.strecken) {
      streckenblaetter(ziel, s, auftrag, opt, mass, sw, sammlung, karten, kartenbau);
    }
  }

  if (!ziel.children.length) {
    ziel.innerHTML = `<p class="druck-leer">Es ist keine Blattart gewählt –
      oben mindestens eine einschalten.</p>`;
    druckKnopf.disabled = true;
    druckKnopf.textContent = 'Drucken / Als PDF speichern';
    return;
  }

  blattzahlSchreiben(ziel);

  const anzahl = kartenbau.length;
  druckKnopf.disabled = true;
  druckKnopf.textContent = anzahl > 1 ? `Karten werden geladen … (0/${anzahl})` : 'Karte wird geladen …';

  nachLayout(() => {
    let fertig = 0;
    const gezaehlt = () => {
      fertig++;
      if (anzahl > 1 && fertig < anzahl) druckKnopf.textContent = `Karten werden geladen … (${fertig}/${anzahl})`;
    };
    Promise.all(kartenbau.map(bau => bau().then(gezaehlt, gezaehlt))).then(() => {
      druckKnopf.disabled = false;
      druckKnopf.textContent = 'Drucken / Als PDF speichern';
      const fehlt = ziel.querySelectorAll('.karten-fehlt').length;
      druckKnopf.title = fehlt ? 'Der Kartengrund fehlt oder ist lückenhaft – das steht auch auf dem Blatt' : '';
      if (fehlt) {
        hinweis(`${fehlt === 1 ? 'Ein Blatt hat' : `${fehlt} Blätter haben`} keinen vollständigen ` +
          'Kartengrund – Kacheln nicht geladen. Das steht auf dem Blatt; erst mit Netz neu öffnen, ' +
          'wenn es so nicht weitergegeben werden soll.');
      }
    });
  });
}

/** Kartenblatt und Datenblätter einer einzelnen Strecke */
function streckenblaetter(ziel, strecke, auftrag, opt, mass, sw, sammlung, karten, kartenbau) {
  const p = store.projekt;
  const k = kennzahlen(strecke);

  const b1 = blatt(ziel, opt);
  b1.innerHTML =
    streckenKopfHTML(p, strecke) +
    stammHTML(p, strecke, k) +
    kartenfeldHTML({ uebersicht: opt.uebersicht }) +
    legendeHTML(strecke, sw, opt) +
    kennzahlenHTML(k, strecke) +
    fussHTML(p, opt);

  if (datenblattNoetig(opt, k.kabel.funk)) datenblaetter(ziel, p, strecke, k, opt);

  kartenbau.push(() => {
    const karte = baueDruckkarte(b1.querySelector('.karten-buehne'), strecke, opt, mass, sw, karten, sammlung);
    // erst nach fitBounds: vorher steht die Trasse noch nicht dort, wo sie druckt
    setzeUebersichtsecke(b1.querySelector('.karten-rahmen'), karte, strecke);
    const ukBuehne = b1.querySelector('.uk-buehne');
    const uk = ukBuehne ? baueUebersichtskarte(ukBuehne, strecke, mass, sw, karten, sammlung) : null;
    massstabSchreiben(b1, karte);
    return Promise.all([warteAufKacheln(karte, kachelfrist(mass)), uk ? warteAufKacheln(uk) : null])
      .then(([grund]) => { massstabSchreiben(b1, karte); kartengrundMelden(b1, grund); });
  });
}

/** Deckblatt des Sammelauftrags: eine Karte über alle Strecken der Sammlung
 *  und darunter, was zusammen gebraucht wird. */
function deckblatt(ziel, auftrag, opt, mass, sw, karten, kartenbau) {
  const p = store.projekt;
  const ges = gesamtKennzahlen(auftrag.strecken);

  const el = blatt(ziel, opt);
  el.innerHTML =
    kopfHTML(p, {
      strecken: auftrag.strecken,
      titel: auftragTitel(auftrag),
      unter: streckenzahl(auftrag.strecken.length) +
             (auftrag.umfang === 'projekt' ? ' der Planung' : ''),
      doktyp: doktyp(auftrag)
    }) +
    sammelStammHTML(p, auftrag) +
    kartenfeldHTML() +
    sammelLegendeHTML(auftrag, sw, 12) +
    sammelKennzahlenHTML(ges, auftrag.strecken) +
    fussHTML(p, opt);

  kartenbau.push(() => {
    const karte = baueSammelkarte(el.querySelector('.karten-buehne'), auftrag, opt, mass, sw, karten);
    massstabSchreiben(el, karte);
    return warteAufKacheln(karte, kachelfrist(mass))
      .then(grund => { massstabSchreiben(el, karte); kartengrundMelden(el, grund); });
  });
}

/**
 * Lagekarte: ein einziges Blatt, auf dem die Karte fast alles ist.
 *
 * Sie hängt in der Führungsstelle und beantwortet eine andere Frage als der
 * Bauauftrag – nicht „was baue ich hier“, sondern „wie steht die Lage“.
 * Deshalb fehlen Punkttabelle, Querungen und Unterschriften, und deshalb
 * bekommt die Karte das ganze Blatt: was am Rand steht, sagt nur, worauf man
 * sieht, wie groß es ist und wie es zu lesen ist.
 *
 * Jeder dieser Streifen lässt sich abräumen, bis nur noch die Karte übrig
 * ist. Zwei Angaben bleiben davon unberührt: die Einstufung, die auf jedes
 * Blatt gehört, und die Namensnennung der Kartengrundlage – die zieht ohne
 * Fußzeile in die Karte, statt zu verschwinden.
 */
function lageblatt(ziel, auftrag, opt, mass, sw, karten, kartenbau) {
  const p = store.projekt;
  /* Was das Blatt zeigt, und der Abschnitt, auf den es eingemittet ist. Beides
     wird hier einmal bestimmt und weitergereicht: der Ausschnitt richtet sich
     auch dann noch nach dem einen Abschnitt, wenn die anderen ohnehin schon
     vom Blatt genommen sind – das gemeinsame Lagebild darf ihn nicht wieder
     über die ganze Lage aufziehen. */
  const blattauftrag = lagekarteBlatt(auftrag, opt);
  const mitte = gewaehlterAbschnitt(auftrag, opt);
  /* Der Zeitpunkt, auf den das Blatt gilt: Kopf, „seit 3 h ohne Meldung“ im
     Schild und die Fußnoten rechnen alle von diesem einen. */
  const stand = Date.now();
  const el = blatt(ziel, opt);
  el.classList.add('lageblatt');
  el.innerHTML =
    einstufungHTML(p) +
    (opt.kopf
      ? blattkopfHTML(p, {
          titel: auftragTitel(blattauftrag), unter: umfangText(blattauftrag),
          doktyp: doktyp(blattauftrag), lagestand: new Date(stand)
        })
      : '') +
    (opt.stammdaten ? sammelStammHTML(p, blattauftrag, opt) : '') +
    kartenfeldHTML({ quelle: opt.fuss ? '' : kartenquelle(p, opt) }) +
    lageMeldungenHTML(blattauftrag, opt) +
    (opt.legende ? lageLegendeHTML(blattauftrag, opt, sw, mass, stand) : '') +
    zonenLegendeHTML(blattauftrag, opt) +
    (opt.kennzahlen && blattauftrag.strecken.length
      ? sammelKennzahlenHTML(gesamtKennzahlen(blattauftrag.strecken), blattauftrag.strecken, stand) : '') +
    (opt.fuss ? fussHTML(p, opt) : '');

  kartenbau.push(() => {
    const karte = baueLagekarte(el.querySelector('.karten-buehne'), blattauftrag, opt, mass, sw,
      karten, mitte, stand);
    massstabSchreiben(el, karte);
    return warteAufKacheln(karte, kachelfrist(mass))
      .then(grund => {
        massstabSchreiben(el, karte);
        kartengrundMelden(el, grund);
        /* Der Hinweis „Kartengrund fehlt“ entsteht erst jetzt und liegt über der
           Karte: die Schilder darunter standen im Review „gestapelt mit
           abgeschnittenen Zeilen“. Die Platzsuche kennt ihn als Sperrfläche und
           läuft deshalb noch einmal; danach steht fest, ob Schilder verkürzt
           werden mussten, und die Zeichenerklärung sagt es. */
        if (karte._fbpStrecken) karte._fbpStrecken.schilderNeu();
        kompaktMelden(el, karte);
      });
  });
}

/** Die Zeichenerklärung nennt die verkürzten Schilder – sonst fehlten auf dem
 *  Blatt Länge und Trupp, ohne dass ein Wort sagt, warum. */
function kompaktMelden(blattEl, karte) {
  const sl = karte._fbpStrecken;
  const n = sl ? sl.kompakteSchilder() : 0;
  const legende = blattEl.querySelector('.bl-legende:not(.bl-s6):not(.bl-zonen)');
  if (!n || !legende || legende.querySelector('.lg-kompakt')) return;
  const e = document.createElement('span');
  e.className = 'lg-eintrag lg-hinweis lg-kompakt';
  e.textContent = `${n} ${n === 1 ? 'Schild ist' : 'Schilder sind'} verkürzt (nur Name und Stand): ` +
    'Länge, Trupp und Zeit stehen in der Streckenliste der Planung.';
  legende.appendChild(e);
}

/**
 * Sagt auf dem Blatt, wenn der Kartengrund nicht kam.
 *
 * Leaflet meldet das Ende des Ladens auch dann, wenn jede Kachel gescheitert
 * ist; der Druckknopf wurde frei, die Fußzeile nannte die Kartengrundlage, und
 * das Blatt mit leerem Grund ging an den Trupp. Die Warnung steht im Blatt
 * selbst und nicht nur im Dialog: das Blatt ist das, was weitergegeben wird.
 * (Das ist keine Frist – die Druckkarten warten weiter auf die feine Kachel,
 * siehe `kachelfrist`; es geht um Kacheln, die endgültig ausblieben.)
 */
function kartengrundMelden(blattEl, grund) {
  if (!grund || !grund.fehler) return;
  const rahmen = blattEl.querySelector('.karten-rahmen');
  if (!rahmen || rahmen.querySelector('.karten-fehlt')) return;
  const hinweisEl = document.createElement('p');
  hinweisEl.className = 'karten-fehlt';
  hinweisEl.textContent = grund.geladen
    ? `Kartengrund lückenhaft – ${grund.fehler} ${grund.fehler === 1 ? 'Kachel' : 'Kacheln'} nicht geladen`
    : 'Kartengrund fehlt – keine Kachel geladen';
  rahmen.appendChild(hinweisEl);
}

/** Kartenrahmen samt Nordpfeil und Maßstabsleiste – auf jedem Blatt gleich.
 *  `quelle` wird nur gesetzt, wenn die Namensnennung sonst nirgends steht. */
function kartenfeldHTML({ uebersicht = false, quelle = '' } = {}) {
  return `<div class="kartenfeld">
    <div class="karten-rahmen">
      <div class="karten-buehne"></div>
      <div class="karten-nord" aria-hidden="true">${nordpfeilSVG()}</div>
      <div class="karten-massstab"><span class="ms-balken"><i></i></span><span class="ms-text">—</span></div>
      ${quelle ? `<p class="karten-quelle">${quelle}</p>` : ''}
      ${uebersicht ? '<div class="karten-uebersicht"><div class="uk-buehne"></div><span class="uk-titel">Übersicht</span></div>' : ''}
    </div>
  </div>`;
}

/** „12 Strecken · 7 taktische Zeichen“ – der Umfang in einem Halbsatz */
function umfangText(auftrag) {
  const teile = [];
  if (auftrag.strecken.length || auftrag.modus !== 'lage') {
    teile.push(streckenzahl(auftrag.strecken.length));
  }
  if (auftrag.modus === 'lage') {
    const n = lageZeichen(auftrag).length;
    if (n) teile.push(`${n} ${n === 1 ? 'taktisches Zeichen' : 'taktische Zeichen'}`);
  }
  return teile.join(' · ');
}

function blatt(ziel, opt) {
  const el = document.createElement('section');
  el.className = 'blatt';
  ziel.appendChild(el);
  return el;
}

// ---------------------------------------------------------------- Karten

/** Leere Druckkarte in mehrfacher Pixelauflösung, per CSS wieder verkleinert –
 *  das ergibt den deutlich schärferen Ausdruck. Das Blattmaß bleibt an der
 *  Karte hängen: die Maßstabsleiste muss später wissen, wie stark verkleinert
 *  wurde, um aus Kartenpixeln Millimeter zu machen. */
function neueDruckkarte(buehne, mass, zusatz = {}) {
  const bp = buehne.offsetWidth, hp = buehne.offsetHeight;
  const inner = document.createElement('div');
  inner.className = 'karten-inner';
  inner.style.width = Math.round(bp * mass.schaerfe) + 'px';
  inner.style.height = Math.round(hp * mass.schaerfe) + 'px';
  inner.style.transform = `scale(${1 / mass.schaerfe})`;
  buehne.appendChild(inner);

  const karte = L.map(inner, {
    zoomControl: false, attributionControl: false, dragging: false, keyboard: false,
    scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, touchZoom: false,
    fadeAnimation: false, zoomAnimation: false, maxZoom: MAX_ZOOM, ...zusatz
  });
  /* Die Ausbreitungsfläche liegt wie auf der Arbeitskarte unter allem, was
     geplant wird: sie ist Kartengrundlage und darf die Trassen nicht verdecken,
     deren Lage sie beurteilen hilft. */
  const schatten = karte.createPane('fbp-schatten');
  schatten.style.zIndex = 405;
  schatten.style.pointerEvents = 'none';
  karte.createPane('fbp-flaechen').style.zIndex = 410;
  karte.createPane('fbp-strecken').style.zIndex = 420;
  karte.createPane('fbp-kabelzeichen').style.zIndex = 425;   // über den Linien, s. map.js
  karte.createPane('fbp-griffe').style.zIndex = 470;
  const lbl = karte.createPane('fbp-labels');
  lbl.style.zIndex = 620; lbl.style.pointerEvents = 'none';
  karte.createPane('fbp-zeichen').style.zIndex = 640;
  karte._fbpMass = mass;
  return karte;
}

/* Jede Karte zeigt die Zeichen ihres eigenen Gegenstands: das Streckenblatt
   die des Abschnitts dieser Strecke, das Deckblatt die des gedruckten
   Abschnitts – und dazu jeweils die nicht zugeteilten. Ohne Abschnitt alle. */
function baueDruckkarte(buehne, strecke, opt, mass, sw, karten, sammlung) {
  const p = store.projekt;
  const karte = neueDruckkarte(buehne, mass, { zoomSnap: 0.25 });
  setzeBasiskarte(karte, sw ? grauVariante(p.ansicht.basemap) : p.ansicht.basemap);

  const sl = new StreckenLayer(karte, {
    interaktiv: false, sw, strichFaktor: strichFaktor(mass), strichbreite: strichbreite(opt),
    hervorheben: strecke.id,
    nurStrecke: opt.andereStrecken ? null : strecke.id,
    nurStrecken: opt.andereStrecken ? sammlung : null,
    punktzeichen: opt.punktzeichen !== false
  });
  sl.zeichne({
    ...p.optionen, gesamtlaenge: false, punktnummern: true,
    teillaengen: opt.teillaengen !== false,
    punktnamen: opt.punktnamen !== false,
    zwischenpunkte: opt.zwischenpunkte !== false
  });

  if (opt.zeichen) {
    const zl = new ZeichenLayer(karte, {
      interaktiv: false, sw, abschnittSchaltet: false,
      nurAbschnitt: strecke.abschnitt || undefined
    });
    zl.zeichne(zeichenOptionen(p, mass));
  }
  if (opt.flaechen) flaechenEbene(karte, mass, sw, strecke.abschnitt || undefined, opt);
  /* Auf dem Streckenblatt stehen die Relaisstellen ohne ihre Fläche: das Blatt
     gilt einer Trasse, und eine Funkfläche darüber verdeckte genau den Verlauf,
     den der Trupp darauf sucht. Die Fläche gehört auf die Lagekarte. */
  if (opt.relais) relaisEbene(karte, mass, sw, strecke.abschnitt || undefined, false);

  const grenzen = L.latLngBounds(strecke.punkte.map(x => [x.lat, x.lng]));
  const rand = kartenrand(mass);
  karte.fitBounds(grenzen, { padding: [rand, rand], animate: false });
  if (opt.zoomVersatz) karte.setZoom(karte.getZoom() + opt.zoomVersatz, { animate: false });
  karte.invalidateSize({ animate: false });
  // erst nach dem endgültigen Ausschnitt – das Gitter zeichnet, was es vorfindet
  if (opt.gitter) {
    new GitterLayer(karte, {
      interaktiv: false, sw, strichFaktor: strichFaktor(mass), strichbreite: strichbreite(opt)
    }).zeichne({ gitter: true });
  }
  karten.push(karte);
  return karte;
}

/* Die Übersichtskarte hat ihren Platz unten rechts, weil dort auf dem
   Kartenblatt sonst nichts liegt – oben rechts steht der Nordpfeil, unten
   links der Maßstab. Läuft die Trasse aber gerade durch diese Ecke, verdeckt
   das Kästchen genau das, worum es auf dem Blatt geht. Dann weicht es nach
   oben links aus – aber nur, wenn dort wirklich nichts liegt: eine Ecke gegen
   eine zweite verdeckte zu tauschen verschöbe den Schaden bloß, und den
   Anfang der Trasse zu verdecken ist nicht besser als ihr Ende. Ist auch oben
   links etwas, bleibt das Kästchen am gewohnten Ort und wird abgeschaltet,
   wem das zu viel ist. */
function setzeUebersichtsecke(rahmen, karte, strecke, punkte) {
  const kasten = rahmen?.querySelector('.karten-uebersicht');
  if (!kasten) return;
  const b = kasten.offsetWidth, h = kasten.offsetHeight;
  if (!b || !h) return;

  /* Die Karte ist um den Schärfefaktor größer gerendert und per CSS wieder
     verkleinert – ihre Bildpunkte müssen erst auf das Blattmaß zurück. */
  const f = karte._fbpMass?.schaerfe || 1;
  /* Welche Linie darf das Kästchen nicht verdecken? Auf dem Bauauftrag die
     geplante – auf der Baudokumentation beide, denn dort ist die gebaute die
     Hauptsache. Die Aufrufer geben die Punkte deshalb mit. */
  const roh = (punkte || strecke.punkte).map(pt => {
    const q = karte.latLngToContainerPoint([pt.lat, pt.lng]);
    return { x: q.x / f, y: q.y / f };
  });

  /* Nur die Ecken zu prüfen, in denen ein Trassenpunkt liegt, reicht nicht:
     eine lange Gerade überquert sie auch ohne Knick. Der Zug wird deshalb in
     kurze Schritte zerlegt. */
  const pfad = [];
  roh.forEach((pkt, i) => {
    pfad.push(pkt);
    const naechster = roh[i + 1];
    if (!naechster) return;
    const schritte = Math.ceil(Math.hypot(naechster.x - pkt.x, naechster.y - pkt.y) / 4);
    for (let k = 1; k < schritte; k++) {
      pfad.push({
        x: pkt.x + (naechster.x - pkt.x) * k / schritte,
        y: pkt.y + (naechster.y - pkt.y) * k / schritte
      });
    }
  });

  // Ein Streifen um das Kästchen herum zählt mit: eine Trasse, die es streift,
  // ist genauso schlecht zu lesen wie eine, die darunter verschwindet.
  const luft = 4;
  const belegt = (x, y) => pfad.some(q =>
    q.x >= x - luft && q.x <= x + b + luft && q.y >= y - luft && q.y <= y + h + luft);

  if (!belegt(kasten.offsetLeft, kasten.offsetTop)) return;
  const randX = rahmen.clientWidth - kasten.offsetLeft - b;
  const randY = rahmen.clientHeight - kasten.offsetTop - h;
  if (!belegt(randX, randY)) kasten.classList.add('uk-oben-links');
}

/** Übersichtskarte des Deckblatts: alle Strecken der Sammlung gleichrangig,
 *  jede mit ihrem Namen und ihrer Länge beschriftet. */
function baueSammelkarte(buehne, auftrag, opt, mass, sw, karten) {
  const p = store.projekt;
  const karte = neueDruckkarte(buehne, mass, { zoomSnap: 0.25 });
  setzeBasiskarte(karte, sw ? grauVariante(p.ansicht.basemap) : p.ansicht.basemap);

  const sl = new StreckenLayer(karte, {
    interaktiv: false, sw, strichFaktor: strichFaktor(mass), strichbreite: strichbreite(opt),
    nurStrecken: auftrag.strecken.map(s => s.id),
    punktzeichen: opt.punktzeichen !== false
  });
  /* Teillängen und Punktnummern aller Strecken übereinander wären auf einem
     Blatt nicht mehr zu lesen – auf dem Deckblatt zählt, welche Strecke wo
     liegt und wie lang sie ist. */
  sl.zeichne({ teillaengen: false, gesamtlaenge: true, punktnummern: false,
    /* Die Deckblattkarte hat keinen eigenen Schalter dafür: sie zeigt jede
       Strecke der Sammlung mit Namen und Länge, und wie weit die Schilder
       dabei abrücken, ist dieselbe Entscheidung wie auf der Arbeitskarte. */
    beschriftungsabstand: p.optionen.beschriftungsabstand });

  if (opt.zeichen) {
    const zl = new ZeichenLayer(karte, {
      interaktiv: false, sw, abschnittSchaltet: false,
      nurAbschnitt: auftrag.abschnitt ? auftrag.abschnitt.id : undefined
    });
    zl.zeichne(zeichenOptionen(p, mass));
  }
  if (opt.flaechen) {
    flaechenEbene(karte, mass, sw, auftrag.abschnitt ? auftrag.abschnitt.id : undefined, opt);
  }
  if (opt.relais) {
    relaisEbene(karte, mass, sw, auftrag.abschnitt ? auftrag.abschnitt.id : undefined, false);
  }

  const alle = auftrag.strecken.flatMap(s => s.punkte.map(x => [x.lat, x.lng]));
  const rand = kartenrand(mass, 55);
  karte.fitBounds(L.latLngBounds(alle), { padding: [rand, rand], animate: false });
  if (opt.zoomVersatz) karte.setZoom(karte.getZoom() + opt.zoomVersatz, { animate: false });
  karte.invalidateSize({ animate: false });
  if (opt.gitter) {
    new GitterLayer(karte, {
      interaktiv: false, sw, strichFaktor: strichFaktor(mass), strichbreite: strichbreite(opt)
    }).zeichne({ gitter: true });
  }
  karten.push(karte);
  return karte;
}

/**
 * Karte der Lagekarte: alle Strecken der Auswahl gleichrangig, dazu die
 * taktischen Zeichen und die Flächen – und die bestimmen den Ausschnitt mit.
 * Auf der Deckblattkarte des Bauauftrags richtet er sich allein nach den
 * Trassen; hier wäre das falsch, denn eine Lagekarte kann aus Zeichen allein
 * bestehen, und ein Zeichen außerhalb der Trassen fiele sonst vom Blatt.
 */
function baueLagekarte(buehne, auftrag, opt, mass, sw, karten, mitte = null, stand = Date.now()) {
  const p = store.projekt;
  /* Fein gerastet und nicht auf Viertelstufen: das Blatt soll die Lage so
     groß zeigen, wie der Rahmen es zulässt. Bei 0,25 geht im ungünstigen Fall
     ein Fünftel verloren, und im Review standen die Trassen auf A4 quer in
     einem Drittel der Breite bei 1 : 89.000, wo 1 : 75.000 gepasst hätte. */
  const karte = neueDruckkarte(buehne, mass, { zoomSnap: 0.05 });
  setzeBasiskarte(karte, sw ? grauVariante(p.ansicht.basemap) : p.ansicht.basemap);

  let sl = null;
  if (opt.strecken !== false) {
    /* Die Lagekarte trägt den Baustand im Schild jeder Strecke: sie ist das
       Blatt der Führungsstelle, und im Audit sahen darauf alle Strecken gleich
       aus. Die Auftragsblätter bekommen ihn nicht – sie zeigen den Auftrag. */
    sl = new StreckenLayer(karte, {
      interaktiv: false, sw, strichFaktor: strichFaktor(mass), strichbreite: strichbreite(opt),
      nurStrecken: auftrag.strecken.map(s => s.id),
      punktzeichen: opt.punktzeichen !== false,
      mitStand: true,
      /* Nummer und Muster je Strecke (Schwarz-Weiß), Nummer der Meldung an
         den S 6 und der Lagestand – siehe `lageNummern`. */
      nummern: lageNummern(auftrag).nummern, s6Nummern: lageNummern(auftrag).s6,
      lagestand: stand
    });
    sl.zeichne({
      ...p.optionen, teillaengen: false,
      gesamtlaenge: !!opt.beschriftung, punktnummern: !!opt.punktnummern,
      punktnamen: !!opt.punktnamen,
      beschriftungsabstand: opt.beschriftungsabstand
    });
  }

  const aid = auftrag.abschnitt ? auftrag.abschnitt.id : undefined;
  const zeichen = lageZeichen(auftrag);
  if (opt.zeichen) {
    const zl = new ZeichenLayer(karte, {
      interaktiv: false, sw, abschnittSchaltet: false,
      nurAbschnitt: aid, nurAbschnitte: auftrag.auswahl
    });
    zl.zeichne(zeichenOptionen(p, mass));
  }
  const flaechen = lageFlaechen(auftrag);
  if (opt.flaechen) flaechenEbene(karte, mass, sw, aid, opt, auftrag.auswahl);
  const relaisstellen = lageRelais(auftrag);
  if (opt.relais) relaisEbene(karte, mass, sw, aid, !!opt.relaisflaeche, auftrag.auswahl);

  /* Der Ausschnitt umfasst alles, was zur Auswahl gehört – auch das, was
     gerade abgeschaltet ist. Sonst sprängen Maßstab und Mitte bei jedem Haken
     um, und die Blätter einer Lage ließen sich nicht mehr übereinander legen.
     Verschoben wird er allein über „Ausschnitt“, eingeengt allein über
     „Eingemittet auf“.
     Die Flächen zählen dabei mit ihren Ecken, nicht nur mit der Mitte: ein
     Aufbauplatz von 25 m am Blattrand darf nicht halb abgeschnitten sein. */
  const ecken = ausschnittEcken(auftrag, opt, mitte, { zeichen, flaechen, relaisstellen });
  if (ecken.length) {
    /* Der Rand wächst mit dem Blatt, darf aber nicht den Rahmen auffressen:
       auf A4 quer ist die Karte nur gut 400 Bildpunkte hoch, und 55 davon je
       Seite sind ein Viertel der Höhe. Höchstens 8,5 % der kurzen Kante. */
    const gr = karte.getSize();
    const rand = Math.min(kartenrand(mass, 55), Math.round(Math.min(gr.x, gr.y) * 0.085));
    const grenzen = L.latLngBounds(ecken);
    /* Ein einzelnes Zeichen oder eine einzelne Relaisstelle ergibt einen
       Ausschnitt ohne Ausdehnung. `fitBounds` geht darauf bis an die höchste
       Zoomstufe – das Blatt trägt dann einen Maßstab von 1:150 und zeigt eine
       Handbreit Wiese. Bei einem Punkt wird deshalb nicht eingepasst, sondern
       eine Zoomstufe gesetzt, auf der ein Ortsbereich im Blatt steht. */
    if (grenzen.getNorthEast().equals(grenzen.getSouthWest())) {
      karte.setView(grenzen.getCenter(), LAGE_EINZELPUNKT_ZOOM, { animate: false });
    } else {
      karte.fitBounds(grenzen, { padding: [rand, rand], animate: false });
    }
  } else {
    // Nichts zu umfassen: dann gilt der Ausschnitt der Arbeitskarte
    karte.setView([p.ansicht.lat, p.ansicht.lng], p.ansicht.zoom, { animate: false });
  }
  if (opt.zoomVersatz) karte.setZoom(karte.getZoom() + opt.zoomVersatz, { animate: false });
  karte.invalidateSize({ animate: false });
  if (opt.gitter) {
    new GitterLayer(karte, {
      interaktiv: false, sw, strichFaktor: strichFaktor(mass), strichbreite: strichbreite(opt),
      dichter: true
    }).zeichne({ gitter: true });
  }
  /* Die Gitterangabe steht erst jetzt auf dem Blatt, Nordpfeil und Maßstab
     kommen mit den Kacheln zu ihrer Größe (`massstabSchreiben`): die Schilder
     sind beim ersten Setzen an beiden vorbeigeplant worden, ohne sie zu
     sehen. Die Platzsuche läuft deshalb hier und mit dem Maßstab noch einmal. */
  if (sl) { karte._fbpStrecken = sl; sl.schilderNeu(); }
  karten.push(karte);
  return karte;
}

/**
 * Die Nummern der Lagekarte: je Strecke ihre Nummer – dieselbe wie im
 * Streckenverzeichnis des Sammeldrucks, nämlich die Reihenfolge der Auswahl –
 * und je Meldung an den S 6 ihre laufende Nummer. Das Schild trägt die Nummer,
 * die Fußnote unter der Karte den Wortlaut; beide rechnen hier, damit sie nicht
 * auseinanderlaufen.
 */
function lageNummern(auftrag) {
  const nummern = new Map(auftrag.strecken.map((s, i) => [s.id, i + 1]));
  const s6 = new Map();
  for (const s of auftrag.strecken) {
    const bz = bauzeile(s);
    if (bz && bz.meldung) s6.set(s.id, s6.size + 1);
  }
  return { nummern, s6 };
}

/**
 * Die Meldungen an den S 6 im Wortlaut, als Fußnoten unter der Karte. Im
 * Review stand im Schild nur „✉ S 6“, und wer wissen wollte, was gemeldet war,
 * fand es nur am Bildschirm. Das Schild wäre mit dem Satz zu groß geworden,
 * deshalb trägt es die Nummer. Gekürzt, damit drei Meldungen auf A4 quer nicht
 * die Karte fressen; der volle Wortlaut steht auf der Baudokumentation.
 * Sie gehören zur Beschriftung der Strecken: ohne Schild gäbe es keine Nummer.
 */
function lageMeldungenHTML(auftrag, opt) {
  if (opt.strecken === false || !opt.beschriftung) return '';
  const { s6, nummern } = lageNummern(auftrag);
  /* Die aufgehobene Übergabe im Wortlaut: das Schild trägt Marke und Uhrzeit,
     welche Prüfung sie aufgehoben hat, steht hier. Ohne Meldung an den S 6
     gäbe es sonst keine Fußnote, in der es zu finden wäre. */
  const zurueckZeilen = auftrag.strecken.map(s => [s, bauzeile(s)])
    .filter(([, bz]) => bz && bz.zurueck).slice(0, 6).map(([s, bz]) =>
      `<span class="lm-zeile"><b>↩&nbsp;${nummern.get(s.id)}</b> ${escapeHtml(s.name)}: ` +
      `Übergabe zurückgenommen ${escapeHtml(uhrzeit(bz.zurueck.zeit))}` +
      `${bz.zurueck.staemme.length ? ` (${escapeHtml(bz.zurueck.staemme.join(', '))})` : ''}</span>`)
    .join('');
  const zurueckBlock = zurueckZeilen
    ? `<div class="bl-legende bl-s6"><span class="lg-titel">Übergabe zurückgenommen</span>${zurueckZeilen}</div>` : '';
  if (!s6.size) return zurueckBlock;
  const kurz = t => t.length > 110 ? t.slice(0, 109).trimEnd() + '…' : t;
  const gezeigt = auftrag.strecken.filter(s => s6.has(s.id)).slice(0, 6);
  const zeilen = gezeigt.map(s => {
    const bz = bauzeile(s);
    return `<span class="lm-zeile"><b>✉&nbsp;S&nbsp;6&nbsp;(${s6.get(s.id)})</b> ` +
      `${escapeHtml(s.name)}: „${escapeHtml(kurz(bz.meldung))}“</span>`;
  }).join('');
  const mehr = s6.size - gezeigt.length;
  return `<div class="bl-legende bl-s6"><span class="lg-titel">Meldungen an den S 6</span>${zeilen}${
    mehr > 0 ? `<span class="lm-zeile">… und ${mehr} weitere – Wortlaut auf der Baudokumentation der Strecke</span>` : ''}</div>` +
    zurueckBlock;
}

/**
 * Die Punkte, die der Ausschnitt der Lagekarte umfassen muss.
 *
 * `teile` sind die Zeichen, Flächen und Relaisstellen des Blattes – sie kommen
 * von außen, weil die Kartenebenen sie ohnehin schon ausgewählt haben.
 *
 * Ist ein Einsatzabschnitt gewählt, zählt allein, was ihm zugeteilt ist. Das
 * gemeinsame Lagebild – Führungsstelle, Bereitstellungsraum, die Zeichen ohne
 * Abschnitt – bleibt dabei außen vor, obwohl es gezeichnet wird: es gehört zu
 * jedem Abschnitt und zöge den Ausschnitt wieder über die ganze Lage auf,
 * womit die Einengung nichts mehr bewirkte.
 */
function ausschnittEcken(auftrag, opt, mitte, teile) {
  const eigene = mitte ? eigeneEcken(auftrag, opt, mitte.id, teile) : [];
  /* Ein Abschnitt, dem noch nichts zugeteilt ist, würde das Blatt leer
     lassen – dann gilt wieder die ganze Auswahl. */
  return eigene.length ? eigene : eigeneEcken(auftrag, opt, '', teile);
}

/** Die Ecken der Auswahl, auf einen Einsatzabschnitt eingeengt; `aid` leer
 *  nimmt alles. Ohne `teile` werden Zeichen, Flächen und Relaisstellen selbst
 *  geholt – so lässt sich schon vor dem Kartenaufbau prüfen, ob ein Abschnitt
 *  überhaupt etwas Eigenes beiträgt. */
function eigeneEcken(auftrag, opt, aid, teile = null) {
  const t = teile || {
    zeichen: lageZeichen(auftrag), flaechen: lageFlaechen(auftrag),
    relaisstellen: lageRelais(auftrag)
  };
  /* Eingemittet auf einen Abschnitt heißt: auf seinen ganzen Ast. */
  const ast = aid ? abschnittBaum(store.projekt, aid) : null;
  const dabei = x => !ast || ast.has(x.abschnitt);
  const relaisstellen = t.relaisstellen.filter(dabei);
  return [
    ...auftrag.strecken.filter(dabei).flatMap(s => s.punkte.map(x => [x.lat, x.lng])),
    ...t.zeichen.filter(dabei).map(z => [z.lat, z.lng]),
    ...t.flaechen.filter(dabei).flatMap(flaechenEcken),
    /* Die Relaisstelle zählt mit ihrem Standort – und mit ihrer ganzen Fläche,
       sobald diese gedruckt wird. Ohne sie stünde auf einem Blatt, dessen
       Gegenstand die Ausbreitung ist, ein Ausschnitt von wenigen hundert
       Metern und die Fläche läge zu neun Zehnteln daneben. Der Preis ist ein
       kleinerer Maßstab, wenn zugleich Trassen auf dem Blatt sind; das ist die
       richtige Seite, denn wer den Haken setzt, will die Fläche sehen. */
    ...relaisstellen.map(r => [r.lat, r.lng]),
    ...(opt.relaisflaeche ? relaisstellen.flatMap(r => {
      const e = befundLesen(r);
      return e ? e.ecken.map(k => [k.lat, k.lng]) : [];
    }) : [])
  ];
}

/* Die Flächen erscheinen auf jeder Druckkarte nach derselben Abschnittsregel
   wie die Zeichen. Die Ebene hört selbst auf den Zoom – sie zeichnet nach dem
   fitBounds neu, ohne dass die Karte sie eigens anstoßen muss. */
function flaechenEbene(karte, mass, sw, nurAbschnitt, opt, nurAbschnitte) {
  const ebene = new FlaechenLayer(karte, {
    interaktiv: false, sw, abschnittSchaltet: false, nurAbschnitt, nurAbschnitte,
    /* Die Ebene bemisst mit diesem Faktor ausschließlich Striche – die
       gewählte Stärke geht deshalb hier gleich mit ein. */
    strichFaktor: strichFaktor(mass) * strichbreite(opt),
    /* Anschlüsse stehen in fester Größe wie die taktischen Zeichen und
       brauchen deshalb denselben Faktor wie die Karte selbst, ohne die
       gewählte Strichstärke – sonst schrumpften sie auf dem Blatt zum Punkt. */
    symbolFaktor: strichFaktor(mass)
  });
  ebene.zeichne();
  return ebene;
}

/* Die Relaisstellen auf einer Druckkarte, nach derselben Abschnittsregel wie
   Zeichen und Flächen. `mitFlaeche` druckt zusätzlich die gerechneten Zonen –
   aber nur die, die wirklich gerechnet sind: das Blatt entsteht ohne Netz und
   soll keinen Kachelabruf auslösen, den es nicht abwarten kann.

   Das Bild trägt seinen Alphakanal selbst und kommt ohne CSS-`filter` aus. Das
   ist kein Zufall, sondern die Bedingung, unter der Firefox den Seitenbereich
   überhaupt ausgibt (siehe `grauVariante` in map.js). */
function relaisEbene(karte, mass, sw, nurAbschnitt, mitFlaeche, nurAbschnitte) {
  const ebene = new RelaisLayer(karte, {
    interaktiv: false, sw, abschnittSchaltet: false, nurAbschnitt, nurAbschnitte
  });
  if (mitFlaeche) {
    for (const r of gezeichneteRelaisstellen(store.projekt, ebene)) {
      if (befundLesen(r)) ebene.gezeigt.add(r.id);
    }
    ebene.flaechenZeichnen();
  }
  ebene.zeichne(zeichenOptionen(store.projekt, mass));
  return ebene;
}

function baueUebersichtskarte(buehne, strecke, mass, sw, karten, sammlung, punkte) {
  const p = store.projekt;
  const karte = neueDruckkarte(buehne, mass);
  setzeBasiskarte(karte, 'topplus_grau');

  /* Ohne die gewählte Strichstärke: das Kästchen ist keine vier Zentimeter
     breit und zeigt nur, wo die Trasse überhaupt liegt. Ein doppelt starker
     Strich machte daraus einen Fleck, ein dünner einen Haarriss. */
  const sl = new StreckenLayer(karte, {
    interaktiv: false, sw, strichFaktor: strichFaktor(mass),
    hervorheben: strecke.id, nurStrecken: sammlung, punktzeichen: false
  });
  sl.zeichne({ teillaengen: false, gesamtlaenge: false, punktnummern: false });

  const umfeld = sammlung ? p.strecken.filter(s => sammlung.includes(s.id)) : p.strecken;
  const alle = umfeld.flatMap(s => s.punkte.map(x => [x.lat, x.lng]));
  const eigene = (punkte || strecke.punkte).map(x => [x.lat, x.lng]);
  const ecken = alle.length > 1 ? alle : eigene;
  /* Eine Strecke ohne einen einzigen Punkt gibt keine Grenzen her, und
     `fitBounds` wirft darauf. Bis dahin hat noch nie eine Strecke ohne Punkte
     ein Blatt bekommen – die Baudokumentation kann es, wenn der Trupp ohne
     Plan gebaut und noch nichts aufgenommen hat. Dann bleibt der Blick auf der
     Planung, statt dass der ganze Druck hängt. */
  if (ecken.length) {
    karte.fitBounds(L.latLngBounds(ecken).pad(0.35), { animate: false, maxZoom: 14 });
  } else {
    karte.setView([p.ansicht.lat, p.ansicht.lng], Math.min(14, p.ansicht.zoom), { animate: false });
  }
  karte.invalidateSize({ animate: false });
  karten.push(karte);
  return karte;
}

// ---------------------------------------------------------------- Seitenumbruch

/* Ein Blatt hat feste Höhe, der Inhalt wird also nicht von selbst umbrochen.
   Die Folgeblätter werden deshalb gefüllt, bis kein Platz mehr ist, danach
   beginnt ein neues Blatt – im Querformat passt rund ein Drittel weniger
   darauf als im Hochformat, dort werden es entsprechend mehr Blätter. */
function blattfluss(ziel, opt, kopf, fuss) {
  let inhalt = null;

  const neuBlatt = () => {
    const el = blatt(ziel, opt);
    el.innerHTML = kopf + '<div class="bl-inhalt"></div>' + fuss;
    inhalt = el.querySelector('.bl-inhalt');
  };
  // scrollHeight meldet nie weniger als clientHeight – die Prüfung ist damit
  // genau dann wahr, wenn nichts über das Blatt hinausragt.
  const passt = () => inhalt.scrollHeight <= inhalt.clientHeight;

  const setze = el => {
    inhalt.appendChild(el);
    if (!passt() && inhalt.children.length > 1) {
      el.remove();
      neuBlatt();
      inhalt.appendChild(el);
    }
    return el;
  };

  /* Ein neues Blatt mit anderem Kopf – für einen Teil, der abgetrennt wird
     und sich dann selbst ausweisen muss. Ein noch leeres Blatt wird dabei
     ersetzt und nicht stehen gelassen. */
  const kopfWechseln = neuerKopf => {
    kopf = neuerKopf;
    if (!inhalt.children.length) inhalt.parentElement.remove();
    neuBlatt();
  };

  neuBlatt();
  return { setze, neuBlatt, kopfWechseln, passt, anhaengen: el => (inhalt.appendChild(el), el),
           leer: () => !inhalt.children.length };
}

/**
 * Eine Tabelle Zeile für Zeile über so viele Blätter verteilen, wie sie
 * braucht. `rahmen(fortsetzung)` liefert den leeren Tabellenkopf.
 * Eine Gruppenüberschrift wandert mit ihrer ersten Zeile aufs nächste Blatt
 * mit – allein am Blattende stünde sie über nichts.
 */
function tabelleFliessen(fluss, rahmen, zeilenHTML) {
  const zeilen = [...elementAus(`<table><tbody>${zeilenHTML}</tbody></table>`).querySelectorAll('tr')];
  let abschnitt = fluss.setze(elementAus(rahmen(false)));
  let koerper = abschnitt.querySelector('tbody');

  zeilen.forEach(zeile => {
    koerper.appendChild(zeile);
    if (fluss.passt()) return;
    /* Schon die erste Zeile passt nicht mehr unter den Kopf. Steht davor noch
       etwas auf dem Blatt, zieht der ganze Abschnitt aufs nächste um – sonst
       stünde die Überschrift allein am Blattende, und eine hohe Zeile wie eine
       Reihe Lichtbilder liefe über den Rand, wo `.bl-inhalt` sie abschneidet.
       Allein auf dem Blatt bleibt sie stehen: mehr Platz gibt es nirgends. */
    if (koerper.children.length === 1) {
      if (abschnitt.previousElementSibling) {
        abschnitt.remove();
        fluss.neuBlatt();
        fluss.anhaengen(abschnitt);
      }
      return;
    }
    zeile.remove();
    const davor = koerper.lastElementChild;
    const mitnehmen = davor && davor.classList.contains('gruppenzeile') ? davor : null;
    if (mitnehmen) mitnehmen.remove();
    abschnitt.querySelector('.tab-fussnote')?.remove();   // Fußnote nur unter dem letzten Teil
    fluss.neuBlatt();
    abschnitt = fluss.anhaengen(elementAus(rahmen(true)));
    koerper = abschnitt.querySelector('tbody');
    if (mitnehmen) koerper.appendChild(mitnehmen);
    koerper.appendChild(zeile);
  });
}

/* Jeder Abschnitt des Datenblatts hängt an seinem eigenen Haken. Ist keiner
   gewählt, entsteht auch kein Datenblatt – dann bleibt nur das Kartenblatt. */
function datenblattNoetig(opt, funk = false) {
  return !!((funk && opt.richtfunk) || (funk && opt.pruefanweisung) || (funk && opt.profil)
    || opt.punkttabelle || opt.querungen || opt.laengenverbindungen
    || opt.material || opt.hinweise || opt.bemerkungen || opt.unterschrift
    || (!funk && opt.baunachweis));
}

function datenblaetter(ziel, p, strecke, k, opt) {
  const fluss = blattfluss(ziel, opt, streckenKopfHTML(p, strecke), fussHTML(p, opt));

  /* Der Einzelauftrag steht vor allem anderen: bei der Funkstrecke ist er das
     Blatt, nach dem am Aufbauplatz gegriffen wird – die Punkttabelle sagt dort
     nur noch, wo die beiden Masten stehen. Danach beginnt ein neues Blatt: der
     Vordruck ist ein Formular und wird nicht mit einer Tabelle geteilt, an die
     er nicht anschließt. */
  if (opt.richtfunk && k.kabel.funk) {
    tabelleFliessen(fluss, richtfunkRahmenHTML(p, strecke), richtfunkZeilenHTML(p, strecke));
    // Nur wenn noch etwas folgt – sonst bliebe ein leeres Blatt stehen.
    if (datenblattNoetig(opt)) fluss.neuBlatt();
  }

  if (opt.profil && k.kabel.funk) {
    const bild = profilAbschnittHTML(strecke, opt);
    if (bild) fluss.setze(elementAus(bild));
  }

  if (opt.punkttabelle) tabelleFliessen(fluss, punkttabelleRahmenHTML, punktzeilenHTML(strecke));
  if (opt.querungen && k.querungsliste.length) {
    tabelleFliessen(fluss, querungenRahmenHTML(k), querungszeilenHTML(k));
  }
  if (opt.laengenverbindungen && k.laengenverbindungen.length) {
    tabelleFliessen(fluss, laengenverbindungenRahmenHTML(k), laengenverbindungszeilenHTML(k));
  }

  if (opt.material) fluss.setze(elementAus(materialHTML(strecke, k)));
  if (opt.hinweise) fluss.setze(elementAus(regelnHTML(k)));
  if (opt.pruefanweisung && k.kabel.funk) fluss.setze(elementAus(pruefanweisungHTML()));
  if (opt.bemerkungen) fluss.setze(elementAus(bemerkungHTML(p, strecke)));
  if (opt.unterschrift) fluss.setze(elementAus(unterschriftHTML(p)));
  /* Der Baunachweis beginnt auf einem eigenen Blatt und steht am Ende: es
     wird abgetrennt und auf dem Klemmbrett mitgeführt, während der Rest des
     Auftrags im Fahrzeug bleibt. Vor den Bemerkungen und Bestätigungen
     mischte er sich im Audit mit „Auftrag erteilt (Führung)“ auf einem Blatt –
     abtrennen hieß dann, der Führung ihr Unterschriftsfeld mitzunehmen. Bei
     der Funkstrecke nicht – dort gibt es keine Trasse abzuhaken, und die
     Prüfanweisung ist ihr Nachweis. */
  /* Der Kopf der Nachweisblätter nennt den Baunachweis und nicht den
     Bauauftrag: abgetrennt auf dem Klemmbrett trugen die Folgeblätter im
     Audit „Bauauftrag Fernmeldebau“, und wer sie zurück in den Stapel legte,
     sortierte sie zum Auftrag.

     Bauen mehrere Trupps an der Strecke („Auftrag an“ mit Komma), bekommt
     jeder einen eigenen Bogen mit seinem Namen. Ein gemeinsamer Bogen mit
     einem Kopfblock je Trupp wäre kürzer – aber beim abschnittsweisen Bau
     stehen die Trupps zur selben Zeit an den beiden Enden der Trasse, und ein
     Blatt kann nur an einem davon sein. Der zweite Trupp schriebe dann
     abends aus dem Gedächtnis nach. Die Punktliste steht auf jedem Bogen
     ganz: wo sich die Trupps treffen, entscheidet sich erst am Bauort. */
  if (opt.baunachweis && !k.kabel.funk && strecke.punkte.length) {
    const trupps = auftragsTrupps(strecke);
    for (const trupp of trupps.length > 1 ? trupps : [null]) {
      fluss.kopfWechseln(baunachweisBlattkopfHTML(p, strecke, trupp));
      const kopfEl = elementAus(baunachweisKopfHTML(trupp, opt));
      fluss.setze(kopfEl);
      qrFuellen(kopfEl.querySelector('.bl-qr'), strecke.id);
      tabelleFliessen(fluss, baunachweisRahmenHTML, baunachweisZeilenHTML(strecke));
      fluss.setze(elementAus(baunachweisMeldungenHTML(k, opt)));
      fluss.setze(elementAus(baunachweisMaterialHTML(strecke, opt)));
      fluss.setze(elementAus(baunachweisAbweichungHTML()));
      fluss.setze(elementAus(baunachweisPruefungHTML(strecke)));
    }
  }
}

/** Streckenverzeichnis des Sammelauftrags: eine Zeile je Strecke, darunter
 *  der Materialbedarf nach Leitungsarten. */
function verzeichnisblaetter(ziel, auftrag, opt) {
  const p = store.projekt;
  const ges = gesamtKennzahlen(auftrag.strecken);
  const kopf = kopfHTML(p, {
    titel: auftragTitel(auftrag), unter: 'Streckenverzeichnis', doktyp: doktyp(auftrag)
  });
  const fluss = blattfluss(ziel, opt, kopf, fussHTML(p, opt));

  tabelleFliessen(fluss, verzeichnisRahmenHTML, verzeichnisZeilenHTML(auftrag, ges));
  fluss.setze(elementAus(materialGesamtHTML(ges)));
}

function blattzahlSchreiben(ziel) {
  const blaetter = [...ziel.querySelectorAll('.blatt')];
  /* Ein Baunachweis zählt seine Blätter selbst. Er wird abgetrennt und auf
     dem Klemmbrett mitgeführt, und bei zwei Trupps hielt jeder „Blatt 6 von
     10“ und „Blatt 9 von 10“ in der Hand – ob der eigene Bogen vollständig
     ist, war daraus nicht zu lesen. Gezählt wird über die Kennung im Kopf
     (`data-bogen`), die je Trupp eine eigene ist. */
  const boegen = new Map();
  for (const el of blaetter) {
    const b = el.querySelector('.bl-kopf[data-bogen]')?.dataset.bogen;
    if (b) boegen.set(b, (boegen.get(b) || 0) + 1);
  }
  /* Der Auftrag zählt sich selbst: „Blatt 3 von 3“, wo er drei Blätter hat –
     nicht „4 von 10“, weil die abgetrennten Bögen mitgezählt waren. Im Review
     hielt ein Trupp „1 von 7 | 2 von 7 | 3 von 7“ in der Hand und suchte vier
     Blätter, die zu einem anderen Papierstapel gehörten. */
  const auftragsblaetter = blaetter.filter(el => !el.querySelector('.bl-kopf[data-bogen]'));
  const gezaehlt = new Map();
  blaetter.forEach(el => {
    const feld = el.querySelector('.bl-blattnr');
    if (!feld) return;
    const kopf = el.querySelector('.bl-kopf[data-bogen]');
    if (!kopf) {
      feld.textContent = `${auftragsblaetter.indexOf(el) + 1} von ${auftragsblaetter.length}`;
      return;
    }
    const n = (gezaehlt.get(kopf.dataset.bogen) || 0) + 1;
    gezaehlt.set(kopf.dataset.bogen, n);
    /* Der Name wird gekürzt: die Kennungsspalte bricht nicht um, und ein
       langer Truppname schöbe sonst den Titel des Blattes beiseite. Der
       volle Name steht ohnehin im Untertitel daneben. */
    const name = kopf.dataset.bogenName || '';
    const kurz = name.length > 16 ? name.slice(0, 15).trimEnd() + '…' : name;
    feld.textContent = `Bogen ${kurz} ${n}/${boegen.get(kopf.dataset.bogen)}`.replace(/\s+/g, ' ');
  });
}

function elementAus(html) {
  const vorlage = document.createElement('template');
  vorlage.innerHTML = html.trim();
  return vorlage.content.firstElementChild;
}

// ---------------------------------------------------------------- Bausteine

/* Die Einstufung gehört auf jedes Blatt und über alles andere – ein
   eingestuftes Blatt muss sich auch einzeln erkennen lassen. Sie steht
   deshalb getrennt vom Blattkopf: auf der Lagekarte darf die Titelzeile
   weichen, die Einstufung nicht. Was abschaltbar ist, ist die Beschriftung
   des Blattes, nicht seine Einstufung. */
function einstufungHTML(p) {
  const grad = (p.kopf.vsgrad || '').trim();
  return grad ? `<p class="bl-einstufung">${escapeHtml(grad)}</p>` : '';
}

function kopfHTML(p, angaben) {
  return einstufungHTML(p) + blattkopfHTML(p, angaben);
}

/* `lagestand` setzt unter das Datum eine Datum-Zeit-Gruppe – nur die
   Lagekarte trägt eine: sie gilt für einen Zeitpunkt und nicht für einen Tag.
   Im Audit stand die Uhrzeit nur klein in der Fußzeile, und zwei Lagekarten
   desselben Tages waren an der Wand nicht auseinanderzuhalten. Geschrieben
   wie in der Baudokumentation (`dtg()`), so wird sie auch durchgegeben. */
function blattkopfHTML(p, { titel, unter = '', doktyp: typ, strecken = null, lagestand = null,
                            bogen = null }) {
  const k = p.kopf;
  const kennung = planKennung(strecken || p.strecken);
  const bogenAttr = bogen
    ? ` data-bogen="${escapeHtml(bogen.kennung)}" data-bogen-name="${escapeHtml(bogen.name || '')}"` : '';
  return `<header class="bl-kopf"${bogenAttr}>
    <div class="bl-marke">
      <span class="bl-org">${escapeHtml(k.einheit || 'THW')}</span>
      <span class="bl-doktyp">${escapeHtml(typ)}</span>
    </div>
    <h1 class="bl-titel">${escapeHtml(titel)}${unter ? `<small>${escapeHtml(unter)}</small>` : ''}</h1>
    <table class="bl-kennung">
      <tr><th>Auftrag-Nr.</th><td>${escapeHtml(k.auftragNr || '–')}</td></tr>
      <tr><th>Datum</th><td>${datumDE(k.datum)}</td></tr>
      ${lagestand ? `<tr><th>Lagestand</th><td class="mono bl-lagestand">${dtg(lagestand)}</td></tr>` : ''}
      <tr><th>Stand</th><td class="mono">${k.stand ? escapeHtml(k.stand) + ' · ' : ''}Plan-Nr. <span class="plan-nr">${escapeHtml(kennung)}</span></td></tr>
      <tr><th>Blatt</th><td class="bl-blattnr">–</td></tr>
    </table>
  </header>`;
}

function streckenKopfHTML(p, s) {
  return kopfHTML(p, {
    strecken: [s],
    titel: s.name,
    unter: (s.von || s.nach) ? `${s.von || '?'} → ${s.nach || '?'}` : '',
    doktyp: 'Bauauftrag Fernmeldebau'
  });
}

function stammFelderHTML(zeilen) {
  return `<div class="bl-stamm">${zeilen.map(([t, w]) =>
    `<div class="st-feld"><span class="st-titel">${escapeHtml(t)}</span><span class="st-wert">${escapeHtml(w || '–')}</span></div>`
  ).join('')}</div>`;
}

function stammHTML(p, s, k) {
  const va = VERLEGEARTEN.find(v => v.id === s.verlegeart);
  const ea = abschnittById(p, s.abschnitt);
  return stammFelderHTML([
    ['Einsatz / Übung', p.kopf.einsatz],
    ['Ort / Abschnitt', p.kopf.ort],
    ...(ea ? [['Einsatzabschnitt', ea.leiter
      ? `${abschnittPfad(p, ea.id)} (${ea.leiter})` : abschnittPfad(p, ea.id)]] : []),
    ['Auftrag an', s.trupp || 'Fernmeldebautrupp'],
    ['Erstellt von', p.kopf.ersteller],
    ['Leitungsart', k.kabel.name],
    ['Verlegeart', va && !k.kabel.funk ? va.name : '–']
  ]);
}

function sammelStammHTML(p, auftrag, opt = null) {
  const ea = auftrag.abschnitt;
  /* Ist der Ausschnitt auf einen Abschnitt eingemittet, gehört das in die
     Kopfdaten: am Blatt hängt sonst nichts, woran sich die Stapel mehrerer
     Abschnitte derselben Planung auseinanderhalten ließen. */
  const mitte = opt && auftrag.modus === 'lage' && !ea
    ? abschnittById(p, opt.ausschnittAbschnitt) : null;
  return stammFelderHTML([
    ['Einsatz / Übung', p.kopf.einsatz],
    ['Ort / Abschnitt', p.kopf.ort],
    ['Planung', p.name],
    ...(ea
      ? [['Einsatzabschnitt', abschnittPfad(p, ea.id)], ['Leitung Einsatzabschnitt', ea.leiter]]
      /* Steht nur ein Teil der Abschnitte auf dem Blatt, gehören ihre Namen in
         die Kopfdaten: „alle Strecken der Planung“ wäre dort schlicht
         falsch, und der Leser hat nichts, woran er es merkt. */
      : auftrag.umfang === 'auswahl'
        ? [['Einsatzabschnitte', auswahlText(p, auftrag.auswahl)]]
        : [['Umfang', auftrag.umfang === 'ohne'
            ? 'Strecken ohne Einsatzabschnitt' : 'alle Strecken der Planung']]),
    ...(mitte ? [['Eingemittet auf', abschnittPfad(p, mitte.id)]] : []),
    /* Ein Strich las sich wie ein Druckfehler. Auf einem Blatt, das an der Wand
       der Führungsstelle hängt, ist „wer hat das erstellt, wen frage ich“ die
       erste Nachfrage – dass es niemand eingetragen hat, soll dort stehen. */
    ['Erstellt von', p.kopf.ersteller || 'nicht angegeben (Kopfdaten)']
  ]);
}

/** Trommel- und Transportgewichte, kaufmännisch auf halbe Kilogramm gerundet */
function gewichtText(kg) {
  const gerundet = Math.round(kg * 2) / 2;
  return `${String(gerundet).replace('.', ',')} kg`;
}

/* Die Bauzeit setzt sich aus Verlegen und Querungen zusammen; im Untertitel
   steht, was von beidem drinsteckt – sonst passt die Zahl nicht mehr zu
   „Bedarf durch Verlegeleistung“, die der Trupp im Kopf nachrechnet. */
function bauzeitUnterHTML(k, s) {
  const grund = `bei ${s.verlegeleistung} m/h`;
  if (!(k.querungszeitStunden > 0)) return grund;
  return `${grund} + ${stundenText(k.querungszeitStunden)} für ${k.querungen} Querung${k.querungen === 1 ? '' : 'en'}`;
}

function kennzahlenHTML(k, s) {
  /* Muffen und Querungen stehen bewusst nicht mehr als Kachel: die bloße
     Anzahl hilft dem Trupp nicht, die Details liefern Punkt- und
     Querungstabelle. Eine Funkstrecke trägt nur, was für sie gilt – Trommeln,
     Bauzuschlag und Bauzeit wären dort erfundene Nullen. */
  const kacheln = k.kabel.funk ? [
    ['Funkstrecke', formatLaenge(k.trasse), `${k.abschnitte} Abschnitte`]
  ] : [
    ['Trassenlänge', formatLaenge(k.trasse), `${k.abschnitte} Abschnitte`],
    ['Bauzuschlag', `${k.zuschlag} %`, 'Geländeverlauf & Umwege'],
    /* Die Reserve steht neben dem Bauzuschlag und nicht in ihm: sie ist
       abgezählt und liegt an benannten Punkten, er ist geschätzt. Wer am
       Bauplatz nachrechnet, findet beides in der Summe wieder. */
    ['Kabelbedarf', formatLaenge(k.bedarf),
      k.reserve > 0 ? `einschl. ${meter(k.reserve)} Reserve` : 'einzuplanen'],
    /* Eine von Hand gesetzte Trommelzahl sagt die Kachel dazu: sonst stünde auf
       dem Blatt eine Zahl, die sich aus Bedarf und Trommellänge nicht
       nachrechnen lässt, und am Bauplatz gilt das als Druckfehler. */
    ['Trommeln', String(k.trommeln), k.trommelnVonHand
      ? `à ${meter(k.trommellaenge)} · von Hand (gerechnet ${k.trommelnGerechnet})`
      : k.transportgewicht
        ? `à ${meter(k.trommellaenge)} · ${gewichtText(k.transportgewicht)}`
        : `à ${meter(k.trommellaenge)}`],
    ['Richtwert Bauzeit', stundenText(k.bauzeitStunden), bauzeitUnterHTML(k, s)]
  ];
  // Bei Stromleitungen ist der Querschnitt die Zahl, die der Trupp mitnehmen muss
  if (k.strom && k.strom.querschnitt) {
    kacheln.push(['Querschnitt', querschnittText(k.strom.querschnitt),
      `${stromText(k.strom.strom)} · ${k.strom.netz.kurz}`]);
  }
  return `<div class="bl-kennzahlen">${kacheln.map(([t, w, u]) =>
    `<div class="kz"><span class="kz-titel">${t}</span><span class="kz-wert">${escapeHtml(w)}</span><span class="kz-unter">${escapeHtml(u)}</span></div>`
  ).join('')}</div>`;
}

/** Zeichenerklärung des Deckblatts. In Farbe trägt die Linienfarbe die
 *  Zuordnung; im Schwarz-Weiß-Druck und bei vielen Strecken tut das allein
 *  die Beschriftung an der Strecke. */
function sammelLegendeHTML(auftrag, sw, grenze, zusatz = '',
  hinweis = 'Bezeichnung und Trassenlänge stehen an jeder Strecke', nummern = null) {
  if (!auftrag.strecken.length) return '';
  /* Mit Nummern (die Lagekarte) trägt auch der Schwarz-Weiß-Druck eine
     Zuordnung: Strichmuster und Nummer, im Schild wie an der Linie. */
  const muster = sw && nummern;
  const zeigbar = (!sw || muster) && auftrag.strecken.length <= grenze;
  const eintraege = zeigbar
    ? auftrag.strecken.map(s => muster
      ? `<span class="lg-eintrag">${musterProbeSVG(nummern.get(s.id))}` +
        `<i class="schild-nr">${nummern.get(s.id)}</i>${escapeHtml(s.name)}</span>`
      : `<span class="lg-eintrag"><i class="lg-linie voll" style="--farbe:${s.farbe}"></i>${escapeHtml(s.name)}</span>`).join('')
    : '';
  /* Die Kabelzeichen gelten für alle Strecken gleich, deshalb steht jede
     vorkommende Kabelart nur einmal in der Erklärung. */
  const arten = [...new Set(auftrag.strecken.map(s => s.kabeltyp))];
  const zeichen = arten.map(a => kabelzeichenEintrag(a, '#000')).join('');
  return `<div class="bl-legende"><span class="lg-titel">Zeichenerklärung</span>${eintraege}${zeichen}${zusatz}
    ${hinweis ? `<span class="lg-eintrag lg-hinweis">${escapeHtml(hinweis)}</span>` : ''}</div>`;
}

/** Das Strichmuster einer Strecke als Probe für die Zeichenerklärung. Als SVG
 *  und nicht als Rahmenlinie: CSS kennt weder Strich-Punkt noch Punkte mit
 *  runder Kappe, und die Probe muss genau das zeigen, was auf der Karte steht. */
function musterProbeSVG(nr) {
  const m = swMuster(nr);
  const strich = m.strich ? m.strich.split(' ').map(n => (Number(n) * 0.5).toFixed(2)).join(' ') : '';
  return `<svg class="lg-muster" viewBox="0 0 36 4" aria-hidden="true"><line x1="0" y1="2" x2="36" y2="2" ` +
    `stroke="#000" stroke-width="2.5" stroke-linecap="${m.kappe}"` +
    `${strich ? ` stroke-dasharray="${strich}"` : ''}/></svg>`;
}

/**
 * Zeichenerklärung der Lagekarte. Sie führt zusätzlich die vorkommenden
 * Punktarten auf: vor der Lagekarte steht nicht, wer sie geplant hat – dort
 * muss ablesbar sein, was ein Quadrat und was eine Raute bedeutet. Auf großem
 * Papier ist außerdem Raum für mehr Streckennamen; die Grenze, ab der die
 * Farbzuordnung der Beschriftung an der Strecke überlassen wird, wächst
 * deshalb mit dem Blatt.
 */
function lageLegendeHTML(auftrag, opt, sw, mass, stand = Date.now()) {
  /* Erklärt wird, was auf dem Blatt steht: ohne Strecken bliebe eine Liste
     von Farben und Punktarten übrig, die auf der Karte nicht vorkommen. */
  if (opt.strecken === false) return '';
  const alle = auftrag.strecken.flatMap(s => s.punkte);
  const arten = [...new Set(alle.map(x => x.art))].filter(a => a !== 'punkt');
  const punkte = arten.map(a => {
    const pa = punktartById(a);
    return `<span class="lg-eintrag"><i class="lg-punkt art-${a}" style="--farbe:#111">${
      pa.kurz === '·' ? '' : pa.kurz}</i>${escapeHtml(pa.name)}</span>`;
  }).join('') + bauweisenLegendeHTML(alle, '#111');
  /* Ohne Beschriftung auf der Karte verweist der Hinweis ins Leere – dann
     trägt allein die Farbe in dieser Liste die Zuordnung, und genau das
     muss dort stehen. */
  const hinweis = opt.beschriftung
    ? 'Bezeichnung und Trassenlänge stehen an jeder Strecke'
    : (sw ? 'Strichmuster und Nummer der Linie ordnen die Strecke zu'
          : 'Die Farbe der Linie ordnet die Strecke zu');
  return sammelLegendeHTML(auftrag, sw, Math.round(12 * mass.blatt),
    punkte + (opt.beschriftung ? standmarkenLegendeHTML(auftrag.strecken, stand) : ''), hinweis,
    lageNummern(auftrag).nummern);
}

/* Die Marken im Schild der Lagekarte. Wörter wie „gebaut“ erklären sich
   selbst; was nicht, sind die Kurzformen „Abw.“ und „S 6“ und die Form der
   Marke, die im Schwarz-Weiß-Druck den Stand trägt. Erklärt wird nur, was auf
   dem Blatt vorkommt. */
function standmarkenLegendeHTML(strecken, stand = Date.now()) {
  if (!strecken.some(bauBegonnen)) return '';
  const staende = new Set(strecken.map(s => bauBegonnen(s) && s.bau ? s.bau.stand : 'offen'));
  const zeilen = strecken.map(bauzeile).filter(Boolean);
  const warn = new Set(zeilen.flatMap(z => z.warnungen.map(standmarkeKurz)));
  const marke = (klasse, text) => `<span class="bz-marke ${klasse}">${text}</span>`;
  const teile = [`<span class="lg-eintrag">${BAUSTAENDE.filter(b => staende.has(b.id))
    .map(b => marke('bz-' + b.id, escapeHtml(b.kurz))).join(' ')} Baustand</span>`];
  const abw = [...warn].find(w => / Abw\.$/.test(w));
  if (abw) teile.push(`<span class="lg-eintrag">${marke('bz-warn', '⚠ ' + escapeHtml(abw))}` +
    'Punkte abweichend vom Plan gebaut</span>');
  if (warn.has('Prüfung nicht bestanden')) teile.push(
    `<span class="lg-eintrag">${marke('bz-warn bz-fehl', '✖ Prüfung nicht bestanden')}` +
    'Übernahmemessung durchgefallen – nicht zu übergeben</span>');
  if (warn.has('Störung nicht behoben')) teile.push(
    `<span class="lg-eintrag">${marke('bz-warn', '⚠ Störung nicht behoben')}` +
    'Nachmessung bei der Entstörung nicht bestanden</span>');
  if (warn.has('abseits')) teile.push(`<span class="lg-eintrag">${marke('bz-warn', '⚠ abseits')}` +
    'Punkt weit neben der Trasse</span>');
  if (zeilen.some(z => z.meldung)) teile.push(`<span class="lg-eintrag">${marke('bz-s6', '✉ S&nbsp;6 (1)')}` +
    'Meldung des Trupps an den S&nbsp;6 – Wortlaut unter der Karte</span>');
  /* Die zweite Zeile des Schildes und das Wort für die Überfälligkeit: beides
     erklärt sich nicht von selbst, und „zuletzt“ allein sagt nicht, wessen
     Eintrag gemeint ist. */
  /* Als Beispiel gekennzeichnet: die Probe stand nach dem Lagestand und sah
     aus wie ein echter Eintrag – „1. FmTr · zuletzt 21:28“ wurde als Meldung
     gelesen. Die Uhrzeit gilt für den Tag des Lagestandes, ein früherer Tag
     steht mit Datum im Schild. */
  if (zeilen.some(z => z.trupp || z.zuletzt)) teile.push('<span class="lg-eintrag">' +
    '<span class="lg-zeitzeile">z.&nbsp;B. 1. FmTr · zuletzt&nbsp;21:28</span>' +
    'Trupp und Uhrzeit des letzten Eintrags am Tag des Lagestandes, sonst mit Datum</span>');
  if (zeilen.some(z => z.ausfall)) {
    teile.push(`<span class="lg-eintrag">${marke('bz-warn', '⚠ Gerät ausgefallen – Papier')}` +
      'Der Trupp baut auf Papier; es kommt keine Meldung, bis nachgetragen wird</span>');
  }
  if (strecken.some(s => ausfallNachfrageSeit(s, stand))) {
    teile.push(`<span class="lg-eintrag">${marke('bz-warn', '⚠ Papier nachfragen (z.&nbsp;B. seit&nbsp;4&nbsp;h)')}` +
      `Gerät ausgefallen und seit mehr als ${AUSFALL_NACHFRAGE_MIN / 60}&nbsp;h kein Eintrag – ` +
      'beim Trupp nach dem Papier fragen</span>');
  }
  /* Die aufgehobene Übergabe und die Lücke: beides stand im Review in Liste und
     Summenband, auf der Wand der Führungsstelle aber nicht. */
  if (zeilen.some(z => z.zurueck)) {
    teile.push(`<span class="lg-eintrag">${marke('bz-warn bz-zurueck', '↩ zurückgen. hh:mm')}` +
      'Übergabe zurückgenommen: eine Meldung hat die Übergabe aufgehoben – die Strecke ist wieder „gebaut“, nicht übergeben</span>');
  }
  if (zeilen.some(z => z.luecke)) {
    teile.push(`<span class="lg-eintrag"><i class="lg-linie lg-luecke" style="--farbe:#111"></i>` +
      '<b>Lücke …&nbsp;m</b> Stück zwischen zwei Bauabschnitten, noch nicht aufgenommen – ' +
      'lang gestrichelt auf der Karte</span>');
  }
  if (strecken.some(s => ueberfaelligSeit(s, stand))) {
    teile.push(`<span class="lg-eintrag">${marke('bz-warn', '⚠ seit&nbsp;3&nbsp;h ohne Meldung')}` +
      'Strecke im Bau, seit der genannten Zeit kein Eintrag</span>');
  }
  return teile.join('');
}

/* Die Zeichenerklärung der drei Ausbreitungszonen. Sie steht NICHT unter dem
   Haken „Zeichenerklärung“, sondern hängt allein daran, ob die Flächen auf dem
   Blatt sind: eine eingefärbte Fläche ohne die Erklärung ihrer Farbe ist kein
   Kartenblatt, sondern ein Rätsel – und der Satz „günstigste Annahme, kein
   Empfangsnachweis“ ist der wichtigste Satz auf dem ganzen Blatt. Wer den
   Randstreifen abräumt, räumt ihn deshalb nicht mit ab.

   Die Farbfelder tragen dieselben Deckungen wie die Kartenfläche, im
   Schwarz-Weiß-Druck dieselben Grauwerte – sonst stimmte die Erklärung mit
   dem, was danebensteht, gerade auf dem Blatt nicht überein, auf dem es
   darauf ankommt. */
function zonenLegendeHTML(auftrag, opt) {
  if (!opt.relais || !opt.relaisflaeche) return '';
  const stellen = lageRelais(auftrag).filter(befundLesen);
  if (!stellen.length) return '';
  const felder = ZONEN_ERKLAERUNG.map(z =>
    `<span class="lg-eintrag"><i class="lg-zone z${z.zone}"></i>` +
    `<b>${escapeHtml(z.name)}</b> ${escapeHtml(z.text)}</span>`).join('');
  /* Bei einer einzigen Relaisstelle steht ihr Befundsatz mit den Zahlen da;
     bei mehreren wäre eine Aneinanderreihung von Prozentwerten nicht zu lesen –
     dann werden die Stellen genannt und der Vorbehalt einmal. */
  const befund = stellen.length === 1
    ? ausbreitungText(befundLesen(stellen[0]), bosBandById(stellen[0].band))
    : `Ausbreitungsflächen von ${stellen.length} Relaisstellen: ` +
      stellen.map(r => `${relaisTitel(r)} (${bosBandById(r.band).kurz}, ` +
        `${r.antennenhoehe} m)`).join(', ') + '. Bewuchs, Bebauung und Freileitungen ' +
      'stehen in diesen Höhen nicht – die eingefärbten Flächen sind die günstigste ' +
      'Annahme, kein Empfangsnachweis.';
  return `<div class="bl-legende bl-zonen"><b class="lg-titel">Funkausbreitung</b>${felder}` +
    `<span class="lg-vorbehalt">${escapeHtml(befund)}</span></div>`;
}

/* Der Baustand als Kachel der Lagekarte und des Sammeldrucks – nur, wenn an
   einer der Strecken gebaut wird. Im Audit trug die Lagekarte für die Wand der
   Führungsstelle Trassen, Bedarf und Bauzeit, aber kein Wort darüber, was
   davon steht; für die Lagebesprechung schrieb jemand die Stände aus der Liste
   ab. */
function baustandKachel(strecken, stand = Date.now()) {
  if (!strecken || !strecken.some(bauBegonnen)) return null;
  const zahl = { offen: 0, laeuft: 0, gebaut: 0, uebergeben: 0 };
  for (const s of strecken) {
    const stand = bauBegonnen(s) && s.bau ? s.bau.stand : 'offen';
    zahl[stand in zahl ? stand : 'offen'] += 1;
  }
  /* Die durchgefallene Prüfung zählt mit wie im Summenband der Liste. Im
     Review stand die Strecke auf der Lagekarte nur als eine von „2 gebaut“ –
     die Kachel ist das, was an der Wand zuerst gelesen wird. */
  const durch = strecken.filter(s => bauBegonnen(s) && uebergabestand(s).durchgefallen).length;
  /* Wie im Summenband der Liste: zurückgenommene Übergaben und Trupps, bei
     denen es Zeit ist, nach dem Papier zu fragen. „0 von 9 übergeben“ ohne
     diese Zeile las sich im Review, als stünde bloß noch nichts. */
  const zurueck = strecken.filter(s => (bauzeile(s) || {}).zurueck).length;
  const papier = strecken.filter(s => ausfallNachfrageSeit(s, stand)).length;
  const unter = [
    zahl.gebaut && `${zahl.gebaut} gebaut`, zahl.laeuft && `${zahl.laeuft} im Bau`,
    zahl.offen && `${zahl.offen} offen`,
    durch && `⚠ ${durch} Prüfung nicht bestanden`,
    zurueck && `↩ ${zurueck} Übergabe${zurueck === 1 ? '' : 'n'} zurückgenommen`,
    papier && `⚠ ${papier} Papier nachfragen`
  ].filter(Boolean).join(' · ');
  return ['Baustand', `${zahl.uebergeben} von ${strecken.length} übergeben`, unter || 'alle übergeben'];
}

function sammelKennzahlenHTML(ges, strecken = null, stand = Date.now()) {
  const kacheln = [
    ['Strecken', String(ges.anzahl), `${ges.punkte} Trassenpunkte`],
    ['Trassenlänge', formatLaenge(ges.trasse),
      ges.funkStrecken ? 'Summe der Kabelstrecken' : 'Summe aller Strecken'],
    ['Kabelbedarf', formatLaenge(ges.bedarf),
      ges.reserve > 0 ? `mit Bauzuschlag, einschl. ${meter(ges.reserve)} Reserve` : 'mit Bauzuschlag'],
    ['Trommeln', String(ges.trommeln), ges.gewicht
      ? gewichtText(ges.gewicht) + (ges.gewichtVollstaendig ? '' : ' (soweit bekannt)')
      : 'je Strecke aufgerundet'],
    ['Richtwert Bauzeit', stundenText(ges.bauzeitStunden), 'Summe, ohne Parallelbau'],
    baustandKachel(strecken, stand)
  ].filter(Boolean);
  return `<div class="bl-kennzahlen">${kacheln.map(([t, w, u]) =>
    `<div class="kz"><span class="kz-titel">${t}</span><span class="kz-wert">${escapeHtml(w)}</span><span class="kz-unter">${escapeHtml(u)}</span></div>`
  ).join('')}</div>`;
}

// ---------------------------------------------------------------- Streckenverzeichnis

function verzeichnisRahmenHTML(fortsetzung) {
  return `<section class="bl-abschnitt">
    <h2>Streckenverzeichnis${fortsetzung ? ' (Fortsetzung)' : ''}</h2>
    <table class="tab-punkte tab-verzeichnis">
      <thead><tr>
        <th>Nr.</th><th>Strecke</th><th>von → nach</th><th>Leitungsart</th><th>Trupp</th>
        <th>Trasse</th><th>Bedarf</th><th>Trommeln</th><th>Bauzeit</th>
      </tr></thead>
      <tbody></tbody>
    </table>
  </section>`;
}

function verzeichnisZeilenHTML(auftrag, ges) {
  const p = store.projekt;
  /* Nur die planungsweite Sammlung wird nach Abschnitten gegliedert – bei
     einem einzelnen Abschnitt stünde über jeder Zeile derselbe Name. */
  const gliedern = auftrag.umfang === 'projekt' && (p.einsatzabschnitte || []).length > 0;
  const zeilen = [];
  let letzte;
  let nr = 0;

  for (const s of auftrag.strecken) {
    const aid = s.abschnitt || null;
    if (gliedern && aid !== letzte) {
      letzte = aid;
      const ea = abschnittById(p, aid);
      const teil = gesamtKennzahlen(auftrag.strecken.filter(x => (x.abschnitt || null) === aid));
      zeilen.push(`<tr class="vz-gruppe gruppenzeile"><td colspan="9">
        <b>${escapeHtml(ea ? abschnittPfad(p, ea.id) : 'Ohne Einsatzabschnitt')}</b>${
          ea && ea.leiter ? ' · ' + escapeHtml(ea.leiter) : ''}
        <span class="vz-teilsumme">${streckenzahl(teil.anzahl)} ·
          Trasse ${formatLaenge(teil.trasse)} · Bedarf ${formatLaenge(teil.bedarf)} ·
          ${teil.trommeln} ${teil.trommeln === 1 ? 'Trommel' : 'Trommeln'}</span>
      </td></tr>`);
    }
    const k = kennzahlen(s);
    zeilen.push(`<tr>
      <td class="nr">${++nr}</td>
      <td class="vz-name"><i class="vz-farbe" style="--farbe:${s.farbe}"></i>${escapeHtml(s.name)}</td>
      <td>${escapeHtml(s.von || s.nach ? `${s.von || '?'} → ${s.nach || '?'}` : '')}</td>
      <td>${escapeHtml(k.kabel.kurz)}${k.strom && k.strom.querschnitt
        ? ' · ' + escapeHtml(querschnittText(k.strom.querschnitt)) : ''}</td>
      <td>${escapeHtml(s.trupp || '')}</td>
      <td class="zahl">${formatLaenge(k.trasse)}</td>
      <td class="zahl">${formatLaenge(k.bedarf)}</td>
      <td class="zahl">${k.trommeln}</td>
      <td class="zahl">${stundenText(k.bauzeitStunden)}</td>
    </tr>`);
  }

  zeilen.push(`<tr class="vz-summe">
    <td></td><td colspan="4"><b>Summe</b> · ${streckenzahl(ges.anzahl)}${
      ges.funkStrecken ? ' · Längen ohne Funkstrecken' : ''}</td>
    <td class="zahl"><b>${formatLaenge(ges.trasse)}</b></td>
    <td class="zahl"><b>${formatLaenge(ges.bedarf)}</b></td>
    <td class="zahl"><b>${ges.trommeln}</b></td>
    <td class="zahl"><b>${stundenText(ges.bauzeitStunden)}</b></td>
  </tr>`);
  return zeilen.join('');
}

/** Was für die Sammlung insgesamt bereitzustellen ist – nach Leitungsart,
 *  denn danach wird ausgegeben, nicht nach Strecken. */
function materialGesamtHTML(ges) {
  const zeilen = ges.nachKabel.map(e => `<tr>
    <td>${escapeHtml(e.kabel.name)}</td>
    <td class="zahl">${e.strecken}</td>
    <td class="zahl">${formatLaenge(e.bedarf)}</td>
    <td class="zahl">${e.trommeln}</td>
    <td class="zahl">${e.gewicht ? gewichtText(e.gewicht) : '–'}</td>
  </tr>`).join('');

  return `<section class="bl-abschnitt">
    <h2>Materialbedarf gesamt</h2>
    <table class="tab-punkte tab-gesamt">
      <thead><tr>
        <th>Leitungsart</th><th>Strecken</th><th>Kabelbedarf</th><th>Trommeln</th><th>Transportgewicht</th>
      </tr></thead>
      <tbody>${zeilen}</tbody>
      <tfoot><tr class="vz-summe">
        <td><b>Zusammen</b></td>
        <td class="zahl"><b>${ges.anzahl}</b></td>
        <td class="zahl"><b>${formatLaenge(ges.bedarf)}</b></td>
        <td class="zahl"><b>${ges.trommeln}</b></td>
        <td class="zahl"><b>${ges.gewicht ? gewichtText(ges.gewicht) : '–'}</b></td>
      </tr></tfoot>
    </table>
    <p class="tab-fussnote">Die Trommelzahl ist je Strecke aufgerundet: eine angebrochene
      Trommel bleibt bei ihrer Strecke. Ein Verteiler mitten auf der Strecke trennt das
      Kabel – dahinter beginnt eine neue Trommel.${ges.funkStrecken
        ? ' Die Funkstrecke steht mit ihrer Luftlinie in der Aufstellung, nicht in der Summe:'
          + ' bereitzustellen ist für sie kein Meter Kabel.' : ''}${ges.gewichtVollstaendig ? ''
        : ' Ein Transportgewicht steht nur bei den Leitungsarten, für die es hinterlegt ist.'}</p>
  </section>`;
}

/** Musterstück des Kabelzeichens für die Zeichenerklärung: dasselbe Zeichen,
 *  das auf der Karte im Linienzug steht, auf einem kurzen Stück Trasse. */
function kabelzeichenEintrag(kabeltyp, farbe) {
  const z = kabelzeichen(kabeltyp);
  if (!z) return '';
  const inhalt = z.text ? `<span>${z.text}</span>`
    : z.stufe ? `<svg viewBox="0 4 34 13"><path d="${z.stufe}"></path></svg>`
    : '<b></b>'.repeat(z.striche);
  return `<span class="lg-eintrag"><i class="lg-kabel${z.stufe ? ' stufe' : ''}" style="--farbe:${farbe}">${inhalt}</i>` +
         `${escapeHtml(kabelById(kabeltyp).name)}</span>`;
}

function legendeHTML(s, sw, opt) {
  /* Die Zeichenerklärung erklärt, was auf dem Blatt steht. Ausgeblendete
     Zwischenpunkte und Teillängen fallen deshalb auch aus ihr heraus. */
  const arten = [...new Set(s.punkte.map(p => p.art))]
    .filter(a => opt.zwischenpunkte !== false || a !== 'punkt');
  const punkte = arten.map(a => {
    const pa = punktartById(a);
    return `<span class="lg-eintrag"><i class="lg-punkt art-${a}" style="--farbe:${sw ? '#000' : s.farbe}">${pa.kurz === '·' ? '' : pa.kurz}</i>${pa.name}</span>`;
  }).join('') + bauweisenLegendeHTML(s.punkte, sw ? '#000' : s.farbe);
  const linien =
    `<span class="lg-eintrag"><i class="lg-linie ${kabelById(s.kabeltyp).funk ? 'funk' : 'voll'}" style="--farbe:${sw ? '#000' : s.farbe}"></i>Auftragsstrecke</span>` +
    (opt.andereStrecken ? `<span class="lg-eintrag"><i class="lg-linie ander"></i>andere Strecken</span>` : '') +
    kabelzeichenEintrag(s.kabeltyp, sw ? '#000' : s.farbe);
  const hinweisText = opt.teillaengen === false ? ''
    : '<span class="lg-eintrag lg-hinweis">Zahlen an der Trasse = Teilstrecken in Metern</span>';
  return `<div class="bl-legende"><span class="lg-titel">Zeichenerklärung</span>${linien}${punkte}
    ${hinweisText}</div>`;
}

/* Die Raute allein sagt „Querung“; der Buchstabe darin, ob dort Stangen
   stehen oder gegraben wird. Erklärt werden nur Bauweisen, die vorkommen. */
function bauweisenLegendeHTML(punkte, farbe) {
  const ids = [...new Set(punkte.filter(p => p.art === 'querung').map(p => bauweiseById(p.bauweise).id))];
  return ids.map(bauweiseById).filter(b => b.kurz).map(b =>
    `<span class="lg-eintrag"><i class="lg-punkt art-querung bw-${b.id}" style="--farbe:${farbe}"></i>${escapeHtml(b.name)}</span>`
  ).join('');
}

function punkttabelleRahmenHTML(fortsetzung) {
  return `<section class="bl-abschnitt">
    <h2>Trassenpunkte${fortsetzung ? ' (Fortsetzung)' : ''}</h2>
    <table class="tab-punkte">
      <thead><tr>
        <th>Nr.</th><th>Art</th><th>Bezeichnung</th><th>MGRS</th>
        <th>GPS (Grad / Dez.-Min.)</th><th>Teilstrecke</th><th>ab Anfang</th><th>Richtung</th><th>Bemerkung</th>
      </tr></thead>
      <tbody></tbody>
    </table>
    <p class="tab-fussnote">Längen sind geodätische Direktstrecken zwischen den Trassenpunkten
      (Luftlinie). Geländeverlauf und Umgehungen deckt der Bauzuschlag ab; Kabelreserven
      stehen mit ihrer Länge an ihrem Punkt und sind im Kabelbedarf enthalten.</p>
  </section>`;
}

function punktzeilenHTML(s) {
  const seg = segmentLaengen(s);
  const kum = kumuliert(s.punkte);
  const zeilen = s.punkte.map((p, i) => {
    const art = punktartById(p.art);
    /* Am Reservepunkt muss die Länge stehen, nicht nur die Art: gesucht wird am
       Bauplatz die Zahl, nach der die Schleife abgelegt wird. Sie steht in der
       Artspalte und nicht in der Bemerkung – die gehört dem Planer. */
    const artText = kabelreserve(p) > 0 ? `${art.name} (${meter(kabelreserve(p))})` : art.name;
    const teil = i === 0 ? '–' : meter(seg[i - 1]);
    const richt = i === 0 ? '–'
      : `${Math.round(peilung(s.punkte[i - 1], p))}° ${himmelsrichtung(peilung(s.punkte[i - 1], p))}`;
    return `<tr>
      <td class="nr">${i + 1}</td>
      <td>${escapeHtml(artText)}</td>
      <td>${escapeHtml(p.name || '')}</td>
      <td class="mono">${escapeHtml(toMGRS(p.lat, p.lng, 5))}</td>
      <td class="mono">${escapeHtml(toDDM(p.lat, p.lng))}</td>
      <td class="zahl">${teil}</td>
      <td class="zahl">${meter(kum[i])}</td>
      <td class="zahl">${richt}</td>
      <td>${escapeHtml(p.bemerkung || '')}</td>
    </tr>`;
  }).join('');
  return zeilen;
}

// ---------------------------------------------------------------- Querungen

/* Die Staffel steht nur dort, wo sie gebraucht wird: bei Freileitungen über
   1 kV und bei Fahrleitungen, die wie eine solche Anlage zu behandeln sind. */
const SCHUTZABSTAND_ARTEN = ['starkstrom_hoch', 'fahrleitung'];

function schutzabstandZeileHTML(k) {
  if (!k.querungsliste.some(q => SCHUTZABSTAND_ARTEN.includes(q.art.id))) return '';
  const staffel = SCHUTZABSTAENDE.map(s => `${s.kv} kV ${s.meter} m`).join(' · ');
  /* Zwei Sätze, weil zwei Hefte: die Staffel und die Rechnung des erweiterten
     Schutzabstands stehen nur in der KatS-Dv 861, die Abstände zu Mast,
     Umspannwerk und Höchstspannungsquerung nur im Handbuch. Getrennt zitiert
     ist am Bauort erkennbar, wo die jeweilige Zahl nachzuschlagen ist. */
  return `<p class="tab-fussnote q-schutzabstaende">Schutzabstände: ${staffel}.
    Erweiterter Schutzabstand = Höhe Strommast + Höhe Baustange + Schutzabstand,
    mindestens ${SCHUTZABSTAND_ERWEITERT_MIN} m, bei Sturm oder hügeligem Gelände
    ${SCHUTZABSTAND_ERWEITERT_STURM} m (KatS-Dv 861, 8.3).
    Mindestabstand zu Hochspannungsmasten ${MINDESTABSTAND_MAST} m, zu Umspannwerken
    ${MINDESTABSTAND_UMSPANNWERK} m ab Umzäunung; über ${HOECHSTSPANNUNG_KV} kV
    beidseits der Querung ${QUERUNG_HOECHSTSPANNUNG_BEIDSEITIG} m und je ein eigens
    geerdeter Überspannungsschutz an der Längenverbindung vor und hinter der
    Kreuzung (Hdb Kabelbau, 4.2).</p>`;
}

/** Tabellenrahmen der Querungen; die Staffel steht nur unter dem letzten Teil. */
function querungenRahmenHTML(k) {
  return fortsetzung => `<section class="bl-abschnitt bl-querungen">
    <h2>Querungen und Kreuzungen${fortsetzung ? ' (Fortsetzung)' : ''}</h2>
    <table class="tab-punkte tab-querungen">
      <thead><tr>
        <th>Nr.</th><th>Punkt</th><th>Bezeichnung</th><th>Art der Querung</th>
        <th>Bauweise</th><th>Mindestmaß</th><th>MGRS</th><th>ab Anfang</th><th>Auflage</th>
      </tr></thead>
      <tbody></tbody>
    </table>
    ${schutzabstandZeileHTML(k)}
  </section>`;
}

function querungszeilenHTML(k) {
  return k.querungsliste.map(q => {
    const a = q.art;
    return `<tr>
      <td class="nr">${q.nr}</td>
      <td class="nr">${q.punktNr}</td>
      <td>${escapeHtml(q.name)}</td>
      <td>${escapeHtml(a.name)}</td>
      <td>${escapeHtml(q.bauweise.name)}<span class="q-zeit">${q.minuten} min</span></td>
      <td>${escapeHtml(massText(a))}</td>
      <td class="mono">${escapeHtml(toMGRS(q.lat, q.lng, 5))}</td>
      <td class="zahl">${meter(q.abAnfang)}</td>
      <td class="q-auflage">${a.verbot && a.verbotstext
        ? `<b class="q-verbot">${escapeHtml(a.verbotstext)}.</b> ` : ''
        }${escapeHtml(a.regel)}${a.genehmigung
        ? ` <b class="q-genehmigung">Genehmigung: ${escapeHtml(a.genehmigung)}</b>` : ''
        }<span class="q-fundstelle">${escapeHtml(fundstelleText(a))}</span></td>
    </tr>`;
  }).join('');
}

// ---------------------------------------------------------------- Längenverbindungen

function laengenverbindungenRahmenHTML(k) {
  return fortsetzung => `<section class="bl-abschnitt bl-laengen">
    <h2>Längenverbindungen${fortsetzung ? ' (Fortsetzung)' : ''}</h2>
    <table class="tab-punkte tab-laengen">
      <thead><tr>
        <th>Nr.</th><th>Art</th><th>ab Anfang (Trasse)</th><th>Kabel ab Anfang</th>
        <th>MGRS</th><th>Lage</th>
      </tr></thead>
      <tbody></tbody>
    </table>
    <p class="tab-fussnote">Rechnerische Längenverbindungen ergeben sich aus der Trommellänge
      von ${meter(k.trommellaenge)} einschließlich Bauzuschlag${k.reserve > 0
        ? ' und Kabelreserven' : ''}; die tatsächliche Lage verschiebt
      sich mit dem Gelände.${k.kabelabschnitte.length > 1
        ? ' An jedem Verteiler beginnt die Zählung von vorn.' : ''}
      Baumeldung nach jeder Länge, spätestens alle 30 Minuten
      (KatS-Dv 861, 7.1).</p>
  </section>`;
}

function laengenverbindungszeilenHTML(k) {
  return k.laengenverbindungen.map(v => `<tr>
    <td class="nr">${v.nr}</td>
    <td>${v.quelle === 'geplant' ? 'geplante Muffe' : 'rechnerisch'}</td>
    <td class="zahl">${meter(v.abAnfang)}</td>
    <td class="zahl">${v.kabelAbAnfang ? meter(v.kabelAbAnfang) : '–'}</td>
    <td class="mono">${escapeHtml(toMGRS(v.lat, v.lng, 5))}</td>
    <td>${escapeHtml(v.name ? `${v.name} (${v.lage})` : v.lage)}</td>
  </tr>`).join('');
}

// ---------------------------------------------------------------- Richtfunk

/* Der „Einzelauftrag Richtfunkstrecke WLAN“ (Vordruck FmFü) als Blatt des
   Bauauftrags. Er behält die Ordnung des Papiers, weil damit gearbeitet wird:
   oben die beiden Aufbauplätze nebeneinander, unten die Parameter, die für
   die Strecke als Ganzes gelten.

   Zwei Sorten Zeilen: `paar` trägt in beiden Spalten einen eigenen Wert,
   `ganz` läuft über beide durch. Was die Planung selbst weiß – Koordinate,
   Distanz, Azimut – steht als gerechneter Wert da; alles andere kommt aus dem
   Formular der Seitenleiste. Leere Felder werden nicht unterschlagen, sondern
   bleiben als Strich stehen: am Aufbauplatz wird von Hand nachgetragen.

   Rahmen und Zeilen sind getrennt, weil das Formular fließen können muss. Ein
   Abschnitt, der nicht auf das Blatt passt, wird am Blattrand abgeschnitten,
   ohne dass es auffällt – im Querformat fehlten so „Stand / FdR“ und die
   Fußnote. Der enge Satz in `print.css` hält es heute auf einem Blatt, aber
   eine lange Anschrift oder ein langer Streckenname reißen es wieder auf.
   Auf dem Folgeblatt wiederholt sich der Spaltenkopf, aber nicht der
   Streckenname: dass die Spalten weiterhin die beiden Aufbauplätze sind, muss
   dort stehen, der Name steht schon im Blattkopf. */
function richtfunkRahmenHTML(p, s) {
  return fortsetzung => `<section class="bl-abschnitt bl-richtfunk">
    <h2>Einzelauftrag Richtfunkstrecke WLAN${fortsetzung ? ' (Fortsetzung)' : ''}</h2>
    <table class="tab-richtfunk">
      <thead>
        ${fortsetzung ? '' : `<tr class="rf-kopfzeile"><th>Richtfunkstrecke</th>
          <td colspan="2">${escapeHtml(s.name)}</td></tr>`}
        <tr class="rf-spaltenkopf"><th></th>
          <th scope="col">${escapeHtml(s.von || 'Aufbauplatz A')}</th>
          <th scope="col">${escapeHtml(s.nach || 'Aufbauplatz B')}</th></tr>
      </thead>
      <tbody></tbody>
    </table>
    <p class="tab-fussnote">Die Datenrate ist die Bruttorate der Funkschnittstelle bei
      höchstem Modulationsschema, nicht der Durchsatz über die Strecke. Abstrahlrichtung
      und Distanz gelten zwischen den eingetragenen Aufbauplätzen; die Neigung wird am
      Aufbauplatz auf den besten Empfangspegel eingedreht.</p>
  </section>`;
}

/* Das Geländeurteil steht nur auf dem Blatt, wenn es der Planer vorher geholt
   hat. Es hier nachzuladen wäre falsch: der Druck würde auf einen Netzabruf
   warten, und auf dem Auftrag stünde ein Urteil, das nie jemand gesehen hat.
   Fehlt es, bleibt die Zeile weg – ein leeres Feld „Gelände: –“ läse sich wie
   ein Befund. */
function gelaendeZeile(s, ganz) {
  const u = urteilLesen(s);
  if (!u) return '';
  return ganz('Gelände zwischen den Plätzen',
    `<span class="rf-urteil rf-${u.urteil}">${escapeHtml(u.satz)}</span>`,
    `Höhen aus dem Geländemodell, Schwelle ${u.schwelle} m`);
}

/* Die Prüfanweisung ist das Stück, das am Mast wirklich gebraucht wird: vier
   Handgriffe in der Reihenfolge, in der sie zu tun sind. Sie steht als fester
   Text da und nicht als Freifeld, weil sie für jede Funkstrecke dieselbe ist –
   wie NEIGUNG_STANDARD, das aus demselben Grund schon im leeren Auftrag steht.
   Der Wortlaut folgt der Arbeitsweise des THW: Standort nach UTMREF, weil über
   Funk MGRS durchgegeben wird, und Rückmeldung an die Führungsstelle mit
   Datum-Zeit-Gruppe. */
const PRUEFSCHRITTE = [
  ['Standort prüfen', 'Aufbauplatz nach UTMREF gegen die Koordinate dieses Auftrags ' +
    'prüfen. Weicht er ab, vor dem Aufbau Rücksprache – Peilung und Distanz gelten ' +
    'für die eingetragene Stelle.'],
  ['Richtung grob einstellen', 'Antenne nach der missweisenden Peilung (mw) mit der ' +
    'Bussole ausrichten. Eisen, Fahrzeug und Mast verstellen die Nadel: mit Abstand ' +
    'peilen, nicht am Mastfuß. Wird am gedruckten Kilometergitter angelegt, gilt die ' +
    'Gitterpeilung (gt).'],
  ['Auf die Strahlmitte eindrehen', 'Antennen wechselseitig nachführen und dabei den ' +
    'Empfangspegel beobachten, bis er sein Höchstmaß erreicht. Ein Nebenmaximum ' +
    'trägt die Strecke nicht: liegt der Pegel deutlich unter dem erwarteten, weiter ' +
    'suchen statt festsetzen.'],
  ['Betrieb prüfen und melden', 'Eine Stunde nach Inbetriebnahme Empfangspegel und ' +
    'Streckendämpfung gegenprüfen. Betriebsbereitschaft mit Datum-Zeit-Gruppe an die ' +
    'Führungsstelle melden.']
];

/* Der Geländeschnitt als eigener Abschnitt und nicht als Zeile im Vordruck:
   ein Bild in einer Formularzeile wäre entweder briefmarkengroß oder spränge
   die Spaltenbreite. Er steht gleich hinter dem Einzelauftrag, weil er dieselbe
   Frage beantwortet wie dessen Zeile „Gelände zwischen den Plätzen“ – dort der
   Satz, hier das Bild dazu.

   Gedruckt wird nur, was der Planer auch geholt hat. Hier nachzuladen wäre
   falsch: der Druck wartete auf einen Netzabruf, und auf dem Auftrag stünde
   ein Bild, das nie jemand gesehen hat. */
function profilAbschnittHTML(s, opt) {
  const u = urteilLesen(s);
  if (!u || !u.profil) return '';
  const svg = profilSVG(u.profil, u.mitten[0], u.mitten[1], u.mhz, {
    sw: opt.farbe === 'sw',
    engste: u.urteil === 'verdeckt' ? u.engste : null
  });
  if (!svg) return '';
  return `<section class="bl-abschnitt bl-profil">
    <h2>Geländeschnitt zwischen den Aufbauplätzen</h2>
    <div class="hp-rahmen">${svg}</div>
    ${profilLegendeHTML()}
    <p class="hp-vorbehalt">${escapeHtml(profilVorbehalt(u.profil, u.quellen))}</p>
    <p class="hp-urteil hp-${escapeHtml(u.urteil)}">${escapeHtml(u.satz)}</p>
  </section>`;
}

function pruefanweisungHTML() {
  return `<section class="bl-abschnitt bl-pruefanweisung">
    <h2>Prüfanweisung Aufbau und Inbetriebnahme</h2>
    <ol class="pa-liste">${PRUEFSCHRITTE.map(([t, w]) =>
      `<li><b>${escapeHtml(t)}</b> ${escapeHtml(w)}</li>`).join('')}</ol>
  </section>`;
}

function richtfunkZeilenHTML(p, s) {
  const v = s.richtfunk;
  const f = funkstrecke(s);
  const o = v.standorte;
  const wert = x => (x === '' || x === null || x === undefined) ? '–' : String(x);
  const koord = i => f ? toMGRS((i ? f.b : f.a).lat, (i ? f.b : f.a).lng, 5) : '–';
  const hoeheNN = i => o[i].hoehe === null || o[i].hoehe === '' ? '–' : meter(Number(o[i].hoehe));
  const antenne = i => o[i].antennenhoehe ? meter(Number(o[i].antennenhoehe)) : '–';
  const mimo = MIMO_ARTEN.map(m =>
    `<span class="rf-kasten${m.id === v.mimo ? ' an' : ''}">${escapeHtml(m.name)}</span>`).join('');

  const paar = (titel, unter, links, rechts) =>
    `<tr><th>${escapeHtml(titel)}${unter ? `<small>${escapeHtml(unter)}</small>` : ''}</th>
       <td>${links}</td><td>${rechts}</td></tr>`;
  const ganz = (titel, inhalt, unter = '') =>
    `<tr><th>${escapeHtml(titel)}${unter ? `<small>${escapeHtml(unter)}</small>` : ''}</th>
       <td colspan="2">${inhalt}</td></tr>`;

  /* Der Kontaktblock steht im Vordruck als Aufzählung unter „Einheit“ – das
     bleibt so, statt drei zusätzliche Zeilen aufzumachen: am Bauplatz wird er
     als ein Block gelesen. */
  const einheitZelle = i => {
    const zeilen = [
      ['Ansprechpartner', o[i].ansprechpartner],
      ['Erreichbarkeit', o[i].erreichbarkeit],
      ['Rufname', o[i].rufname]
    ];
    return `<b>${escapeHtml(o[i].einheit || '–')}</b>
      <ul class="rf-kontakt">${zeilen.map(([t, w]) =>
        `<li><i>${t}</i> ${escapeHtml(w || '–')}</li>`).join('')}</ul>`;
  };

  const adresse = i => o[i].platz
    ? escapeHtml(o[i].platz).replace(/\n/g, '<br>') : '–';

  return `${paar('Einheit', '', einheitZelle(0), einheitZelle(1))}
        ${ganz('Betriebsbereit bis', escapeHtml(wert(v.betriebsbereit)))}
        ${ganz('Betriebszeit', escapeHtml(wert(v.betriebszeit)))}
        ${paar('Aufbauplatz', 'Adresse', adresse(0), adresse(1))}
        ${paar('Koordinate', 'UTM REF', `<span class="mono">${escapeHtml(koord(0))}</span>`,
               `<span class="mono">${escapeHtml(koord(1))}</span>`)}
        ${paar('Höhe über NN', '', escapeHtml(hoeheNN(0)), escapeHtml(hoeheNN(1)))}
        ${ganz('Distanz', f ? escapeHtml(formatLaenge(f.distanz)) : '–', 'Luftlinie')}
        ${paar('Antennenhöhe', 'Masthöhe', escapeHtml(antenne(0)), escapeHtml(antenne(1)))}
        ${f ? ganz('Antennenhöhe mindestens',
               `${escapeHtml(meterText(f.mindesthoehe.hoehe))} <small>über ebenem, freiem Gelände –
                untere Schranke, keine Zusage</small>`) : ''}
        ${paar('Abstrahlrichtung', 'rechtweisend (rw)',
               f ? escapeHtml(azimutText(f.azimut[0], f.richtung[0])) : '–',
               f ? escapeHtml(azimutText(f.azimut[1], f.richtung[1])) : '–')}
        ${paar('Peilung am Platz', 'Bussole (mw) · Gitter (gt)',
               f ? escapeHtml(peilungText(f.peilungen[0])) : '–',
               f ? escapeHtml(peilungText(f.peilungen[1])) : '–')}
        ${f ? ganz('Nordbezug', `<small class="rf-nordbezug">${
               escapeHtml(nordbezugText(f.peilungen[0]))}</small>`) : ''}
        ${paar('Neigung', 'Elevation', escapeHtml(wert(o[0].neigung)), escapeHtml(wert(o[1].neigung)))}
        ${ganz('Typ Access Point', escapeHtml(wert(v.accesspoint)))}
        ${ganz('Typ Antenne', escapeHtml(wert(v.antenne)))}
        ${ganz('Polarisation', escapeHtml(polarisationById(v.polarisation).name))}
        ${ganz('MIMO', `<div class="rf-kaesten">${mimo}</div>`)}
        ${ganz('Frequenzband', escapeHtml(bandById(v.band).kurz))}
        ${ganz('Bandbreite', escapeHtml(`${v.bandbreite} MHz`))}
        ${ganz('Kanal Strecke', escapeHtml(wert(v.kanal)))}
        ${ganz('Datenrate', escapeHtml(datenrateText(v)))}
        ${ganz('Modulation', escapeHtml(modulationById(v.modulation).name))}
        ${gelaendeZeile(s, ganz)}
        <tr class="rf-frei"><th>Kommentar</th><td colspan="2">${
          v.kommentar ? escapeHtml(v.kommentar).replace(/\n/g, '<br>') : ''}</td></tr>
        <tr class="rf-fusszeile"><th>Stand / FdR</th><td colspan="2"><span class="mono">${
          escapeHtml(p.kopf.stand || '–')}</span> / ${escapeHtml(p.kopf.fdr || '–')}</td></tr>`;
}

// ---------------------------------------------------------------- Material

/* Ein Verteiler mitten auf der Strecke schließt das Kabel ab; dahinter beginnt
   eine neue Trommel, der Rest der alten bleibt aufgewickelt. Ohne die
   Aufstellung läse sich die Trommelzahl wie ein Rechenfehler – über den
   Gesamtbedarf geteilt geht sie nicht auf. */
function kabelabschnitteText(k) {
  return k.kabelabschnitte.map(a =>
    `${a.nr}. Punkt ${a.vonNr}–${a.bisNr}: ${meter(a.bedarf)} → ` +
    `${a.trommeln} ${a.trommeln === 1 ? 'Trommel' : 'Trommeln'}`).join('<br>');
}

function materialHTML(s, k) {
  const va = VERLEGEARTEN.find(v => v.id === s.verlegeart);
  const zeilen = k.kabel.funk ? [
    ['Leitungsart', k.kabel.name],
    ['<b>Funkstrecke (Luftlinie)</b>', `<b>${formatLaenge(k.trasse)}</b>`],
    ['Muffen / Verbindungsstellen', String(k.muffen)],
    ['Verteiler / Endverzweiger', String(s.punkte.filter(p => p.art === 'verteiler').length)],
    ['Querungen (alle Arten)', String(k.querungen)],
    ['Masten / Hochführungen', String(s.punkte.filter(p => p.art === 'mast').length)]
  ] : [
    ['Leitungsart', k.kabel.name],
    ['Verlegeart', va ? va.name : '–'],
    ['Trassenlänge (Summe Teilstrecken)', formatLaenge(k.trasse)],
    /* Der Zuschlag rechnet sich aus der Trasse, die Reserve nicht – sie stünde
       sonst als Prozentsatz da, den niemand nachrechnen kann. Deshalb zwei
       Zeilen: die Aufstellung muss sich von der Trassenlänge bis zum Bedarf
       durchaddieren lassen. */
    ['Bauzuschlag', `${k.zuschlag} %  (${meter(k.bedarf - k.reserve - k.trasse)})`],
    ...(k.reserve > 0 ? [['Kabelreserve (an den Reservepunkten)', meter(k.reserve)]] : []),
    ['<b>Kabelbedarf gesamt</b>', `<b>${formatLaenge(k.bedarf)}</b>`],
    ['Trommellänge', meter(k.trommellaenge)],
    ...(k.kabelabschnitte.length > 1
      ? [['Kabelabschnitte (an Verteilern getrennt)', kabelabschnitteText(k)]]
      : []),
    ['<b>Trommeln erforderlich</b>', `<b>${k.trommeln} Stück</b>` +
      (k.trommelnVonHand ? `  (von Hand gesetzt, gerechnet ${k.trommelnGerechnet} Stück)` : '')],
    ...(k.transportgewicht
      ? [['Transportgewicht (mit Trommeln)', `${gewichtText(k.transportgewicht)}  (${gewichtText(k.trommelgewicht)} je Trommel)`]]
      : []),
    ['Muffen / Verbindungsstellen', String(k.muffen)],
    ['Verteiler / Endverzweiger', String(s.punkte.filter(p => p.art === 'verteiler').length)],
    ['Querungen (alle Arten)', String(k.querungen)],
    ...(k.querungenGenehmigung
      ? [['davon nur mit Freigabe (Genehmigung oder Bauwerk)', String(k.querungenGenehmigung)]]
      : []),
    ...(k.ueberbauten ? [['davon Überbauten (Baustangen stellen)', String(k.ueberbauten)]] : []),
    ...(k.unterbauten ? [['davon Unterbauten (Graben / Durchlass)', String(k.unterbauten)]] : []),
    ['Längenverbindungen (geplant / rechnerisch)',
      `${k.laengenverbindungen.filter(v => v.quelle === 'geplant').length} / ` +
      `${k.laengenverbindungen.filter(v => v.quelle === 'rechnerisch').length}`],
    ['Auflagen mindestens', `${k.abbinden.auflagen} Stück`],
    ['Abbunde mindestens', `${k.abbinden.abbunde} Stück`],
    /* Weiter oben steht die geplante Kabelreserve dieser Strecke; hier steht,
       was die Vorschrift dafür verlangt. Beide Zeilen dürfen nicht gleich
       heißen – wer am Bauplatz „Kabelreserve“ sucht, muss auf einen Blick
       sehen, welche Zahl aus der Planung stammt und welche aus der Dv. */
    ['Geforderte Reserve an Anfang und Ende', 'je 20 bis 30 m (6.5.1)'],
    ...(k.reichweite ? [reichweiteZeile(k.reichweite)] : []),
    ['Masten / Hochführungen', String(s.punkte.filter(p => p.art === 'mast').length)],
    ['Richtwert Bauzeit', k.querungszeitStunden > 0
      ? `${stundenText(k.bauzeitStunden)}  (${stundenText(k.verlegezeitStunden)} Verlegen bei ${s.verlegeleistung} m/h + ${stundenText(k.querungszeitStunden)} Querungen)`
      : `${stundenText(k.bauzeitStunden)} bei ${s.verlegeleistung} m/h`]
  ];
  const a = k.strom;
  if (a) {
    zeilen.push(
      ['Netzform', a.netz.name],
      ['Angeschlossene Last', `${leistungText(a.leistung)} · ${stromText(a.strom)}` +
        (a.netz.gleich ? '' : ` (cos φ ${String(a.cosphi).replace('.', ',')})`)],
      a.querschnitt
        ? ['<b>Empfohlener Leiterquerschnitt</b>', `<b>${querschnittText(a.querschnitt)}</b>`]
        : ['<b>Leiterquerschnitt</b>', a.ueberStrom
            ? '<b>Last zu groß – aufteilen</b>'
            : `<b>über ${querschnittText(MAX_QUERSCHNITT)} – Leitung zu lang</b>`],
      ['Spannungsfall über die Leitung',
        `${a.querschnitt ? prozentText(a.spannungsfallProzent) : '–'} (zulässig ${grenzText(a.grenze)})`],
      ['Maßgebend für den Querschnitt', massgebendText(a)]
    );
  }
  return `<section class="bl-abschnitt bl-material">
    <h2>Materialbedarf und Ansatz</h2>
    <table class="tab-material"><tbody>${zeilen.map(([t, w]) =>
      `<tr><th>${t}</th><td>${w}</td></tr>`).join('')}</tbody></table>
    <div class="mat-frei">
      <span class="mf-titel">Zusätzliches Material / Werkzeug</span>
      <div class="mf-linien">${'<span></span>'.repeat(6)}</div>
    </div>
    <p class="tab-fussnote">Auflagen und Abbunde nach der Kabellänge: mindestens alle 50 m
      auflegen, längstens alle 150 m abbinden (KatS-Dv 861, 7.3).</p>
    ${a ? `<p class="tab-fussnote mat-fussnote">Querschnitt als Planungsrichtwert für Kupferleitung
      (drei belastete Adern, frei in Luft) über die Leitungslänge einschließlich Bauzuschlag
      und Kabelreserve.
      Aufgerollte Leitungsroller tragen deutlich weniger Strom. Die verbindliche Auslegung
      und die Prüfung der Anlage obliegen einer Elektrofachkraft.</p>` : ''}
  </section>`;
}

/* Die Reichweite ist ein Befund, keine Bestellmenge: die Spanne der Vorschrift
   steht neben der gebauten Länge, damit der Trupp beides vergleichen kann. */
function reichweiteZeile(r) {
  const km = m => (m / 1000).toLocaleString('de-DE');
  const befund = r.stufe === 'darueber' ? 'Kabellänge über der Reichweite'
    : (r.stufe === 'grenze' ? 'Kabellänge im oberen Bereich' : 'Kabellänge innerhalb der Reichweite');
  const text = `etwa ${km(r.min)}–${km(r.max)} km · ${befund}` +
    (r.gemischt ? ' (gemischter Bau, Tiefbau angesetzt)' : '') +
    ` (${fundstelleText(r)}; Hdb Kabelbau nennt für das Feldkabel etwa ` +
    `${km(REICHWEITE_OB.meter)} km im OB-Betrieb ohne Unterscheidung nach Bauart)`;
  return [`Sprechreichweite ${escapeHtml(r.bauart)}`,
    r.stufe === 'darueber' ? `<b class="mat-warnung">${text}</b>` : text];
}

// ---------------------------------------------------------------- Hinweise

/** Merksätze der Vorschrift, jeder mit seiner Fundstelle. Ohne Querung auf der
 *  Strecke entfallen die Sätze zum Überweg – sie hätten dort keinen Anlass. */
function regelnHTML(k) {
  const regeln = BAUREGELN.filter(r => k.querungen > 0 || !r.nurBeiQuerung);
  return `<section class="bl-abschnitt bl-regeln">
    <h2>Hinweise nach Vorschrift und Handbuch</h2>
    <ul class="rg-liste">${regeln.map(r =>
      `<li>${escapeHtml(r.text)}<span class="rg-fundstelle">${escapeHtml(fundstelleText(r))}</span></li>`
    ).join('')}</ul>
  </section>`;
}

// ---------------------------------------------------------------- Baunachweis

/* Das Blatt, auf dem gebaut wird, wenn kein Gerät mitgeht. Seine Felder sind
   die des Baumodus in derselben Reihenfolge – Punkt bestätigt oder abweichend,
   Baumeldungen mit Uhrzeit, Kabelverbrauch –, damit das Nachtragen am Abend
   eine Abschrift ist. Im Audit schrieb der Trupp ohne Vordruck auf die
   Rückseite, und beim Übertragen musste jemand freie Notizen den Feldern
   zuordnen; genau dort entstehen die Fehler. */
/* Der Baunachweis folgt der Reihenfolge des Bau-Reiters: wer baut, Punkte,
   Meldungen und Kabel, übriges Material, Abweichungen, Prüfung und Übergabe.
   Im Audit endete das Blatt nach dem Kabelverbrauch – Messwerte, Übergabe und
   die Meldung an den S 6 landeten wieder auf der Rückseite, und die
   Zuordnungsarbeit war genau dort zurück, wo sie am wichtigsten ist. */
/* Neben der Kopfzeile steht der Auftrag als QR-Code: gescannt öffnet er
   dieselbe Strecke im FMBauplaner, wo „Bau beginnen“ in den Baumodus führt.
   Papier und Link waren im Audit zwei getrennte Wege – wer das Blatt in der
   Hand hatte, musste auf den Link im Messenger warten. Der Platz ist fest
   reserviert, damit der Blattumbruch nicht davon abhängt, wann der Code
   fertig ist. Übertragen wird dabei nichts: der Link entsteht hier und steht
   nur auf dem Papier. */
/* „Baudatum“ und nicht „Datum“: im Blattkopf rechts daneben steht schon das
   Datum des Auftrags, und im Review trug der Trupp dort das Auftragsdatum ab. */
function baunachweisKopfHTML(trupp = null, opt = {}) {
  const leer = '<td class="ausfuellen"></td>';
  return `<section class="bl-abschnitt bl-baunachweis bl-nachweis-kopf">
    <div class="bl-nachweis-felder">
      <table class="tab-punkte tab-ausfuellen tab-nachweis-kopf">
        <thead><tr><th>Trupp</th><th>Truppführer</th><th>Baudatum</th><th>Bau begonnen (Uhrzeit)</th></tr></thead>
        <tbody><tr>${trupp ? `<td class="ausfuellen vorgedruckt">${escapeHtml(trupp)}</td>` : leer}${leer.repeat(3)}</tr></tbody>
      </table>
      ${baunachweisAbschnittHTML(opt)}
    </div>
    <figure class="bl-qr-rahmen">
      <div class="bl-qr" aria-hidden="true"></div>
      <figcaption>Scannen öffnet diesen Auftrag im FMBauplaner – dort „Bau beginnen“ und
        vor der Abfahrt „Karte mitnehmen“.</figcaption>
    </figure>
  </section>`;
}

/* Was der Baumodus am Bauabschnitt führt – von Punkt bis Punkt, Beginn und
   Ende –, steht auch hier: der Bogen kannte im Audit weder Abschnitt noch
   Bauende, und beim Nachtragen blieben genau die Felder leer, an denen das
   Einspielen mehrerer Trupps hängt.

   Dazu die Zeile für den Fall, für den es dieses Blatt überhaupt gibt: das
   Gerät fällt mitten im Bau aus. Ohne sie ist später nicht zu sagen, was vor
   dem Ausfall im Gerät steht und was ab da nur auf dem Papier – und beim
   Nachtragen wird beides doppelt oder gar nicht übernommen. */
function baunachweisAbschnittHTML(opt = {}) {
  const leer = '<td class="ausfuellen"></td>';
  /* Quer in einer Zeile: der Satzspiegel ist breit genug für fünf
     Schreibfelder, und die zweite Tabelle kostete dort die 17 mm, um die die
     Baumeldungen nicht mehr auf das erste Blatt passten. */
  if (opt.ausrichtung === 'quer') {
    return `<table class="tab-punkte tab-ausfuellen tab-nachweis-kopf tab-nachweis-ausfall">
      <thead><tr><th>Bauabschnitt von Punkt</th><th>bis Punkt</th><th>Bau beendet (Uhrzeit)</th>
        <th>Gerät ausgefallen um (Uhrzeit)</th><th>nach Punkt</th></tr></thead>
      <tbody><tr>${leer.repeat(5)}</tr></tbody>
    </table>
    <p class="tab-fussnote">Ab dem Ausfall gilt dieses Blatt; was davor aufgenommen wurde, steht
      im Gerät und wird nicht noch einmal nachgetragen.</p>`;
  }
  return `<table class="tab-punkte tab-ausfuellen tab-nachweis-kopf">
      <thead><tr><th>Bauabschnitt von Punkt</th><th>bis Punkt</th><th>Bau beendet (Uhrzeit)</th></tr></thead>
      <tbody><tr>${leer.repeat(3)}</tr></tbody>
    </table>
    <table class="tab-punkte tab-ausfuellen tab-nachweis-kopf tab-nachweis-ausfall">
      <thead><tr><th>Gerät ausgefallen um (Uhrzeit)</th><th>nach Punkt</th></tr></thead>
      <tbody><tr>${leer.repeat(2)}</tr></tbody>
    </table>
    <p class="tab-fussnote">Ab dem Ausfall gilt dieses Blatt; was davor aufgenommen wurde, steht
      im Gerät und wird nicht noch einmal nachgetragen.</p>`;
}

/* Der Blattkopf des Baunachweises. Bei mehreren Trupps steht der Name im
   Untertitel – auf jedem Blatt des Bogens, nicht nur auf dem ersten. */
function baunachweisBlattkopfHTML(p, s, trupp) {
  const strecke = (s.von || s.nach) ? `${s.von || '?'} → ${s.nach || '?'}` : '';
  return kopfHTML(p, {
    strecken: [s],
    titel: s.name,
    unter: [strecke, trupp].filter(Boolean).join(' · '),
    doktyp: 'Baunachweis Fernmeldebau',
    bogen: { kennung: `${s.id}:${trupp || ''}`, name: trupp || '' }
  });
}

/* Bis zu dieser Länge wird der Link zum Code. Darüber wird das Raster so
   fein, dass eine Telefonkamera auf 32 mm nicht mehr sicher liest –
   Version 21 bei Fehlerstufe L, gut 0,3 mm je Modul. */
const QR_HOECHSTENS = 900;

async function qrFuellen(ziel, sid) {
  if (!ziel) return;
  const quelle = streckeAlsProjekt(sid);
  if (!quelle || !kannPacken()) { ziel.closest('.bl-qr-rahmen').remove(); return; }
  try {
    const link = await alsLink(quelle);
    if (link.length > QR_HOECHSTENS) {
      ziel.closest('.bl-qr-rahmen').querySelector('figcaption').textContent =
        'Für einen QR-Code ist dieser Auftrag zu umfangreich – den Link an den Bautrupp verschicken.';
      ziel.remove();
      return;
    }
    const qr = qrcode(0, 'L');
    qr.addData(link);
    qr.make();
    const n = qr.getModuleCount();
    let pfad = '';
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) if (qr.isDark(y, x)) pfad += `M${x} ${y}h1v1h-1z`;
    }
    /* Als SVG mit eigener weißer Fläche und Ruhezone: ein Bild aus Kacheln
       oder ein Filter käme aus Firefox' Druck nicht heraus (`CLAUDE.md`). */
    ziel.innerHTML = `<svg viewBox="-4 -4 ${n + 8} ${n + 8}" shape-rendering="crispEdges"
      xmlns="http://www.w3.org/2000/svg"><rect x="-4" y="-4" width="${n + 8}" height="${n + 8}" fill="#fff"/>
      <path d="${pfad}" fill="#000"/></svg>`;
  } catch (e) {
    ziel.closest('.bl-qr-rahmen').remove();
  }
}

/* Der Katalog des Bau-Reiters steht vorgedruckt, in derselben Reihenfolge und
   Gruppierung, mit Einheit und leerem Mengenfeld. Im Audit waren es fünf freie
   Zeilen, und beim Nachtragen musste jemand „3 Haken, 1 Ring“ den 25
   Katalogzeilen zuordnen – mit der Frage, ob „Haken“ der für FKb oder für
   FFKb war. Eine Mengenspalte, nicht drei: die Spalten des Papierbogens für
   drei Baustrecken entfallen (BAUDOKU.md, Festlegungen) – dieser Bogen gehört
   zu genau einer Strecke.

   Die Kabelart dieser Strecke fehlt hier: sie steht mit Bedarf darüber unter
   „Kabelverbrauch“, und zweimal dasselbe Feld wird zweimal verschieden
   ausgefüllt. Die übrigen Kabelarten bleiben – ein Anschlusskabel am Ende einer
   Feldfernkabelstrecke ist Alltag.

   Mehrspaltig als Raster aus Tabellen, nicht als Spaltensatz: `columns`
   kommt aus dem Firefox-Druck nicht verlässlich heraus (siehe `.rg-liste`). Die
   Gruppen werden so auf die Spalten verteilt, dass sie gleich lang werden;
   eine Gruppe bricht nicht über die Spalte. Eine Fundstelle steht nicht dabei –
   der Katalog hat keine (siehe `vorschrift.js`). */
function baunachweisMaterialHTML(s, opt) {
  const eigenesKabel = kabelById(s.kabeltyp).id;
  const gruppen = MATERIALGRUPPEN
    .map(g => ({
      name: g.name,
      zeilen: MATERIALKATALOG.filter(m => m.gruppe === g.id && !m.mehrfach && m.kabel !== eigenesKabel)
        .map(m => `<tr><td>${escapeHtml(m.name)}</td><td class="ausfuellen"></td>` +
          `<td class="einheit">${escapeHtml(m.einheit)}</td></tr>`)
    }))
    .filter(g => g.zeilen.length);
  /* „Sonstiges“ wie im Reiter am Ende: frei, mit Bezeichnung. Drei Zeilen –
     wer mehr braucht, hat den Katalog nicht gelesen oder etwas zu melden. */
  gruppen.push({
    name: 'Sonstiges (Bezeichnung)',
    zeilen: Array.from({ length: 3 }, () =>
      '<tr><td class="ausfuellen"></td><td class="ausfuellen"></td><td class="einheit"></td></tr>')
  });
  /* Im Querformat vier Spalten: zweispaltig war der Katalog dort zu hoch, um
     mit den Baumeldungen auf ein Blatt zu passen, und der Bogen stand auf
     vier Blättern, zwei davon halb leer (gemessen: 165 mm Satzspiegel auf
     A4 quer). */
  const anzahl = opt.ausrichtung === 'quer' ? 4 : 2;
  const laenge = g => g.zeilen.length + 1;
  const ziel = gruppen.reduce((n, g) => n + laenge(g), 0) / anzahl;
  const spalten = [[]];
  let hoehe = 0;
  for (const g of gruppen) {
    /* Eine neue Spalte, sobald die Gruppe mehr als zur Hälfte über das Ziel
       hinausragte – so werden die Spalten gleich lang, ohne eine Gruppe zu
       teilen. */
    if (spalten.length < anzahl && hoehe && hoehe + laenge(g) / 2 > ziel * spalten.length) {
      spalten.push([]);
    }
    spalten[spalten.length - 1].push(g);
    hoehe += laenge(g);
  }
  const spalte = teil => `<table class="tab-punkte tab-ausfuellen tab-nachweis-katalog">
      <thead><tr><th>Material</th><th>Menge</th><th></th></tr></thead>
      <tbody>${teil.map(g => `<tr class="gruppenzeile"><td colspan="3">${escapeHtml(g.name)}</td></tr>` +
        g.zeilen.join('')).join('')}</tbody>
    </table>`;
  return `<section class="bl-abschnitt bl-baunachweis">
    <h2>Übriges Material</h2>
    <div class="bl-katalog" style="--spalten: ${spalten.length}">${spalten.map(spalte).join('')}</div>
    <p class="tab-fussnote">Nur ausfüllen, was verbaut wurde. Im Baumodus unter
      „Materialnachweis“ in derselben Reihenfolge übernehmen.</p>
  </section>`;
}

function baunachweisAbweichungHTML() {
  return `<section class="bl-abschnitt bl-baunachweis">
    <h2>Abweichungen vom Auftrag / Meldung an den S 6</h2>
    <div class="bl-freitext bl-freitext-hoch">
      <div class="bl-linien" aria-hidden="true">${'<i></i>'.repeat(12)}</div>
    </div>
  </section>`;
}

function baunachweisPruefungHTML(s) {
  /* Die Prüfart steht vorgedruckt: sie hängt an der Kabelart und nicht an der
     Vorliebe des Truppführers (3.5) – dieselbe Vorgabe, die der Baumodus
     vorschlägt. */
  const art = pruefartById(PRUEFART_JE_KABEL[s.kabeltyp] || 'messung');
  /* So viele Zeilen, wie das Kabel Stämme hat – FK 1×2 einen, FFK 2×2 zwei.
     Vier feste Zeilen verleiteten bei einem Stamm zu Nachfragen und Strichen.
     Wo die Bezeichnung nichts sagt, bleiben es vier. */
  const paare = /(\d+)×2/.exec(kabelById(s.kabeltyp).name);
  const staemme = paare ? Math.min(Number(paare[1]), 10) : 4;
  /* Zwei Kästchen, nicht eines: der Baumodus kennt bestanden, nicht bestanden
     und offen, und ein leeres einzelnes Kästchen hieß auf dem Papier beides –
     durchgefallen oder nicht geprüft. Leer lassen heißt jetzt „offen“. */
  const kasten = '<td class="ankreuzen"><span class="kasten" aria-hidden="true"></span></td>';
  /* Mit Datum: die Übernahmemessung liegt oft am Tag nach dem Bau, und die
     Prüfzeile im Gerät nimmt beides auf. */
  /* Gemessen wird in drei Größen, besprochen nur mit einem Satz – die Spalten
     sind dieselben wie die Felder im Gerät. Die Prüfart steht dann nur in der
     Fußnote: für eine eigene Spalte reicht A4 hoch nicht. */
  const messen = art.id !== 'sprechprobe';
  const leer = '<td class="ausfuellen"></td>';
  const zeile = n => `<tr><td>${n ? `Stamm ${n}` : ''}</td>${leer}
      ${messen ? leer.repeat(MESSGROESSEN.length) : leer}${kasten}${kasten}
      <td class="ausfuellen"></td><td class="ausfuellen"></td><td class="ausfuellen"></td></tr>`;
  return `<section class="bl-abschnitt bl-baunachweis">
    <h2>Prüfung und Übergabe</h2>
    <table class="tab-punkte tab-ausfuellen tab-nachweis-pruefung${messen ? ' mit-messung' : ''}">
      <thead><tr><th>Stamm</th><th>Punkt von–bis</th>${messen
        ? MESSGROESSEN.map(m => `<th>${m.name} <span class="masseinheit">${m.einheit}</span></th>`).join('')
        : '<th>Ergebnis</th>'}<th>bestanden</th>
        <th>nicht bestanden</th><th>Datum</th><th>Uhrzeit</th><th>Prüfer</th></tr></thead>
      <tbody>${Array.from({ length: staemme }, (_, i) => zeile(i + 1)).join('')}${zeile(0).repeat(2)}</tbody>
    </table>
    <table class="tab-punkte tab-ausfuellen tab-nachweis-kopf">
      <thead><tr><th>Übergeben an</th><th>Datum / Uhrzeit</th><th>Name, Unterschrift</th></tr></thead>
      <tbody><tr>${'<td class="ausfuellen"></td>'.repeat(3)}</tr></tbody>
    </table>
    <p class="tab-fussnote">${escapeHtml(art.name)} nach ${escapeHtml(fundstelleText(art))}. Ohne
      Kreuz gilt der Stamm als nicht geprüft. „Punkt von–bis“ bleibt leer, wenn die ganze Leitung
      geprüft ist; Teilstrecken in die freien Zeilen. Im Baumodus unter „Übergabe“ in derselben
      Reihenfolge übernehmen.</p>
  </section>`;
}

function baunachweisRahmenHTML(fortsetzung) {
  return `<section class="bl-abschnitt bl-baunachweis">
    <h2>Baunachweis zum Ausfüllen${fortsetzung ? ' (Fortsetzung)' : ''}</h2>
    <table class="tab-punkte tab-ausfuellen">
      <thead><tr>
        <th>Nr.</th><th>Art</th><th>MGRS geplant</th><th>wie geplant</th>
        <th>abweichend: MGRS oder Beschreibung</th><th>Datum</th><th>Uhrzeit</th>
      </tr></thead>
      <tbody></tbody>
    </table>
    <p class="tab-fussnote">Je Punkt ankreuzen oder die gebaute Lage eintragen; das Datum nur,
      wenn es nicht das Baudatum oben ist. Im Baumodus unter „Punkte“ → „Vom Baunachweis
      nachtragen“ den Tag wählen, dann je Punkt „✓ wie geplant“ oder „⌖ Koordinate“ und die
      Uhrzeit in der Zeile; zusätzliche Punkte (Mast, Muffe, Umgehung) in die freien Zeilen
      und dort „⌖ Punkt nach Koordinate“.</p>
  </section>`;
}

function baunachweisZeilenHTML(s) {
  const leer = '<td class="ausfuellen"></td>';
  const zeilen = s.punkte.map((pt, i) => `<tr>
      <td class="nr">${i + 1}</td>
      <td>${escapeHtml(punktartById(pt.art).name)}</td>
      <td class="mono">${escapeHtml(toMGRS(pt.lat, pt.lng, 5))}</td>
      <td class="ankreuzen"><span class="kasten" aria-hidden="true"></span></td>
      ${leer}${leer}${leer}
    </tr>`);
  /* Drei freie Zeilen für das, was der Plan nicht kennt. Mehr nicht: eine
     halbe Seite leerer Zeilen liest sich wie eine Aufforderung, sie zu füllen. */
  for (let i = 0; i < 3; i++) {
    zeilen.push(`<tr><td class="nr">+</td>${leer}${leer}<td></td>${leer}${leer}${leer}</tr>`);
  }
  return zeilen.join('');
}

function baunachweisMeldungenHTML(k, opt) {
  const regel = BAUREGELN.find(r => /^Baumeldung/.test(r.text));
  /* Quer sechs Zeilen statt acht – sonst passt der Materialkatalog nicht mehr
     mit auf das Blatt, und ein ganzes Blatt mehr kostet mehr Platz, als zwei
     Zeilen bringen. Sechs Meldungen sind drei Stunden Bau im
     Halbstundentakt. */
  const zeilen = opt.ausrichtung === 'quer' ? 6 : 8;
  const zeile = '<tr>' + '<td class="ausfuellen"></td>'.repeat(4) + '</tr>';
  return `<section class="bl-abschnitt bl-baunachweis">
    <h2>Baumeldungen und Kabelverbrauch</h2>
    <table class="tab-punkte tab-ausfuellen tab-nachweis-meldungen">
      <thead><tr><th>Datum</th><th>Uhrzeit</th><th>Stand (Kabellänge, Punkt)</th><th>gemeldet an</th></tr></thead>
      <tbody>${zeile.repeat(zeilen)}</tbody>
    </table>
    <table class="tab-punkte tab-ausfuellen">
      <thead><tr><th>Kabel</th><th>Bedarf laut Planung</th><th>verbraucht</th><th>Trommeln verbaut</th></tr></thead>
      <tbody><tr>
        <td>${escapeHtml(k.kabel.name)}</td>
        <td class="zahl">${escapeHtml(meter(k.bedarf))}</td>
        <td class="ausfuellen"></td><td class="ausfuellen"></td>
      </tr></tbody>
    </table>
    <p class="tab-fussnote">${regel ? `${escapeHtml(regel.text)} (${escapeHtml(fundstelleText(regel))}). ` : ''}Datum
      nur, wenn es nicht das Baudatum oben ist. Im Baumodus mit „Vom Baunachweis nachtragen“
      unter „Meldungen“ so übernehmen, wie es hier steht. „Trommeln verbaut“ hat im Gerät
      kein eigenes Feld: als freie Zeile unter „Material“ → „Sonstiges“ eintragen.</p>
  </section>`;
}

function bemerkungHTML(p, s) {
  const text = [s.bemerkung, p.kopf.bemerkung].filter(Boolean).join('\n');
  return `<section class="bl-abschnitt">
    <h2>Auftrag und Bemerkungen</h2>
    <div class="bl-freitext">
      <div class="bl-linien" aria-hidden="true">${'<i></i>'.repeat(40)}</div>
      <div class="bl-text">${text ? escapeHtml(text).replace(/\n/g, '<br>') : ''}</div>
    </div>
  </section>`;
}

function unterschriftHTML(p) {
  const felder = [
    'Auftrag erteilt (Führung)', 'Auftrag übernommen (Truppführer)',
    'Bau begonnen', 'Bau beendet, Leitung gemessen'
  ];
  // „Für die Richtigkeit“ zeichnet, wer die Ausfertigung verantwortet – der
  // Name steht im Kopf, die Unterschrift gehört unter die Bestätigungen.
  const fdr = (p.kopf.fdr || '').trim();
  return `<section class="bl-abschnitt bl-unterschrift">
    <h2>Bestätigungen</h2>
    <div class="us-gitter">${felder.map(f => `<div class="us-feld">
      <span class="us-titel">${f}</span>
      <div class="us-zeile"><span>Datum / Uhrzeit</span></div>
      <div class="us-zeile"><span>Name, Unterschrift</span></div>
    </div>`).join('')}</div>
    ${fdr ? `<div class="us-fdr">
      <span class="us-titel">F.d.R. ${escapeHtml(fdr)}</span>
      <div class="us-zeile"><span>Unterschrift</span></div>
    </div>` : ''}
  </section>`;
}

// Kartenhinweis fürs Papier: Verweise sind im Ausdruck nutzlos, also fallen die
// Marken weg. So lange ersetzen, bis nichts mehr wegfällt – ein einzelner
// Durchlauf kann aus ineinandergeschobenen Marken eine neue entstehen lassen –
// und das Ergebnis maskieren, damit Reste keine Marke mehr ergeben.
function ohneMarken(html) {
  let text = String(html ?? ''), vorher;
  do { vorher = text; text = text.replace(/<[^>]*>/g, ''); } while (text !== vorher);
  return escapeHtml(text);
}

/* Die Namensnennung der Kartengrundlage ist keine Zierde: die Datenlizenz
   Deutschland (dl-de/by-2-0) des BKG und die ODbL von OpenStreetMap verlangen
   sie. Sie steht deshalb als eigener Baustein da und rückt in die Karte, wenn
   die Fußzeile abgeschaltet wird – abschalten lässt sie sich nicht. */
function kartenquelle(p, opt) {
  const bk = basiskarteById(p.ansicht.basemap);
  const quelle = opt.farbe === 'sw' ? basiskarteById(grauVariante(p.ansicht.basemap)) : bk;
  /* Beim Länder-Luftbild richtet sich der Vermerk nach dem Ort der Planung:
     genannt werden die Landesvermessungen, deren Bilder auf den Blättern
     liegen können – jeder Punkt der Planung zählt, nicht nur die Kartenmitte. */
  const text = quelle.dop
    ? dopQuellenangabe([
        ...p.strecken.flatMap(s => s.punkte.map(x => [x.lat, x.lng])),
        ...p.zeichen.map(z => [z.lat, z.lng]),
        [p.ansicht.lat, p.ansicht.lng]
      ])
    : quelle.attribution;
  /* Die Missweisung steht nur dort, wo sie auch benutzt wird: der Bauauftrag
     einer Funkstrecke trägt eine Bussolenpeilung, die Lagekarte nicht. Ein
     Modell mit Gültigkeitszeitraum gehört zur Quellenangabe wie die Kachel –
     wer das Blatt in zwei Jahren wiederfindet, soll sehen, worauf es beruht. */
  const funk = (p.strecken || []).some(st => kabelById(st.kabeltyp).funk);
  /* Die Oberflächenquellen stehen nur auf Blättern, die auch ein Profil
     tragen – auf einem Kabelbauauftrag wären sie eine Quellenangabe für Daten,
     die dort nirgends benutzt werden. Eine Ausbreitungsfläche, die mit Bewuchs
     gerechnet ist, benutzt dieselbe Quelle und braucht sie deshalb ebenso. */
  const profil = (p.strecken || []).some(st => urteilLesen(st)) ||
    (p.relaisstellen || []).some(r => {
      const e = befundLesen(r);
      return e && e.mitBewuchs;
    });
  return `Kartengrundlage: ${ohneMarken(text)} · ${escapeHtml(HOEHEN_QUELLE)}` +
    (profil ? ` · ${escapeHtml(OBERFLAECHEN_QUELLE)}` : '') +
    (funk ? ` · ${escapeHtml(MISSWEISUNG_QUELLE)}` : '');
}

function fussHTML(p, opt) {
  return `<footer class="bl-fuss">
    <span>${escapeHtml(p.name)} · erstellt ${new Date().toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}
      mit FMBauplaner ${VERSION} (fmbauplaner.app)</span>
    <span class="bf-quelle">${kartenquelle(p, opt)}</span>
  </footer>`;
}

function nordpfeilSVG() {
  return `<svg viewBox="0 0 40 52" width="26" height="34" aria-hidden="true">
    <path d="M20 2 L30 40 L20 32 L10 40 Z" fill="#111" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M20 2 L20 32 L10 40 Z" fill="#fff"/>
    <text x="20" y="51" text-anchor="middle" font-size="13" font-weight="700" font-family="Arial, sans-serif" fill="#111">N</text>
  </svg>`;
}

// ---------------------------------------------------------------- Maßstab

function massstabSchreiben(blattEl, karte) {
  const el = blattEl.querySelector('.karten-massstab');
  if (!el || !karte) return;
  const mass = karte._fbpMass || { schaerfe: SCHAERFE, blatt: 1 };
  const mitte = karte.getCenter();
  // Meter je dargestelltem CSS-Pixel (Karte wird um 1/schaerfe verkleinert)
  const mProKartenPx = 156543.03392 * Math.cos(mitte.lat * Math.PI / 180) / Math.pow(2, karte.getZoom());
  const mProAnzeigePx = mProKartenPx * mass.schaerfe;
  const mProMm = mProAnzeigePx * MM_PX;
  const nenner = Math.round(mProMm * 1000);

  /* Balken auf eine runde Länge bringen. Er wächst mit dem Blatt, sonst stünde
     auf einer A0-Lagekarte ein fingerlanger Strich neben zentimeterhoher
     Schrift – aber gedeckelt, damit er nicht das halbe Blatt quert. */
  const zielMm = 40 * Math.min(3, mass.blatt);
  const rohMeter = mProMm * zielMm;
  const stufe = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000]
    .reduce((a, b) => Math.abs(b - rohMeter) < Math.abs(a - rohMeter) ? b : a, 10);
  const balkenMm = stufe / mProMm;

  el.querySelector('.ms-balken i').style.width = balkenMm.toFixed(2) + 'mm';
  el.querySelector('.ms-text').innerHTML =
    `<b>${stufe >= 1000 ? (stufe / 1000).toLocaleString('de-DE') + ' km' : stufe + ' m'}</b>` +
    `<span>Maßstab ca. 1 : ${rundNenner(nenner).toLocaleString('de-DE')}</span>`;
  /* Der Kasten hat jetzt seine Breite – die Schilder der Lagekarte weichen ihm
     erst von hier an richtig aus. */
  if (karte._fbpStrecken) karte._fbpStrecken.schilderNeu();
}

function rundNenner(n) {
  if (n < 1000) return Math.round(n / 50) * 50;
  if (n < 10000) return Math.round(n / 250) * 250;
  if (n < 100000) return Math.round(n / 1000) * 1000;
  return Math.round(n / 10000) * 10000;
}

// ---------------------------------------------------------------- Vorschau & Druck

function passeVorschauAn(wurzel, opt) {
  const buehne = wurzel.querySelector('.druck-buehne');
  const doku = wurzel.querySelector('.druck-doku');
  if (!buehne || !doku) return;
  const [bmm] = seitenmasse(opt);
  const breitePx = bmm * MM_PX;
  /* Das Polster der Bühne wird abgelesen und nicht angenommen: geschätzte
     16 px gegen tatsächliche 48 ließen das Blatt am Telefon rechts 8 px über
     den Rand stehen – abgeschnitten war ausgerechnet die Spalte, in der die
     Mengen stehen. */
  const polster = getComputedStyle(buehne);
  const rand = parseFloat(polster.paddingLeft) + parseFloat(polster.paddingRight);
  const passend = Math.min(1, (buehne.clientWidth - rand) / breitePx);
  /* In Originalgröße bleibt das Blatt bei 1 und die Bühne scrollt – nur so ist
     die Schrift auf einem kleinen Schirm zu lesen. */
  const skala = doku.classList.contains('gross') ? 1 : passend;
  doku.style.setProperty('--vorschau-skala', skala.toFixed(4));
  /* Ein Transform verkleinert nur das Bild, nicht den Platz, den das Dokument
     im Layout beansprucht. Bei A4 fällt der Überhang kaum auf; um ein auf ein
     Drittel verkleinertes A0-Blatt stünden zwei Bildschirmlängen Leerraum, durch
     die erst zu scrollen wäre, um das Blatt überhaupt zu finden. Die eingesparten
     Maße werden deshalb wieder abgezogen – seitlich je zur Hälfte, weil das Blatt
     von der Mitte aus verkleinert wird. */
  const uebrigB = doku.offsetWidth * (1 - skala);
  const uebrigH = doku.offsetHeight * (1 - skala);
  doku.style.margin = skala < 1 ? `0 ${-uebrigB / 2}px ${-uebrigH}px` : '';
  const lupe = wurzel.querySelector('.druck-lupe');
  if (lupe) {
    /* Die Pille ging ab Maßstab 0,62 vom Schirm – also genau in dem Band, in
       dem das Blatt schon unlesbar ist, aber noch nicht in Originalgröße
       steht: bei 768×1024 trug die Grundschrift dort 7,35 px, quer bei
       844×390 8,13 px, und die einzige Auskunft über die einzige Lesehilfe
       fehlte ausgerechnet da. 0,62 ist eine Maßstabs-, keine
       Lesbarkeitsgrenze.

       Gemessen wird deshalb die Schrift, die am Ende ankommt. Sie kommt aus
       dem Blatt selbst und nicht aus einer Zahl hier: der Bauauftrag setzt
       8,6 pt, auf A3 sind es 10 pt, und die Lagekarte rechnet über den
       Blattfaktor – eine eingetragene Zahl wäre für zwei von dreien falsch. */
    const blatt = doku.querySelector('.blatt');
    const grund = blatt ? parseFloat(getComputedStyle(blatt).fontSize) : 0;
    lupe.hidden = grund > 0 && grund * passend >= LESBAR_PX;
    lupe.textContent = doku.classList.contains('gross')
      ? 'Tippen: ganzes Blatt' : 'Tippen: Originalgröße';
  }
}

/* Der Druckdialog des Betriebssystems kennt die hier gewählten Einstellungen
   nicht – er muss sie noch einmal gesagt bekommen. Der Satz dafür steht neben
   dem Druckknopf und nicht in der Kurzanleitung, und er ändert sich mit. */
function druckHinweisText(opt) {
  const [bmm, hmm] = seitenmasse(opt);
  /* Beim freien Maß und bei den großen Formaten nennt der Hinweis die
     Millimeter: kein Druckdialog führt „A0 quer“ als Wahl, dort wird ein
     eigenes Papierformat mit genau diesen Kanten angelegt. */
  if (opt.format === 'frei') return `Im Druckdialog: eigenes Format ${bmm} × ${hmm} mm · Ränder „Keine“`;
  const name = (PAPIERE_LAGE.find(([w]) => w === opt.format) || [, 'A4'])[1];
  const lage = opt.ausrichtung === 'hoch' ? 'Hoch' : 'Quer';
  const masse = FORMATE[opt.format] && Math.max(bmm, hmm) > 420 ? ` (${bmm} × ${hmm} mm)` : '';
  return `Im Druckdialog: ${name} · ${lage}${masse} · Ränder „Keine“`;
}

// ------------------------------------------------------ Baudokumentation

/* Das vierte Erzeugnis. Die drei anderen zeigen den AUFTRAG – was gebaut
   werden soll. Dieses zeigt die AUSFÜHRUNG und ersetzt die Technische
   Fernmeldeskizze für den Kabelbau (Hdb Feldfernkabelbau, 1.3.2). Es verbleibt
   beim Trupp.

   Deshalb ist es ein eigenes Blatt und keine zusätzliche Linie auf dem
   Bauauftrag: dort hätte die gebaute Trasse weder einen Eintrag in der
   Zeichenerklärung noch ein eigenes Strichmuster für den Schwarz-Weiß-Druck,
   und der Trupp suchte auf dem Blatt, das ihm sagt, was er tun soll, plötzlich
   auch das, was er schon getan hat. */

function baudokublaetter(ziel, strecke, opt, mass, sw, karten, kartenbau) {
  const p = store.projekt;
  const k = baukennzahlen(strecke);

  const b1 = blatt(ziel, opt);
  b1.innerHTML =
    baudokuKopfHTML(p, strecke) +
    baudokuStammHTML(p, strecke, k) +
    kartenfeldHTML({ uebersicht: opt.uebersicht }) +
    baudokuLegendeHTML(strecke, sw, opt) +
    baudokuKennzahlenHTML(k, strecke) +
    fussHTML(p, opt);

  if (baudokuNachweiseNoetig(opt)) baudokuNachweise(ziel, p, strecke, k, opt);
  /* Erst jetzt, nachdem der Blattfluss alle Blätter angelegt hat: das Kennwort
     gehört an jedes von ihnen, nicht nur an das erste. Ein späteres Blatt der
     Baudokumentation soll sich nicht als Bauauftrag ausgeben – auf dem Stapel
     im Fahrzeug wird nach der Farbe der Kennzahlkante gegriffen. */
  ziel.querySelectorAll('.blatt').forEach(b => b.classList.add('bl-baudoku'));

  kartenbau.push(() => {
    const karte = baueBaudokuKarte(b1.querySelector('.karten-buehne'), strecke, opt, mass, sw, karten);
    /* Beide Trassen: das Kästchen darf auch die gebaute nicht verdecken – sie
       ist auf diesem Blatt die Hauptsache. */
    const beide = strecke.punkte.concat(istPunkte(strecke));
    setzeUebersichtsecke(b1.querySelector('.karten-rahmen'), karte, strecke, beide);
    const ukBuehne = b1.querySelector('.uk-buehne');
    const uk = ukBuehne ? baueUebersichtskarte(ukBuehne, strecke, mass, sw, karten, null, beide) : null;
    massstabSchreiben(b1, karte);
    return Promise.all([warteAufKacheln(karte, kachelfrist(mass)), uk ? warteAufKacheln(uk) : null])
      .then(([grund]) => { massstabSchreiben(b1, karte); kartengrundMelden(b1, grund); });
  });
}

function baudokuKopfHTML(p, s) {
  /* Dieselbe Kennung wie auf dem Auftrag und im Bau-Reiter – über diese eine
     Strecke. Im Audit trug die Baudokumentation eine andere, weil sie über
     alle Strecken der Planung gebildet war, und der Nachweis behauptete einen
     anderen Stand als den, nach dem gebaut wurde. */
  return kopfHTML(p, {
    strecken: [s],
    titel: s.name,
    unter: (s.von || s.nach) ? `${s.von || '?'} → ${s.nach || '?'}` : '',
    doktyp: 'Baudokumentation Fernmeldebau'
  });
}

/* Eine Zeit auf dem Blatt: mit Tag, sobald er nicht der des Blattkopfs ist.
   Die Baudokumentation druckte nur „23:50“, auch für einen Punkt vom Vortag –
   nach Mitternacht oder bei einem Bau über zwei Tage stimmte dann die
   Reihenfolge auf dem Papier nicht, obwohl sie im Gerät richtig stand. */
function zeitDruck(iso) {
  if (!iso) return '–';
  const d = new Date(iso);
  if (isNaN(d)) return uhrzeit(iso) || '–';
  const kopf = store.projekt.kopf.datum ? new Date(store.projekt.kopf.datum) : new Date();
  const gleich = !isNaN(kopf) && d.getFullYear() === kopf.getFullYear() &&
    d.getMonth() === kopf.getMonth() && d.getDate() === kopf.getDate();
  return gleich ? uhrzeit(iso)
    : `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })} ${uhrzeit(iso)}`;
}

/* Kopfangaben des Trupps. Trupp, Truppführer, Baubeginn und Bauende hängen am
   BAUABSCHNITT und nicht an der Strecke – baut nur einer, steht seine Angabe
   hier oben; bauen mehrere aufeinander zu, stehen hier alle Trupps und die
   äußeren Zeiten, die Aufstellung je Abschnitt folgt weiter unten. Im Audit
   stand in jedem der vier Felder „2 Abschnitte“, auch wo nichts dahinter war –
   eine Angabe, die keine ist.

   Fehlt am Abschnitt eine Angabe, wird zurückgegriffen, und zwar sichtbar:
   der Trupp auf „Wer baut?“, den Absender der letzten Meldung und den
   Auftrag, die Zeiten auf den frühesten und spätesten Eintrag vom Bauort.
   Eine abgeleitete Zeit trägt den Zusatz „(aus Aufnahmen)“ – sie ist die Zeit
   des ersten aufgenommenen Punktes und nicht der Beginn der Arbeit, und wer
   die Dokumentation prüft, muss das eine vom anderen trennen können. Ist die
   Strecke noch nicht gebaut, heißt der späteste Eintrag „letzter Eintrag“ und
   nicht Bauende.

   Ganz ohne Angabe bleibt das Feld bei einer Strecke ohne Abschnitt LEER und
   nicht „–“: ein leeres Feld auf einem Vordruck sagt „hier gehört etwas hin“,
   und der Truppführer trägt es am Bauplatz mit der Hand nach. Bei mehreren
   Abschnitten steht dagegen „–“ – dort sammelt das Feld nur, was die Tabelle
   darunter je Abschnitt führt. */
function baudokuStammHTML(p, s, k) {
  const abs = bauabschnitte(s);
  const eins = abs.length === 1 ? abs[0] : null;
  const leer = abs.length > 1 ? '–' : '\u00a0';
  const geraet = truppAmGeraet();
  const auftrag = (s.trupp || '').trim();
  /* Der Absender der letzten Meldung trägt den Truppführer im Text („1. FmTr
     · Lang“ oder „1. FmTr (Truppführer Lang)“). Im Review stand die ganze
     Zeile im Feld „Trupp“ und das Feld „Truppführer“ daneben leer. */
  const absender = absenderTeilen((s.bau && s.bau.gemeldetVon) || '');
  const rueckfall = geraet.trupp || absender.trupp || auftrag;

  const einmal = liste => [...new Set(liste.map(x => (x || '').trim()).filter(Boolean))];
  const trupp = abs.length > 1
    ? einmal(abs.map(a => a.trupp || a.name)).join(', ')
    : (eins && eins.trupp) || rueckfall;
  const fuehrer = abs.length > 1
    ? einmal(abs.map(a => a.fuehrer)).join(', ')
    : (eins && eins.fuehrer) || geraet.fuehrer ||
      (absender.trupp && (!geraet.trupp || geraet.trupp === absender.trupp) ? absender.fuehrer : '');

  /* Erklärte Zeiten gehen vor; nur wo keine steht, zählen die Einträge. Bei
     mehreren Abschnitten endet der Bau erst mit dem letzten – fehlt einem
     das Ende, steht keins da. */
  const zeiten = nachZeit(abs.map(a => a.beginn));
  const enden = nachZeit(abs.map(a => a.ende));
  const alleZu = abs.length > 0 && enden.length === abs.length;
  const eintraege = (eins && eintragszeiten(s, eins.id).length)
    ? eintragszeiten(s, eins.id) : eintragszeiten(s);
  const gebaut = ['gebaut', 'uebergeben'].includes(s.bau && s.bau.stand);
  /* Die Datum-Zeit-Gruppe „151946OKT26“ sagt dem Truppführer am Bauplatz nichts,
     solange sie nicht daneben im Klartext steht: das Blatt ist für den Trupp
     und die Prüfung, nicht für den Fernsprecher. */
  const dtgKlar = w => {
    const d = dtgOderStrich(w), t = new Date(w);
    return isNaN(t) ? d : `${d} (${t.toLocaleString('de-DE', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(', ', ' ')})`;
  };
  const beginn = zeiten.length ? dtgKlar(zeiten[0])
    : eintraege.length ? `${dtgKlar(eintraege[0])} (aus Aufnahmen)` : '';
  const ende = alleZu ? dtgKlar(enden[enden.length - 1])
    : abs.length > 1 && enden.length
      /* Nennt, wer fehlt: „1 von 2 beendet“ sagte nicht, auf wen gewartet wird. */
      ? `${enden.length} von ${abs.length} beendet – offen: ${
        abs.filter(a => !gueltigeZeit(a.ende)).map(a => a.trupp || a.name).join(', ')}`
    : eintraege.length ? `${dtgKlar(eintraege[eintraege.length - 1])}` +
        (gebaut ? ' (aus Aufnahmen)' : '') : '';
  /* Solange gebaut wird, ist die jüngste Aufnahme kein Bauende – das Feld
     heißt dann so, wie es ist. Im Review stand „Bauende 14:20 (letzter
     Eintrag)“ auf einem Blatt einer Strecke im Bau, und die Führungsstelle las
     die erste Hälfte. */
  const endeErklaert = alleZu || (abs.length > 1 && enden.length);
  const endeTitel = !endeErklaert && eintraege.length && !gebaut ? 'letzter Eintrag' : 'Bauende';

  return stammFelderHTML([
    ['Auftrag / Einsatz', p.kopf.einsatz],
    ['Einheit', p.kopf.einheit],
    ['Auftrags-Nr.', p.kopf.auftragNr],
    ['Trupp', trupp || leer],
    /* Bei mehreren Abschnitten und ohne eingetragenen Führer stand hier „–“, das
       sich wie „keiner“ las; die Tabelle darunter führt die Führer je Abschnitt. */
    ['Truppführer', fuehrer || (abs.length > 1 ? 'siehe Bauabschnitte' : leer)],
    ['Baubeginn', beginn || leer],
    [endeTitel, ende || leer],
    /* „Baustand“ und nicht „Stand“: im Kopf darüber steht schon der
       Planungsstand als Datum-Zeit-Gruppe, und zwei Angaben gleichen Namens auf
       einem Blatt sind eine zu viel. */
    ['Baustand', k.stand.name + (zurueckSatz(s) ? ` – ↩ ${zurueckSatz(s)}` : '')]
  ]);
}

/** Trupp und Truppführer aus dem Absender einer Meldung. Mehrere Trupps in
 *  einem Absender („1. FmTr, 3. FmTr“) bleiben beieinander – dort ist nicht zu
 *  sagen, wessen Führer gemeint ist. */
function absenderTeilen(text) {
  const t = String(text || '').trim();
  if (!t) return { trupp: '', fuehrer: '' };
  const klammer = /^(.*?)\s*\(\s*(?:Truppführer|Gruppenführer|Zugführer|Führer)?\s*(.+?)\s*\)\s*$/i.exec(t);
  if (klammer && !klammer[1].includes(',')) return { trupp: klammer[1], fuehrer: klammer[2] };
  const punkt = t.split(' · ');
  if (punkt.length === 2 && !punkt[0].includes(',')) return { trupp: punkt[0], fuehrer: punkt[1] };
  return { trupp: t, fuehrer: '' };
}

const gueltigeZeit = z => !!z && !Number.isNaN(Date.parse(z));
/* Nach dem Zeitpunkt und nicht nach der Zeichenkette: eine von Hand gesetzte
   Zeit kann eine andere Zone tragen als eine aufgenommene. */
const nachZeit = liste => liste.filter(gueltigeZeit).sort((a, b) => Date.parse(a) - Date.parse(b));

/** Die Zeitstempel der Einträge vom Bauort, aufsteigend – mit `abschnitt` nur
 *  die dieses Bauabschnitts. Punkte und Meldungen, denn beides entsteht beim
 *  Bauen; eine Prüfzeile entsteht danach. */
function eintragszeiten(s, abschnitt = null) {
  const passt = x => !abschnitt || x.abschnitt === abschnitt;
  return nachZeit([...istPunkte(s).filter(passt), ...baumeldungen(s).filter(passt)].map(x => x.zeit));
}

/* Datum-Zeit-Gruppe statt eines Datums: so steht es in der Fernmeldeskizze und
   so wird es am Fernsprecher durchgegeben. `dtg()` in `vorschrift.js` erzeugt
   sie; ein leeres Feld bleibt ein Strich und wird nicht zu „jetzt“. */
function dtgOderStrich(wert) {
  if (!wert) return '';
  const d = new Date(wert);
  return isNaN(d) ? String(wert) : dtg(d);
}

/* Die Zeichenerklärung des Blattes. Sie muss BEIDE Linien erklären – das ist
   der Grund, warum die gebaute Trasse ein eigenes Blatt bekommt und nicht auf
   dem Bauauftrag mitläuft. Im Schwarz-Weiß-Druck unterscheiden sie sich am
   Strichmuster und nicht an der Farbe: die gebaute ist durchgezogen, die
   geplante eine feine Punktreihe. */
function baudokuLegendeHTML(s, sw, opt) {
  const farbe = sw ? '#000' : s.farbe;
  const ist = istPunkte(s);
  const kz = baukennzahlen(s);
  const abweichung = kz.abweichungen.length;

  /* Erklärt wird, was auf DIESER Karte steht, und nichts sonst. Zwei Fallen
     liegen hier nahe: Punktarten aufzuzählen, die kein aufgenommener Punkt
     trägt, und eine Linie zu erklären, die es nicht gibt, weil noch nichts
     aufgenommen wurde. Eine Zeichenerklärung, die mehr verspricht als das
     Blatt hält, ist schlimmer als keine: am Bauort wird danach gesucht.

     Die Ist-Marke ist immer derselbe gefüllte Kreis; die Art steht als
     Buchstabe darin, an der Querung die Bauweise – dieselben Buchstaben wie
     an den geplanten Punkten. Aufgezählt werden nur die, die vorkommen. */
  const zeilen = [];
  if (ist.length) {
    zeilen.push(`<span class="lg-eintrag"><i class="lg-linie lg-ist" style="--farbe:${farbe}"></i>` +
      `gebaute Trasse</span>`);
    zeilen.push(`<span class="lg-eintrag"><i class="lg-punkt-ist" style="--farbe:${farbe}"></i>` +
      `aufgenommener Punkt</span>`);
    if (new Set(ist.map(pt => pt.abschnitt).filter(Boolean)).size > 1) {
      zeilen.push('<span class="lg-eintrag"><i class="ist-abschnitt">Trupp</i>' +
        'Kürzel an der gebauten Trasse: wer das Stück gebaut hat</span>');
    }
    if ((kz.treffpunkte || []).length) {
      zeilen.push(`<span class="lg-eintrag"><i class="lg-punkt-ist treffpunkt" style="--farbe:${farbe}"></i>` +
        'Treffpunkt: beide Trupps haben diesen Punkt bestätigt</span>');
    }
    const buchstaben = new Map();
    for (const pt of ist) {
      const k = istKurz(pt);
      if (k && !buchstaben.has(k)) buchstaben.set(k, punktartText(pt));
    }
    for (const [k, text] of buchstaben) {
      zeilen.push(`<span class="lg-eintrag"><i class="lg-punkt-ist mit-kurz" style="--farbe:${farbe}">` +
        `${escapeHtml(k)}</i>${escapeHtml(text)} (gebaut)</span>`);
    }
  }
  if (s.punkte.length) {
    zeilen.push(`<span class="lg-eintrag"><i class="lg-linie ` +
      `${ist.length ? 'lg-soll' : 'voll'}" style="--farbe:${farbe}"></i>geplante Trasse</span>`);
    const arten = [...new Set(s.punkte.map(pt => pt.art))]
      .filter(a => opt.zwischenpunkte !== false || a !== 'punkt');
    for (const a of arten) {
      const pa = punktartById(a);
      zeilen.push(`<span class="lg-eintrag"><i class="lg-punkt art-${a}" style="--farbe:${farbe}">` +
        `${pa.kurz === '·' ? '' : pa.kurz}</i>${pa.name} (geplant)</span>`);
    }
  }
  if (kz.bauluecken.length) {
    zeilen.push(`<span class="lg-eintrag"><i class="lg-linie lg-luecke" style="--farbe:${farbe}">` +
      `</i>Lücke – zwischen den gebauten Stücken nicht aufgenommen</span>`);
  }
  if (abweichung) {
    zeilen.push(`<span class="lg-eintrag"><i class="lg-linie lg-abw"></i>` +
      `Abweichung ab ${ABWEICHUNG_SCHWELLE} m</span>`);
  }
  /* Die Bildmarke trägt ein „B“ vor der Zahl: Nummern allein stehen auf
     diesem Blatt schon an den geplanten Punkten, und „7“ neben „7“ schickte
     den Trupp an die falsche Stelle. */
  if (opt.lichtbilder && bilderAnStrecke(store.projekt, s).length) {
    zeilen.push('<span class="lg-eintrag"><i class="lg-bildmarke">B1</i>' +
      'Lichtbild, Nummer im Bogen „Lichtbilder“</span>');
  }
  /* Die Nummern auf der Karte sind die des PLANS – die Ist-Marken tragen
     keine. Das stand hier eine Fassung lang falsch herum. */
  if (s.punkte.length && opt.punktnamen !== false) {
    zeilen.push('<span class="lg-eintrag lg-hinweis">Nummern = geplante Trassenpunkte</span>');
  }
  if (!ist.length) {
    zeilen.push('<span class="lg-eintrag lg-hinweis">Noch kein Punkt aufgenommen – ' +
      'die gebaute Trasse fehlt auf diesem Blatt.</span>');
  }
  return `<div class="bl-legende"><span class="lg-titel">Zeichenerklärung</span>` +
    zeilen.join('') + '</div>';
}

/** „1–3“ oder „1, 3, 5“ – zusammenhängende Nummern als Bereich */
function nummernBereich(nr) {
  const teile = [];
  for (let i = 0; i < nr.length; i++) {
    let j = i;
    while (j + 1 < nr.length && nr[j + 1] === nr[j] + 1) j++;
    teile.push(j - i >= 2 ? `${nr[i]}–${nr[j]}` : nr.slice(i, j + 1).join(', '));
    i = j;
  }
  return teile.join(', ');
}

function baudokuKennzahlenHTML(k, strecke) {
  /* Die geplante Länge kommt aus derselben Rechnung wie auf dem Bauauftrag und
     nicht aus der Baudokumentation: bei einer Funkstrecke zählt dort die
     Luftlinie zwischen den Aufbauplätzen und nicht die Summe der
     Teilstrecken – zwei Blätter derselben Strecke dürfen dafür nicht zwei
     verschiedene Zahlen nennen. */
  const geplant = strecke.punkte.length >= 2 ? kennzahlen(strecke).trasse : 0;
  const kacheln = [
    ['geplant', geplant ? formatLaenge(geplant) : '–', 'Trasse laut Auftrag'],
    /* Die Lücke zwischen zwei Bauabschnitten steht unter der gebauten Länge
       und nicht als eigene Kachel: die Kachelreihe ist auf das Querformat
       ausgemessen, und eine sechste bräche dort um. Gezählt ist sie in
       „gebaut“ nicht (`istVerlauf` in baudoku.js). */
    ['gebaut', k.laenge ? formatLaenge(k.laenge) : '–',
      k.lueckeLaenge ? `Lücke ${formatLaenge(k.lueckeLaenge)} offen` : 'Trasse nach Aufnahme'],
    /* Ohne Vorzeichen, wenn der Unterschied auf den Meter gerundet null ist:
       gleich lange Trassen stehen als „−0 m“ da, wenn der Rest hinter dem
       Komma negativ war. */
    ['Unterschied', (geplant && k.laenge)
      ? (formatLaenge(Math.abs(k.laenge - geplant)) === formatLaenge(0) ? ''
        : (k.laenge - geplant) > 0 ? '+' : '−') + formatLaenge(Math.abs(k.laenge - geplant))
      : '–', k.lueckeLaenge ? 'gebaut gegen geplant, mit Lücke' : 'gebaut gegen geplant'],
    ['Punkte', `${k.bestaetigt} von ${k.sollPunkte}`,
      k.zusaetzlich ? `${k.zusaetzlich} zusätzlich` : 'bestätigt'],
    ['Abweichungen', String(k.abweichungen.length),
      k.groessteAbweichung ? `größte ${formatLaenge(k.groessteAbweichung)}` : `ab ${ABWEICHUNG_SCHWELLE} m`]
  ];
  /* „Unterschied −374 m“ neben „Lücke 374 m offen“ las sich als Minderlänge,
     als hätte der Trupp kürzer gebaut. Die Zeile sagt, wo die Meter fehlen:
     nicht gebaut ist nicht aufgenommen, und das Stück liegt zwischen zwei
     Abschnitten. */
  /* Jede Lücke nennt ihre Punktnummern, die der Planung: am Bauort wird nach
     „Pkt. 4–6“ gesucht und nicht nach „zwischen zwei Punkten“. Ein Punkt ohne
     Planbezug hat keine Nummer – dann steht dort ein Fragezeichen. */
  const plannr = pt => {
    const i = pt && pt.sollPunkt ? strecke.punkte.findIndex(q => q.id === pt.sollPunkt) : -1;
    return i >= 0 ? i + 1 : '?';
  };
  const lueckenZeile = k.bauluecken.length
    ? `<p class="bl-luecke">${k.bauluecken.map(l => {
        const a = bauabschnittById(strecke, l.von.abschnitt), b = bauabschnittById(strecke, l.bis.abschnitt);
        const wo = a && b && a.id !== b.id
          ? `zwischen den Abschnitten ${escapeHtml(a.trupp || a.name)} und ${escapeHtml(b.trupp || b.name)}`
          : 'zwischen zwei aufgenommenen Punkten';
        return `<b>Lücke ${wo} (Pkt.&nbsp;${plannr(l.von)}–${plannr(l.bis)}):</b> ` +
          `${escapeHtml(formatLaenge(l.laenge))} nicht aufgenommen – kein Minderbau, sondern noch offen.`;
      }).join(' ')}</p>` : '';
  /* Wer welches Stück gebaut hat und wo sich die Trupps trafen: im
     Schwarz-Weiß-Druck war die gebaute Trasse zweier Trupps eine einzige Linie,
     und ein Treffpunkt stand nirgends auf dem Blatt – nur die Lücke hatte einen
     Satz. Die Kürzel an der Linie (`ist-abschnitt`) tragen denselben Namen. */
  const ist = istPunkte(strecke);
  const name = id => { const a = bauabschnittById(strecke, id); return a ? (a.trupp || a.name) : '?'; };
  const beteiligte = bauabschnitte(strecke).filter(a => ist.some(pt => pt.abschnitt === a.id));
  const von = beteiligte.length > 1
    ? `<b>Gebaut von:</b> ${beteiligte.map(a => {
        const nr = [...new Set(ist.filter(pt => pt.abschnitt === a.id).map(plannr)
          .filter(n => n !== '?'))].sort((x, y) => x - y);
        return `${escapeHtml(a.trupp || a.name)}${nr.length ? ` (Pkt.&nbsp;${nummernBereich(nr)})` : ''}`;
      }).join(', ')}. ` : '';
  /* Ein Satz statt zweier Angaben: „Treffpunkt Pkt. 4“ und im selben Absatz
     „Lücke Pkt. 2–4“ las sich wie zwei Orte. */
  const treff = (k.treffpunkte || []).length
    ? k.treffpunkte.map(t => `<b>Treffpunkt:</b> ` +
        `${t.abschnitte.map(a => escapeHtml(name(a))).join(' und ')} treffen sich bei Pkt.&nbsp;${t.nummer} (auf der Karte doppelt umrandet).`).join(' ') : '';
  const truppZeile = von || treff ? `<p class="bl-truppzeile">${von}${treff}</p>` : '';
  return `<div class="bl-kennzahlen">${kacheln.map(([t, w, u]) =>
    `<div class="kz"><span class="kz-titel">${escapeHtml(t)}</span>` +
    `<span class="kz-wert">${escapeHtml(w)}</span>` +
    `<span class="kz-unter">${escapeHtml(u)}</span></div>`).join('')}</div>${truppZeile}${lueckenZeile}`;
}

/* Die Karte des Blattes: die gebaute Trasse kräftig, die geplante daneben.
   Über `mitIst` – dieselbe Option, die auch die Arbeitskarte im Baumodus
   setzt. Andere Strecken bleiben draußen: das Blatt gilt EINER Trasse, und
   eine fremde Linie daneben ist auf einem Nachweis nichts als Verwechselung. */
function baueBaudokuKarte(buehne, strecke, opt, mass, sw, karten) {
  const p = store.projekt;
  const karte = neueDruckkarte(buehne, mass, { zoomSnap: 0.25 });
  setzeBasiskarte(karte, sw ? grauVariante(p.ansicht.basemap) : p.ansicht.basemap);

  const sl = new StreckenLayer(karte, {
    interaktiv: false, sw, strichFaktor: strichFaktor(mass), strichbreite: strichbreite(opt),
    hervorheben: strecke.id, nurStrecke: strecke.id,
    punktzeichen: opt.punktzeichen !== false,
    mitIst: true
  });
  sl.zeichne({
    ...p.optionen, gesamtlaenge: false, punktnummern: true,
    teillaengen: opt.teillaengen !== false,
    punktnamen: opt.punktnamen !== false,
    zwischenpunkte: opt.zwischenpunkte !== false
  });

  if (opt.zeichen) {
    const zl = new ZeichenLayer(karte, {
      interaktiv: false, sw, abschnittSchaltet: false,
      nurAbschnitt: strecke.abschnitt || undefined
    });
    zl.zeichne(zeichenOptionen(p, mass));
  }

  /* Der Ausschnitt umfasst BEIDE Trassen. Nur auf die geplante zu passen
     schnitte genau das ab, worum es auf diesem Blatt geht: die Stelle, an der
     der Trupp ausgewichen ist. */
  /* Die Bilder ziehen den Ausschnitt mit auf: sie liegen bis zu
     `BILD_KORRIDOR` neben der Trasse, und eine Nummer im Bogen, deren Marke
     knapp hinter dem Kartenrand liegt, lässt sich nicht mehr verorten. */
  const bilder = opt.lichtbilder ? bilderAnStrecke(p, strecke).map(e => e.bild) : [];
  bilder.forEach((b, i) => {
    L.marker([b.lat, b.lng], {
      interactive: false, keyboard: false,
      icon: L.divIcon({
        className: 'bd-bildmarke', html: `<span>B${i + 1}</span>`,
        iconSize: null
      })
    }).addTo(karte);
  });

  const ecken = strecke.punkte.concat(istPunkte(strecke), bilder).map(x => [x.lat, x.lng]);
  if (ecken.length) {
    const grenzen = L.latLngBounds(ecken);
    const rand = kartenrand(mass);
    if (grenzen.getNorthEast().equals(grenzen.getSouthWest())) {
      /* Ein einziger Punkt gibt keinen Ausschnitt her. Derselbe Zoom wie auf
         der Lagekarte für denselben Fall (`LAGE_EINZELPUNKT_ZOOM`): nah genug,
         dass die Umgebung des Punktes zu erkennen ist, weit genug, dass der
         Blattrand nicht leer bleibt. */
      karte.setView(grenzen.getCenter(), LAGE_EINZELPUNKT_ZOOM, { animate: false });
    } else {
      karte.fitBounds(grenzen, { padding: [rand, rand], animate: false });
    }
  } else {
    /* Weder geplant noch aufgenommen – möglich, solange etwas anderes am
       Bau-Block hängt (ein Bauabschnitt, eine Materialzeile). Der Blick bleibt
       dann auf der Planung; ohne diesen Zweig zeichnete Leaflet gar nichts,
       und der Druckknopf bliebe für immer auf „Karte wird geladen …“. */
    karte.setView([p.ansicht.lat, p.ansicht.lng], p.ansicht.zoom, { animate: false });
  }
  if (opt.zoomVersatz) karte.setZoom(karte.getZoom() + opt.zoomVersatz, { animate: false });
  karte.invalidateSize({ animate: false });
  if (opt.gitter) {
    new GitterLayer(karte, {
      interaktiv: false, sw, strichFaktor: strichFaktor(mass), strichbreite: strichbreite(opt)
    }).zeichne({ gitter: true });
  }
  karten.push(karte);
  return karte;
}

// ------------------------------------------- Nachweise der Baudokumentation

function baudokuNachweiseNoetig(opt) {
  return !!(opt.istpunkte || opt.materialbogen || opt.meldungen || opt.pruefung ||
    opt.abweichungen || opt.lichtbilder || opt.unterschrift);
}

function baudokuNachweise(ziel, p, strecke, k, opt) {
  const fluss = blattfluss(ziel, opt, baudokuKopfHTML(p, strecke), fussHTML(p, opt));

  /* Die Aufstellung je Abschnitt steht, wenn mehrere Trupps gebaut haben –
     oder wenn eine Angabe dazu nur hier stehen kann: von welchem bis zu
     welchem Punkt, und wann das Gerät ausfiel. Der Kopf hat dafür kein Feld,
     und die Angabe kam seit Schema 19 vom Bogen ins Gerät. */
  const abs = bauabschnitte(strecke);
  if (abs.length > 1 || abs.some(a => a.vonPunkt || a.bisPunkt || a.ausfallZeit || a.ausfallNach)) {
    fluss.setze(elementAus(bauabschnittHTML(strecke)));
  } else if (!abs.length && strecke.bau && (strecke.bau.ausfallZeit || strecke.bau.ausfallNach)) {
    fluss.setze(elementAus(geraeteausfallHTML(strecke)));
  }
  /* Jeder eingeschaltete Nachweis erscheint, auch wenn nichts darin steht –
     dann mit einem Satz, der das sagt. Ein Abschnitt, der wortlos verschwindet,
     liest sich auf einem Nachweis wie ein vergessener; ein nackter
     Tabellenkopf ohne Zeile liest sich wie ein Fehler. Beides stand hier eine
     Fassung lang nebeneinander. */
  if (opt.istpunkte) {
    tabelleFliessen(fluss, istpunkteRahmenHTML,
      istpunkteZeilenHTML(strecke) ||
      leerzeile(9, 'Kein Punkt aufgenommen.'));
  }
  if (opt.materialbogen) {
    tabelleFliessen(fluss, materialbogenRahmenHTML, materialbogenZeilenHTML(strecke));
  }
  if (opt.meldungen) {
    tabelleFliessen(fluss, meldungRahmenHTML,
      meldungZeilenHTML(strecke) ||
      leerzeile(3, 'Keine Baumeldung mitgeschrieben.'));
  }
  /* Die Prüfzeilen fließen wie jede andere Tabelle: eine Leitung mit vielen
     Stämmen brächte sonst mehr Zeilen mit, als auf ein Blatt passen, und
     `.bl-inhalt` schneidet ab, was überläuft – auf einem Nachweis der
     schlechteste denkbare Ausgang. Die Übergabe steht danach für sich: sie gilt
     der ganzen Leitung und wandert nicht mit den Stämmen von Blatt zu Blatt. */
  if (opt.pruefung) {
    tabelleFliessen(fluss, pruefungRahmenHTML, pruefungZeilenHTML(strecke));
    fluss.setze(elementAus(uebergabeHTML(k, strecke)));
    const entstoerung = entstoerungZeilenHTML(strecke);
    if (entstoerung) tabelleFliessen(fluss, entstoerungRahmenHTML, entstoerung);
  }
  if (opt.abweichungen) fluss.setze(elementAus(baudokuAbweichungHTML(strecke, k)));
  /* Die Bilder vor den Unterschriften: bestätigt wird der ganze Nachweis, und
     die Aufnahmen gehören zu dem, was bestätigt wird. */
  if (opt.lichtbilder) {
    tabelleFliessen(fluss, lichtbildRahmenHTML,
      lichtbildZeilenHTML(p, strecke, opt) ||
      leerzeile(1, 'Kein Lichtbild an dieser Trasse aufgenommen.'));
  }
  if (opt.unterschrift) fluss.setze(elementAus(baudokuUnterschriftHTML(p)));
}

/* Die Lichtbilder als Bogen: je Reihe zwei auf A4 hoch, drei auf A4 quer, auf
   A3 je eines mehr – kleiner wären sie auf dem Papier nicht mehr zu lesen,
   größer stünde eine Handvoll Aufnahmen auf drei Blättern. Sie fließen als Tabellenzeilen, damit
   sie denselben Blattumbruch samt „Fortsetzung“ bekommen wie jeder andere
   Nachweis.

   Jedes Bild steht in einem Rahmen mit festem Seitenverhältnis. Der Blattfluss
   misst beim Aufbau, und da sind die Bilddaten noch nicht da – ein Bild, das
   seine Höhe erst beim Eintreffen bekäme, schöbe danach die Zeilen über den
   Blattrand, und `.bl-inhalt` schnitte sie ab. Hochkant stehende Aufnahmen
   bekommen im Rahmen Rand statt eines eigenen Maßes. */
function lichtbildRahmenHTML(fortsetzung) {
  return `<section class="bl-abschnitt">
    <h2>Lichtbilder${fortsetzung ? ' (Fortsetzung)' : ''}</h2>
    <table class="tab-bilder"><tbody></tbody></table>
    <p class="tab-fussnote">Aufgeführt sind die Lichtbilder mit Aufnahmeort bis
      ${escapeHtml(meter(BILD_KORRIDOR))} neben der geplanten oder der gebauten Trasse. Die
      Nummer steht auch an der Marke auf dem Kartenblatt, der Ort bezieht sich auf den
      nächsten geplanten Punkt.</p>
  </section>`;
}

function lichtbildZeilenHTML(p, s, opt) {
  const bilder = bilderAnStrecke(p, s);
  const spalten = (opt.ausrichtung === 'quer' ? 3 : 2) + (opt.format === 'a3' ? 1 : 0);
  let html = '';
  for (let i = 0; i < bilder.length; i += spalten) {
    const reihe = bilder.slice(i, i + spalten)
      .map((eintrag, j) => lichtbildHTML(eintrag, i + j + 1)).join('');
    html += `<tr><td><div class="bd-bildreihe" style="--spalten:${spalten}">${reihe}</div></td></tr>`;
  }
  return html;
}

function lichtbildHTML({ bild: b, ort }, nr) {
  const zeit = b.aufgenommen ? zeitpunktText(b.aufgenommen) : '';
  const blick = b.richtung !== null && b.richtung !== undefined
    ? `Blick ${himmelsrichtung(b.richtung)} (${Math.round(b.richtung)}°)` : '';
  const zeilen = [
    [zeit, toMGRS(b.lat, b.lng, 5)].filter(Boolean).join(' · '),
    [ort, blick].filter(Boolean).join(' · '),
    b.bemerkung || ''
  ].filter(Boolean);
  return `<figure class="bd-bild">
    <div class="bd-bild-rahmen"><img data-bild="${escapeHtml(b.id)}" alt=""></div>
    <figcaption>
      <b><span class="bd-bild-nr">B${nr}</span> ${escapeHtml(b.name || 'Lichtbild')}</b>
      ${zeilen.map(z => `<span>${escapeHtml(z)}</span>`).join('')}
    </figcaption>
  </figure>`;
}

/* Datum und Uhrzeit zusammen: ein Bau zieht sich über Tage, und zwei Aufnahmen
   derselben Stelle unterscheidet oft erst der Tag. */
function zeitpunktText(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? ''
    : d.toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
}

/* Die Bilddaten liegen im Bildspeicher des Geräts und kommen erst nach dem
   Aufbau. Der Druckknopf wartet auf sie wie auf die Kacheln – ein Ausdruck,
   auf dem an der Stelle des Bildes ein leerer Rahmen steht, wäre als Nachweis
   wertlos und fiele erst am Bauplatz auf. */
function lichtbilderLaden(ziel) {
  const bilder = [...ziel.querySelectorAll('img[data-bild]')];
  return Promise.all(bilder.map(img => bildUrl(img.dataset.bild).then(url => {
    if (!url) return markiereFehlend(img);
    img.src = url;
    return img.decode().catch(() => markiereFehlend(img));
  }).catch(() => markiereFehlend(img))));
}

/* Fehlt ein Bild im Speicher – etwa nach dem Öffnen eines geteilten Links, der
   die Aufnahmen nicht trägt –, sagt der Rahmen das, statt leer zu bleiben. */
function markiereFehlend(img) {
  const rahmen = img.closest('.bd-bild-rahmen');
  if (rahmen) rahmen.innerHTML = '<span class="bd-bild-fehlt">Aufnahme nicht auf diesem Gerät</span>';
}

/* Wer welchen Teil gebaut hat. Steht nur da, wo mehrere Trupps an einer
   Strecke gebaut haben – bei einem einzigen stehen seine Angaben schon im
   Kopf, und eine Tabelle mit einer Zeile ist Papier ohne Aussage. */
function bauabschnittHTML(s) {
  const gebaut = ['gebaut', 'uebergeben'].includes(s.bau && s.bau.stand);
  /* Beginn und Ende wie im Kopf: erklärte Zeiten gehen vor, sonst die
     Aufnahmen dieses Abschnitts, gekennzeichnet. Vorher stand hier „–“, wo
     der Kopf darüber eine abgeleitete Zeit nannte, und das Blatt widersprach
     sich selbst. */
  const zeiten = a => {
    const e = eintragszeiten(s, a.id);
    const beginn = a.beginn ? dtgOderStrich(a.beginn)
      : e.length ? `${dtgOderStrich(e[0])} (aus Aufnahmen)` : '–';
    const ende = a.ende ? dtgOderStrich(a.ende)
      : e.length ? `${dtgOderStrich(e[e.length - 1])} (${gebaut ? 'aus Aufnahmen' : 'letzter Eintrag'})`
        : '–';
    return [beginn, ende];
  };
  const zeilen = bauabschnitte(s).map(a => {
    const [beginn, ende] = zeiten(a);
    return `<tr>
    <td>${escapeHtml(a.name)}</td>
    <td>${escapeHtml(a.trupp || '')}</td>
    <td>${escapeHtml(a.fuehrer || '')}</td>
    <td>${escapeHtml(vonBisText(s, a))}</td>
    <td class="mono bd-zeit">${escapeHtml(beginn)}</td>
    <td class="mono bd-zeit">${escapeHtml(ende)}</td>
    <td>${escapeHtml(ausfallText(s, a) || '–')}</td>
  </tr>`;
  }).join('');
  return `<section class="bl-abschnitt">
    <h2>Bauabschnitte</h2>
    <table class="tab-punkte tab-bauabschnitte">
      <thead><tr><th>Abschnitt</th><th>Trupp</th><th>Truppführer</th><th>Punkte</th>
        <th>Baubeginn</th><th>Bauende</th><th>Gerät ausgefallen</th></tr></thead>
      <tbody>${zeilen}</tbody>
    </table>
    <p class="tab-fussnote">Zeiten „(aus Aufnahmen)“ sind aus den Einträgen des Abschnitts
      abgeleitet, nicht vom Trupp erklärt.${[s.bau, ...bauabschnitte(s)].some(x => x && (x.ausfallZeit || x.ausfallNach))
        ? ' Nach einem Geräteausfall ist vom Baunachweis auf Papier nachgetragen.' : ''}</p>
  </section>`;
}

/* „Pkt. 1–4“ aus den Kennungen am Abschnitt; leer heißt nicht angegeben. */
function vonBisText(s, a) {
  const nr = pid => { const i = s.punkte.findIndex(pt => pt.id === pid); return i >= 0 ? i + 1 : null; };
  const von = nr(a.vonPunkt), bis = nr(a.bisPunkt);
  if (von || bis) return `Pkt. ${von || '?'}–${bis || '?'}`;
  /* Hat der Trupp „von … bis …“ nicht erklärt, steht dort, was er aufgenommen
     hat – statt eines Striches, der aussah wie „nichts gebaut“. */
  const eigene = istPunkte(s).filter(pt => pt.abschnitt === a.id);
  if (!eigene.length) return '–';
  const nummern = eigene.map(pt => s.punkte.findIndex(q => q.id === pt.sollPunkt) + 1).filter(n => n > 0);
  const zahl = `${eigene.length} aufgenommen`;
  return nummern.length
    ? `${zahl} (Pkt. ${Math.min(...nummern)}–${Math.max(...nummern)})` : zahl;
}

/* „14:20 nach Pkt. 3“ – der Geräteausfall am Abschnitt oder am Bau-Block */
function ausfallText(s, ziel) {
  const i = s.punkte.findIndex(pt => pt.id === ziel.ausfallNach);
  return [ziel.ausfallZeit ? zeitDruck(ziel.ausfallZeit) : '',
    i >= 0 ? `nach Pkt. ${i + 1}` : ''].filter(Boolean).join(' ');
}

/* Ohne Bauabschnitt hat der Geräteausfall keine Zeile in einer Tabelle – er
   steht als eigener Satz da, mit dem, was er für den Rest des Blattes heißt. */
function geraeteausfallHTML(s) {
  return `<section class="bl-abschnitt">
    <h2>Geräteausfall</h2>
    <p>Gerät ausgefallen ${escapeHtml(ausfallText(s, s.bau))}. Was danach gebaut wurde, ist vom
      Baunachweis auf Papier nachgetragen.</p>
  </section>`;
}

function istpunkteRahmenHTML(fortsetzung) {
  return `<section class="bl-abschnitt">
    <h2>Aufgenommene Punkte${fortsetzung ? ' (Fortsetzung)' : ''}</h2>
    <table class="tab-punkte tab-ist">
      <thead><tr>
        <th>Nr.</th><th>Art</th><th>Bezeichnung</th><th>MGRS</th>
        <th>Herkunft</th><th>Zeit</th><th>Abschnitt</th><th>geplant</th><th>Bemerkung</th>
      </tr></thead>
      <tbody></tbody>
    </table>
    <p class="tab-fussnote">Die Herkunft sagt, wie die Koordinate entstanden ist: bestätigt
      aus dem Plan, vom Gerät geortet (mit Genauigkeit), auf der Karte gesetzt oder vom
      Baunachweis abgeschrieben (Papier). „nachgetragen“ heißt: vom Papier übernommen, die
      Zeit stammt vom Blatt. Die Spalte „geplant“ nennt die Nummer des bestätigten
      Trassenpunktes und die Entfernung zu ihm.</p>
  </section>`;
}

function istpunkteZeilenHTML(s) {
  return istPunkte(s).map((pt, i) => {
    const soll = sollZuIst(s, pt);
    const nr = soll ? s.punkte.indexOf(soll) + 1 : 0;
    const weit = soll ? distanz(soll, pt) : null;
    const abschnitt = bauabschnittById(s, pt.abschnitt);
    return `<tr>
      <td class="nr">${i + 1}</td>
      <td>${escapeHtml(punktartText(pt))}</td>
      <td>${escapeHtml(pt.name || '')}</td>
      <td class="mono">${escapeHtml(toMGRS(pt.lat, pt.lng, 5))}</td>
      <td>${escapeHtml(quelleText(pt))}${nachtragHTML(pt)}</td>
      <td class="mono">${escapeHtml(zeitDruck(pt.zeit))}</td>
      <td>${escapeHtml(abschnitt ? abschnitt.name : '')}</td>
      <td class="zahl">${soll
        ? `Pkt. ${nr}${weit >= ABWEICHUNG_SCHWELLE
            ? ` <b>(${escapeHtml(formatLaenge(weit))})</b>` : ''}`
        : 'zusätzlich'}</td>
      <td>${escapeHtml(pt.bemerkung || '')}</td>
    </tr>`;
  }).join('');
}

function materialbogenRahmenHTML(fortsetzung) {
  return `<section class="bl-abschnitt">
    <h2>Materialnachweis${fortsetzung ? ' (Fortsetzung)' : ''}</h2>
    <table class="tab-punkte tab-bogen">
      <thead><tr><th>Gruppe</th><th>Artikel</th><th>verbraucht</th><th>Bedarf laut Planung</th>
        <th>Bemerkung</th></tr></thead>
      <tbody></tbody>
    </table>
    <p class="tab-fussnote">Aufgeführt ist nur, was eingetragen wurde. Ein Bedarf steht
      allein an der Kabelzeile – für alles Übrige rechnet die Planung keine Menge, und
      eine hergeleitete Zahl sähe hier wie eine Vorgabe aus.</p>
  </section>`;
}

function materialbogenZeilenHTML(s) {
  const summe = materialSumme(s);
  const soll = materialSoll(kennzahlen(s));
  const zeilen = [];
  /* Mit mehr als einem Abschnitt, der Material eingetragen hat, steht unter
     der Summe, wer wie viel verbraucht hat: die Summe allein ließ bei zwei
     Trupps nicht erkennen, wessen Trommel fehlt. Eine Zeile je Abschnitt unter
     dem Artikel und nicht eine Spalte je Abschnitt – die Tabelle ist auf A4
     hoch ausgemessen, und die Zahl der Trupps ist nicht begrenzt. */
  const mitMaterial = new Set(materialzeilen(s).filter(z => Number.isFinite(z.menge))
    .map(z => z.abschnitt || null));
  const aufteilen = mitMaterial.size > 1;
  const abschnittName = aid => {
    const a = aid ? bauabschnittById(s, aid) : null;
    return a ? (a.trupp || a.name) : 'ohne Abschnitt';
  };
  for (const gruppe of MATERIALGRUPPEN) {
    for (const eintrag of MATERIALKATALOG.filter(m => m.gruppe === gruppe.id)) {
      if (eintrag.mehrfach) continue;
      if (!summe.has(eintrag.id)) continue;
      zeilen.push([gruppe.name, eintrag.name,
        mengeMitEinheit(summe.get(eintrag.id), eintrag.einheit),
        (soll && soll.artikel === eintrag.id)
          ? mengeMitEinheit(Math.round(soll.menge), eintrag.einheit) : '–',
        bemerkungenZu(s, eintrag.id)]);
      if (!aufteilen) continue;
      for (const z of materialzeilen(s).filter(x => x.artikel === eintrag.id && Number.isFinite(x.menge))) {
        zeilen.push(['', `davon ${abschnittName(z.abschnitt || null)}`,
          mengeMitEinheit(z.menge, eintrag.einheit), '', z.bemerkung || '', true]);
      }
    }
  }
  /* Die freien Zeilen stehen am Ende und tragen ihre Bezeichnung in der
     Bemerkung – der Katalog kennt sie ja nicht. */
  for (const z of materialzeilen(s).filter(x => x.artikel === 'sonstiges')) {
    zeilen.push(['Sonstiges', z.bemerkung || '(ohne Bezeichnung)',
      Number.isFinite(z.menge) ? mengeMitEinheit(z.menge, '') : '–', '–', '']);
  }
  if (!zeilen.length) return leerzeile(5, 'Kein Material eingetragen.');
  return zeilen.map(([g, a, ist, sollText, bem, unter]) => `<tr${unter ? ' class="mat-unter"' : ''}>
    <td>${escapeHtml(g)}</td>
    <td${unter ? ' class="mat-einzug"' : ''}>${escapeHtml(a)}</td>
    <td class="zahl">${unter ? escapeHtml(ist) : `<b>${escapeHtml(ist)}</b>`}</td>
    <td class="zahl">${escapeHtml(sollText)}</td>
    <td>${escapeHtml(bem)}</td>
  </tr>`).join('');
}

const mengeMitEinheit = (zahl, einheit) => {
  const n = Number(zahl).toLocaleString('de-DE', { maximumFractionDigits: 1 });
  return einheit ? `${n} ${einheit}` : n;
};

const bemerkungenZu = (s, artikel) => materialzeilen(s)
  .filter(z => z.artikel === artikel && z.bemerkung).map(z => z.bemerkung).join('; ');

function meldungRahmenHTML(fortsetzung) {
  return `<section class="bl-abschnitt">
    <h2>Baumeldungen${fortsetzung ? ' (Fortsetzung)' : ''}</h2>
    <table class="tab-punkte tab-meldung">
      <thead><tr><th>Zeit</th><th>Abschnitt</th><th>Meldung</th></tr></thead>
      <tbody></tbody>
    </table>
    <p class="tab-fussnote">Nach jeder Kabellänge oder nach befohlener Zeit ist eine
      Baumeldung an die Anfangsstelle durchzugeben (Hdb Feldfernkabelbau, 3.5).</p>
  </section>`;
}

function meldungZeilenHTML(s) {
  return meldungenNachZeit(s).map(m => {
    const a = bauabschnittById(s, m.abschnitt);
    return `<tr>
      <td class="mono">${escapeHtml(zeitDruck(m.zeit))}</td>
      <td>${escapeHtml(a ? a.name : '')}</td>
      <td>${escapeHtml(m.text || '')}${nachtragHTML(m)}</td>
    </tr>`;
  }).join('');
}

/* Der Vermerk der Abschrift: am Eintrag, nicht in einer eigenen Spalte – die
   Tabellen sind auf A4 hoch ausgemessen, und eine Spalte, die fast immer leer
   ist, nähme der Bemerkung den Platz. */
function nachtragHTML(eintrag) {
  if (!eintrag || !eintrag.nachgetragen) return '';
  const d = new Date(eintrag.nachgetragen);
  const wann = Number.isNaN(d.getTime()) ? ''
    : ' ' + d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  /* Ohne Uhrzeit steht in der Zeile sonst gar kein Tag – nur der Tag der
     Abschrift, und der ist nicht der Bautag. */
  const [, m, tg] = String(eintrag.nachtragTag || '').split('-');
  const bautag = !eintrag.zeit && m && tg ? ` · Bautag ${tg}.${m}.` : '';
  return `<span class="bd-nachtrag">nachgetragen${escapeHtml(wann + bautag)}</span>`;
}

/* Messungen und Sprechproben je Leitungsstamm, darunter die Übergabe. Ohne
   diesen Teil ist die Baudokumentation eine Notiz und kein Nachweis: nach 3.5
   ist die Übergabe erst beendet, wenn die befohlenen Übernahmemessungen
   abgeschlossen sind. Steht noch nichts da, bleibt der Vordruck stehen – am
   Bauplatz wird er mit der Hand ausgefüllt. */
function pruefungRahmenHTML(fortsetzung) {
  return `<section class="bl-abschnitt">
    <h2>Prüfung${fortsetzung ? ' (Fortsetzung)' : ''}</h2>
    <table class="tab-punkte tab-pruef">
      <thead><tr><th>Stamm</th><th>Art</th><th>Messwert / Bemerkung</th>
        <th>Ergebnis</th><th>Zeit</th><th>Prüfer</th></tr></thead>
      <tbody></tbody>
    </table>
    <p class="tab-fussnote">Auf allen Leitungsstämmen des Feldfernkabels sind Messungen
      vorzunehmen, bei Verbindungs- und Anschlusskabel alle Stämme durch Sprechproben zu
      prüfen (Hdb Feldfernkabelbau, 3.5).</p>
  </section>`;
}

/* Steht noch nichts da, bleibt der Vordruck stehen: vier leere Zeilen, die am
   Bauplatz mit der Hand gefüllt werden. Das ist der Unterschied zwischen einem
   Nachweis und einer Auskunft – dieses Blatt geht mit hinaus. */
function pruefungZeilenHTML(s) {
  const zeilen = pruefzeilen(s).filter(zaehltZurUebergabe);
  if (!zeilen.length) {
    const leer = '<tr class="pz-vordruck">' + '<td>&nbsp;</td>'.repeat(6) + '</tr>';
    return leer.repeat(4);
  }
  return zeilen.map(z => pruefzeileHTML(s, z)).join('');
}

function pruefzeileHTML(s, z, dazu = '') {
  const teil = teilstreckeText(s, z);
  return `<tr>
    <td>${escapeHtml(z.stamm || '')}${teil ? `<br>${escapeHtml(teil)}` : ''}</td>
    <td>${escapeHtml(pruefartById(z.art).name)}</td>
    <td>${escapeHtml(messwertText(z))}${dazu}</td>
    <td>${z.bestanden === true ? 'bestanden'
         : z.bestanden === false ? '<b>nicht bestanden</b>' : 'offen'}</td>
    <td class="mono">${escapeHtml(z.entstoerung ? dtgOderStrich(z.zeit) : zeitDruck(z.zeit))}${nachtragHTML(z)}</td>
    <td>${escapeHtml(z.pruefer || '')}</td>
  </tr>`;
}

/* Die Nachmessungen bei der Entstörung, jede mit dem Wert der Übergabe in
   derselben Zelle: verglichen wird am Mast und nicht über zwei Blätter. Die
   Zeit steht mit Datum, denn gestört ist die Leitung selten am Bautag. */
function entstoerungRahmenHTML(fortsetzung) {
  return `<section class="bl-abschnitt">
    <h2>Entstörung${fortsetzung ? ' (Fortsetzung)' : ''}</h2>
    <table class="tab-punkte tab-pruef">
      <thead><tr><th>Stamm</th><th>Art</th><th>Messwert / Bemerkung</th>
        <th>Ergebnis</th><th>Zeit</th><th>Prüfer</th></tr></thead>
      <tbody></tbody>
    </table>
  </section>`;
}

const entstoerungZeilenHTML = s => pruefzeilen(s).filter(z => z.entstoerung).map(z => {
  const u = uebergabewertZu(s, z), wert = u && messwertText(u);
  return pruefzeileHTML(s, z, wert
    ? `<span class="bd-nachtrag">bei Übergabe: ${escapeHtml(wert)}</span>` : '');
}).join('');

/* Die Übergabe. Sie steht unter den Prüfzeilen und nicht in ihnen: nach 3.5
   ist sie erst beendet, wenn die befohlenen Übernahmemessungen abgeschlossen
   sind – sie gilt der Leitung und nicht einem einzelnen Stamm. */
/** „Übergabe zurückgenommen 20:00 (Stamm 1)“ – oder leer, wenn keine Meldung
 *  die Übergabe aufgehoben hat oder die Strecke wieder übergeben ist. */
function zurueckSatz(s) {
  const z = (bauzeile(s) || {}).zurueck;
  return z ? `Übergabe zurückgenommen ${uhrzeit(z.zeit)}` +
    `${z.staemme.length ? ` (${z.staemme.join(', ')})` : ''}` : '';
}

function uebergabeHTML(k, s) {
  const u = k.uebergabe;
  /* Die aufgehobene Übergabe gehört zur Strecke und steht im Blatt, das ihre
     Übergabe dokumentiert: im Review zeigte die Baudokumentation einer
     zurückgefallenen Strecke ein leeres Übergabefeld, als wäre nie etwas
     gewesen. */
  const zurueck = zurueckSatz(s);
  return `<section class="bl-abschnitt">
    <h2>Übergabe</h2>
    <div class="bl-stamm bd-uebergabe">
      <div class="st-feld"><span class="st-titel">Übergeben an</span>
        <span class="st-wert">${escapeHtml(u.an || '\u00a0')}</span></div>
      <div class="st-feld"><span class="st-titel">Zeitpunkt</span>
        <span class="st-wert">${escapeHtml(dtgOderStrich(u.zeit) || '\u00a0')}</span></div>
      <div class="st-feld"><span class="st-titel">Übergeben durch</span>
        <span class="st-wert">${escapeHtml(u.durch || '\u00a0')}</span></div>
    </div>
    ${zurueck ? `<p class="tab-fussnote"><b>↩ ${escapeHtml(zurueck)}:</b> die Strecke gilt
      wieder als gebaut, nicht als übergeben.</p>` : ''}
    <p class="tab-fussnote">Übergeben ist die Leitung erst, wenn die befohlenen
      Übernahmemessungen abgeschlossen sind (Hdb Feldfernkabelbau, 3.5).</p>
  </section>`;
}

/** Eine Tabellenzeile, die über alle Spalten sagt, dass nichts einzutragen war */
const leerzeile = (spalten, text) =>
  `<tr><td colspan="${spalten}" class="tab-leer">${escapeHtml(text)}</td></tr>`;

/* Die Abweichungen im Klartext – der eigentliche Ertrag des Blattes. Der
   Truppführer muss zwingende Abweichungen vom Auftrag melden (1.3.2), und der
   Planer braucht sie, wenn er den nächsten Auftrag auf dieselbe Trasse legt.
   Die Liste nennt sie mit Punktnummer und Entfernung, das Feld darunter trägt
   den Satz dazu – getippt oder mit der Hand. */
function baudokuAbweichungHTML(s, k) {
  const text = (s.bau && s.bau.abweichung) || '';
  const liste = k.abweichungen.map(a => {
    const nr = s.punkte.indexOf(a.soll) + 1;
    return `<li>Punkt ${nr}: <b>${escapeHtml(formatLaenge(a.meter))}</b> vom geplanten Ort</li>`;
  }).join('') + k.abseits.filter(a => !a.soll).map(a =>
    `<li>Zusätzlicher Punkt (${escapeHtml(punktartText(a.ist))}): ` +
    `<b>${escapeHtml(formatLaenge(a.meter))}</b> neben der Trasse</li>`).join('');
  /* Der Satz „kein Punkt weicht ab“ steht nur, wenn er stimmt: vorher stand er
     auch neben einer gebauten Trasse, die um das Fünfzigfache zu lang war,
     weil zusätzliche Punkte nicht geprüft wurden. */
  return `<section class="bl-abschnitt">
    <h2>Abweichungen vom Auftrag</h2>
    ${liste ? `<ul class="bau-abwliste">${liste}</ul>`
      : k.laengeFraglich
        ? `<p class="tab-fussnote">Die gebaute Trasse ist weit länger als die geplante –
           Aufnahme prüfen.</p>`
        : `<p class="tab-fussnote">Kein aufgenommener Punkt liegt mehr als
           ${ABWEICHUNG_SCHWELLE} m vom geplanten entfernt.</p>`}
    <div class="bl-freitext bl-freitext-hoch">
      <div class="bl-linien" aria-hidden="true">${'<i></i>'.repeat(12)}</div>
      <div class="bl-text">${text ? escapeHtml(text).replace(/\n/g, '<br>') : ''}</div>
    </div>
  </section>`;
}

function baudokuUnterschriftHTML(p) {
  const felder = [
    'Bau beendet (Truppführer)', 'Leitung geprüft (Prüfer)',
    'Übernommen (empfangende Einheit)'
  ];
  const fdr = (p.kopf.fdr || '').trim();
  return `<section class="bl-abschnitt bl-unterschrift">
    <h2>Bestätigungen</h2>
    <div class="us-gitter bd-unterschrift">${felder.map(f => `<div class="us-feld">
      <span class="us-titel">${f}</span>
      <div class="us-zeile"><span>Datum / Uhrzeit</span></div>
      <div class="us-zeile"><span>Name, Unterschrift</span></div>
    </div>`).join('')}</div>
    ${fdr ? `<div class="us-fdr">
      <span class="us-titel">F.d.R. ${escapeHtml(fdr)}</span>
      <div class="us-zeile"><span>Unterschrift</span></div>
    </div>` : ''}
  </section>`;
}

function drucken(auftrag, opt) {
  const [bmm, hmm] = seitenmasse(opt);
  let stil = document.getElementById('druck-seitenformat');
  if (!stil) {
    stil = document.createElement('style');
    stil.id = 'druck-seitenformat';
    document.head.appendChild(stil);
  }
  stil.textContent = `@page { size: ${bmm}mm ${hmm}mm; margin: 0; }`;

  const alterTitel = document.title;
  const p = store.projekt;
  /* Der Abschnitt gehört in den Dateinamen: dieselbe Planung einmal je
     Einsatzabschnitt gedruckt ergäbe sonst viermal denselben Vorschlag und im
     Ordner vier Dateien, die niemand unterscheidet. Zeigt das Blatt nur diesen
     einen Abschnitt, ist er schon der Titel und steht nicht zweimal da. */
  const blattauftrag = lagekarteBlatt(auftrag, opt);
  const eingemittet = gewaehlterAbschnitt(auftrag, opt);
  const mitte = eingemittet && blattauftrag.abschnitt !== eingemittet ? eingemittet : null;
  document.title = [erzeugnis(auftrag),
    p.kopf.auftragNr, auftragTitel(blattauftrag), mitte ? mitte.name : '', p.kopf.datum]
    .filter(Boolean).join('_')
    .replace(/[^\wäöüÄÖÜß.\-_]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');

  const zurueck = () => {
    document.title = alterTitel;
    window.removeEventListener('afterprint', zurueck);
  };
  window.addEventListener('afterprint', zurueck);
  setTimeout(() => { window.print(); setTimeout(zurueck, 1500); }, 60);
}

// ---------------------------------------------------------------- Hilfen

function datumDE(iso) {
  if (!iso) return '–';
  const d = new Date(iso + 'T00:00:00');
  return isNaN(d) ? escapeHtml(iso) : d.toLocaleDateString('de-DE');
}

function stundenText(h) {
  if (!isFinite(h) || h <= 0) return '–';
  const std = Math.floor(h);
  const min = Math.round((h - std) * 60);
  if (std === 0) return `${min} min`;
  return `${std} h${min ? ' ' + String(min).padStart(2, '0') + ' min' : ''}`;
}
