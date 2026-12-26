// strecken.js – Darstellung, Zeichnen und Bearbeiten der Bau-Strecken

import { distanz, kumuliert, formatLaenge, meter, punktBeiLaenge, standortText } from './geo.js';
import { store, neuerPunkt, punktartById, kabelById, streckeSichtbar, bauBegonnen, baustandById } from './state.js';
import {
  istPunkte, sollZuIst, istPunktSetzen, sollPunktGeloescht, ABWEICHUNG_SCHWELLE,
  istKurz, punktartText, istVerlauf, bauzeile, uhrzeit, bauabschnittById
} from './baudoku.js';
import { auslegung, querschnittText } from './strom.js';
import { querungsartById, bauweiseById, querungsMinuten, reichweite, abbindeBedarf,
         kabelreserve } from './vorschrift.js';
import { symbolSVG, GRUNDBREITE } from './symbols.js';
import { signatur } from './signatur.js';
import { ziehbar, haltenOhneZiehen } from './ziehen.js';

/* Eine rechnerische Trommelstelle so dicht an einer geplanten Muffe ist
   dieselbe Verbindung und wird nicht zusätzlich aufgeführt. */
const MUFFEN_NAEHE = 30;

/* Obergrenze der Trommelstöße je Kabelabschnitt. Die Schleife endet von sich aus
   am Abschnittsende; die Schranke fängt nur den Fall einer versehentlich winzigen
   Trommellänge ab – kennzahlen() läuft in der Seitenleiste bei jedem Tastendruck. */
const MAX_STOESSE = 500;

/* Ab welcher Zoomstufe ein Tipp beim Zeichnen einen Punkt setzt, und wohin
   ein Tipp darunter heranholt. Bei Stufe 12 sind es in Mitteleuropa gut 20 m
   je Bildpunkt, ein Fingerbreit also einige hundert Meter – für eine Trasse
   gerade noch zu grob. Stufe 15 legt denselben Finger auf wenige Meter. */
export const ZEICHNEN_AB_ZOOM = 12;
const ZEICHNEN_ZIELZOOM = 15;
/* Aus der Deutschlandkarte (Stufe 6) sprang der erste Tipp gleich auf Stufe
   15 – an die Stelle, an der der Finger zufällig lag, und ein Fingerbreit
   sind dort dreißig Kilometer. Darunter holt der Tipp deshalb erst auf Stufe
   11: der Landkreis, in dem man die Baustelle wiedererkennt. Der zweite Tipp
   liegt dann auf dem Ort und holt auf 15. */
const ZEICHNEN_ZWISCHENZOOM = 11;

/* Kartografische Zeichen der Kabelarten (KatS-Dv 861): das Kabel wird nicht als
   nackte Linie geführt, sondern trägt in Abständen sein Zeichen – Querstrich,
   Doppelquerstrich oder die Aderzahl im Linienzug. */
const KABELZEICHEN = {
  fk2: { striche: 1 },
  ffk: { striche: 2 },
  ak:  { text: '10″' },
  vk:  { text: '30′' },
  lwl: { text: 'LWL' },
  /* Die Datenverbindung ist keine Marke auf der Linie, sondern eine Stufe im
     Linienzug – sie bringt ihr Stück Trasse deshalb selbst mit. Der Weg liegt
     senkrecht mittig, damit das Zeichen auf der Linie sitzt. */
  lan: { stufe: 'M0,10 H12 V18 H22 V10 H34' }
};

/* Abstand der Kabelzeichen, in Bildschirmpunkten. In Metern gerechnet würden
   sie beim Herauszoomen zu einem Balken verschmelzen. Kurze Trassen bekommen
   erst ab MIND_LAENGE überhaupt ein Zeichen, sonst sitzt es auf den Punkten. */
const ZEICHEN_ABSTAND = 140;
const MIND_LAENGE = 46;

/** Das Kabelzeichen einer Kabelart – auch die Zeichenerklärung des
 *  Bauauftrags baut sich daraus ihr Musterstück. */
export function kabelzeichen(kabeltyp) {
  return KABELZEICHEN[kabelById(kabeltyp).id] || null;
}

/**
 * Die von Hand eingetragene Trommelzahl einer Strecke oder null, wenn gerechnet
 * werden soll. Gefiltert wird hier und nicht erst in der Anzeige: über Datei
 * oder Link kann eine fremde Zahl hereinkommen, und eine negative Trommelzahl
 * risse die Materialsumme der ganzen Planung ins Minus.
 */
export function trommelnVorgabe(strecke) {
  const roh = strecke.trommelnVorgabe;
  /* Nicht über Number() geprüft: das leere Feld und der fehlende Eintrag
     älterer Stände würden zu 0 – und die Strecke käme ohne eine einzige
     Trommel auf den Bauplatz. */
  if (roh === null || roh === undefined || roh === '') return null;
  const v = Number(roh);
  return Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
}

/** Kennzahlen einer Strecke – überall gleich gerechnet */
export function kennzahlen(strecke) {
  const p = strecke.punkte;
  /* Die kumulierten Längen tragen die Trassenlänge in ihrem letzten Wert; so
     fallen die teuren Entfernungsrechnungen nur einmal an. */
  const kum = kumuliert(p);
  const kabel = kabelById(strecke.kabeltyp);
  /* Eine Funkstrecke wird nicht verlegt: ihr Bedarf ist die Luftlinie selbst,
     alles Trommel- und Bauzeitrechnen fällt weg – sonst stünden im Bauauftrag
     Trommeln für eine Strecke, auf der kein Meter Kabel liegt. */
  const funk = !!kabel.funk;
  /* Und ihre Länge ist die Luftlinie zwischen Anfang und Ende, nicht die Summe
     der Teilstrecken: die Verbindung geht durch die Luft, auch wenn die Linie
     auf der Karte über einen Knick gezeichnet wurde. Ohne diese Unterscheidung
     nennt dasselbe Blatt zwei Zahlen für dieselbe Größe – das Kennzahlenfeld
     die Summe der Abschnitte, der Einzelauftrag die Luftlinie. */
  const trasse = funk && p.length >= 2
    ? distanz(p[0], p[p.length - 1])
    : kum[kum.length - 1];
  const zuschlag = funk ? 0 : Math.max(0, Number(strecke.zuschlag) || 0);
  /* Der Bauzuschlag dehnt die Trasse, die Kabelreserve kommt als feste Länge
     obendrauf: sie ist eine Schleife an einer Stelle und wird nicht länger,
     weil das Gelände zwischen den Punkten Umwege erzwingt. Ein Zuschlag auf die
     Reserve wäre ein Zuschlag auf eine Zahl, die der Planer selbst gesetzt hat. */
  const verlegt = trasse * (1 + zuschlag / 100);
  const reserve = funk ? 0 : p.reduce((m, pt) => m + kabelreserve(pt), 0);
  const bedarf = verlegt + reserve;
  const tl = Math.max(1, Number(strecke.trommellaenge) || 500);
  const leistung = Math.max(1, Number(strecke.verlegeleistung) || 800);
  /* Ein Verteiler mitten auf der Strecke schließt das Kabel ab, dahinter
     beginnt ein neues. Der Rest der angebrochenen Trommel bleibt dabei auf der
     Trommel – abgeschnitten wird nicht (KatS-Dv 861, 6.5.1). Über die ganze
     Trasse gerechnet fehlte deshalb Kabel: zwei Abschnitte von je 450 m
     brauchen bei 500 m Trommellänge zwei Trommeln, ihre Summe von 900 m nur
     eine – und der Trupp stünde mit 450 m zu wenig am Bauplatz. */
  const ka = funk ? [] : kabelabschnitte(p, kum, zuschlag, tl);
  const gerechnet = ka.reduce((n, a) => n + a.trommeln, 0);
  /* Was der Planer von Hand einträgt, geht der Rechnung vor: am Bauplatz
     kommt Kabel dazu, das in keiner Trassenlänge steht – ein Umweg um ein
     gesperrtes Grundstück, eine zweite Trommel als Rückhalt, Reste auf
     angebrochenen Trommeln. Die gerechnete Zahl bleibt daneben stehen, damit
     die Abweichung sichtbar ist und nicht wie ein Rechenfehler aussieht. */
  const vorgabe = funk ? null : trommelnVorgabe(strecke);
  const trommeln = vorgabe === null ? gerechnet : vorgabe;
  const querungsliste = querungen(p, kum);
  /* Die Verlegeleistung kennt nur laufende Meter. Was an einer Querung
     dazukommt – Stangen stellen für den Überbau, Graben ziehen für den
     Unterbau, Warnposten –, steht als Zeitansatz am Punkt und wird der
     Bauzeit aufgeschlagen. */
  const querungszeitStunden = funk ? 0 : querungsliste.reduce((sum, q) => sum + q.minuten, 0) / 60;
  /* Die Verlegeleistung zählt laufende Meter der Trasse. Die Reserveschleife
     wird an ihrer Stelle abgelegt und nicht verlegt – sie in die Bauzeit zu
     rechnen hieße, für 100 m Reserve eine Viertelstunde Marsch anzusetzen. */
  const verlegezeitStunden = funk ? 0 : verlegt / leistung;
  const unterbau = querungsliste.some(q => q.bauweise.id === 'unterbau');
  let lv = null;
  return {
    trasse,
    zuschlag,
    /* Getrennt ausgewiesen, weil beides verschieden zustande kommt: der
       Zuschlag ist geschätzt, die Reserve steht an ihren Punkten. */
    reserve,
    bedarf,
    trommellaenge: tl,
    trommeln,
    /* Die Zahl aus der Rechnung – ausgewiesen auch dann, wenn eine Vorgabe sie
       verdrängt: Seitenleiste und Bauauftrag nennen beide Zahlen nebeneinander. */
    trommelnGerechnet: gerechnet,
    trommelnVonHand: vorgabe !== null,
    /* Die Abschnitte zwischen den Verteilern, jeder mit eigener Trommelzahl.
       Bei einer Strecke ohne Verteiler ist es genau einer. */
    kabelabschnitte: ka,
    /* Nur belegte Kabelarten tragen ein Trommelgewicht; sonst bleibt das Feld leer,
       damit im Bauauftrag keine erfundene Traglast steht. */
    trommelgewicht: kabel.gewicht,
    transportgewicht: kabel.gewicht ? trommeln * kabel.gewicht : null,
    punkte: p.length,
    abschnitte: Math.max(0, p.length - 1),
    verlegezeitStunden,
    querungszeitStunden,
    bauzeitStunden: verlegezeitStunden + querungszeitStunden,
    muffen: p.filter(x => x.art === 'muffe').length,
    querungen: querungsliste.length,
    querungsliste,
    /* Wechsel der Bauart am Hindernis: der Trupp braucht dafür anderes Gerät
       als für die übrige Trasse – Baustangen oder Grabwerkzeug. */
    ueberbauten: querungsliste.filter(q => q.bauweise.id === 'ueberbau').length,
    unterbauten: querungsliste.filter(q => q.bauweise.id === 'unterbau').length,
    /* Genehmigungspflichtig ist auch, was die Vorschrift nur an Bauwerken
       zulässt – der Trupp braucht dafür ebenso eine Freigabe. */
    querungenGenehmigung: querungsliste.filter(q => q.art.genehmigung || q.art.verbot).length,
    /* Jeder Trommelstoß kostet eine Suche über die ganze Trasse, gebraucht
       werden die Stellen aber nur im Bauauftrag – deshalb erst beim Zugriff
       rechnen und dann merken. */
    get laengenverbindungen() {
      if (!lv) lv = funk ? [] : laengenverbindungen(p, kum, ka, tl, zuschlag);
      return lv;
    },
    /* Aufgelegt und abgebunden wird das liegende Kabel; die Reserveschleife
       bekommt keine Auflage alle 50 m. */
    abbinden: abbindeBedarf(funk ? 0 : verlegt),
    /* Maßgebend ist die tatsächlich am Draht liegende Kabellänge, also der
       Bedarf einschließlich Bauzuschlag und Reserve – so wie es beim
       Spannungsfall der Stromleitung schon gehandhabt wird, nicht über die
       Trassenlänge. Die Reserveschleife hängt in der Leitung und trägt ihren
       Schleifenwiderstand mit, auch wenn sie aufgerollt am Punkt liegt. */
    reichweite: reichweite(strecke.kabeltyp, strecke.verlegeart, bedarf, unterbau),
    kabel,
    /* Der Querschnitt wird über die tatsächlich liegende Leitung gerechnet,
       also über den Bedarf einschließlich Bauzuschlag und Reserve – nicht über
       die Trasse. Auch die aufgerollte Reserve steht im Stromkreis. */
    strom: strecke.kabeltyp === 'strom' ? auslegung(strecke.strom, bedarf) : null
  };
}

/** Querungen in Trassenreihenfolge, Art nach Vorschrift und Handbuch aufgelöst */
function querungen(punkte, kum) {
  const out = [];
  punkte.forEach((pt, i) => {
    if (pt.art !== 'querung') return;
    out.push({
      nr: out.length + 1,
      punktNr: i + 1,
      name: pt.name || '',
      art: querungsartById(pt.querungsart),
      bauweise: bauweiseById(pt.bauweise),
      minuten: querungsMinuten(pt),
      lat: pt.lat,
      lng: pt.lng,
      abAnfang: kum[i]
    });
  });
  return out;
}

/**
 * Kabelabschnitte einer Trasse: an jedem Verteiler endet das Kabel, dahinter
 * beginnt ein neues. Jeder Abschnitt bekommt seine eigene, aufgerundete
 * Trommelzahl – ganze Trommeln, weil das Kabel nicht abgeschnitten wird.
 * Ein Verteiler an Anfang oder Ende teilt nichts, dort liegt ohnehin kein
 * Kabel weiter.
 * @returns {object[]} ein Eintrag je Abschnitt, leer bei weniger als zwei Punkten
 */
function kabelabschnitte(punkte, kum, zuschlag, trommellaenge) {
  if (punkte.length < 2) return [];

  const grenzen = [0];
  for (let i = 1; i < punkte.length - 1; i++) {
    if (punkte[i].art === 'verteiler') grenzen.push(i);
  }
  grenzen.push(punkte.length - 1);

  const streckung = 1 + zuschlag / 100;
  const out = [];
  let kabelVon = 0;
  for (let g = 1; g < grenzen.length; g++) {
    const vonIdx = grenzen[g - 1], bisIdx = grenzen[g];
    const trasse = kum[bisIdx] - kum[vonIdx];
    /* Die Reserven des Abschnitts, jede an ihrer Stelle auf der Trasse. Ein
       Punkt an der Abschnittsgrenze ist ein Verteiler und bringt keine mit –
       nur Anfang und Ende der Trasse können selbst Reservepunkte sein, und die
       liegen in genau einem Abschnitt. Doppelt gezählt wird deshalb nichts. */
    const reserven = [];
    for (let i = vonIdx; i <= bisIdx; i++) {
      const m = kabelreserve(punkte[i]);
      if (m > 0) reserven.push({ abAnfang: kum[i], meter: m });
    }
    const reserve = reserven.reduce((m, r) => m + r.meter, 0);
    const verlegt = trasse * streckung;
    const bedarf = verlegt + reserve;
    out.push({
      nr: g,
      vonNr: vonIdx + 1,
      bisNr: bisIdx + 1,
      von: kum[vonIdx],
      bis: kum[bisIdx],
      /* Wo der Abschnitt auf dem durchlaufend gezählten Kabel beginnt – die
         Längenverbindungen geben ihre Lage in dieser Zählung an. Aufsummiert
         statt aus der Trassenlänge gerechnet: die Reserven der Abschnitte davor
         stehen in keiner Trassenlänge, verschieben die Zählung aber. */
      kabelVon,
      trasse,
      verlegt,
      reserve,
      reserven,
      bedarf,
      trommeln: bedarf > 0 ? Math.ceil(bedarf / trommellaenge) : 0
    });
    kabelVon += bedarf;
  }
  return out;
}

/**
 * Von einer Länge auf dem Kabel des Abschnitts zurück auf den Trassenmeter.
 *
 * Ohne Reserven ist das eine Division durch die Streckung des Bauzuschlags.
 * Jede Reserve ist dagegen ein Sprung: dort wächst das Kabel um ihre Länge,
 * ohne dass die Trasse weitergeht. Wer das übergeht, meldet den Trommelstoß um
 * die Summe der Reserven davor zu weit vorn – und der Trupp sucht die Muffe an
 * der falschen Stelle. Fällt der Stoß in die Schleife selbst, ist die Stelle
 * der Reservepunkt: dort wird die Trommel gewechselt.
 */
function trasseBeiKabel(a, kabelImAbschnitt, streckung) {
  let rest = kabelImAbschnitt;
  let pos = a.von;
  for (const r of a.reserven) {
    const bisReserve = (r.abAnfang - pos) * streckung;
    if (rest < bisReserve) break;
    rest -= bisReserve + r.meter;
    pos = r.abAnfang;
    if (rest < 0) return r.abAnfang;
  }
  return pos + rest / streckung;
}

/**
 * Stellen, an denen eine Längenverbindung entsteht: geplante Muffen und die
 * rechnerischen Trommelstöße, zusammengeführt und nach Lage durchnumeriert.
 * @returns {object[]} leer, solange die Strecke keine zwei Punkte hat
 */
function laengenverbindungen(punkte, kum, abschnitte, trommellaenge, zuschlag) {
  if (punkte.length < 2 || !abschnitte.length) return [];

  const namen = punkte.map(pt => pt.name || '');
  const liste = [];

  punkte.forEach((pt, i) => {
    if (pt.art !== 'muffe') return;
    liste.push({
      nr: 0,
      quelle: 'geplant',
      abAnfang: kum[i],
      lat: pt.lat,
      lng: pt.lng,
      punktNr: i + 1,
      name: pt.name || '',
      lage: standortText(punkte, kum[i], namen)
    });
  });

  /* Die Trommellängen zählen entlang des Kabels, das wegen des Bauzuschlags
     länger ist als die Trasse und an jeder Reserve einen Sprung macht. Nur
     zurückgerechnet (siehe trasseBeiKabel) lässt sich der Stoß als Trassenmeter
     und damit als Ort auf der Karte angeben. */
  const streckung = 1 + zuschlag / 100;
  const muffen = liste.map(v => v.abAnfang);
  /* Gezählt wird je Kabelabschnitt neu: hinter einem Verteiler liegt eine
     frische Trommel, der Stoß der vorigen wandert nicht über ihn hinweg. */
  for (const a of abschnitte) {
    const stoesse = Math.min(MAX_STOESSE, Math.ceil(a.bedarf / trommellaenge));
    for (let k = 1; k <= stoesse; k++) {
      const kabelImAbschnitt = k * trommellaenge;
      if (kabelImAbschnitt >= a.bedarf) break;
      const abAnfang = trasseBeiKabel(a, kabelImAbschnitt, streckung);
      // Dort ist die Verbindung schon geplant, sie wird nicht doppelt gezählt.
      if (muffen.some(m => Math.abs(m - abAnfang) < MUFFEN_NAEHE)) continue;
      const stelle = punktBeiLaenge(punkte, abAnfang);
      if (!stelle) continue;
      liste.push({
        nr: 0,
        quelle: 'rechnerisch',
        abAnfang,
        kabelAbAnfang: a.kabelVon + kabelImAbschnitt,
        lat: stelle.lat,
        lng: stelle.lng,
        punktNr: stelle.index + 1,
        name: '',
        lage: standortText(punkte, abAnfang, namen)
      });
    }
  }

  liste.sort((a, b) => a.abAnfang - b.abAnfang);
  liste.forEach((v, i) => { v.nr = i + 1; });
  return liste;
}

/** Summen über mehrere Strecken – für die Seitenleiste und den Sammeldruck.
 *  `nachKabel` fasst zusätzlich je Leitungsart zusammen; danach wird das
 *  Material bestellt, nicht nach Strecken. */
export function gesamtKennzahlen(strecken) {
  const ges = {
    anzahl: strecken.length, trasse: 0, reserve: 0, bedarf: 0, trommeln: 0,
    gewicht: 0, gewichtVollstaendig: true,
    bauzeitStunden: 0, muffen: 0, querungen: 0, punkte: 0,
    funkStrecken: 0, funkLaenge: 0,
    nachKabel: []
  };
  const je = new Map();
  for (const s of strecken) {
    const k = kennzahlen(s);
    /* Die Funkstrecke bleibt aus Trassen- und Bedarfssumme heraus: beide Zahlen
       werden gelesen, um Kabel zu bestellen und auf den Bauplatz zu fahren, und
       durch die Luft geht kein Meter davon. Stünde ihre Luftlinie darin, wäre
       die Bedarfssumme um genau diese Länge zu hoch – und dass ihr keine Trommel
       gegenübersteht, fiele erst in der Aufstellung darunter auf. Ihre Länge
       wird daneben mitgeführt, damit sie in der Aufstellung je Leitungsart und
       in der Materialübersicht weiter erscheint. */
    const funk = !!k.kabel.funk;
    if (funk) {
      ges.funkStrecken++;
      ges.funkLaenge += k.trasse;
    } else {
      ges.trasse += k.trasse;
      ges.reserve += k.reserve;
      ges.bedarf += k.bedarf;
      if (k.transportgewicht) ges.gewicht += k.transportgewicht;
      else ges.gewichtVollstaendig = false;
    }
    ges.trommeln += k.trommeln;
    ges.bauzeitStunden += k.bauzeitStunden;
    ges.muffen += k.muffen;
    ges.querungen += k.querungen;
    ges.punkte += k.punkte;

    const eintrag = je.get(k.kabel.id) || { kabel: k.kabel, strecken: 0, bedarf: 0, trommeln: 0, gewicht: 0 };
    eintrag.strecken++;
    eintrag.bedarf += k.bedarf;
    eintrag.trommeln += k.trommeln;
    eintrag.gewicht += k.transportgewicht || 0;
    je.set(k.kabel.id, eintrag);
  }
  ges.nachKabel = [...je.values()].sort((a, b) => b.bedarf - a.bedarf);
  return ges;
}

export function segmentLaengen(strecke) {
  const out = [];
  for (let i = 1; i < strecke.punkte.length; i++) {
    out.push(distanz(strecke.punkte[i - 1], strecke.punkte[i]));
  }
  return out;
}

export { kumuliert };

/* Ab hier nimmt ein Einfügegriff Berührungen an. Die Punktzone reicht 24 px
   weit, die des Griffs 16: bei 28 px bleibt ein Rest freier Kern, darunter
   läge der Griff praktisch im Punkt (Abschnitte unter rund 85 px). */
const GRIFF_MIND_PX = 28;
const mitte = (a, b) => L.latLng((a.lat + b.lat) / 2, (a.lng + b.lng) / 2);

// ---------------------------------------------------------------- Nachtfarbe

/* Gegen den dunklen Grund der Nachtdarstellung (`--grund` #0d1218) und die
   dunkle Fassung darunter standen die tiefen Streckenfarben fast unsichtbar:
   Lila 2,29:1, Braun 2,02:1, Schiefer 2,60:1. Die Palette umzustellen hülfe
   nur neuen Strecken – jede Planung trägt ihre Farben gespeichert, und Farben
   aus einer eingespielten Datei sind ohnehin frei. Gerechnet wird deshalb je
   Farbe eine Nachtstufe: derselbe Farbton, so weit aufgehellt, bis sie 4:1
   gegen den Grund hält. Das sind 3:1 auch gegen die Fassung, die zu 85 % deckt
   und darunter die abgedunkelte Kachel durchlässt. Was schon hell genug ist,
   bleibt, wie es ist.

   Getragen wird die Stufe als `--farbe-nacht` neben `--farbe`; welche gilt,
   entscheidet der Stilbogen, und zwar nur an der Arbeitskarte und nur am
   Schirm (`app.css`). Die gespeicherte Farbe bleibt unberührt, und die
   Druckkarten liegen außerhalb von `#karte` und behalten die Tagfarbe. Kein
   CSS-`filter`: Firefox lässt gefilterte Bereiche beim Drucken weg, und ein
   `brightness()` hellte Fassung und Schrift gleich mit auf. Ein `color-mix()`
   im Stilbogen träfe die Schwelle nur geschätzt – hier wird sie gemessen. */
const NACHT_GRUND = [13, 18, 24];
const NACHT_KONTRAST = 4;
const nachtFarben = new Map();

const kanal = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const leuchtdichte = ([r, g, b]) => 0.2126 * kanal(r) + 0.7152 * kanal(g) + 0.0722 * kanal(b);
const kontrastZumGrund = rgb => (leuchtdichte(rgb) + 0.05) / (leuchtdichte(NACHT_GRUND) + 0.05);

function hsl(rgb) {
  const [r, g, b] = rgb.map(v => v / 255);
  const hoch = Math.max(r, g, b), tief = Math.min(r, g, b);
  const l = (hoch + tief) / 2;
  if (hoch === tief) return [0, 0, l];
  const d = hoch - tief;
  const s = l > 0.5 ? d / (2 - hoch - tief) : d / (hoch + tief);
  const h = hoch === r ? (g - b) / d + (g < b ? 6 : 0) : hoch === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function rgbAusHsl([h, s, l]) {
  if (!s) return [l, l, l].map(v => Math.round(v * 255));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const ton = t => {
    t = (t + 1) % 1;
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
  };
  return [ton(h + 1 / 3), ton(h), ton(h - 1 / 3)].map(v => Math.round(v * 255));
}

/** Die Nachtstufe einer Streckenfarbe – unverändert, wenn sie schon trägt */
export function nachtFarbe(farbe) {
  const schluessel = String(farbe || '');
  if (nachtFarben.has(schluessel)) return nachtFarben.get(schluessel);
  let ziffern = schluessel.replace(/^#/, '');
  if (ziffern.length === 3 || ziffern.length === 4) ziffern = [...ziffern].map(z => z + z).join('');
  let ergebnis = schluessel;
  if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(ziffern)) {
    const rgb = [0, 2, 4].map(i => parseInt(ziffern.slice(i, i + 2), 16));
    if (kontrastZumGrund(rgb) < NACHT_KONTRAST) {
      const [h, s, l0] = hsl(rgb);
      let l = l0, neu = rgb;
      while (kontrastZumGrund(neu) < NACHT_KONTRAST && l < 1) {
        l = Math.min(1, l + 0.01);
        neu = rgbAusHsl([h, s, l]);
      }
      ergebnis = '#' + neu.map(v => v.toString(16).padStart(2, '0')).join('');
    }
  }
  nachtFarben.set(schluessel, ergebnis);
  return ergebnis;
}

/* Dasselbe nach der anderen Seite: bei Tag, in der Sonne, stand Orange
   (#f57c00, die Farbe der dritten Strecke) mit 2,6:1 gegen die weiße Fassung
   und 2,1:1 gegen den Kartengrund – die Linie verlor sich, und mit ihr Schild-
   balken und Punktrand. Gerechnet wird wie nachts je Farbe eine Tagstufe:
   derselbe Farbton, so weit abgedunkelt, bis sie 3:1 gegen den hellen
   Kartengrund hält – damit erst recht gegen die weiße Fassung. Gespeichert
   bleibt die Farbe, die Druckkarten zeichnen sie unverändert; die Stufe gilt
   nur an der Arbeitskarte (`#karte` in `app.css`). Auch hier kein `filter`. */
/* Gerechnet wird gegen den Kartengrund, wie er am Schirm gemessen ist
   (rgb 223, 229, 236 – das Blau der Wasser- und Flächenkacheln), nicht gegen
   ein helleres Papierweiß: gegen (230, 230, 224) kam Orange #cc6700 auf 3,3:1,
   tatsächlich standen dort 3,01:1. Die 3,3 statt 3 lassen Reserve für Kacheln,
   die noch dunkler sind. */
const TAG_GRUND = [223, 229, 236];
const TAG_KONTRAST = 3.3;
const tagFarben = new Map();
const kontrastZumTag = rgb => (leuchtdichte(TAG_GRUND) + 0.05) / (leuchtdichte(rgb) + 0.05);

/** Die Tagstufe einer Streckenfarbe – unverändert, wenn sie schon trägt */
export function tagFarbe(farbe) {
  const schluessel = String(farbe || '');
  if (tagFarben.has(schluessel)) return tagFarben.get(schluessel);
  let ziffern = schluessel.replace(/^#/, '');
  if (ziffern.length === 3 || ziffern.length === 4) ziffern = [...ziffern].map(z => z + z).join('');
  let ergebnis = schluessel;
  if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(ziffern)) {
    const rgb = [0, 2, 4].map(i => parseInt(ziffern.slice(i, i + 2), 16));
    if (kontrastZumTag(rgb) < TAG_KONTRAST) {
      const [h, s, l0] = hsl(rgb);
      let l = l0, neu = rgb;
      while (kontrastZumTag(neu) < TAG_KONTRAST && l > 0) {
        l = Math.max(0, l - 0.01);
        neu = rgbAusHsl([h, s, l]);
      }
      ergebnis = '#' + neu.map(v => v.toString(16).padStart(2, '0')).join('');
    }
  }
  tagFarben.set(schluessel, ergebnis);
  return ergebnis;
}

/* Alle Stufen für ein `style`-Attribut. Leaflet-Linien tragen keine
   Eigenschaften im Markup; für sie setzt `nachtLinie()` dasselbe am Pfad. */
/* Maskiert, obwohl `migrieren()` jede geladene Farbe schon prüft: der Wert
   kommt im Betrieb auch unmittelbar aus einem Eingabefeld, und er landet hier
   in einem Attribut – ein Anführungszeichen darin schlösse es. */
export const farbStil = farbe => escapeHtml(
  `--farbe:${farbe};--farbe-tag:${tagFarbe(farbe)};--farbe-nacht:${nachtFarbe(farbe)}`);

/** Dasselbe an einem Element, dessen Farbe sich im Betrieb ändert */
export function farbStilSetzen(element, farbe) {
  element.style.setProperty('--farbe', farbe);
  element.style.setProperty('--farbe-tag', tagFarbe(farbe));
  element.style.setProperty('--farbe-nacht', nachtFarbe(farbe));
}

/* Der Pfad entsteht erst, wenn die Linie auf eine Karte kommt – vorher gibt es
   kein Element, an das sich die Eigenschaft hängen ließe. Deshalb am `add`,
   und für Linien, die schon liegen, gleich. */
function nachtLinie(linie, farbe) {
  const setze = () => {
    if (!linie._path) return;
    linie._path.style.setProperty('--farbe-tag', tagFarbe(farbe));
    linie._path.style.setProperty('--farbe-nacht', nachtFarbe(farbe));
  };
  linie.on('add', setze);
  setze();
  return linie;
}

/* Grundabstand des abgerückten Streckenschildes von der Trasse, in
   Bildschirmpunkten. Gelesen wird am Bauplatz der Verlauf, nicht das Schild:
   auf eng geführten Trassen lag es bisher auf der Linie und deckte den halben
   Bogen zu. Der Wert ist nur der Ausgangspunkt – findet das Schild dort keinen
   freien Platz, rückt die Suche unten weiter aus. */
const SCHILD_ABSTAND = [0, 34, 70];

const schildAbstand = o => SCHILD_ABSTAND[Number(o.beschriftungsabstand) || 0] || 0;

/* Der Suchraum eines Schildes, in der Reihenfolge, in der gesucht wird: wo an
   der Trasse es hängt (Anteil der Trassenlänge), wie weit es vom Lot abweichen
   darf (Grad, nach beiden Seiten) und das Vielfache des Grundabstandes. Der
   erste Eintrag jeder Liste ist die gewohnte Lage – weiter hinten wird nur
   gegriffen, wenn dort etwas im Weg steht. */
const SCHILD_STELLEN = [0.5, 0.38, 0.62, 0.26, 0.74, 0.14, 0.86];
const SCHILD_DREHUNG = [0, 28, -28, 56, -56, 78, -78];
const SCHILD_WEITEN = [1, 1.5, 2.1, 2.9, 4, 5.4];

/* Luft rings um das Schild. Zwei Schilder, die sich mit der Kante berühren,
   liest niemand als zwei. */
const SCHILD_LUFT = 5;

/* Unterhalb dieser Zoomstufe gilt die Arbeitskarte als Übersicht (siehe
   `_fernSetzen`). Bei 13 ist ein Kilometer gut 120 Bildpunkte lang – darunter
   steht eine Teillänge von einigen hundert Metern breiter da als ihr Abschnitt. */
const FERN_ZOOM = 13;

/* Was ein Fehler kostet. Am teuersten ist der Blattrand: ein Schild, das halb
   über die Kante steht, ist im Ausdruck abgeschnitten und damit ganz weg. Eine
   verdeckte Trasse wiegt schwerer als ein überlapptes Schild – das Schild lässt
   sich noch erraten, der Verlauf unter ihm nicht. Die Abweichung von der
   gewohnten Lage kostet wenig, aber genug, dass ein Schild ohne Not nicht
   auswandert. */
const KOST_RAND = 200;
const KOST_TRASSE = 150;
const KOST_MARKE = 80;
const KOST_SCHILD = 95;
const KOST_STIEL = 35;
/* Ein Leitstrich über fremder Schilderschrift ist schlimmer als einer über der
   Trasse: er streicht Wörter durch (Lagekarte mit 36 Strecken, A4 und A1).
   Gilt in beide Richtungen – für den eigenen Strich über ein stehendes Schild
   und für ein Schild über den Strich eines schon gesetzten. */
const KOST_STIEL_SCHILD = 250;
/* Was am Bildschirm über der Karte liegt (`_sperrflaechen`): ein Schild darunter
   ist gelesen, als stünde es nicht da. Teurer als der Blattrand – am Rand
   fehlt der Rest, hier fehlt alles. */
const KOST_SPERRE = 260;
/* Was `_schildSchieben` einem Platz anrechnet, in Flächeneinheiten wie die
   Überdeckung zweier Schilder: jede Berührung eines stehenden Schildes ist ein
   Fehler für sich, eine Trasse oder eine Marke unter dem Schild ein kleinerer. */
const SCHILD_FEHLER = 4000;
const SCHILD_TRASSE = 900;
const SCHILD_MARKE = 700;
/* Ein Leitstrich über fremder Schilderschrift: so schwer wie ein Schild auf dem
   anderen, denn er streicht dessen Wörter durch. */
const SCHILD_STIEL = 1500;

const imRechteck = (p, r) => p.x >= r.x && p.x <= r.x + r.breite &&
                             p.y >= r.y && p.y <= r.y + r.hoehe;

/** Gemeinsame Fläche zweier Rechtecke, 0 wenn sie sich nicht berühren */
function ueberdeckung(a, b) {
  const x = Math.min(a.x + a.breite, b.x + b.breite) - Math.max(a.x, b.x);
  const y = Math.min(a.y + a.hoehe, b.y + b.hoehe) - Math.max(a.y, b.y);
  return x > 0 && y > 0 ? x * y : 0;
}

/** Kreuzen sich die Strecken p1–p2 und p3–p4? */
function kreuzt(p1, p2, p3, p4) {
  const n = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x);
  if (!n) return false;
  const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / n;
  const u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / n;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

/** Läuft die Strecke a–b durch das Rechteck oder endet sie darin? */
function strichSchneidet(a, b, r) {
  if (imRechteck(a, r) || imRechteck(b, r)) return true;
  const x2 = r.x + r.breite, y2 = r.y + r.hoehe;
  const e1 = { x: r.x, y: r.y }, e2 = { x: x2, y: r.y },
        e3 = { x: x2, y: y2 }, e4 = { x: r.x, y: y2 };
  return kreuzt(a, b, e1, e2) || kreuzt(a, b, e2, e3) ||
         kreuzt(a, b, e3, e4) || kreuzt(a, b, e4, e1);
}

/**
 * Die Stelle auf einem Linienzug beim gegebenen Anteil seiner Länge, samt der
 * Richtung des Abschnitts, auf dem sie liegt. Gerechnet wird in Bildpunkten:
 * senkrecht ist, was auf dem Blatt senkrecht aussieht, und nicht, was in
 * Gradabständen senkrecht wäre – in Mercator ist das nicht dasselbe.
 */
function stelleAufZug(zug, anteil) {
  const laengen = [];
  let ges = 0;
  for (let i = 1; i < zug.length; i++) {
    const l = Math.hypot(zug[i].x - zug[i - 1].x, zug[i].y - zug[i - 1].y);
    laengen.push(l); ges += l;
  }
  if (!laengen.length) return null;
  let rest = ges * anteil;
  for (let i = 0; i < laengen.length; i++) {
    if (rest <= laengen[i] || i === laengen.length - 1) {
      const l = laengen[i];
      const t = l ? Math.min(1, rest / l) : 0;
      const a = zug[i], b = zug[i + 1];
      return {
        x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
        tx: l ? (b.x - a.x) / l : 1, ty: l ? (b.y - a.y) / l : 0
      };
    }
    rest -= laengen[i];
  }
  return null;
}

/** Wie weit die Mitte eines Schildes in Richtung (vx, vy) bis an seine eigene
 *  Kante hat – so weit reicht der Leitstrich nicht mehr. */
function randAbstand(vx, vy, breite, hoehe) {
  const x = Math.abs(vx) > 1e-6 ? (breite / 2) / Math.abs(vx) : Infinity;
  const y = Math.abs(vy) > 1e-6 ? (hoehe / 2) / Math.abs(vy) : Infinity;
  return Math.min(x, y);
}

/**
 * Der Vergrößerungsfaktor der Druckkarte; am Bildschirm 1. Das Schild wächst
 * im Ausdruck mit --karten-schrift mit, sein Abstand von der Trasse muss
 * deshalb mitwachsen.
 *
 * Abgemessen an einem Klotz und nicht aus der Variablen gelesen: die steht als
 * `calc(… * …)` in der Datei, und `getComputedStyle` gibt eigene Eigenschaften
 * unausgerechnet heraus – aus „calc(1.51 * 2.83)“ wird keine Zahl.
 */
function kartenSchrift(karte) {
  const klotz = document.createElement('div');
  klotz.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;' +
    'width:calc(100px * var(--karten-schrift, 1))';
  karte.getContainer().appendChild(klotz);
  const faktor = klotz.offsetWidth / 100;
  klotz.remove();
  return faktor > 0 ? faktor : 1;
}

/* Was aus der Trassenlänge den Kabelbedarf macht – auf Kartenschild und
   Kurzhinweis in der Reihenfolge, in der gerechnet wird: erst der Zuschlag auf
   die Trasse, dann die Reserven obendrauf. Stünde dort weiter nur der
   Prozentsatz, zeigte der Pfeil auf eine Zahl, die sich damit nicht nachrechnen
   lässt – und die erste Frage am Bauplatz wäre, wo die Meter herkommen. */
function bedarfsHerkunft(k) {
  const teile = [];
  if (k.zuschlag) teile.push(`+${k.zuschlag}%`);
  if (k.reserve > 0) teile.push(`+${meter(k.reserve)} Res.`);
  return teile.join(' ');
}

/* Die Warnungen der Bauzeile (`bauzeile` in baudoku.js) als Kurzwort für die
   Standmarke. Die Prüfung bleibt ausgeschrieben – sie sperrt die Übergabe und
   soll auf der Lagekarte nicht erst übersetzt werden müssen. Die Zahl der
   Abweichungen bleibt stehen: sie ist die Nachfrage am Funk. */
export const pruefungDurchgefallen = w => w === 'Prüfung nicht bestanden';

export function standmarkeKurz(w) {
  const abw = /^(\d+) Abweichung/.exec(w);
  if (abw) return `${abw[1]} Abw.`;
  if (/ abseits$/.test(w)) return 'abseits';
  return w;
}

/* Nach so vielen Minuten ohne Eintrag gilt eine Strecke im Bau als überfällig.
   Die Zahl steht hier und nicht in ui.js, weil auch das Blatt sie braucht: die
   Lagekarte druckt die Überfälligkeit als Wort, und die Liste, das Summenband
   und die Arbeitskarte müssen dieselbe Schwelle meinen. */
export const MELDUNG_UEBERFAELLIG_MIN = 120;

/** Wie viele Minuten die Strecke überfällig ist – 0, wenn sie es nicht ist.
 *  `jetzt` ist der Zeitpunkt, auf den das Blatt gilt: die Lagekarte meldet
 *  den Stand ihres Lagestandes, nicht den des späteren Lesens. */
export function ueberfaelligSeit(s, jetzt = Date.now()) {
  if (!bauBegonnen(s) || !['offen', 'laeuft'].includes(s.bau.stand)) return 0;
  const bz = bauzeile(s) || {};
  /* Ein Trupp, dessen Gerät ausgefallen ist, schweigt planmäßig – er baut auf
     Papier. Überfällig ist er damit nicht; die Marke sagt den Grund. */
  if (bz.ausfall) return 0;
  const z = bz.zuletzt;
  const min = z ? (jetzt - Date.parse(z)) / 60000 : 0;
  return min >= MELDUNG_UEBERFAELLIG_MIN ? min : 0;
}

/* Ein Trupp mit ausgefallenem Gerät schweigt planmäßig und ist deshalb nicht
   überfällig (`ueberfaelligSeit`). Aber auch Papier hat ein Ende: im Review
   stand die Notstrom-Strecke nach 4 h 11 min Schweigen unverändert als „Gerät
   ausgefallen – Papier“, und die Führung hatte keinen Anlass nachzufragen. Nach
   dieser Zeit heißt es „Papier nachfragen“. Länger als die zwei Stunden der
   gewöhnlichen Überfälligkeit, weil ein Trupp auf Papier nicht jede Aufnahme
   funkt, sondern abschnittsweise abschreibt – die Annahme ist ein Richtwert aus
   dem Review und keine Vorschrift, deshalb steht sie hier und nicht in
   `vorschrift.js` ohne Fundstelle. Eine Stelle für Liste, Summenband, Schild
   und Lagekarte. */
export const AUSFALL_NACHFRAGE_MIN = 180;

/** Wie viele Minuten ein Trupp mit ausgefallenem Gerät schon nichts mehr von
 *  sich hat hören lassen – 0, wenn das Gerät nicht ausgefallen ist, die Strecke
 *  nicht im Bau steht oder gar kein Eintrag da ist, von dem aus zu rechnen wäre. */
export function ausfallSchweigtSeit(s, jetzt = Date.now()) {
  if (!bauBegonnen(s) || !['offen', 'laeuft'].includes(s.bau.stand)) return 0;
  const bz = bauzeile(s) || {};
  if (!bz.ausfall || !bz.zuletzt) return 0;
  const min = (jetzt - Date.parse(bz.zuletzt)) / 60000;
  return min > 0 ? min : 0;
}

/** Wie viele Minuten schweigt ein Trupp auf Papier über die Nachfrageschwelle
 *  hinaus – 0, solange es noch nicht an der Zeit ist, nachzufragen. */
export function ausfallNachfrageSeit(s, jetzt = Date.now()) {
  const min = ausfallSchweigtSeit(s, jetzt);
  return min >= AUSFALL_NACHFRAGE_MIN ? min : 0;
}

/** „seit 3 h“ – auf volle Stunden abgerundet, denn am Funk wird „drei Stunden
 *  nichts gehört“ gesagt und nicht „drei Stunden zwölf“. */
export const seitText = min => min >= 1440 ? `seit ${Math.floor(min / 1440)}\u00a0d`
  : `seit ${Math.floor(min / 60)}\u00a0h`;

/* Die Strichmuster der Schwarz-Weiß-Lagekarte. Im Schwarz-Weiß-Druck sind alle
   Trassen schwarz, und die Verlegeart-Muster der Auftragsblätter (`_stilRoh`)
   trennten dort nur Erd- von Oberverlegung: neun Strecken in Erdkabel waren
   neun gleiche durchgezogene Linien. Hier trägt jede Strecke ihr eigenes
   Muster, und die Nummer im Schild und an der Linie hält auseinander, was nach
   zwölf Mustern wieder von vorn beginnt. Gemessen sind sie auf die Breite 5
   der Schwarz-Weiß-Trasse: lange Striche, kurze Striche, Punkte, Strich-Punkt,
   Strich-Punkt-Punkt. Ein Muster ohne Lücke bleibt durchgezogen.

   Der „Punkt“ der beiden letzten ist ein 6 Einheiten kurzer Strich und kein
   Strich der Länge 0,1: mit der stumpfen Kappe, die die Lücke der Muster
   offen hält, ist ein Strich dieser Länge unsichtbar. Aus Strich-Punkt wurde
   so „lang–Lücke“ und aus Strich-Punkt-Punkt „lang–längere Lücke“, im Review
   (Strecke 5 und 6) kaum zu trennen. */
export const SW_MUSTER = [
  { strich: null,          kappe: 'round' },
  { strich: '26 11',       kappe: 'butt'  },
  { strich: '0.1 9',       kappe: 'round' },
  { strich: '12 9',        kappe: 'butt'  },
  { strich: '26 9 6 9',    kappe: 'butt'  },
  { strich: '26 9 6 9 6 9', kappe: 'butt' },
  /* Sieben bis zwölf: bei zwölf Strecken waren 1 und 7, 2 und 8 … dieselbe
     Linie, und nur der Nummernkreis trennte sie (Review der neunten Runde).
     Die Striche sind länger oder kürzer als die ersten sechs, nicht nur
     anders gemischt – auf der Wand liest man das Muster aus drei Metern. */
  { strich: '40 12',       kappe: 'butt'  },
  { strich: '6 7',         kappe: 'butt'  },
  { strich: '40 9 6 9',    kappe: 'butt'  },
  { strich: '40 9 6 9 6 9', kappe: 'butt' },
  { strich: '18 9 18 9 6 9', kappe: 'butt' },
  { strich: '6 7 6 7 26 7', kappe: 'butt' }
];
export const swMuster = nr => SW_MUSTER[(nr - 1) % SW_MUSTER.length];

/**
 * Zeichnet und verwaltet alle Strecken auf einer Karte.
 * Wird sowohl für die Arbeitskarte als auch für die Druckkarte benutzt
 * (dort mit interaktiv:false).
 */
export class StreckenLayer {
  constructor(karte, opt = {}) {
    this.karte = karte;
    this.interaktiv = opt.interaktiv !== false;
    this.gruppe = L.layerGroup().addTo(karte);
    /* Die Kabelzeichen liegen in einer eigenen Gruppe: ihr Abstand wird am
       Bildschirm gemessen und muss nach jedem Zoom neu gesetzt werden, ohne
       dass dafür die ganze Karte neu entsteht. */
    this.zeichenGruppe = L.layerGroup().addTo(karte);
    /* Je gezeichneter Strecke ihre Gruppe, ihre Signatur und ihr Anteil an
       den Sammlungen darunter – siehe `zeichne`. `_ziel` ist während des
       Zeichnens die Strecke, die gerade entsteht. */
    this._strecken = new Map();
    this._ziel = null;
    this._stand = null;          // Signatur der stehenden Zeichnung (signatur.js)
    this._zeichenAuftraege = [];
    /* Was die Platzsuche der Streckenschilder braucht: die Schilder selbst und
       alles, was sie nicht verdecken dürfen. Gefüllt wird beim Zeichnen. */
    this._schilder = [];
    this._linienzuege = [];
    this._punktmarken = [];
    this._schilderZoom = null;
    this._schilderSperre = null;
    this._schilderVersuche = 0;
    this._schilderNachlauf = null;
    this.auswahl = null;        // Strecken-ID
    this.aktiverPunkt = null;   // Punkt-ID
    this.zeichenModus = null;   // Strecken-ID während des Zeichnens
    /* Die gebaute Trasse liegt neben der geplanten. Sie ist ausdrücklich
       abzuschalten und nicht von selbst da: die drei Auftragsblätter –
       Bauauftrag, Sammel-Bauauftrag, Lagekarte – zeigen den AUFTRAG, und eine
       zweite Linie darin hätte dort weder einen Eintrag in der
       Zeichenerklärung noch ein eigenes Strichmuster für den
       Schwarz-Weiß-Druck. Das vierte Blatt, die Baudokumentation, setzt die
       Option und bringt beides mit (`baudokuLegendeHTML` in
       `bauauftrag.js`). */
    this.mitIst = !!opt.mitIst;
    this.mitStand = !!opt.mitStand;
    /* Nur das Blatt der Lagekarte darf ein Schild, das am Ankerpunkt auf eine
       Trasse fiele, abrücken (`_schilderSetzen`): am Bildschirm bleibt die
       Wahl des Nutzers (Kartenoptionen), und die Auftragsblätter folgen ihrer
       Einstellung. */
    this._schildRueckbar = this.mitStand && opt.interaktiv === false;
    /* Nur die Lagekarte: die Nummer jeder Strecke (`nummern`, Kennung → Zahl)
       und die Nummer ihrer Meldung an den S 6 (`s6Nummern`), die im Schild
       steht, während der Wortlaut als Fußnote unter der Karte folgt. Dazu der
       Zeitpunkt, auf den das Blatt gilt (`lagestand`): „seit 3 h ohne Meldung“
       steht auf Papier, wo es keinen Zähler gibt, der es nachführt. Alle drei
       gehen in die Signatur ein. */
    this.nummern = opt.nummern || null;
    this.s6Nummern = opt.s6Nummern || null;
    this.lagestand = opt.lagestand || 0;
    /* Was die Standmarke außer dem Bau noch trägt – „neu“, „ohne Meldung“.
       Beides weiß nur die Oberfläche (`kartenSignale` in ui.js); die
       Druckkarten bekommen es nicht, ein Blatt kennt kein „seit dem letzten
       Hinsehen“. Geht in beide Signaturen ein. */
    this.signale = opt.signale || null;
    /* Ob die einfache Ansicht gilt (`istEinfach` in sicht.js). Dort fehlt der
       Schalter „Schild abgerückt“, und das Schild über dem Ankerpunkt lag auf
       der ersten Teillänge – wer nur diese Ansicht kennt, kam an die Zahl
       nicht heran. Geht in die Signaturen ein. */
    this.einfach = opt.einfach || (() => false);
    this.istSetzModus = null;   // { sid, sollPunkt, art, … } während „Punkt setzen“
    this.aufIstPunkt = opt.aufIstPunkt || (() => {});
    /* Im Baumodus ist die Karte eine andere: der geplante Punkt wird nicht
       gezogen, sondern angetippt – und der Tipp meldet ihn nach außen, damit
       die Punktkarte aufschlägt. Ein Griff, der den Plan verschöbe, wäre am
       Bauort mit dem Handschuh der häufigste Fehlgriff, und der Soll-Verlauf
       soll dort unangetastet bleiben. Umgeschaltet wird von app.js, das den
       Modus kennt. */
    this.baumodus = false;
    this.aufSollPunkt = opt.aufSollPunkt || (() => {});
    this.aufIstPunktWahl = opt.aufIstPunktWahl || (() => {});
    this.aufAuswahl = opt.aufAuswahl || (() => {});
    this.aufAenderung = opt.aufAenderung || (() => {});
    this.aufGrobmass = opt.aufGrobmass || (() => {});
    this.aufPlanTipp = opt.aufPlanTipp || (() => {});
    /* Nach jedem Ziehen eine Meldung mit Punkt und Strecke: verschoben wurde
       sonst still, und ein Fehlgriff fiel erst im Bauauftrag auf. Gezogen
       wird ohne Rückfrage – ein Dialog mitten in der Geste wäre schlimmer als
       keiner. Hängt an der Strecke schon ein Bau, sagt es dieselbe Meldung
       (letztes Argument): im Audit änderte das Ziehen den Auftrag des Trupps,
       während das ✕ daneben längst nachfragte. */
    this.aufGezogen = opt.aufGezogen || (() => {});
    /* Ein Punkt einer nicht gewählten Strecke wird am Finger gehalten – zu
       ziehen ist dort nichts (`haltenOhneZiehen` in ziehen.js). */
    this.aufHaltenUngewaehlt = opt.aufHaltenUngewaehlt || (() => {});
    /* Ein abgerückter Einfügegriff wurde berührt: einfügen geht erst nach dem
       Heranzoomen. */
    this.aufGriffZuNah = opt.aufGriffZuNah || (() => {});
    this.planTipp = null;   // { sid, pid, art } – Verschieben/Einfügen per Tipp
    this.sw = !!opt.sw;                       // Schwarz-Weiß-Druck
    this.hervorheben = opt.hervorheben || null;  // diese Strecke betonen
    this.nurStrecke = opt.nurStrecke || null;    // nur diese zeichnen
    // Sammeldruck: nur die Strecken der Sammlung, unabhängig davon, ob sie
    // auf der Arbeitskarte gerade ausgeblendet sind.
    this.nurStrecken = opt.nurStrecken ? new Set(opt.nurStrecken) : null;
    this.andereBlass = opt.andereBlass !== false;
    /* Die Übersichtskarte im Eck des Streckenblatts ist keine vier Zentimeter
       breit und soll nur zeigen, wo die Trasse überhaupt liegt – ein taktisches
       Zeichen in Kartengröße stellt sie zu. */
    this.punktzeichen = opt.punktzeichen !== false;
    // Die Druckkarte wird doppelt so groß gerendert und per CSS halbiert;
    // damit die Linien im Ausdruck gleich stark wirken, werden sie mitskaliert.
    this.strichFaktor = opt.strichFaktor || 1;
    /* Die im Druck gewählte Strichstärke. Sie liegt getrennt vom Schärfe- und
       Blattfaktor, weil sie allein die Linien meint: Trassenpunkte und
       Kabelzeichen behalten ihre Größe, sonst wüchse mit einem kräftigeren
       Strich das halbe Kartenbild mit. */
    this.strichbreite = opt.strichbreite || 1;
    this._vorschau = null;
    this._vorschauLabel = null;
    /* Beide hängen am Bildmaßstab und nicht an der Planung: die Kabelzeichen
       wegen ihres Abstandes, die Schilder wegen der Platzsuche. Verschieben
       ändert daran nichts – gerechnet wird in Kartenpunkten, die beim Ziehen
       stehen bleiben. */
    this._zoomWaechter = () => {
      this._fernSetzen(); this._kabelzeichenSetzen(); this._schilderSetzen();
      this._griffeAbruecken();
    };
    this.karte.on('zoomend', this._zoomWaechter);
    /* Die Druckkarte setzt ihren Ausschnitt mit `fitBounds`, und das ändert
       nicht immer die Zoomstufe – ohne `moveend` bliebe dort jedes Schild an
       seinem vorläufigen Platz stehen. */
    this.karte.on('moveend', this._zoomWaechter);
    this._bind();
    this._fernSetzen();
  }

  /* Aus der Ferne – eine Übersicht über mehrere Strecken – sind Teillängen
     und die Fragezeichen offener Punktarten nur noch Kästchen auf Kästchen:
     im Review lagen sie über den Standmarken der Schilder. Ausgeblendet wird
     über eine Klasse am Kartenrahmen und nicht durch Neuzeichnen, denn die
     Zoomstufe steht in keiner Signatur. Nur auf der Arbeitskarte: ein
     Druckblatt zeigt, was der Druckdialog bestellt hat. */
  _fernSetzen() {
    if (!this.interaktiv) return;
    const zoom = this.karte.getZoom();
    if (zoom === undefined) return;
    this.karte.getContainer().classList.toggle('fbp-fern', zoom < FERN_ZOOM);
  }

  _bind() {
    if (!this.interaktiv) return;
    this._klick = e => this._kartenKlick(e);
    this._move = e => this._kartenMove(e);
    this.karte.on('click', this._klick);
    this.karte.on('mousemove', this._move);
  }

  zerstoeren() {
    if (this.interaktiv) {
      this.karte.off('click', this._klick);
      this.karte.off('mousemove', this._move);
    }
    this.karte.off('zoomend', this._zoomWaechter);
    this.karte.off('moveend', this._zoomWaechter);
    clearTimeout(this._schilderNachlauf);
    this.gruppe.remove();
    this.zeichenGruppe.remove();
  }

  // ------------------------------------------------------------ Zeichenmodus

  starteZeichnen(sid) {
    this.zeichenModus = sid;
    this.auswahl = sid;
    L.DomUtil.addClass(this.karte.getContainer(), 'modus-zeichnen');
    this.zeichne();
  }

  beendeZeichnen() {
    this.zeichenModus = null;
    L.DomUtil.removeClass(this.karte.getContainer(), 'modus-zeichnen');
    this._raeumeVorschau();
    this.zeichne();
    this.aufAenderung();
  }

  letztenPunktZurueck() {
    const s = store.strecke(this.zeichenModus);
    if (!s || !s.punkte.length) return;
    store.aendern(() => {
      const weg = s.punkte.pop();
      /* Auch dieser Weg nimmt einen geplanten Punkt aus der Trasse. Bliebe der
         Verweis darauf stehen, gälte eine Aufnahme weiter als „wie geplant“
         für einen Punkt, den es nicht mehr gibt: sie verschwände aus der
         Bauliste, während der Kopf sie weiter als bestätigt zählt. */
      if (weg) sollPunktGeloescht(s, weg.id, s.punkte.length + 1);
      this._artenAktualisieren(s);
    }, 'strecke');
  }

  /* Öffentlich, nicht nur Klickfolge: die Koordinatensuche fügt beim Zeichnen
     exakt durchgegebene Angaben an – der Tastaturweg zum Punktesetzen. */
  punktAnfuegen(lat, lng, dazu = null) {
    if (!this.zeichenModus) return false;
    const s = store.strecke(this.zeichenModus);
    if (!s) return false;
    store.aendern(() => {
      /* `dazu` ändert die Strecke im selben Schritt – ein Rückgängig nimmt
         dann Punkt und Eintrag zusammen zurück und nicht nur eines. */
      if (dazu) dazu(s);
      s.punkte.push(neuerPunkt(lat, lng));
      this._artenAktualisieren(s);
    }, 'strecke');
    return true;
  }

  // ------------------------------------------------------------ Ist-Punkt setzen

  /* Der dritte Weg zum Ist-Punkt: antippen, wo er wirklich liegt. Die beiden
     anderen – den geplanten bestätigen und die Gerätepeilung übernehmen –
     brauchen die Karte nicht und laufen über die Liste. */
  starteIstSetzen(sid, o = {}) {
    /* `art` bleibt leer, wenn keine mitkommt: beim Verschieben eines
       aufgenommenen Punktes (`ersetzt`) behält er dann, was der Trupp
       eingetragen hat; ein neuer Punkt bleibt ohne Art und wird nicht
       stillschweigend zum Trassenpunkt (`neuerIstPunkt`, Schema 16) – die
       Frage stellt das Blatt, das der Tipp aufschlägt. */
    this.istSetzModus = { sid, sollPunkt: o.sollPunkt || null, art: o.art || null,
                          bauweise: o.bauweise || null, abschnitt: o.abschnitt || null,
                          ersetzt: o.ersetzt || null };
    this.auswahl = sid;
    L.DomUtil.addClass(this.karte.getContainer(), 'modus-zeichnen');
    this.zeichne();
  }

  beendeIstSetzen() {
    if (!this.istSetzModus) return;
    this.istSetzModus = null;
    L.DomUtil.removeClass(this.karte.getContainer(), 'modus-zeichnen');
    this.zeichne();
  }

  // ------------------------------------------------------------ Planpunkt per Tipp

  /* Verschieben und Einfügen gingen in der Planung nur durch Ziehen – mit
     Handschuh verwechselt der Browser das mit dem Verschieben der Karte, und
     der Einfügegriff misst 32 px. Der Baumodus kannte schon den Weg per Tipp
     („Auf Karte verschieben“); dieser hier ist sein Gegenstück für die
     Planung: Punkt wählen, Griff, Zielort antippen. Ziehen bleibt daneben. */
  startePlanTipp(sid, pid, art) {
    this.planTipp = { sid, pid, art: art === 'einfuegen' ? 'einfuegen' : 'verschieben' };
    this.auswahl = sid;
    L.DomUtil.addClass(this.karte.getContainer(), 'modus-zeichnen');
    this.zeichne();
  }

  beendePlanTipp() {
    if (!this.planTipp) return;
    this.planTipp = null;
    L.DomUtil.removeClass(this.karte.getContainer(), 'modus-zeichnen');
    this.zeichne();
  }

  _kartenKlick(e) {
    if (this.planTipp) {
      const m = this.planTipp;
      const s = store.strecke(m.sid);
      if (e.originalEvent) e.originalEvent._fbpVerbraucht = true;
      const i = s ? s.punkte.findIndex(pt => pt.id === m.pid) : -1;
      if (i < 0) return this.beendePlanTipp();
      store.aendern(() => {
        if (m.art === 'verschieben') {
          s.punkte[i].lat = e.latlng.lat;
          s.punkte[i].lng = e.latlng.lng;
        } else {
          const np = neuerPunkt(e.latlng.lat, e.latlng.lng);
          np._manuell = false;
          s.punkte.splice(i + 1, 0, np);
          this._artenAktualisieren(s);
        }
      }, 'strecke');
      this.beendePlanTipp();
      this.aufAenderung();
      this.aufPlanTipp(m.art, i);
      return;
    }
    if (this.istSetzModus) {
      const m = this.istSetzModus;
      const s = store.strecke(m.sid);
      if (!s) return this.beendeIstSetzen();
      /* Verbraucht: an demselben Klick hängt in app.js das Koordinaten-Popup
         und das Schließen der Punktkarte. Beides gehört nicht zu einem Tipp,
         der gerade einen Punkt gesetzt hat – die Punktkarte, die der Tipp
         aufschlägt, wäre sonst im selben Augenblick wieder zu. */
      if (e.originalEvent) e.originalEvent._fbpVerbraucht = true;
      let neu = null;
      store.aendern(() => {
        neu = istPunktSetzen(s, e.latlng.lat, e.latlng.lng,
          { sollPunkt: m.sollPunkt, art: m.art, bauweise: m.bauweise, abschnitt: m.abschnitt,
            ersetzt: m.ersetzt, quelle: 'karte' });
      }, 'bau');
      this.beendeIstSetzen();
      this.aufIstPunkt(s, neu);
      return;
    }
    if (!this.zeichenModus) return;
    if (!store.strecke(this.zeichenModus)) return this.beendeZeichnen();
    /* Im Übersichtsmaßstab wird nicht gezeichnet, sondern herangeholt. Die
       Karte startet auf ganz Deutschland, und im Audit ergaben drei Tipps dort
       343 km Trasse und 494 Trommeln – ein Fingerbreit ist bei diesem Maßstab
       ein Landkreis. Der Tipp zoomt deshalb auf die angetippte Stelle; erst
       dort, wo ein Fingerbreit einige Meter sind, setzt er Punkte. Über die
       Koordinateneingabe (`punktAnfuegen`) bleibt jeder Maßstab erlaubt – dort
       ist die Stelle genau. */
    if (this.karte.getZoom() < ZEICHNEN_AB_ZOOM) {
      const zwischen = this.karte.getZoom() < ZEICHNEN_ZWISCHENZOOM - 1;
      this.karte.setView(e.latlng, zwischen ? ZEICHNEN_ZWISCHENZOOM : ZEICHNEN_ZIELZOOM);
      this.aufGrobmass(!zwischen);
      return;
    }
    /* Zwei Tipps an dieselbe Stelle binnen eines Augenblicks sind einer: ein
       Doppeltipp oder ein Handschuh, der zweimal auslöst. Als zwei Punkte
       stünde eine Teilstrecke von 0 m in der Tabelle und eine Muffe zu viel
       im Bauauftrag. */
    const jetzt = Date.now();
    const pt = this.karte.latLngToContainerPoint(e.latlng);
    const vorher = this._letzterTipp;
    this._letzterTipp = { zeit: jetzt, x: pt.x, y: pt.y };
    if (vorher && jetzt - vorher.zeit < 500 && Math.hypot(pt.x - vorher.x, pt.y - vorher.y) < 12) return;
    this.punktAnfuegen(e.latlng.lat, e.latlng.lng);
  }

  _kartenMove(e) {
    if (!this.zeichenModus) return this._raeumeVorschau();
    const s = store.strecke(this.zeichenModus);
    if (!s || !s.punkte.length) return this._raeumeVorschau();
    const letzter = s.punkte[s.punkte.length - 1];
    const pfad = [[letzter.lat, letzter.lng], e.latlng];
    if (!this._vorschau) {
      this._vorschau = L.polyline(pfad, {
        pane: 'fbp-strecken', color: s.farbe, weight: 3, opacity: 0.85, dashArray: '6 6', interactive: false,
        className: 'fbp-linie'
      });
      nachtLinie(this._vorschau, s.farbe).addTo(this.gruppe);
    } else {
      this._vorschau.setLatLngs(pfad).setStyle({ color: s.farbe });
      if (this._vorschau._path) {
        this._vorschau._path.style.setProperty('--farbe-tag', tagFarbe(s.farbe));
        this._vorschau._path.style.setProperty('--farbe-nacht', nachtFarbe(s.farbe));
      }
    }
    const d = distanz(letzter, e.latlng);
    const html = `<span class="seg-mass vorschau">${meter(d)}</span>`;
    const pos = mitte(letzter, e.latlng);
    if (!this._vorschauLabel) {
      this._vorschauLabel = L.marker(pos, {
        pane: 'fbp-labels', interactive: false,
        icon: L.divIcon({ className: 'fbp-label', html, iconSize: null })
      }).addTo(this.gruppe);
    } else {
      this._vorschauLabel.setLatLng(pos);
      this._vorschauLabel.getElement().innerHTML = html;
    }
  }

  _raeumeVorschau() {
    if (this._vorschau) { this.gruppe.removeLayer(this._vorschau); this._vorschau = null; }
    if (this._vorschauLabel) { this.gruppe.removeLayer(this._vorschauLabel); this._vorschauLabel = null; }
  }

  /** Erster Punkt = Anfang, letzter = Ende – solange nicht manuell gesetzt */
  _artenAktualisieren(s) {
    s.punkte.forEach((p, i) => {
      if (p._manuell) return;
      if (i === 0) p.art = 'start';
      else if (i === s.punkte.length - 1) p.art = 'ziel';
      else if (p.art === 'start' || p.art === 'ziel') p.art = 'punkt';
    });
  }

  // ------------------------------------------------------------ Auswahl

  waehle(sid, pid = null) {
    this.auswahl = sid;
    this.aktiverPunkt = pid;
    this.zeichne();
    this.aufAuswahl(sid, pid);
  }

  // ------------------------------------------------------------ Rendering

  zeichne(optionen) {
    const p = store.projekt;
    const o = optionen || p.optionen;
    /* Hat sich nichts geändert, bleibt die Zeichnung stehen (signatur.js).
       Die Kabelzeichen und Schilder hängen außerdem am Maßstab – das führt
       der Zoomwächter nach, nicht dieser Lauf. Die Horcher halten die
       Strecken und ihre Punkte, geplante wie gebaute; die gehen mit ihrer
       Identität ein. */
    const signale = new Map(this.signale ? p.strecken.map(s => [s.id, this.signale(s)]) : []);
    this._einfach = !!this.einfach();
    const stand = signatur(
      [p.strecken, p.einsatzabschnitte, o, this.auswahl, this.aktiverPunkt,
       this.zeichenModus, this.baumodus, this.istSetzModus, [...signale], this._einfach,
       this._lageStand()],
      p.strecken.flatMap(s => [s, ...s.punkte, ...istPunkte(s)]));
    if (stand === this._stand) return;
    this._stand = stand;

    /* Jede Strecke hat ihre eigene Gruppe und ihre eigene Signatur: neu
       entsteht nur, was sich geändert hat. Wer einen Punkt zieht, zieht ihn
       an einer Strecke – die neunzehn anderen mit ihren achthundert Marken
       wieder aufzubauen war der Posten, an dem eine große Planung stockte.
       Die Platzsuche der Schilder läuft danach über den ganzen Bestand, denn
       ein Schild weicht auch den Trassen aus, die stehen geblieben sind. */
    const bleiben = new Set();
    for (const s of p.strecken) {
      if (this.nurStrecke && s.id !== this.nurStrecke) continue;
      if (this.nurStrecken && !this.nurStrecken.has(s.id)) continue;
      /* Ausdrücklich angeforderte Strecken werden immer gezeichnet: im Druck
         entscheidet die Auswahl, nicht der Augenschalter der Arbeitskarte. */
      const angefordert = s.id === this.nurStrecke || s.id === this.hervorheben ||
        (this.nurStrecken && this.nurStrecken.has(s.id));
      if (!angefordert && !streckeSichtbar(p, s)) continue;
      bleiben.add(s.id);
      const gewaehlt = s.id === this.auswahl;
      /* Der aktive Punkt zählt nur an der gewählten Strecke – an jeder anderen
         zeichnete er sonst bei jedem Wechsel alles neu. Vom Zeichenmodus geht
         nur ein, OB gezeichnet wird: die Griffe hängen daran. */
      const eigen = signatur(
        [s, o, gewaehlt, gewaehlt ? this.aktiverPunkt : null, !!this.zeichenModus, this.baumodus,
         signale.get(s.id) || null, this._einfach, this._lageStand()],
        [s, ...s.punkte, ...istPunkte(s)]);
      let r = this._strecken.get(s.id);
      if (r && r.stand === eigen) continue;
      if (!r) {
        r = { gruppe: L.layerGroup().addTo(this.gruppe) };
        this._strecken.set(s.id, r);
      }
      r.gruppe.clearLayers();
      r.stand = eigen;
      r.zeichenAuftraege = []; r.schilder = []; r.linienzuege = []; r.punktmarken = [];
      this._ziel = r;
      this._zeichneStrecke(s, o, signale.get(s.id) || []);
    }
    this._ziel = null;
    for (const [sid, r] of this._strecken) {
      if (bleiben.has(sid)) continue;
      this.gruppe.removeLayer(r.gruppe);
      this._strecken.delete(sid);
    }

    /* Was die Platzsuche und die Kabelzeichen brauchen, in Zeichenreihenfolge
       zusammengesetzt – auch aus den Strecken, die stehen geblieben sind. Die
       Reihenfolge ist die der Planung, nicht die des Neuzeichnens: die
       Schilder weichen einander in ihr aus, und ein Schild, das nach jedem
       Griff woanders stünde, wäre nicht auszuhalten. */
    this._zeichenAuftraege = []; this._schilder = [];
    this._linienzuege = []; this._punktmarken = [];
    for (const s of p.strecken) {
      const r = this._strecken.get(s.id);
      if (!r) continue;
      this._zeichenAuftraege.push(...r.zeichenAuftraege);
      this._schilder.push(...r.schilder);
      this._linienzuege.push(...r.linienzuege);
      this._punktmarken.push(...r.punktmarken);
      /* Die Linien in die Reihenfolge der Planung heben: eine neu gezeichnete
         Strecke läge sonst über allen anderen, weil ihre Pfade zuletzt in die
         Zeichenfläche kamen – und nach dem nächsten Griff an einer anderen
         wieder darunter. Die Marken brauchen das nicht, sie stapeln sich nach
         ihrer Lage auf der Karte. */
      r.gruppe.eachLayer(l => { if (l.bringToFront) l.bringToFront(); });
    }
    this._schilderZoom = null;
    this._schilderVersuche = 0;
    this._schilderKompaktLauf = 0;
    this._kabelzeichenSetzen();
    this._schilderSetzen();
    /* Das `add` der Griffe kommt, bevor ihre Gruppe an der Karte hängt: dort
       gibt es noch kein Element, und die Klasse `zu-nah` blieb nach jedem
       Neuzeichnen (Umbenennen, Punkt ändern, Rückgängig) auf „aus“, bis
       jemand zoomte. Erst hier stehen alle Griffe. */
    this._griffeAbruecken();
  }

  /**
   * Linienstil. Im S/W-Druck tragen Strichmuster die Unterscheidung,
   * nicht die Farbe: die Auftragsstrecke ist durchgezogen und schwarz,
   * alle anderen gestrichelt und grau.
   */
  /** Was nur das Lageblatt der Zeichnung mitgibt – für die Signatur */
  _lageStand() {
    return this.nummern || this.s6Nummern || this.lagestand
      ? [this.nummern && [...this.nummern], this.s6Nummern && [...this.s6Nummern], this.lagestand]
      : null;
  }

  _stil(s) {
    const st = this._stilRoh(s);
    const f = this.strichFaktor * this.strichbreite;
    return f === 1 ? st : {
      ...st,
      breite: st.breite * f,
      fassung: st.fassung * f,
      strich: st.strich ? st.strich.split(' ').map(n => Number(n) * f).join(' ') : st.strich
    };
  }

  _stilRoh(s) {
    const betont = this.hervorheben ? s.id === this.hervorheben : true;
    const nebensache = this.hervorheben && !betont;
    /* Die Funkstrecke ist gestrichelt, was auch die Verlegeart sagt: sie liegt
       nirgends, die Strichlücken sollen das schon auf der Karte zeigen. Das
       Muster liegt zwischen Erd- und Oberverlegung, damit alle drei
       im S/W-Druck auseinanderzuhalten bleiben. */
    const funk = !!kabelById(s.kabeltyp).funk;
    /* Die Lagekarte unterscheidet die Strecken am Muster und nicht an der
       Verlegeart – siehe `SW_MUSTER`. */
    if (this.sw && this.nummern && this.nummern.has(s.id)) {
      const m = swMuster(this.nummern.get(s.id));
      return { farbe: '#000000', breite: 5, strich: m.strich, kappe: m.kappe,
               deckkraft: 1, fassung: 8.5 };
    }
    if (this.sw) {
      return {
        farbe: nebensache ? '#8a8a8a' : '#000000',
        breite: nebensache ? 2.4 : 5,
        strich: nebensache ? '5 5' : (funk ? '8 8' : (s.verlegeart === 'erd' ? '16 6' : (s.verlegeart === 'ober' ? '2 7' : null))),
        deckkraft: nebensache ? 0.85 : 1,
        fassung: nebensache ? 0 : 8.5
      };
    }
    return {
      farbe: s.farbe,
      breite: nebensache ? 2.6 : (betont && this.hervorheben ? 6 : (s.id === this.auswahl ? 6 : 4.5)),
      strich: funk ? '8 9' : (s.verlegeart === 'erd' ? '14 7' : (s.verlegeart === 'ober' ? '2 8' : null)),
      deckkraft: nebensache ? 0.45 : 1,
      fassung: nebensache ? 0 : (s.id === this.auswahl || betont && this.hervorheben ? 11 : 8)
    };
  }

  _zeichneStrecke(s, o, signale = []) {
    const gewaehlt = s.id === this.auswahl;
    const st = this._stil(s);
    const nebensache = this.hervorheben && s.id !== this.hervorheben;
    const pfad = s.punkte.map(pt => [pt.lat, pt.lng]);
    /* Liegt daneben eine gebaute Trasse, tritt die geplante zurück: sie wird
       zur feinen Punktreihe, damit auf einen Blick zu sehen ist, welche der
       beiden Linien das Gelände beschreibt und welche den Auftrag. Geändert
       wird dabei nur die Darstellung – die Planung selbst bleibt, wie sie ist. */
    const gebaut = this.mitIst && istPunkte(s).length > 0;
    /* Das Punktmuster MUSS mit dem Strichfaktor wachsen wie jedes andere Maß.
       Roh gesetzt ergäbe es im Druck eine durchgezogene Linie: dort ist der
       Faktor 2, die Linie also gut zehn Bildpunkte breit, und die runde Kappe
       verlängert jeden Punkt um eine halbe Breite an jedem Ende – aus 1 wird
       11,5 bei einer Periode von 8, die Punkte laufen ineinander. Am Bildschirm
       (Faktor 1, Breite 4,5) fällt das nicht auf, und genau deshalb stand es
       eine Fassung lang falsch da: geprüft wurde am Attribut, nicht am Bild.

       `lineCap: 'butt'` für diese eine Linie, aus demselben Grund: eine runde
       Kappe frisst die Lücke, an der die Punktreihe hängt. Die durchgezogene
       Ist-Linie behält ihre runde Kappe – sie hat keine Lücken zu verlieren. */
    /* Die Punktreihe hatte 60 % Deckkraft und keine Fassung. Nachts lag sie
       damit bei 1,9:1 gegen die Karte, tags bei 2,4:1 – neben der kräftigen
       Ist-Linie war der Auftrag kaum noch zu finden, und genau gegen ihn wird
       die Abweichung gelesen. Unterschieden wird jetzt allein am Muster:
       volle Deckkraft, quadratische Punkte und eine eigene Fassung darunter,
       die nachts dunkel wird wie die übrigen (`.fbp-fassung` in app.css). */
    const f = this.strichFaktor * this.strichbreite;
    const sollBreite = Math.max(3 * f, st.breite - 1.5 * f);
    const sollSt = gebaut
      ? { ...st, breite: sollBreite, strich: [sollBreite, 2 * sollBreite].join(' '),
          fassung: st.fassung ? sollBreite + 4 * f : 0, kappe: 'butt' }
      : st;
    if (pfad.length >= 2) {
      /* Für die Platzsuche der Schilder: jede gezeichnete Trasse zählt, auch
         die blasse Nebenstrecke – verdeckt ist verdeckt. */
      this._ziel.linienzuege.push(s.punkte);
      /* Weiße Kontrastfassung darunter. Die Klasse trägt sie, damit die
         Nachtdarstellung sie abdunkeln kann: weiß war sie dort das Hellste auf
         der ganzen Karte. Die Druckkarten liegen außerhalb von `#karte` und
         behalten sie weiß. */
      if (sollSt.fassung) {
        L.polyline(pfad, {
          pane: 'fbp-strecken', color: '#ffffff', weight: sollSt.fassung,
          opacity: 0.9, lineCap: 'round', lineJoin: 'round', interactive: false,
          className: 'fbp-fassung'
        }).addTo(this._ziel.gruppe);
      }

      const linie = nachtLinie(L.polyline(pfad, {
        pane: 'fbp-strecken', color: sollSt.farbe, weight: sollSt.breite,
        opacity: sollSt.deckkraft, lineCap: sollSt.kappe || 'round', lineJoin: 'round',
        dashArray: sollSt.strich,
        interactive: this.interaktiv, bubblingMouseEvents: false, className: 'fbp-linie'
      }), sollSt.farbe).addTo(this._ziel.gruppe);
      if (this.interaktiv) {
        linie.on('click', e => { L.DomEvent.stop(e); if (!this.zeichenModus) this.waehle(s.id); });
        linie.bindTooltip(() => this._tooltipText(s), { sticky: true, direction: 'top', className: 'fbp-tooltip' });
      }

      /* Die Nummer an der Linie, nur im Schwarz-Weiß-Druck der Lagekarte: dort
         hält das Muster sechs Strecken auseinander, und bei der siebten
         beginnt es von vorn. Mehrfach, weil eine lange Trasse zwischen zwei
         Schildern sonst keinen Hinweis trägt, wer sie ist – und nicht in der
         Mitte, dort hängt das Schild. Die Marken gehen in die Platzsuche
         ein: ein Schild darauf verdeckte, was sie sagen sollen. */
      if (this.sw && this.nummern && this.nummern.has(s.id)) this._nummernSetzen(s);

      /* Blass gezeichnete Nebenstrecken bleiben ohne Kabelzeichen – auf ihnen
         käme es nur zur Unruhe, gefragt ist dort der Verlauf. */
      const zeichen = kabelzeichen(s.kabeltyp);
      if (zeichen && !nebensache) {
        this._ziel.zeichenAuftraege.push({ punkte: s.punkte, zeichen, farbe: st.farbe });
      }
    }

    // Teillängen
    /* Bei der Funkstrecke sagt die Teillänge nichts: die Verbindung geht durch
       die Luft von Anfang zu Ende, auch wenn die Linie auf der Karte über einen
       Knick gezeichnet wurde. Statt Abschnittsmaßen, die niemand abschreitet,
       steht dort einmal die Luftlinie – dieselbe Zahl, mit der Formular und
       Bauauftrag rechnen. */
    if (o.teillaengen && pfad.length >= 2 && !nebensache && kabelById(s.kabeltyp).funk) {
      const a = s.punkte[0], b = s.punkte[s.punkte.length - 1];
      L.marker(mitte(a, b), {
        pane: 'fbp-labels', interactive: false,
        icon: L.divIcon({
          className: 'fbp-label',
          html: `<span class="seg-mass" style="${farbStil(st.farbe)}">${meter(distanz(a, b))}</span>`,
          iconSize: null
        })
      }).addTo(this._ziel.gruppe);
    } else if (o.teillaengen && pfad.length >= 2 && !nebensache) {
      const laengen = segmentLaengen(s);
      for (let i = 1; i < s.punkte.length; i++) {
        const a = s.punkte[i - 1], b = s.punkte[i];
        L.marker(mitte(a, b), {
          pane: 'fbp-labels', interactive: false,
          icon: L.divIcon({
            className: 'fbp-label',
            html: `<span class="seg-mass" style="${farbStil(st.farbe)}">${meter(laengen[i - 1])}</span>`,
            iconSize: null
          })
        }).addTo(this._ziel.gruppe);
      }
    }

    // Punkte
    if (!nebensache) {
      /* Die Punktmarken hängen am Haken; das taktische Zeichen des Verteilers
         nicht. Es sagt nicht, der wievielte Punkt das ist, sondern dass dort
         eine Anlage steht – und genau dafür wird die Lagekarte ohne
         Trassenpunkte gedruckt. Ohne Marke darunter rückt es auf den Punkt. */
      const marken = o.punktnummern !== false || gewaehlt;
      s.punkte.forEach((pt, i) => {
        const art = punktartById(pt.art);
        if (this.punktzeichen && art.zeichen) this._punktzeichen(pt, art, o, marken);
        if (!marken) return;
        /* Abgeschaltete Zwischenpunkte nehmen nur die reine Geometrie heraus.
           Alles, was am Bauplatz aufgesucht wird – Anfang, Ende, Muffe,
           Verteiler, Querung, Mast, Reserve –, bleibt stehen: sonst nennt die
           Punkttabelle eine Muffe, die auf der Karte nicht zu finden ist. Die
           Numerierung bleibt die des ganzen Zuges, damit beides zusammenpasst.
           Bei ausgewählter Strecke greift der Haken nicht – was man ziehen
           können soll, muss man auch sehen. */
        if (o.zwischenpunkte === false && pt.art === 'punkt' && !gewaehlt) return;
        this._ziel.punktmarken.push(pt);
        this._zeichnePunkt(s, pt, i, gewaehlt, o, st);
      });
    }

    this._zeichneIst(s, o, st);

    // Einfügegriffe zwischen den Punkten – nicht im Baumodus: dort wird der
    // Plan nicht verändert, und der Griff läge genau da, wo der Trupp die
    // gebaute Trasse antippt.
    if (this.interaktiv && gewaehlt && !this.zeichenModus && !this.baumodus && s.punkte.length >= 2) {
      for (let i = 1; i < s.punkte.length; i++) {
        /* Nicht auf der Mitte: dort steht die Teillänge, und der Griff lag im
           Review mitten in der Zahl („46◌ m“). Bei einem Drittel bleibt er auf
           der Trasse, frei von Teillänge und Punktmarke. */
        const a = s.punkte[i - 1], b = s.punkte[i];
        const m = o.teillaengen
          ? L.latLng(a.lat + (b.lat - a.lat) / 3, a.lng + (b.lng - a.lng) / 3)
          : mitte(a, b);
        /* Unter allen Punkten derselben Ebene: Leaflet stapelt Marken nach
           ihrer Bildzeile, und der Griff, der ein Stück tiefer auf der Trasse
           liegt, stand über dem Punkt darüber. Im Review ging das `pointerdown`
           auf der Punktmitte an den Einfügegriff – Halten zum Ziehen legte
           einen Punkt ein und bewegte keinen (`elementFromPoint` sah den Punkt,
           die echte Berührung nicht). Der Punkt gewinnt an seiner Zone immer. */
        const griff = L.marker(m, {
          pane: 'fbp-griffe', title: 'Ziehen: Zwischenpunkt einfügen', zIndexOffset: -100000,
          icon: L.divIcon({ className: 'fbp-einfuegen', html: '<i></i>', iconSize: [14, 14], iconAnchor: [7, 7] })
        }).addTo(this._ziel.gruppe);
        griff._enden = [a, b];
        griff.on('add', () => this._griffeAbruecken());
        /* Der abgerückte Griff bleibt sichtbar und fängt die Berührung ab,
           statt sie dem Punkt daneben zu überlassen: im Review griff ein
           Halten mit Wisch genau auf ihm den 17 px entfernten Punkt und
           verschob ihn um 147 m. Er nimmt nur seine eigene Fläche (14 px), der
           Punkt behält alles um sich herum. Ein Tipp meldet es sofort, am
           Finger auch das Halten – der Wisch gehört weiter der Karte. */
        const zuNah = () => griff.getElement()?.classList.contains('zu-nah');
        griff.on('click', e => {
          if (!zuNah()) return;
          if (this.planTipp) return this._kartenKlick({ latlng: e.latlng, originalEvent: e.originalEvent });
          this.aufGriffZuNah();
        });
        haltenOhneZiehen(griff, () => { if (zuNah()) this.aufGriffZuNah(); });
        const idx = i;
        /* Am Finger erst nach Halten (`ziehen.js`) – ein Wisch über die Trasse
           legte sonst still einen Punkt ein. */
        ziehbar(this.karte, griff, { ende: (ll, ausgang) => {
          if (distanz(ll, ausgang) < 0.01) return;
          store.aendern(() => {
            const np = neuerPunkt(ll.lat, ll.lng);
            np._manuell = false;
            s.punkte.splice(idx, 0, np);
            this._artenAktualisieren(s);
          }, 'strecke');
          this.aufAenderung();
          this.aufGezogen('eingefuegt', idx, distanz(ll, ausgang), s, bauBegonnen(s));
        } });
      }
    }

    // Streckenname mit Gesamtlänge
    if (o.gesamtlaenge && pfad.length >= 1 && !nebensache) {
      const k = kennzahlen(s);
      const versatz = s.punkte.length >= 2 ? '' : ' allein';
      /* Abgerückt wird nur, wo es eine Trasse gibt, an der entlang gerückt
         werden kann: der einzelne Punkt hat keine Richtung, sein Schild bleibt
         über ihm stehen. */
      const abstand = s.punkte.length < 2 ? 0
        : schildAbstand(o) || (this._einfach && o.teillaengen ? SCHILD_ABSTAND[1] : 0);
      const anker = s.punkte[Math.floor((s.punkte.length - 1) / 2)];
      /* Der Baustand steht auch auf der Karte, im Schild der Strecke und mit
         derselben Marke wie in der Liste. Im Audit sahen auf der Arbeitskarte
         alle Strecken gleich aus – die Lage „was ist fertig, wo wird gebaut“
         war nur aus der Liste zu lesen. Nur auf der Arbeitskarte (`mitIst`)
         und der Lagekarte (`mitStand`): die Auftragsblätter zeigen den
         Auftrag, nicht den Bau. */
      /* Auf der Lagekarte trägt auch die noch nicht begonnene Strecke ihre
         Marke, sobald irgendwo gebaut wird – sonst ist „offen“ dort nicht von
         „ohne Angabe“ zu unterscheiden. */
      const standSchild = (this.mitIst || this.mitStand) && bauBegonnen(s)
        ? `<span class="bz-marke bz-${escapeHtml(s.bau.stand)}">${escapeHtml(baustandById(s.bau.stand).kurz)}</span>`
        : this.mitStand && store.projekt.strecken.some(bauBegonnen)
          ? '<span class="bz-marke bz-offen">offen</span>' : '';
      /* Woran die Führung hängen bleiben muss, steht an der Standmarke und
         nicht nur in der Liste: eine durchgefallene Prüfung unter einem grünen
         „gebaut“ las sich im Review als fertige Leitung. Jede Warnung steht
         als Kurzwort da. Ein nacktes „⚠“ mit `title` gab es vorher für
         Abweichungen und Punkte abseits – am Tablet erscheint kein `title`,
         und auf Papier hieß das Zeichen nur „irgendetwas“. Die Meldung an den
         S 6 bekommt ihr eigenes „✉ S 6“: sie ist eine Auskunft an die Führung,
         keine Warnung. Auf der Arbeitskarte geht es mit „erledigt“ weg. */
      const bz = (this.mitIst || this.mitStand) ? bauzeile(s) : null;
      const warnung = !bz ? '' : bz.warnungen.map(w => {
        const kurz = standmarkeKurz(w);
        /* Die durchgefallene Prüfung sperrt die Übergabe und ist keine
           Abweichung, die nachgefragt wird: sie trägt eine eigene Form (gefüllt,
           „✖“ statt „⚠“, siehe `.bz-fehl`) und nicht dieselbe Pille wie „1 Abw.“
           – im Review ließen sich beide auf Karte und Lagekarte nicht
           auseinanderhalten. Die Größe bleibt, die Platzsuche rechnet damit. */
        const fehl = pruefungDurchgefallen(w);
        return `<span class="bz-marke bz-warn${fehl ? ' bz-fehl' : ''}"` +
          `${kurz === w ? '' : ` title="${escapeHtml(w)}"`}>` +
          `${fehl ? '✖' : '⚠'} ${escapeHtml(kurz)}</span>`;
      }).join('') +
        (bz.meldung && !signale.includes('s6erledigt')
          /* Auf Papier steht der Wortlaut nicht im Schild, es wäre zu groß:
             die Marke trägt eine Nummer, der Satz steht als Fußnote unter der
             Karte (`lageMeldungenHTML` in bauauftrag.js). */
          ? `<span class="bz-marke bz-s6" title="${escapeHtml(bz.meldung)}">✉ S&nbsp;6${
            this.s6Nummern && this.s6Nummern.has(s.id)
              ? `&nbsp;(${this.s6Nummern.get(s.id)})` : ''}</span>` : '');
      /* Auf dem Blatt gibt es keinen Zähler, der „ohne Meldung“ nachführt –
         dort steht die Dauer als Wort, gerechnet auf den Lagestand. */
      const seit = this.mitStand && this.lagestand && !this.interaktiv
        ? ueberfaelligSeit(s, this.lagestand) : 0;
      /* Ein ausgefallenes Gerät schweigt, weil der Trupp auf Papier baut – das
         ist keine Überfälligkeit (`ueberfaelligSeit` rechnet sie dann nicht),
         und „seit 3 h ohne Meldung“ neben einem Trupp, der planmäßig
         abschreibt, ließ die Führungsstelle nach einem Trupp suchen, der
         nicht verloren ist. Die Marke sagt statt dessen, warum nichts kommt. */
      /* Auf Papier mit dem Alter des Schweigens: „seit 4 h“ sagt, wie lange
         nichts kam, und ab `AUSFALL_NACHFRAGE_MIN` heißt es, nachzufragen. Das
         Alter steht nur auf dem Blatt – die Arbeitskarte zeichnet nicht jede
         Minute neu, ihr Signal ‚nachfragen‘ kommt aus `kartenSignale`. */
      const schweigt = bz && bz.ausfall && !this.interaktiv && this.lagestand
        ? ausfallSchweigtSeit(s, this.lagestand) : 0;
      const nachfragen = schweigt >= AUSFALL_NACHFRAGE_MIN || (bz && bz.ausfall &&
        signale.includes('nachfragen'));
      const ausfall = bz && bz.ausfall
        ? `<span class="bz-marke bz-warn">⚠ Gerät ausgefallen – ${nachfragen ? 'Papier nachfragen' : 'Papier'}${
          schweigt >= 60 ? `&nbsp;(${seitText(schweigt)})` : ''}</span>` : '';
      /* Die aufgehobene Übergabe steht auf dem Blatt, solange die Strecke nicht
         wieder übergeben ist – anders als in der Liste hängt sie hier nicht an
         „gesehen“: das Blatt hat keinen Haken, und die Wand der Führungsstelle
         zeigte im Review „0 von 9 übergeben“ und darunter „gebaut“, ohne dass
         irgendwo stand, dass eine davon zurückgefallen war. */
      const zurueck = bz && bz.zurueck && this.mitStand && !this.interaktiv
        ? `<span class="bz-marke bz-warn bz-zurueck">↩ zurückgen.&nbsp;${
          escapeHtml(uhrzeit(bz.zurueck.zeit))}</span>` : '';
      /* Die Lücke zwischen zwei Bauabschnitten ist offen, aber kein Fehler:
         sie steht als Wort neben dem Stand, nicht als Warnung. */
      const lueckeSchild = bz && bz.luecke && this.mitStand && !this.interaktiv
        ? `<span class="bz-luecke">Lücke&nbsp;${escapeHtml(formatLaenge(bz.luecke))}</span>` : '';
      const signalSchild =
        (signale.includes('neu') ? '<span class="bz-marke bz-neu">neu</span>' : '') +
        (signale.includes('spaet') ? '<span class="bz-marke bz-warn">⚠ ohne Meldung</span>' : '') +
        ausfall + zurueck +
        (seit ? `<span class="bz-marke bz-warn">⚠ ${seitText(seit)} ohne Meldung</span>` : '');
      /* Wer baut und wann zuletzt etwas kam, in einer zweiten, kleinen Zeile:
         im Review trug das Schild weder Trupp noch Zeit, und an der Wand der
         Führungsstelle fehlte genau das, was die erste Nachfrage ist. Nur
         wo gebaut wird; eine offene Strecke hat keinen Trupp, der meldet. */
      /* Trupp und Uhrzeit sind zwei Stücke: ein langer Absender („4. FmTr
         (Gruppenführer Wolf)“) läuft im Schild über den Rand, wenn die Zeile
         als Ganzes nicht umbricht – und mit ihm ging die Uhrzeit, die einzig
         Wichtige, über die Kante. Der Trupp bricht um, die Zeit bleibt heil. */
      /* Jedes Stück in einer eigenen Zeile und ohne „·“ dazwischen: das Schild
         steht in einem Kasten ohne Breite und nimmt die schmalste Fassung an.
         „3. FmTr · zuletzt 19:59“ brach an dem Punkt in zwei Zeilen – „3. FmTr
         ·“ und „zuletzt 19:59“ –, und im Review las sich der Trennpunkt als
         Satzzeichen eines Schildes mit zwei Trupps. */
      const bauZeile = this.mitStand && bz && (bz.trupp || bz.zuletzt)
        ? `<span class="schild-bau">${[
            bz.trupp ? `<span class="sb-trupp">${escapeHtml(bz.trupp)}</span>` : '',
            bz.zuletzt
              ? `<span class="sb-zeit">zuletzt&nbsp;${escapeHtml(this._zeitText(bz.zuletzt))}</span>` : ''
          ].filter(Boolean).join('')}</span>` : '';
      const nr = this.sw && this.nummern && this.nummern.has(s.id)
        ? `<i class="schild-nr">${this.nummern.get(s.id)}</i>` : '';
      const vorrang = !!(bz && (bz.warnungen.length || bz.ausfall || bz.zurueck)) ||
        signale.includes('spaet') || !!seit;
      /* Die Druckkarte kennt die eigene Schilderebene nicht; dort liegen die
         Griffe ohnehin unter den Beschriftungen. */
      const marke = L.marker([anker.lat, anker.lng], {
        pane: this.karte.getPane('fbp-schilder') ? 'fbp-schilder' : 'fbp-labels', interactive: false,
        /* Ein Schild mit Warnung liegt über seinen Nachbarn, falls die
           Platzsuche keinen freien Platz findet (`_schilderSetzen`). */
        zIndexOffset: vorrang ? 1000 : 0,
        icon: L.divIcon({
          className: 'fbp-label',
          html: `<span class="strecken-fahne" style="${farbStil(st.farbe)}">
                   ${abstand || this._schildRueckbar ? '<i class="fahnen-stiel"></i>' : ''}
                   <span class="strecken-mass${versatz}${gewaehlt ? ' aktiv' : ''}">
                     <b>${nr}${escapeHtml(s.name)}</b>
                     <span class="wert">${formatLaenge(k.trasse)}</span>
                     ${k.zuschlag || k.reserve ? `<span class="zus">${bedarfsHerkunft(k)} → ${formatLaenge(k.bedarf)}</span>` : ''}
                     ${bauZeile}
                     ${standSchild || warnung || signalSchild || lueckeSchild
                       ? `<span class="schild-stand">${standSchild}${lueckeSchild}${warnung}${signalSchild}</span>` : ''}
                   </span>
                 </span>`,
          iconSize: null
        })
      }).addTo(this._ziel.gruppe);
      /* Wohin das abgerückte Schild rückt, steht erst fest, wenn alle Strecken
         gezeichnet sind und die Karte einen Maßstab hat – die Platzsuche läuft
         deshalb hinterher über den ganzen Bestand. Bis dahin und ohne Abstand
         bleibt es über seinem Ankerpunkt stehen. */
      /* Auch das Schild „an der Strecke“ geht in die Platzsuche, nur ohne
         Suche: es bleibt über seinem Punkt und wird allein aus der Deckung
         und – auf dem Blatt – über die Kante zurück geschoben. Die Lagekarte
         steht von Haus aus so, und dort lag im Review ein Schild halb über
         dem oberen Rand. */
      this._ziel.schilder.push({ marke, punkte: s.punkte, abstand, vorrang,
        anker: L.latLng(anker.lat, anker.lng) });
    }
  }

  /** Die Zeit des letzten Eintrags für das Schild: am Tag des Lagestandes die
   *  Uhrzeit, an einem anderen Tag mit Datum – „21:28“ allein las sich bei
   *  einem Eintrag von gestern wie ein frischer. */
  _zeitText(iso) {
    const d = new Date(iso), ref = new Date(this.lagestand || Date.now());
    if (Number.isNaN(d.getTime())) return '';
    const gleich = d.toDateString() === ref.toDateString();
    return gleich ? uhrzeit(iso)
      : `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })} ${uhrzeit(iso)}`;
  }

  /** Streckennummer in kleinen Marken auf die Linie, abseits der Mitte. */
  _nummernSetzen(s) {
    const gesamt = kumuliert(s.punkte).pop();
    if (!(gesamt > 0)) return;
    /* Je länger die Trasse, desto mehr Marken – höchstens eine je 4 cm Blatt
       wäre zu rechnen; als Anhalt genügt: kurze Linie zwei, lange vier. */
    const anteile = gesamt > 2500 ? [0.12, 0.3, 0.7, 0.88] : [0.14, 0.86];
    for (const a of anteile) {
      const pos = punktBeiLaenge(s.punkte, gesamt * a);
      if (!pos) continue;
      L.marker([pos.lat, pos.lng], {
        pane: 'fbp-labels', interactive: false,
        icon: L.divIcon({
          className: 'fbp-label',
          html: `<span class="linien-nr">${this.nummern.get(s.id)}</span>`, iconSize: null
        })
      }).addTo(this._ziel.gruppe);
      this._ziel.punktmarken.push({ lat: pos.lat, lng: pos.lng });
    }
  }

  /** Die Lücken zwischen den gebauten Stücken, lang gestrichelt und schmal.
   *  Auf der Arbeitskarte, der Baudokumentation und der Lagekarte dieselbe. */
  _zeichneLuecken(verlauf, st, zu) {
    for (const l of verlauf.luecken) {
      const lpfad = l.punkte.map(pt => [pt.lat, pt.lng]);
      L.polyline(lpfad, {
        pane: 'fbp-strecken', color: '#ffffff', weight: 2.5 * zu + 4 * zu,
        opacity: 0.9, lineCap: 'butt', lineJoin: 'round', interactive: false,
        className: 'fbp-fassung'
      }).addTo(this._ziel.gruppe);
      nachtLinie(L.polyline(lpfad, {
        pane: 'fbp-strecken', color: st.farbe, weight: 2.5 * zu, opacity: 1,
        dashArray: [12 * zu, 7 * zu].join(' '), lineCap: 'butt', lineJoin: 'round',
        interactive: false, className: 'fbp-ist-luecke fbp-linie'
      }), st.farbe).addTo(this._ziel.gruppe);
    }
  }

  /**
   * Die gebaute Trasse neben die geplante legen.
   *
   * Unterschieden wird über den Strich und nicht über die Farbe: die Farbe
   * gehört der Strecke und hält zwölf Trassen auf einem Blatt auseinander –
   * sie noch einmal für Soll gegen Ist zu vergeben, hieße zwischen zwei
   * Aussagen zu wählen. Das Ist ist deshalb durchgezogen und kräftig, das Soll
   * wird daneben zur feinen Punktreihe: was liegt, ist die stärkere Linie.
   *
   * Kein `filter`, kein `mix-blend-mode` und kein Schlagschatten – aus
   * demselben Grund wie überall hier: Firefox gibt Seitenbereiche damit beim
   * Drucken nicht aus (siehe `css/print.css`).
   */
  _zeichneIst(s, o, st) {
    /* Die Lagekarte zeigt keine gebaute Trasse, wohl aber die Lücke: im Review
       stand „Lücke 691 m“ in der Liste und „im Bau“ auf der Wand der
       Führungsstelle – wo der Trupp noch hin muss, ist die Lage. */
    if (!this.mitIst) {
      if (this.mitStand && !this.interaktiv && bauBegonnen(s)) {
        this._zeichneLuecken(istVerlauf(s), st, this.strichFaktor * this.strichbreite);
      }
      return;
    }
    const ist = istPunkte(s);
    if (!ist.length) return;
    /* Gezeichnet wird Stück für Stück, wie es zusammenhängend gebaut ist
       (`istVerlauf` in baudoku.js). Eine einzige Linie über alle Punkte zog
       sich zwischen zwei Bauabschnitten über Planpunkte, die niemand gebaut
       hatte – auf der Karte wie auf der Baudokumentation. */
    const verlauf = istVerlauf(s);
    const zu = this.strichFaktor * this.strichbreite;

    /* Die Lücke liegt UNTER der gebauten Trasse und über den offenen
       Planpunkten: sie sagt „hier fehlt noch“, und das gehört an die Stelle,
       an der es fehlt. Unterschieden wird am Strich – lang gestrichelt und
       schmal, zwischen der Punktreihe der Planung und der durchgezogenen
       Ist-Linie und weit genug vom kurzen `3 4` der Abweichung, um auch im
       Schwarz-Weiß-Druck für sich zu stehen. */
    this._zeichneLuecken(verlauf, st, zu);

    for (const stueck of verlauf.stuecke) {
      if (stueck.length < 2) continue;
      const pfad = stueck.map(pt => [pt.lat, pt.lng]);
      /* Nur die gebauten Trassen kommen in die Platzsuche der Streckenschilder.
         Das hält die Rechnung klein – gebaut ist immer nur ein Teil der
         Planung – und deckt trotzdem den Fall ab, für den sie da ist: ein
         Schild, das quer über der Linie liegt, die der Trupp aufgenommen hat. */
      this._ziel.linienzuege.push(stueck);
      /* Die Zuschläge wachsen mit dem Strichfaktor wie alles andere. Fest
         gesetzt wäre die gebaute Trasse auf einem A3-Blatt kaum noch kräftiger
         als die geplante – und genau der Unterschied ist die Aussage des
         Blattes. */
      L.polyline(pfad, {
        pane: 'fbp-strecken', color: '#ffffff', weight: (st.fassung || 8 * zu) + 1 * zu,
        opacity: 0.9, lineCap: 'round', lineJoin: 'round', interactive: false,
        className: 'fbp-fassung'
      }).addTo(this._ziel.gruppe);
      nachtLinie(L.polyline(pfad, {
        pane: 'fbp-strecken', color: st.farbe, weight: st.breite + 1.5 * zu,
        opacity: 1, lineCap: 'round', lineJoin: 'round',
        interactive: false, className: 'fbp-ist-linie fbp-linie'
      }), st.farbe).addTo(this._ziel.gruppe);
    }

    /* Wer welches Stück gebaut hat, steht an der Linie: bei zwei Trupps war
       die gebaute Trasse im Schwarz-Weiß-Druck EINE durchgezogene Linie, und
       aus Treffpunkt und Trupp-Zuordnung auf dem Blatt war nichts zu lesen.
       Ein Strichmuster je Abschnitt hätte die Regel gebrochen, dass „gebaut“
       durchgezogen ist und nur die Planung Muster trägt – das Kürzel in der
       Mitte jedes Abschnitts lässt die Linie, wie sie ist. Nur auf dem Blatt:
       auf der Arbeitskarte wäre es ein zweites Schild neben jedem Punkt. */
    const abschnittIds = [...new Set(ist.map(pt => pt.abschnitt).filter(Boolean))];
    if (!this.interaktiv && abschnittIds.length > 1) {
      for (const aid of abschnittIds) {
        const a = bauabschnittById(s, aid);
        const reihe = ist.filter(pt => pt.abschnitt === aid);
        const text = ((a && (a.trupp || a.name)) || '').trim();
        if (!text || !reihe.length) continue;
        const gesamt = reihe.length > 1 ? kumuliert(reihe).pop() : 0;
        const mitte = gesamt > 0 ? punktBeiLaenge(reihe, gesamt / 2) : reihe[0];
        if (!mitte) continue;
        L.marker([mitte.lat, mitte.lng], {
          pane: 'fbp-labels', interactive: false,
          icon: L.divIcon({
            className: 'fbp-label',
            html: `<span class="ist-abschnitt">${escapeHtml(text.length > 16 ? text.slice(0, 15) + '…' : text)}</span>`,
            iconSize: null
          })
        }).addTo(this._ziel.gruppe);
      }
    }

    /* Der Treffpunkt zweier Trupps trägt einen Doppelring: auf der S/W-Baudoku
       stand er nur im Text unter der Karte, und am Bauplatz wird auf der Karte
       gesucht. Die Form trägt es, nicht die Farbe. */
    const treffNr = new Set(verlauf.treffpunkte.map(t => t.nummer));
    for (const pt of ist) {
      const treff = !!pt.sollPunkt &&
        treffNr.has(s.punkte.findIndex(q => q.id === pt.sollPunkt) + 1);
      /* Die Abweichung wird gezeichnet und nicht nur gerechnet: eine Zahl in
         der Liste sagt „40 m“, die Verbindungslinie sagt, wohin. Unterhalb der
         Schwelle bleibt sie weg – die Streuung der Gerätepeilung selbst als
         Abweichung zu zeigen, machte die Karte unruhig und die Meldung wertlos. */
      const soll = sollZuIst(s, pt);
      if (soll && distanz(soll, pt) >= ABWEICHUNG_SCHWELLE) {
        /* Im Schwarz-Weiß-Druck trägt die Verbindungslinie kein Braun: Farben
           unterscheiden dort nichts, Strichmuster schon. Ihr enges `3 4` liegt
           zwischen der Punktreihe der Planung und der durchgezogenen Ist-Linie
           und bleibt auch grau auseinanderzuhalten. Die Breite geht wie jede
           andere Linie über den Strichfaktor – auf einem A3-Blatt wären zwei
           feste Bildpunkte ein Haar. */
        const f = this.strichFaktor * this.strichbreite;
        L.polyline([[soll.lat, soll.lng], [pt.lat, pt.lng]], {
          pane: 'fbp-strecken', color: this.sw ? '#444444' : '#b45309',
          weight: 2 * f, opacity: 0.9,
          dashArray: [3 * f, 4 * f].join(' '), interactive: false
        }).addTo(this._ziel.gruppe);
      }
      /* Die Art steht als Buchstabe in der Marke, wie an der geplanten – nur
         weiß auf der Streckenfarbe statt dunkel auf Weiß. Der gewöhnliche
         Trassenpunkt bleibt der leere Kreis: er ist die Regel, und ein
         Buchstabe an jedem Punkt machte die besonderen unsichtbar. */
      const kurz = istKurz(pt);
      const marke = L.marker([pt.lat, pt.lng], {
        pane: 'fbp-griffe', interactive: this.interaktiv, keyboard: false,
        icon: L.divIcon({
          className: 'fbp-punkt-icon',
          html: `<span class="fbp-istpunkt${kurz ? ' mit-kurz' : ''}${treff ? ' treffpunkt' : ''}` +
                `${pt.art === 'offen' ? ' kurz-offen' : ''}" style="${farbStil(st.farbe)}"` +
                /* Das „?“ steht für „Art noch offen“ – im Review hielt ein Helfer
                   es für eine Störung. Am Rechner erklärt es der Titel; am
                   Telefon schlägt der Tipp die Punktkarte mit der Frage „Was ist
                   hier?“ auf. */
                `${pt.art === 'offen' ? ' title="Art noch offen – antippen und festlegen"' : ''}>` +
                `${escapeHtml(kurz)}</span>`,
          iconSize: [18, 18], iconAnchor: [9, 9]
        })
      }).addTo(this._ziel.gruppe)
        .bindTooltip(() => this._istTooltip(s, pt),
          { direction: 'top', className: 'fbp-tooltip', offset: [0, -8] });
      if (this.interaktiv) {
        /* Am Bauort gibt es kein Überfahren, also keinen Tooltip – der Tipp
           auf die Marke schlägt statt dessen die Punktkarte auf. */
        marke.on('click', e => {
          L.DomEvent.stop(e);
          if (this.baumodus && !this.zeichenModus && !this.istSetzModus) this.aufIstPunktWahl(s, pt);
        });
      }
    }
  }

  /**
   * Ein gesetztes Schild aus der Deckung der schon stehenden schieben und –
   * auf dem Blatt – in den Rahmen holen. Verändert `feld` und gibt die
   * Verschiebung zurück.
   *
   * Bis zur vierten Runde wurde hier dreimal senkrecht ausgewichen und danach
   * in den Rahmen zurückgeholt. Im Review half das nicht: das Schild wich nach
   * oben aus, stieß an die Blattkante, wurde zurück auf das Nachbarschild
   * geschoben – und ausgerechnet „⚠ Prüfung nicht bestanden“ lag in allen vier
   * Formaten darunter. Jetzt wird die nächste freie Stelle gesucht, in jeder
   * Richtung und mit dem Rahmen als Bedingung statt als Nachgang: Anwärter
   * sind die Lagen, in denen das Schild bündig an einem stehenden Schild oder
   * an der Blattkante anliegt, je waagerecht und senkrecht kombiniert. Die
   * nächste freie unter ihnen ist die kürzeste Verschiebung, die es gibt –
   * eine freie Stelle, die an nichts anliegt, ließe sich näher an den Anfang
   * rücken. Gibt es keine freie, gewinnt die geringste Deckung.
   */
  _schildSchieben(feld, belegt, ecke, gegenecke, weich = null, stiel = null) {
    const { breite, hoehe } = feld;
    const start = { x: feld.x, y: feld.y };
    const rahmen = !this.interaktiv;
    /* Ein Schild, das breiter ist als das Blatt, kann nicht hinein – dann
       gilt die Kante in dieser Richtung nicht. */
    const passtX = rahmen && breite < gegenecke.x - ecke.x;
    const passtY = rahmen && hoehe < gegenecke.y - ecke.y;
    const klemmeX = x => passtX ? Math.min(Math.max(x, ecke.x), gegenecke.x - breite) : x;
    const klemmeY = y => passtY ? Math.min(Math.max(y, ecke.y), gegenecke.y - hoehe) : y;
    const xs = new Set([klemmeX(start.x)]), ys = new Set([klemmeY(start.y)]);
    for (const r of belegt) {
      xs.add(klemmeX(r.x - breite)); xs.add(klemmeX(r.x + r.breite));
      ys.add(klemmeY(r.y - hoehe)); ys.add(klemmeY(r.y + r.hoehe));
    }
    const anwaerter = [];
    for (const x of xs) for (const y of ys) {
      anwaerter.push({ x, y, weg: Math.hypot(x - start.x, y - start.y) });
    }
    anwaerter.sort((a, b) => a.weg - b.weg);
    /* Jede Überdeckung eines stehenden Schildes zählt als Fehler, gleich wie
       klein: ein Schild, das das andere nur streift, verdeckt dessen Namen.
       Teurer als alles Weiche unten – der Name der Strecke gehört auf das
       Blatt, die Trasse darunter lässt sich noch ablesen. */
    const deckung = (x, y, grenze) => {
      let u = 0;
      for (const r of belegt) {
        const f = ueberdeckung({ x, y, breite, hoehe }, r);
        if (f) u += SCHILD_FEHLER + f;
        if (u >= grenze) break;
      }
      return u;
    };
    /* Trassen und Marken sind weicher: bis hierher wurde nur den Schildern
       ausgewichen, und das verschobene Schild lag dann auf der eigenen oder
       der Nachbartrasse (Lagekarte, A4 quer: von neun Strecken nur Stummel).
       Geprüft wird nur dort, wo ein Anwärter in Reichweite des Startplatzes
       liegt – wer weiter weg landen müsste, hängt ohnehin nicht mehr an seiner
       Strecke, und die Rechnung über alle Trassen kostet bei sechzehn
       Schildern spürbar. */
    const reichX = 3 * breite, reichY = 3 * hoehe;
    const imFenster = a => Math.abs(a.x - start.x) <= reichX && Math.abs(a.y - start.y) <= reichY;
    let nah = null;
    if (weich) {
      const fx1 = start.x - reichX, fx2 = start.x + breite + reichX;
      const fy1 = start.y - reichY, fy2 = start.y + hoehe + reichY;
      nah = {
        segmente: weich.segmente.filter(n =>
          !(n.x2 < fx1 || n.x1 > fx2 || n.y2 < fy1 || n.y1 > fy2)),
        marken: weich.marken.filter(q =>
          q.x >= fx1 - weich.markeHalb && q.x <= fx2 + weich.markeHalb &&
          q.y >= fy1 - weich.markeHalb && q.y <= fy2 + weich.markeHalb),
        markeHalb: weich.markeHalb
      };
    }
    const weiches = (x, y) => {
      if (!nah) return 0;
      const r = { x, y, breite, hoehe };
      const x2 = x + breite, y2 = y + hoehe;
      let u = 0;
      for (const n of nah.segmente) {
        if (n.x2 < x || n.x1 > x2 || n.y2 < y || n.y1 > y2) continue;
        if (strichSchneidet(n.a, n.b, r)) u += SCHILD_TRASSE;
      }
      for (const q of nah.marken) {
        if (q.x < x - nah.markeHalb || q.x > x2 + nah.markeHalb) continue;
        if (q.y < y - nah.markeHalb || q.y > y2 + nah.markeHalb) continue;
        u += SCHILD_MARKE;
      }
      return u;
    };
    /* Ein abgerücktes Schild hängt mit einem Leitstrich an seiner Trasse, und
       der folgt dem Schild, wohin es rückt. Ohne diese Rechnung schob die
       Nachbesserung ein Schild aus der Deckung – und sein Strich lief danach
       quer über das Schild daneben, dem die Suche vorher ausgewichen war. */
    const stielKosten = (x, y) => {
      if (!stiel) return 0;
      const cx = x + breite / 2, cy = y + hoehe / 2;
      const d = Math.hypot(cx - stiel.stelle.x, cy - stiel.stelle.y);
      if (d < 1) return 0;
      const ux = (cx - stiel.stelle.x) / d, uy = (cy - stiel.stelle.y) / d;
      const laenge = d - randAbstand(ux, uy, breite, hoehe);
      let u = 0;
      if (laenge > 0) {
        const von = { x: stiel.stelle.x + ux * laenge * 0.25, y: stiel.stelle.y + uy * laenge * 0.25 };
        const bis = { x: stiel.stelle.x + ux * laenge, y: stiel.stelle.y + uy * laenge };
        for (const r of belegt) if (strichSchneidet(von, bis, r)) u += SCHILD_STIEL;
      }
      for (const t of stiel.stiele) if (strichSchneidet(t.a, t.b, { x, y, breite, hoehe })) u += SCHILD_STIEL;
      return u;
    };
    let bestes = null, geprueft = 0;
    for (const a of anwaerter) {
      if (nah && !imFenster(a)) continue;
      if (nah && ++geprueft > 400) break;
      const u = deckung(a.x, a.y, bestes ? bestes.u : Infinity) + weiches(a.x, a.y) + stielKosten(a.x, a.y);
      if (!bestes || u < bestes.u) bestes = { ...a, u };
      if (!u) break;
    }
    /* Kein Anwärter in Reichweite: wie früher nach den Schildern allein. */
    if (!bestes) {
      for (const a of anwaerter) {
        const u = deckung(a.x, a.y, bestes ? bestes.u : Infinity);
        if (!bestes || u < bestes.u) bestes = { ...a, u };
        if (!u) break;
      }
    }
    feld.x = bestes.x; feld.y = bestes.y;
    return { x: bestes.x - start.x, y: bestes.y - start.y };
  }

  /** Liegt auf dem Feld eine Trasse oder eine Marke? */
  _schildTrifft(feld, segmente, marken, markeHalb) {
    const x2 = feld.x + feld.breite, y2 = feld.y + feld.hoehe;
    for (const n of segmente) {
      if (n.x2 < feld.x || n.x1 > x2 || n.y2 < feld.y || n.y1 > y2) continue;
      if (strichSchneidet(n.a, n.b, feld)) return true;
    }
    for (const q of marken) {
      if (q.x >= feld.x - markeHalb && q.x <= x2 + markeHalb &&
          q.y >= feld.y - markeHalb && q.y <= y2 + markeHalb) return true;
    }
    return false;
  }

  _istTooltip(s, pt) {
    const soll = sollZuIst(s, pt);
    const abw = soll ? distanz(soll, pt) : null;
    return `<b>Gebaut</b> – ${escapeHtml(punktartText(pt))}` +
      (pt.name ? `<br>${escapeHtml(pt.name)}` : '') +
      (abw !== null ? `<br>${escapeHtml(formatLaenge(abw))} vom geplanten Punkt`
                    : '<br>zusätzlich zur Planung') +
      (pt.bemerkung ? `<br>${escapeHtml(pt.bemerkung)}` : '');
  }

  /**
   * Sucht jedem abgerückten Streckenschild seinen Platz.
   *
   * Ein fester Versatz reicht dafür nicht: auf einer Lage mit sechzehn
   * Strecken landet das Schild dann zwar neben seiner eigenen Trasse, aber auf
   * der Nachbartrasse oder auf dem Schild daneben. Gesucht wird deshalb im
   * Bildraum der fertigen Karte – Stelle an der Trasse, Richtung, Weite – und
   * bewertet, was der Platz verdeckt. Gesetzt wird der günstigste; ist alles
   * belegt, der am wenigsten schlechte. Ein Schild weniger wäre die
   * schlechtere Lösung: der Name der Strecke gehört auf das Blatt.
   *
   * Die Schilder kommen in Zeichenreihenfolge dran und weichen einander in
   * dieser Reihenfolge aus. Wer zuerst steht, steht gut – das ist willkürlich,
   * aber gleichbleibend, und ein Schild, das bei jedem Neuzeichnen woanders
   * steht, wäre auf dem Bildschirm nicht auszuhalten.
   */
  /**
   * Die Flächen, die am Bildschirm über der Karte liegen: Zoom, Maßstab,
   * Kartenoptionen, Werkzeuge, Statusleiste und die Hinweisleiste des
   * Zeichnens – in Kartenpunkten wie die Schilder. Auf dem Blatt gibt es sie
   * nicht. Im Review stand „im Bau“ unten halb unter der MGRS-Leiste und
   * „⚠ 1 Abw.“ unter dem Kasten der Kartenoptionen: die Platzsuche kannte
   * nur Trassen, Marken und andere Schilder.
   */
  _sperrflaechen() {
    const behaelter = this.karte.getContainer();
    const r0 = behaelter.getBoundingClientRect();
    if (!r0.width || !r0.height) return [];
    /* Auf dem Blatt liegen ebenfalls Kästen über der Karte: die Gitterangabe
       („UTMREF (MGRS) 32U PC · 1-km-Gitter“) als Steuerelement der Karte, und
       außerhalb von ihr Nordpfeil, Maßstab und die Namensnennung der
       Kartengrundlage im Rahmen des Blattes. Die Liste hier war dort leer –
       im Review lagen Schilder darunter, und auf A4 quer ging der Name einer
       Strecke verloren. Das Blatt ist verkleinert eingesetzt (`karten-inner`),
       die Maße werden deshalb auf Kartenpunkte zurückgerechnet. */
    const mass = this.interaktiv ? 1 : r0.width / (behaelter.offsetWidth || r0.width || 1);
    const wurzel = this.interaktiv
      ? behaelter.closest('.kartenbereich') || behaelter
      : behaelter.closest('.karten-rahmen') || behaelter;
    const felder = [];
    for (const e of wurzel.querySelectorAll(this.interaktiv
      ? '.kartenoptionen, .statusleiste, .werkzeuge, .zeichen-hinweis, ' +
        '.leaflet-control-zoom, .leaflet-control-scale, .leaflet-control-attribution'
      : '.gitter-info, .karten-nord, .karten-massstab, .karten-quelle, .karten-fehlt')) {
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const x1 = Math.max(r.left, r0.left), y1 = Math.max(r.top, r0.top);
      const x2 = Math.min(r.right, r0.right), y2 = Math.min(r.bottom, r0.bottom);
      if (x2 <= x1 || y2 <= y1) continue;
      const lo = this.karte.containerPointToLayerPoint(
        [(x1 - r0.left) / mass, (y1 - r0.top) / mass]);
      felder.push({ x: lo.x, y: lo.y, breite: (x2 - x1) / mass, hoehe: (y2 - y1) / mass });
    }
    return felder;
  }

  /**
   * Die Platzsuche noch einmal laufen lassen, weil sich auf dem Blatt etwas
   * geändert hat, das sie kennen muss: die Gitterangabe entsteht nach dem
   * Ausschnitt, der Maßstab bekommt seine Breite, wenn die Kacheln da sind.
   * Ohne den Anstoß wäre die Sperrfläche beim Setzen der Schilder noch nicht
   * dagewesen.
   */
  schilderNeu() {
    this._schilderZoom = null;
    this._schilderVersuche = 0;
    this._schilderKompaktLauf = 0;
    this._schilderSetzen();
  }

  /** Wie viele Schilder die Platzsuche verkürzen musste (siehe `kompakt`) */
  kompakteSchilder() {
    return this._schilder.filter(x => x.kompakt).length;
  }

  /** Steht das Schild trotz der Suche auf einem stehenden, unter einer
   *  Sperrfläche oder über der Blattkante? */
  _schildEng(feld, belegt, ecke, gegenecke) {
    if (belegt.some(r => ueberdeckung(feld, r) > 0)) return true;
    if (this.interaktiv) return false;
    return feld.x < ecke.x - 0.5 || feld.y < ecke.y - 0.5 ||
      feld.x + feld.breite > gegenecke.x + 0.5 || feld.y + feld.hoehe > gegenecke.y + 0.5;
  }

  _schilderSetzen() {
    const zoom = this.karte.getZoom();
    if (!this._schilder.length || zoom === undefined) return;
    const sperren = this._sperrflaechen();
    /* Auf der Arbeitskarte im Baumodus wird das Schild kürzer, wo die Karte
       eng ist: unter 600 px Breite (Tablet hochkant: 448 px, das Schild stand
       mit 150 × 120 px über den Punkten, die der Trupp antippen will) oder ab
       acht Strecken (neun Schilder lagen über den Punktnummern ihrer eigenen
       Trassen). Name, Stand und Warnung bleiben, Länge und Bedarf stehen in
       der Liste. Verkürzt wird nur – ausgewichen wird nicht: der Nutzer
       schiebt die Karte unter dem Schild weg, und ein Schild, das nach einem
       Zoom um einer Marke willen woandershin sprang, wäre nicht auszuhalten. */
    const arbeitKompakt = this.interaktiv && this.baumodus &&
      (this.karte.getContainer().offsetWidth < 600 || this._schilder.length >= 8);
    const sperrStand = sperren.map(r =>
      [r.x, r.y, r.breite, r.hoehe].map(Math.round).join(',')).join(';') + `|${arbeitKompakt}`;
    /* Gerechnet wird in Kartenpunkten, und die stehen beim Ziehen still – nur
       eine andere Zoomstufe (oder ein neuer Zeichenlauf) ergibt eine andere
       Lage. Ohne diese Schranke liefe die Suche bei jedem Verschieben mit. Ein
       Verschieben ändert auch die Sperrflächen nicht, sie liegen am Rahmen und
       in Kartenpunkten nur dann anders, wenn der Rahmen es tut (aufgeklappte
       Optionen, gedrehtes Gerät). */
    if (this._schilderZoom === zoom && this._schilderSperre === sperrStand) return;
    this._schilderSperre = sperrStand;
    if (this.interaktiv) {
      for (const sch of this._schilder) {
        const el = sch.marke.getElement();
        const ka = el && el.querySelector('.strecken-mass');
        if (ka) ka.classList.toggle('kompakt', arbeitKompakt);
      }
    }
    const pkt = p => this.karte.latLngToLayerPoint(L.latLng(p.lat, p.lng));
    const zuege = this._linienzuege.map(z => z.map(pkt));
    const marken = this._punktmarken.map(pkt);
    const faktor = kartenSchrift(this.karte);
    const markeHalb = 11 * faktor;
    /* Die Trassenstücke einmal mit ihren Grenzen: `_schildSchieben` fragt sie
       je Schild ab. */
    const segmente = [];
    for (const z of zuege) {
      for (let i = 1; i < z.length; i++) {
        const a = z[i - 1], b = z[i];
        segmente.push({ a, b, x1: Math.min(a.x, b.x), x2: Math.max(a.x, b.x),
          y1: Math.min(a.y, b.y), y2: Math.max(a.y, b.y) });
      }
    }
    /* Am Bildschirm bleibt es bei der Rechnung nach den Schildern allein: dort
       schiebt der Nutzer die Karte unter dem Schild weg, und eine Verschiebung
       um einer Marke willen sprang beim nächsten Zoom woandershin. */
    const weich = this.interaktiv ? null : { segmente, marken, markeHalb };
    /* Die Sperrflächen stehen von Anfang an unter den belegten Plätzen: so
       weicht auch das nicht abgerückte Schild ihnen aus (`_schildSchieben`),
       und das abgerückte zahlt zusätzlich `KOST_SPERRE`. */
    const belegt = [...sperren];
    let gesetzt = 0;
    /* Schilder, die auch nach der Suche auf einem anderen oder unter einer
       Sperrfläche stehen oder über der Blattkante – siehe unten. */
    const eng = [];
    /* Die Leitstriche der schon gesetzten Schilder, als Strecken in Kartenpunkten. */
    const stiele = [];
    /* Das Blatt in Kartenpunkten. Auf der Druckkarte ist das die Kante, an der
       der Ausdruck aufhört; am Bildschirm der Ausschnitt, den man gerade sieht
       (und der beim Schieben nicht neu gesucht wird – siehe oben). */
    const ecke = this.karte.containerPointToLayerPoint([0, 0]);
    const groesse = this.karte.getSize();
    const gegenecke = this.karte.containerPointToLayerPoint([groesse.x, groesse.y]);

    /* Schilder mit Warnung kommen zuerst an die Reihe und stehen damit dort,
       wo sie hingehören; die anderen weichen ihnen aus. Sonst entscheidet die
       Zeichenreihenfolge, und im Review lag „Prüfung nicht bestanden“ unter
       dem Schild der Nachbarstrecke, nur weil die früher gezeichnet war. Die
       Sortierung ist stabil: untereinander bleibt es bei der Reihenfolge. */
    const reihe = [...this._schilder].sort((a, b) => (b.vorrang ? 1 : 0) - (a.vorrang ? 1 : 0));
    for (const schild of reihe) {
      const wurzel = schild.marke.getElement();
      const fahne = wurzel && wurzel.querySelector('.strecken-fahne');
      const kasten = fahne && fahne.querySelector('.strecken-mass');
      if (!kasten) continue;
      const breite = kasten.offsetWidth, hoehe = kasten.offsetHeight;
      if (!breite || !hoehe) continue;
      let abstand = schild.abstand;
      if (!abstand) {
        /* Ein Schild, das einmal abgerückt war, steht beim nächsten Lauf wieder
           an seinem Ankerpunkt, bevor gemessen wird. */
        if (this._schildRueckbar) {
          fahne.classList.remove('abgesetzt');
          schild.marke.setLatLng(schild.anker);
        }
        /* Wo das Schild steht, wird gemessen und nicht aus `translate(-50%,
           -168%)` gerechnet: der Kasten steht in einer Zeile und sitzt auf
           deren Grundlinie, die Rechnung lag damit um eine halbe Höhe daneben.
           Gemessen am Bildschirm und auf Kartenpunkte zurückgerechnet – die
           Druckkarte ist verkleinert eingesetzt. Geschoben wird über `left`
           und `top` – die Verschiebung des Stilbogens bleibt davon unberührt,
           und anders als ein Rand verschiebt das die Zeile nicht mit. */
        kasten.style.position = kasten.style.left = kasten.style.top = '';
        const rahmen = this.karte.getContainer().getBoundingClientRect();
        const mass = rahmen.width / (this.karte.getContainer().offsetWidth || rahmen.width || 1);
        const k = kasten.getBoundingClientRect();
        const lo = this.karte.containerPointToLayerPoint(
          [(k.left - rahmen.left) / mass, (k.top - rahmen.top) / mass]);
        const feld = {
          x: lo.x - SCHILD_LUFT, y: lo.y - SCHILD_LUFT,
          breite: breite + 2 * SCHILD_LUFT, hoehe: hoehe + 2 * SCHILD_LUFT
        };
        const schub = this._schildSchieben(feld, belegt, ecke, gegenecke, weich);
        /* Liegt das Schild danach noch auf einer Trasse oder einer Marke, ist
           „an der Strecke stehen lassen“ die falsche Antwort: auf dem Blatt
           verdeckte es den Verlauf, den man dort lesen will (neun Strecken auf
           A4 quer, bei den kurzen nur Stummel). Dann rückt es ab und sucht wie
           ein abgerücktes – mit Leitstrich zurück auf seine Trasse. */
        const liegtAuf = this._schildRueckbar && schild.punkte.length >= 2 &&
          this._schildTrifft(feld, segmente, marken, markeHalb);
        if (!liegtAuf) {
          if (schub.x || schub.y) {
            kasten.style.position = 'relative';
            kasten.style.left = `${schub.x.toFixed(1)}px`;
            kasten.style.top = `${schub.y.toFixed(1)}px`;
          }
          if (this._schildEng(feld, belegt, ecke, gegenecke)) eng.push({ schild, kasten });
          belegt.push(feld);
          gesetzt++;
          continue;
        }
        kasten.style.position = kasten.style.left = kasten.style.top = '';
        abstand = SCHILD_ABSTAND[1];
      }
      const zug = schild.punkte.map(pkt);
      const grund = abstand * faktor;
      const reichweite = grund * 3.2 + Math.hypot(breite, hoehe);
      let bestes = null;

      for (let si = 0; si < SCHILD_STELLEN.length; si++) {
        const stelle = stelleAufZug(zug, SCHILD_STELLEN[si]);
        if (!stelle) continue;
        /* Nur die Nachbarschaft wird geprüft. Ohne die Vorauswahl liefe die
           Suche über jeden Abschnitt jeder Trasse – bei sechzehn Strecken und
           hundert Anwärtern je Schild ist das die Rechnung, die das Zeichnen
           spürbar macht. */
        const nah = [];
        for (const z of zuege) {
          for (let i = 1; i < z.length; i++) {
            const a = z[i - 1], b = z[i];
            const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x);
            const y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
            if (x1 - reichweite > stelle.x || x2 + reichweite < stelle.x) continue;
            if (y1 - reichweite > stelle.y || y2 + reichweite < stelle.y) continue;
            /* Mit den Grenzen des Abschnitts: die grobe Abfrage davor wirft in
               der Schleife darunter neun von zehn Anwärtern weg, bevor die
               genaue Schnittrechnung überhaupt anläuft. */
            nah.push({ a, b, x1, x2, y1, y2 });
          }
        }

        for (let wi = 0; wi < SCHILD_WEITEN.length; wi++) {
          for (let di = 0; di < SCHILD_DREHUNG.length; di++) {
            for (const seite of [1, -1]) {
              const bogen = SCHILD_DREHUNG[di] * Math.PI / 180;
              const lx = -stelle.ty * seite, ly = stelle.tx * seite;
              const vx = lx * Math.cos(bogen) - ly * Math.sin(bogen);
              const vy = lx * Math.sin(bogen) + ly * Math.cos(bogen);
              const weite = grund * SCHILD_WEITEN[wi];
              /* Je Achse die halbe eigene Kante dazu: so liegt die Kante des
                 Schildes um `weite` von der Trasse ab und nicht seine Mitte. */
              const dx = vx * (breite / 2 + weite), dy = vy * (hoehe / 2 + weite);
              const zentrum = { x: stelle.x + dx, y: stelle.y + dy };
              const feld = {
                x: zentrum.x - breite / 2 - SCHILD_LUFT, y: zentrum.y - hoehe / 2 - SCHILD_LUFT,
                breite: breite + 2 * SCHILD_LUFT, hoehe: hoehe + 2 * SCHILD_LUFT
              };
              /* Die gewohnte Lage ist der erste Anwärter; jede Abweichung
                 kostet etwas. Nach unten weisende Schilder kosten extra: dort
                 sucht niemand die Beschriftung einer Linie. */
              let kosten = si * 7 + di * 5 + wi * 11 + (seite < 0 ? 2 : 0) + (vy > 0 ? 6 : 0);
              /* Sobald ein Anwärter teurer ist als der beste bisher, braucht er
                 nicht zu Ende gerechnet zu werden. Auf einer Lage mit zwei
                 Dutzend Strecken macht das den Unterschied zwischen einem
                 flüssigen und einem stockenden Neuzeichnen. */
              const grenze = bestes ? bestes.kosten : Infinity;
              if (kosten >= grenze) continue;
              const fx2 = feld.x + feld.breite, fy2 = feld.y + feld.hoehe;
              if (feld.x < ecke.x || feld.y < ecke.y ||
                  fx2 > gegenecke.x || fy2 > gegenecke.y) kosten += KOST_RAND;
              if (kosten >= grenze) continue;

              for (const n of nah) {
                if (n.x2 < feld.x || n.x1 > fx2 || n.y2 < feld.y || n.y1 > fy2) continue;
                if (strichSchneidet(n.a, n.b, feld)) {
                  kosten += KOST_TRASSE;
                  if (kosten >= grenze) break;
                }
              }
              if (kosten >= grenze) continue;

              for (const q of marken) {
                if (q.x < feld.x - markeHalb || q.x > fx2 + markeHalb) continue;
                if (q.y < feld.y - markeHalb || q.y > fy2 + markeHalb) continue;
                kosten += KOST_MARKE;
                if (kosten >= grenze) break;
              }
              if (kosten >= grenze) continue;

              for (const r of belegt) {
                const u = ueberdeckung(feld, r);
                if (u) kosten += KOST_SCHILD + u / 25;
              }
              if (kosten >= grenze) continue;
              for (const r of sperren) {
                if (ueberdeckung(feld, r)) kosten += KOST_SPERRE;
              }
              if (kosten >= grenze) continue;

              /* Der Leitstrich vom Schild zurück auf die Trasse. Geprüft wird
                 er erst ab einem Viertel seiner Länge: an seinem Anfang liegt
                 er auf der eigenen Trasse, dorthin zeigt er ja. */
              const stiel = Math.hypot(dx, dy) - randAbstand(vx, vy, breite, hoehe);
              const von = { x: stelle.x + vx * stiel * 0.25, y: stelle.y + vy * stiel * 0.25 };
              const bis = { x: stelle.x + vx * stiel, y: stelle.y + vy * stiel };
              const sx1 = Math.min(von.x, bis.x), sx2 = Math.max(von.x, bis.x);
              const sy1 = Math.min(von.y, bis.y), sy2 = Math.max(von.y, bis.y);
              for (const n of nah) {
                if (n.x2 < sx1 || n.x1 > sx2 || n.y2 < sy1 || n.y1 > sy2) continue;
                if (kreuzt(von, bis, n.a, n.b)) {
                  kosten += KOST_STIEL;
                  if (kosten >= grenze) break;
                }
              }
              if (kosten >= grenze) continue;
              for (const r of belegt) if (strichSchneidet(von, bis, r)) kosten += KOST_STIEL_SCHILD;
              if (kosten >= grenze) continue;
              /* Und das Schild selbst auf dem Strich eines gesetzten: die
                 Schilder kommen nacheinander dran, und der Strich des ersten
                 war für die späteren sonst unsichtbar. */
              for (const t of stiele) if (strichSchneidet(t.a, t.b, feld)) kosten += KOST_STIEL_SCHILD;

              if (kosten < grenze) bestes = { kosten, stelle, feld, dx, dy, vx, vy, stiel };
              if (bestes.kosten === 0) break;
            }
            if (bestes.kosten === 0) break;
          }
          if (bestes.kosten === 0) break;
        }
        if (bestes && bestes.kosten === 0) break;
      }
      if (!bestes) continue;

      /* Eine Nachbesserung nach der Suche, gegen das Ergebnis gerechnet und
         nicht gegen die Anwärter. Im Review lag „FFK BW-Stelle“ trotz der
         Kosten über dem Schild der Nachbarstrecke – wenn alle Anwärter
         schlecht sind, gewinnt eben ein schlechter –, und auf der Lagekarte
         stand ein Schild halb über der Blattkante, ohne Namen. Das Schild
         rückt an die nächste freie Stelle, auf dem Blatt innerhalb des
         Rahmens (`_schildSchieben`). Am Bildschirm gilt kein Rahmen: dort ist
         er nur der Ausschnitt von eben, und ein Schild, das an dessen Rand
         klebt, stünde nach dem Verschieben mitten in der Karte, weit weg von
         seiner Trasse. Der Leitstrich folgt. */
      const feld = { ...bestes.feld };
      const schub = this._schildSchieben(feld, belegt, ecke, gegenecke, weich,
        { stelle: bestes.stelle, stiele });
      bestes.dx += schub.x; bestes.dy += schub.y;
      bestes.feld = feld;
      const weg = Math.hypot(bestes.dx, bestes.dy);
      if ((schub.x || schub.y) && weg > 0) {
        bestes.vx = bestes.dx / weg; bestes.vy = bestes.dy / weg;
        bestes.stiel = weg - randAbstand(bestes.vx, bestes.vy, breite, hoehe);
      }

      /* Das Schild hängt an seiner Marke, die Marke wandert auf die gewählte
         Stelle der Trasse: so sitzt die Pfeilspitze auf der Linie, und Schild
         und Strich rechnen von derselben Stelle aus. */
      fahne.classList.add('abgesetzt');
      /* Der Ursprung von Schild und Leitstrich ist der Kopf der Textzeile in
         der Hülle und nicht die Marke selbst: die Hülle ist ein Inline-Element
         ohne Größe und sitzt eine Zeilenhöhe unter dem Ankerpunkt des Icons
         (auf der A4-Lagekarte rund zwölf Kartenpunkte). Die Marke wird um
         dieses Maß höher gesetzt, sonst rechnete die Suche von einer anderen
         Stelle aus, als an der das Schild hängt – ein Schild am unteren Rand
         ragte dadurch über den Rahmen, und der Pfeil saß neben der Linie. */
      const rahmenR = this.karte.getContainer().getBoundingClientRect();
      const massR = rahmenR.width / (this.karte.getContainer().offsetWidth || rahmenR.width || 1);
      const ursprung = (fahne.getBoundingClientRect().top - wurzel.getBoundingClientRect().top) / massR;
      schild.marke.setLatLng(this.karte.layerPointToLatLng(
        L.point(bestes.stelle.x, bestes.stelle.y - (Number.isFinite(ursprung) ? ursprung : 0))));
      fahne.style.setProperty('--dx', `${bestes.dx.toFixed(1)}px`);
      fahne.style.setProperty('--dy', `${bestes.dy.toFixed(1)}px`);
      fahne.style.setProperty('--laenge', `${Math.max(0, bestes.stiel).toFixed(1)}px`);
      fahne.style.setProperty('--winkel',
        `${(Math.atan2(bestes.vy, bestes.vx) * 180 / Math.PI).toFixed(1)}deg`);
      /* Ein Leitstrich über fremder Schilderschrift gilt wie ein Schild über
         dem anderen: „eng“, und das Schild wird verkürzt (unten), damit beim
         nächsten Lauf Platz bleibt. */
      const strich = bestes.stiel > 0 ? {
        a: { x: bestes.stelle.x, y: bestes.stelle.y },
        b: { x: bestes.stelle.x + bestes.vx * bestes.stiel, y: bestes.stelle.y + bestes.vy * bestes.stiel }
      } : null;
      const strichStoert = strich && (
        belegt.some(r => strichSchneidet(strich.a, strich.b, r)) ||
        stiele.some(t => strichSchneidet(t.a, t.b, bestes.feld)));
      if (strichStoert || this._schildEng(bestes.feld, belegt, ecke, gegenecke)) eng.push({ schild, kasten });
      belegt.push(bestes.feld);
      if (strich) stiele.push(strich);
      gesetzt++;
    }

    /* Wo das Blatt zu dicht ist, wird das Schild kleiner und nicht verdeckt.
       Im Review standen auf A4 quer bei 36 Strecken Schilder übereinander und
       unter dem Hinweis „Kartengrund fehlt“, und auf dem Papier fehlten für
       fünf Strecken Name und Stand – genau in der Lage, für die die Lagekarte
       da ist. Das verkürzte Schild behält Name, Stand und Warnungen und lässt
       Länge, Bedarf und die Zeile von Trupp und Uhrzeit weg; es greift nur dort,
       wo auch nach der Suche nichts frei ist, und nur auf dem Blatt – am
       Bildschirm hilft Zoomen. Danach läuft die Suche von vorn, denn die
       kleineren Schilder lassen den späteren Platz. Höchstens dreimal: ein
       Blatt, das auch verkürzt nicht aufgeht, bleibt, wie es ist. */
    if (this._schildRueckbar && eng.length && (this._schilderKompaktLauf || 0) < 3) {
      let neu = 0;
      for (const { schild, kasten } of eng) {
        if (schild.kompakt) continue;
        schild.kompakt = true; neu++;
        kasten.classList.add('kompakt');
      }
      if (neu) {
        this._schilderKompaktLauf = (this._schilderKompaktLauf || 0) + 1;
        this._schilderZoom = null;
        this._schilderSetzen();
        return;
      }
    }

    /* Erst wenn wirklich etwas gesetzt wurde, gilt die Zoomstufe als erledigt.
       Die Druckkarte hängt ihre Ebenen zurück, solange sie keinen Ausschnitt
       hat – zum `moveend` des `fitBounds` steht das Schild als Auftrag schon
       da, sein Kästchen im Baum aber noch nicht. Ohne den Nachlauf bliebe auf
       dem Blatt jedes Schild an seinem Ankerpunkt kleben. */
    if (gesetzt) { this._schilderZoom = zoom; return; }
    if (this._schilderNachlauf || this._schilderVersuche >= 4) return;
    this._schilderVersuche++;
    this._schilderNachlauf = setTimeout(() => {
      this._schilderNachlauf = null;
      this._schilderSetzen();
    }, 0);
  }

  /**
   * Ein Einfügegriff, der näher als ein Fingerbreit an einem Punkt sitzt,
   * ist nicht greifbar. Bei kurzen Abschnitten (unter ~90 px zwischen den
   * Punkten) liegt der Griff im Drittel nur 25 bis 30 px vom Punkt, und seine
   * Zone überdeckt den Rand der Punktzone – ein Handschuh, der den Punkt
   * greifen will, bleibt dann links oder rechts hängen. Er bleibt sichtbar,
   * nimmt aber keine Berührung mehr an; heranzoomen macht ihn wieder greifbar.
   * Das hängt am Zoom und nicht an der Planung, deshalb läuft es mit dem
   * Zoomwächter und nicht über die Signatur.
   */
  _griffeAbruecken() {
    const k = this.karte;
    if (k.getZoom() === undefined) return;
    this.gruppe.eachLayer(function suche(l) {
      if (l.eachLayer) { l.eachLayer(suche); return; }
      if (!l._enden || !l.getElement) return;
      const el = l.getElement();
      if (!el) return;
      const p = k.latLngToContainerPoint(l.getLatLng());
      const nah = l._enden.some(e => p.distanceTo(k.latLngToContainerPoint([e.lat, e.lng])) < GRIFF_MIND_PX);
      el.classList.toggle('zu-nah', nah);
    });
  }

  /**
   * Setzt die Kabelzeichen aller gezeichneten Strecken neu. Wird nach jedem
   * Zeichnen und nach jedem Zoom aufgerufen.
   */
  _kabelzeichenSetzen() {
    this.zeichenGruppe.clearLayers();
    const mpp = this._meterJePixel();
    if (!mpp) return;
    for (const auftrag of this._zeichenAuftraege) this._kabelzeichen(auftrag, mpp);
  }

  /** Meter je Bildschirmpunkt – ohne gesetzte Ansicht (Druckkarte vor
   *  fitBounds) gibt es noch keinen Maßstab, dann wartet das Zeichen aufs
   *  nächste zoomend. */
  _meterJePixel() {
    const k = this.karte;
    if (k.getZoom() === undefined) return null;
    const mitte = k.getCenter();
    const punkt = k.latLngToLayerPoint(mitte);
    return k.distance(mitte, k.layerPointToLatLng([punkt.x + 100, punkt.y])) / 100;
  }

  _kabelzeichen({ punkte, zeichen, farbe }, mpp) {
    if (punkte.length < 2) return;
    const f = this.strichFaktor;
    const kum = kumuliert(punkte);
    const laenge = kum[kum.length - 1];
    const bildlaenge = laenge / mpp;
    if (!(bildlaenge >= MIND_LAENGE * f)) return;

    const anzahl = Math.max(1, Math.round(bildlaenge / (ZEICHEN_ABSTAND * f)));
    for (let i = 0; i < anzahl; i++) {
      const pos = punktBeiLaenge(punkte, laenge * (i + 0.5) / anzahl);
      if (!pos) continue;
      const a = punkte[pos.index], b = punkte[pos.index + 1] || a;
      const pa = this.karte.latLngToLayerPoint([a.lat, a.lng]);
      const pb = this.karte.latLngToLayerPoint([b.lat, b.lng]);
      let winkel = Math.atan2(pb.y - pa.y, pb.x - pa.x) * 180 / Math.PI;
      // Beschriftete Zeichen dürfen nicht auf dem Kopf stehen
      if (zeichen.text && (winkel > 90 || winkel < -90)) winkel += 180;

      const stil = `--farbe:${farbe};--winkel:${winkel.toFixed(1)}deg;--mass:${f}`;
      const inhalt = zeichen.text
        ? `<span class="kabel-zeichen schrift" style="${stil}">${zeichen.text}</span>`
        : zeichen.stufe
          /* Die weiße Leiste nimmt die durchlaufende Linie unter dem Zeichen
             heraus; gezeichnet wird sie hier mitsamt der Stufe neu. */
          ? `<span class="kabel-zeichen stufe" style="${stil}"><svg viewBox="0 0 34 20">` +
            `<rect x="0" y="7.5" width="34" height="5"></rect><path d="${zeichen.stufe}"></path></svg></span>`
          : `<span class="kabel-zeichen" style="${stil}">${'<i></i>'.repeat(zeichen.striche)}</span>`;
      L.marker([pos.lat, pos.lng], {
        pane: this.karte.getPane('fbp-kabelzeichen') ? 'fbp-kabelzeichen' : 'fbp-strecken',
        interactive: false, keyboard: false,
        icon: L.divIcon({ className: 'fbp-kabelzeichen', html: inhalt, iconSize: null })
      }).addTo(this.zeichenGruppe);
    }
  }

  _zeichnePunkt(s, pt, i, gewaehlt, o, st = this._stil(s)) {
    const art = punktartById(pt.art);
    const nr = i + 1;
    const aktiv = gewaehlt && pt.id === this.aktiverPunkt;
    /* Die Raute der Querung trägt ihre Bauweise als Buchstaben: ob der Trupp
       dort Stangen stellt oder gräbt, muss auf der Karte ablesbar sein. */
    const bauweise = pt.art === 'querung' ? bauweiseById(pt.bauweise) : null;
    const klassen = ['fbp-punkt', `art-${pt.art}`, bauweise && bauweise.kurz ? `bw-${bauweise.id}` : '',
      gewaehlt ? 'gewaehlt' : '', aktiv ? 'aktiv' : ''].join(' ');
    const beschriftung = o.punktnummern === false ? '' : (art.kurz === '·' ? nr : `${nr}${art.kurz}`);

    /* Gezogen wird über `ziehen.js` und nicht über Leaflets `draggable`: am
       Finger erst nach Halten, damit ein Wisch über die gewählte Strecke die
       Karte verschiebt und nicht den Punkt. */
    const ziehbarHier = this.interaktiv && gewaehlt && !this.zeichenModus && !this.baumodus;
    const m = L.marker([pt.lat, pt.lng], {
      pane: 'fbp-griffe',
      keyboard: false,
      interactive: this.interaktiv,
      icon: L.divIcon({
        className: 'fbp-punkt-icon',
        html: `<span class="${klassen}" style="${farbStil(st.farbe)}">${beschriftung}</span>`,
        /* Deckt sich mit der Kreisgröße in app.css: der Kasten trägt die
           Marke mittig, damit der gewählte, größere Kreis auf demselben
           Koordinatenpunkt wächst und nicht daneben. */
        iconSize: [24, 24], iconAnchor: [12, 12]
      })
    }).addTo(this._ziel.gruppe);

    /* Die Bezeichnung steht unter der Marke – über ihr sitzt das taktische
       Zeichen, und die Nummer trägt die Marke selbst. Stünde der Name nur in
       der Punkttabelle, müsste am Bauplatz nachgeschlagen werden, welcher der
       gezeichneten Punkte „Rathaus“ ist. Abschaltbar bleibt sie trotzdem: auf
       einer eng geführten Trasse liegen die Schilder ineinander und verdecken
       den Verlauf, den der Trupp auf dem Blatt sucht. */
    if (pt.name && o.punktnamen !== false) {
      L.marker([pt.lat, pt.lng], {
        pane: 'fbp-labels', interactive: false, keyboard: false,
        icon: L.divIcon({
          className: 'fbp-label',
          html: `<span class="punkt-name" style="${farbStil(st.farbe)}">${escapeHtml(pt.name)}</span>`,
          iconSize: null
        })
      }).addTo(this._ziel.gruppe);
    }

    if (!this.interaktiv) return;

    m.on('click', e => {
      L.DomEvent.stop(e);
      /* Beim Zeichnen zählt der Tipp auf den Punkt einer ANDEREN Strecke als
         Punkt genau dort: eine zweite Strecke ab derselben Vermittlung oder
         demselben Endverzweiger ist der Normalfall. Im Audit schluckte die
         aufgeweitete Trefferfläche der Marke drei Tipps ohne jede Wirkung, und
         der Helfer hielt die Anwendung für hängend. Die eigene Strecke bleibt
         ausgenommen – ein Tipp auf den eben gesetzten Punkt ist ein Doppeltipp
         und kein zweiter Punkt. */
      if (this.zeichenModus) {
        if (s.id !== this.zeichenModus) {
          this._kartenKlick({ latlng: m.getLatLng(), originalEvent: e.originalEvent });
        }
        return;
      }
      /* Wer beim Setzen eines Ist-Punktes die geplante Marke trifft, sagt
         damit: genau hier. Der Tipp zählt als Kartentipp an dieser Stelle –
         sonst müsste er knapp neben die Marke zielen, und der Punkt läge dann
         zwei Meter neben dem, was gemeint war. */
      if (this.istSetzModus) return this._kartenKlick({ latlng: m.getLatLng(), originalEvent: e.originalEvent });
      this.waehle(s.id, pt.id);
      if (this.baumodus) this.aufSollPunkt(s, pt);
    });
    if (ziehbarHier) {
      ziehbar(this.karte, m, {
        start: () => store.schnappschuss(),
        ziehen: ll => { pt.lat = ll.lat; pt.lng = ll.lng; },
        ende: (ll, ausgang) => {
          store.aendern(() => { pt.lat = ll.lat; pt.lng = ll.lng; }, 'strecke', { undo: false });
          this.aufAenderung();
          const weg = distanz(ll, ausgang);
          /* Eine Meldung, nicht zwei – die zweite ersetzte die erste, ehe sie
             gelesen war. Ohne Weg hat sich nichts geändert, und der Trupp
             braucht keinen neuen Link. */
          if (weg >= 0.01) this.aufGezogen('verschoben', i, weg, s, bauBegonnen(s));
        }
      });
    } else if (!gewaehlt && !this.zeichenModus && !this.baumodus) {
      haltenOhneZiehen(m, () => this.aufHaltenUngewaehlt(s));
    }
    const zusatz = bauweise && bauweise.kurz ? ` · ${escapeHtml(bauweise.name)}` : '';
    m.bindTooltip(
      `<b>Punkt ${nr}</b> – ${art.name}${zusatz}${pt.name ? '<br>' + escapeHtml(pt.name) : ''}`,
      { direction: 'top', className: 'fbp-tooltip', offset: [0, -10] }
    );
  }

  /**
   * Taktisches Zeichen einer Punktart.
   *
   * Mit Punktmarke steht es über dem Punkt und nicht auf ihm: die Marke trägt
   * die Nummer, nach der am Bauplatz gesucht wird, und die darf das Zeichen
   * nicht zudecken. Die Zeichnung der Sammlung füllt nur das mittlere Viertel
   * ihrer Fläche – der Anker am unteren Rand setzt das Kästchen damit von selbst
   * bündig auf die Marke, ohne gerechneten Abstand. Ohne Marke gibt es nichts,
   * worauf es aufsitzen könnte; dann sitzt es mittig auf dem Punkt und ist die
   * Marke.
   *
   * Es hängt am Linienzug, nicht am Lagebild: es bleibt deshalb stehen, wenn die
   * taktischen Zeichen des Plans abgeschaltet sind, und wächst im Druck mit dem
   * Strichfaktor wie das Kabelzeichen und die Punktmarke – ein frei gesetztes
   * Zeichen wird statt dessen mit dem Blatt kleiner. Bei der halben Größe der
   * frei gesetzten Zeichen bliebe vom Kästchen auf A4 knapp drei Millimeter,
   * und die Verzweigung darin wäre auf dem Bauplatz nicht mehr zu erkennen.
   * Die Zeichengröße der Kartenoptionen gilt trotzdem: wer die Zeichen größer
   * stellt, meint auch dieses.
   *
   * Ein Schlagschatten steht bewusst nicht darauf: Firefox gibt Seitenbereiche
   * mit CSS-`filter` beim Drucken nicht aus, und das Zeichen deckt sich mit
   * seiner weißen Fläche ohnehin selbst frei.
   */
  _punktzeichen(pt, art, o, aufMarke) {
    const breite = Math.round(GRUNDBREITE * (o.symbolgroesse || 1) * this.strichFaktor);
    L.marker([pt.lat, pt.lng], {
      pane: 'fbp-zeichen', interactive: false, keyboard: false,
      icon: L.divIcon({
        className: 'fbp-punktzeichen',
        html: symbolSVG({ symbol: art.zeichen, breite, sw: this.sw }),
        iconSize: [breite, breite],
        iconAnchor: [breite / 2, aufMarke ? breite : breite / 2]
      })
    }).addTo(this._ziel.gruppe);
  }

  _tooltipText(s) {
    const k = kennzahlen(s);
    return `<b>${escapeHtml(s.name)}</b><br>${k.kabel.kurz} · ${formatLaenge(k.trasse)} Trasse` +
           `<br>Bedarf ${bedarfsHerkunft(k)}: ${formatLaenge(k.bedarf)}` +
           (k.strom && k.strom.querschnitt ? `<br>Querschnitt: ${querschnittText(k.strom.querschnitt)}` : '');
  }

  /** Auf eine Strecke zoomen */
  zeigeStrecke(sid, rand = { paddingTopLeft: [60, 150], paddingBottomRight: [60, 60] }) {
    const s = store.strecke(sid);
    if (!s || !s.punkte.length) return;
    /* Oben mehr Rand als an den anderen Seiten: das Schild steht über der
       Trasse und stünde sonst über der Kante des Ausschnitts. */
    if (s.punkte.length === 1) this.karte.setView([s.punkte[0].lat, s.punkte[0].lng], 16);
    else this.karte.fitBounds(L.latLngBounds(s.punkte.map(p => [p.lat, p.lng])), rand);
  }
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
