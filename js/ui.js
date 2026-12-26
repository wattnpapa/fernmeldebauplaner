// ui.js – Seitenleiste, Formulare, Dialoge

import {
  store, KABELTYPEN, VERLEGEARTEN, PUNKTARTEN, FARBEN,
  neuesZeichen, punktartById, kabelById, neueStrecke, neuerEinsatzabschnitt, abschnittById,
  neueZeichengruppe, zeichengruppeById, zeichenInGruppe,
  streckenIm, zeichenIm, zeichenSichtbar, streckeSichtbar, bilderBelegung, bildmarkenAn,
  flaechenIm, flaecheSichtbar, relaisstellenIm, relaisstelleSichtbar,
  streckenUnter, zeichenUnter, flaechenUnter, relaisstellenUnter,
  unterabschnitte, abschnitteGeordnet, abschnittTiefe, abschnittEltern, abschnittBaum,
  astHoehe, ABSCHNITT_EBENEN,
  projektListe, speicherBelegung, SPEICHER_KONTINGENT, dateisicherung, id, neuerPunkt,
  BAUSTAENDE, baustandById, mengeOderNichts, PLANPUNKTARTEN, planKennung, ladeAlle,
  baustandDerPlanung, zaehltZurUebergabe
} from './state.js';
import {
  kennzahlen, gesamtKennzahlen, segmentLaengen, kumuliert, escapeHtml, MELDUNG_UEBERFAELLIG_MIN,
  ueberfaelligSeit, ausfallNachfrageSeit, AUSFALL_NACHFRAGE_MIN, farbStil, farbStilSetzen
} from './strecken.js';
import { signatur } from './signatur.js';
import {
  formatLaenge, meter, toMGRS, toDDM, alleFormate, parseKoordinate, himmelsrichtung, distanz
} from './geo.js';
import {
  NETZFORMEN, LASTEINHEITEN, netzById, MAX_QUERSCHNITT,
  querschnittText, stromText, leistungText, prozentText, grenzText, massgebendText
} from './strom.js';
import {
  QUERUNGSARTEN, QUERUNG_BAUWEISEN, VS_GRADE, querungsartById, bauweiseById, massText, dtg,
  KABELRESERVE_STANDARD, fundstelleText,
  MATERIALGRUPPEN, MATERIALKATALOG, PRUEFARTEN
} from './vorschrift.js';
import { SYMBOLE, KATEGORIEN, symbolSVG, symbolById } from './symbols.js';
import {
  FLAECHENARTEN, AUFSTELLUNGEN, flaechenartById, flaechenVorschau, flaechenTitel, flaechenWert
} from './flaechen.js';
import {
  FREQUENZBAENDER, MIMO_ARTEN, POLARISATIONEN, MODULATIONEN,
  bandById, mimoById, gueltigeBandbreite, datenrateText, funkstrecke, azimutText,
  neuerFunkstandort
} from './richtfunk.js';
import { zwischenstandorte, zwischenText, kandidatText } from './richtfunkrelais.js';
import { ortSuchen, trefferKurz, ORTSSUCHE_QUELLE } from './ortssuche.js';
import { hoeheAn, profil, kachelbedarf, kachelfehlerVergessen } from './hoehe.js';
import { oberflaechenprofil, QUELLTEXT, ARTTEXT } from './oberflaeche.js';
import {
  eirpPruefung, bandById as regelBandById,
  leistungText as eirpLeistungText, massgebendText as eirpMassgebendText, abstandText
} from './frequenzen.js';
import { gelaendeurteil, meterText, urteilMerken, urteilLesen } from './funkrechnung.js';
import { profilSVG, profilLegendeHTML, profilVorbehalt } from './hoehenprofil.js';
import { peilungText, nordbezugText } from './missweisung.js';
import { bilderAufnehmen } from './bilder.js';
import { bildUrl, miniUrl } from './bildspeicher.js';
import * as io from './io.js';
import {
  oeffneBauauftrag, oeffneSammeldruck, oeffneLagekarte, oeffneBaudoku
} from './bauauftrag.js';
import { funksicht, sichtText, UMKREIS_STANDARD, UMKREIS_HOECHSTENS } from './funksicht.js';
/* `befundLesen` heißt in relais.js schon etwas anderes – hier umbenannt, damit
   an der Aufrufstelle steht, um welchen Befund es geht. */
import {
  pruefeQuerungen, schonEingetragen, QUERUNGS_QUELLE,
  befundLesen as querungsbefund, befundText as querungsbefundText
} from './querungspruefung.js';
import { zeichneFunksicht, zeichneZwischenraum, basiskarteById } from './map.js';
import {
  umfang as kachelUmfang, vorladen as kachelVorladen, bestand as kachelBestand,
  leeren as kachelVorratLeeren, abdeckung as kachelAbdeckung,
  HOECHSTENS as KACHEL_HOECHSTENS, PUFFER, ZOOM_VON, ZOOM_BIS
} from './kacheln.js';
import {
  BOS_BAENDER, GEGENSTELLEN, bosBandById, gegenstelleById, gegenstellenhoehe,
  strahlermasse, strahlerText, sichtweite, funkhorizont, GEGENGEWICHT_HINWEIS
} from './bosfunk.js';
import {
  ausbreitungText, masthoeheText, flaecheText, bestandText, ZONEN_ERKLAERUNG,
  UMKREIS_MINDESTENS as UMKREIS_MIN, UMKREIS_HOECHSTENS as UMKREIS_MAX, noetigeMasthoehe
} from './ausbreitung.js';
import { relaisTitel, relaisKurz, befundLesen, masthoeheFuer, rechenwerte } from './relais.js';
import {
  baukennzahlen, istPunkte, bauabschnitte, bauabschnittById, istZuSoll,
  istPunktSetzen, istArtSetzen, bauabschnittAnlegen, bauabschnittLoeschen, bauSichern,
  sollPunktGeloescht, bauUmkehren, bauBegonnen, bauzeile, baustrecke, baustreckeSetzen,
  aktiverBauabschnitt, bauabschnittAktivId, bauabschnittAktivSetzen, punktartText,
  quelleText, uhrzeit, ABWEICHUNG_SCHWELLE, ABSEITS_SCHWELLE, istSollZuordnen, offeneSollPunkte,
  materialzeilen, materialzeile, materialSetzen, materialFreiAnlegen, materialZeileLoeschen,
  materialSumme, materialSoll, baumeldungen,
  baumeldungAnlegen, baumeldungLoeschen, meldungenNachZeit,
  entstoerungAnlegen, uebergabewertZu, offeneStoerungen, teilstreckeText, messwertText, stammText,
  MESSGROESSEN,
  pruefungSichern, pruefzeilen, pruefzeileAnlegen, pruefzeileLoeschen, uebergabestand,
  absetzenVermerken, absetzstandGesamt, absenderText, truppAmGeraet, truppAmGeraetSetzen,
  nachtragSetzen, nachtragTag, nachtragBeobachten, zuletztVomBau, nachtragOffene, nachtragTagVon,
  nachtragFortsetzTag,
  tagKurz, abstandZurLinie,
  eigeneAbschnitte, fremderAbschnitt, auftragsTrupps, waehlbareAbschnitte, truppNichtAufgetragen,
  truppSchluessel, aufgetragenerTrupp, truppSchrittMerken, warTruppDieses,
  truppWahlOffen, truppFrageRuht, abschnittZahlen, abschnittUeberschneidung,
  eintraegeUmhaengen,
  ohneAbschnitt, ohneAbschnittText, ohneAbschnittZuordnen, eigenenAbschnittSichern
} from './baudoku.js';
import {
  vorschlag, truppText, befund, einspielen, berichtText, gleicherTrupp, eigenerVorgabe, codesLesen,
  nichtUebernommen, funkformel, verwerfFormel, GRUND_SCHON_DA, ablehnungsHinweis,
  papierText, uebergabeWarText, zaehlText
} from './baumeldung.js';
import {
  meldungAlsLink, laengenUrteil, meldungsCodeVon, meldungsCodeAus, meldungTraegt
} from './teilen.js';
/* Die Ortung liegt bei der Karte des Baumodus und wird von dort eingeführt –
   nicht umgekehrt: `baukarte.js` braucht nichts aus dieser Datei, was es nicht
   beim Start hereingereicht bekommt, und ein Ring zwischen beiden liefe beim
   Laden ins Leere. */
import { istPunktAusStandort, punktkarteOeffnen, bauzielNachfuehren, tippWink } from './baukarte.js';
import { VERSION } from './version.js';

let ctx = null;   // { karte, sl, zl, aufAenderung }

/* Wie man zurücknimmt, in den Worten des Geräts. „Strg+Z“ stand auch auf dem
   Telefon da, das keine Strg-Taste hat; der Knopf „↶“ oben ist dort der Weg.
   Und ehrlich über die Grenze: der Verlauf übersteht das Neuladen, aber nicht
   das Schließen des Fensters (`verlaufSichern` in state.js). */
const NUR_TOUCH = window.matchMedia('(pointer: coarse)').matches &&
  !window.matchMedia('(any-pointer: fine)').matches;
const RUECKGAENGIG_TEXT = NUR_TOUCH ? '„↶“ oben holt es zurück' : '„↶“ oben oder Strg+Z holt es zurück';
const RUECKGAENGIG_HTML = (NUR_TOUCH
  ? 'Rückgängig machen geht mit dem Knopf <b>↶</b> oben'
  : 'Rückgängig machen geht mit <b>↶</b> oben oder <kbd>Strg</kbd>+<kbd>Z</kbd>') +
  ' – auch nach dem Neuladen, solange das Browserfenster offen bleibt.';

export function initUI(kontext) { ctx = kontext; }

// ---------------------------------------------------------------- Hinweise

/** Eine Zeile „Kein Netz …“ in einem offenen Dialog führt dem Netz nach. Sie
 *  wurde beim Öffnen einmal gelesen – wer im Dialog stehen blieb, während das
 *  Netz kam oder ging, las weiter, was beim Öffnen galt. Die Horcher gehen,
 *  sobald der Inhalt aus der Seite ist. */
export function netzHinweisFuehren(zeile, inhalt) {
  const nachziehen = () => {
    if (!inhalt.isConnected) {
      window.removeEventListener('online', nachziehen);
      window.removeEventListener('offline', nachziehen);
      return;
    }
    zeile.hidden = navigator.onLine !== false;
  };
  zeile.hidden = navigator.onLine !== false;
  window.addEventListener('online', nachziehen);
  window.addEventListener('offline', nachziehen);
}

let hinweisTimer = null, hinweisWeg = null;
export function hinweis(text, art = 'info') {
  const box = document.getElementById('hinweisbox');
  box.textContent = text;
  box.className = 'hinweisbox ' + art;
  box.style.top = '';
  box.hidden = false;
  /* Quer und niedrig steht die Reiterzeile unter der Kopfzeile, wo die Meldung
     „oben“ sitzt, und machte „Auftrag“ drei Sekunden unlesbar. Sie rückt unter
     die Reiter – gemessen und nicht in CSS gerechnet, weil die Zeile je nach
     Modus (Sicherungsband, Baumodus) an anderer Höhe beginnt. Sie fängt keinen
     Tipp ab und deckt dann nur den Kopf der Liste. */
  /* `ueber-reiter` lässt sie dort stehen: nach einer Bestätigung in der
     Bau-Liste rollt die nächste offene Zeile an den oberen Listenrand, und die
     Pille unter den Reitern deckte deren „✓ wie geplant“ (quer, 667×375). Die
     Reiterzeile braucht in diesem Augenblick niemand – der Bau-Reiter ist ja
     aufgeschlagen –, die Pille fängt keinen Tipp ab. */
  if (art.includes('oben') && !art.includes('ueber-reiter') &&
      matchMedia('(orientation: landscape) and (max-height: 500px)').matches) {
    const reiter = document.querySelector('.reiter');
    const rr = reiter && reiter.getBoundingClientRect();
    const br = box.getBoundingClientRect();
    if (rr && rr.width > 0 && br.top < rr.bottom && br.bottom > rr.top) {
      box.style.top = Math.round(rr.bottom + 6) + 'px';
    }
  }
  /* Die Einblendung soll auch bei der zweiten Meldung in Folge anlaufen. Die
     Zeile darüber hat `an` bereits abgeräumt; dass sie gleich wieder gesetzt
     wird, sähe der Browser sonst als gar keine Änderung und startete nichts.
     Das Auslesen einer Maßangabe erzwingt die Neuberechnung dazwischen. */
  void box.offsetWidth;
  box.classList.add('an');
  clearTimeout(hinweisTimer);
  clearTimeout(hinweisWeg);
  /* Die Pille geht schneller, als sie kam, und `hidden` fällt erst danach:
     vorher wäre sie schlagartig weg, und das liest sich wie ein Aussetzer der
     Anzeige statt wie eine Meldung, die ihre Zeit hatte. Die Frist ist die
     Dauer aus --zeit-tipp mit etwas Luft. */
  hinweisTimer = setTimeout(() => {
    box.classList.add('geht');
    hinweisWeg = setTimeout(() => { box.hidden = true; box.classList.remove('an', 'geht'); }, 160);
  }, art === 'fehler' ? 6000 : 3200);
}

/**
 * Die Pille sofort abräumen, weil ihre Auskunft inzwischen an einer besseren
 * Stelle steht. Gebraucht wird das, wo eine Ankündigung läuft und das
 * Ergebnis kein Wort mehr braucht: „Position wird ermittelt …“ bliebe sonst
 * stehen, nachdem der Punkt längst steht und die Punktkarte ihn zeigt. Sie
 * geht denselben Weg wie nach Ablauf der Frist, damit kein Aussetzer der
 * Anzeige daraus wird.
 */
export function hinweisAus() {
  const box = document.getElementById('hinweisbox');
  clearTimeout(hinweisTimer);
  clearTimeout(hinweisWeg);
  if (box.hidden) return;
  box.classList.add('geht');
  hinweisWeg = setTimeout(() => { box.hidden = true; box.classList.remove('an', 'geht'); }, 160);
}

/**
 * Eine laufende Arbeit in derselben Pille zeigen wie die Meldungen – mit Balken
 * und ohne Frist. Eine Übernahme von zwanzig Bildern dauert länger als jede
 * Meldung stehen bleibt; verschwände die Ankündigung vorher, sähe es aus, als
 * sei nichts geschehen. Die abschließende Meldung über `hinweis()` ersetzt sie.
 *
 * @param {number} anteil zwischen 0 und 1
 */
export function fortschritt(text, anteil) {
  const box = document.getElementById('hinweisbox');
  clearTimeout(hinweisTimer);
  clearTimeout(hinweisWeg);
  let balken = box.querySelector('.fortschritt-balken');
  /* Beim ersten Stand wird die Pille aufgebaut und läuft ein; die folgenden
     Stände rücken nur Text und Balken weiter, sonst zuckte sie bei jedem Bild. */
  if (!balken || box.hidden || box.classList.contains('geht')) {
    box.innerHTML = '<span class="fortschritt-text"></span>' +
      '<span class="fortschritt-balken" role="progressbar" aria-valuemin="0" aria-valuemax="100">' +
      '<i></i></span>';
    box.className = 'hinweisbox info fortschritt';
    box.hidden = false;
    void box.offsetWidth;
    box.classList.add('an');
    balken = box.querySelector('.fortschritt-balken');
  }
  const prozent = Math.round(Math.max(0, Math.min(1, anteil)) * 100);
  box.querySelector('.fortschritt-text').textContent = text;
  balken.setAttribute('aria-valuenow', String(prozent));
  balken.firstChild.style.width = prozent + '%';
}

// ---------------------------------------------------------------- Dialog

/* Wer den Dialog geöffnet hat, bekommt den Fokus beim Schließen zurück. Bei
   Dialogketten (ein Dialog öffnet den nächsten) bleibt der ursprüngliche
   Auslöser gemerkt – der Zwischenknopf existiert nach dem Umbau nicht mehr. */
let dialogOeffner = null;

/* Ein Dialog, der eine Entscheidung verlangt, geht nicht beiläufig zu. Steht
   hier ein Satz, weisen Esc, der Tipp auf den Schleier und das Schließkreuz
   den Schließversuch ab und sagen stattdessen diesen Satz. Gebraucht wird das
   für die beiden Empfangsdialoge: was über den Link hereinkommt, gibt es nur
   dieses eine Mal, und der Schleier bot quer 54 px genau dort an, wo beim
   Querhalten die Daumen liegen. */
let dialogSchutz = '';
/* Ob der Schutz auf einen abgewiesenen Schließversuch NICHT mit einer Pille
   antwortet, sondern den Hauptknopf blitzen lässt. Die Pille liegt über dem
   Fuß des Dialogs, und beim Funkdialog ist der Fuß das, was der Finger sucht. */
let dialogSchutzStill = false;

/* Dieselbe Frist wie beim Blatt der Karte (`TIPPSPERRE_MS` in baukarte.js):
   ein Doppeltipp liegt bei 100 bis 300 ms, wer liest, braucht länger. */
const DIALOG_SPERRE_MS = 400;

export function dialog({ titel, inhalt, fuss = [], breit = false, geteilt = false,
                         schutz = '', schutzStill = false, fuellend = false }) {
  const huelle = document.getElementById('dialog');
  const aktiv = document.activeElement;
  if (aktiv instanceof HTMLElement && !huelle.contains(aktiv)) dialogOeffner = aktiv;
  huelle.querySelector('.dialog').classList.toggle('breit', breit);
  /* Ein füllender Dialog nimmt die erlaubte Höhe ganz ein, statt sich auf
     seinen Inhalt zusammenzuziehen. Nur so kann ein Bild „den Rest“ füllen:
     ohne feste Höhe hätte der Rest kein Maß, und `max-height: 100%` am Bild
     liefe ins Leere. */
  huelle.querySelector('.dialog').classList.toggle('fuellend', fuellend);
  document.getElementById('dialog-titel').textContent = titel;
  /* Eine stehende Bestätigung („Baumodus: festhalten …“, „Punkt 1 bestätigt“)
     deckte im Review den Fuß des Dialogs – sie liegt über ihm. Warnungen und
     Fehler bleiben: sie gelten oft genau diesem Dialog. */
  const pille = document.getElementById('hinweisbox');
  if (pille && !pille.hidden && pille.classList.contains('info') &&
      !pille.classList.contains('fortschritt')) hinweisAus();
  dialogSchutz = schutz;
  dialogSchutzStill = !!schutz && schutzStill;
  /* Ein Kreuz, das nichts tut, ist schlimmer als keines: bei einem
     geschützten Dialog fällt es weg, und es bleiben die beiden Fußknöpfe. */
  huelle.querySelector('[data-akt="dialog-zu"]').hidden = !!schutz;
  const feld = document.getElementById('dialog-inhalt');
  feld.innerHTML = '';
  if (typeof inhalt === 'string') feld.innerHTML = inhalt; else feld.appendChild(inhalt);
  /* Der Rollstand gehört zum alten Inhalt. Ohne diese Zeile übernahm ihn der
     neue: wer in der Kurzanleitung zum Baumodus gesprungen war und danach
     „Eigener Speicher“ öffnete, sah dort den zugeklappten Schluss statt der
     Anbieterliste – am Telefon ist der Unterschied der ganze Dialog. */
  feld.scrollTop = 0;
  const fussEl = document.getElementById('dialog-fuss');
  fussEl.className = 'dialog-fuss' + (geteilt ? ' geteilt' : '');
  fussEl.innerHTML = '';
  /* Ein Fußknopf, der den Dialog schließt, wirkt genau einmal. Im Audit
     ergab ein Doppeltipp auf „Einspielen“ zwei Undo-Schritte, und ebenso
     „Trotzdem übergeben“: der zweite Tipp kam an, bevor die Hülle verschwand.
     Gesperrt werden die Knöpfe DIESES Aufbaus – öffnet der Griff einen
     Folgedialog, gehören die neuen Knöpfe dem und bleiben frei. */
  const knoepfe = [];
  let entschieden = false;
  /* Und er wirkt nicht im ersten Augenblick. Die Löschrückfrage schlägt dort
     auf, wo eben das ✕ stand, und „Löschen“ lag 15 px darunter: ein
     Doppeltipp auf das Kreuz bestätigte die Rückfrage, die ihn hätte
     aufhalten sollen – im Review in vier von vier Läufen. Gesperrt wird nur,
     was ein Finger oder eine Maus auslöst (`isTrusted` und `detail`, das bei
     der Eingabetaste 0 ist): Tastatur und Programm meinen den Knopf. */
  const geoeffnet = performance.now();
  for (const f of fuss) {
    const b = document.createElement('button');
    b.className = 'knopf' + (f.primaer ? ' primaer' : '') + (f.gefahr ? ' gefahr' : '');
    b.textContent = f.text;
    b.onclick = e => {
      if (e && e.isTrusted && e.detail > 0 && performance.now() - geoeffnet < DIALOG_SPERRE_MS) {
        tippWink(b);
        return;
      }
      if (entschieden) return;
      if (f.tun ? f.tun() === false : false) return;
      entschieden = true;
      for (const k of knoepfe) k.disabled = true;
      schliesseDialog();
    };
    knoepfe.push(b);
    fussEl.appendChild(b);
  }
  /* aria-modal verspricht Abschottung – inert löst sie ein: die Anwendung
     dahinter ist für Tab und Screenreader nicht mehr erreichbar. Dialog und
     Hinweisbox liegen außerhalb von #app und bleiben bedienbar. */
  document.getElementById('app').inert = true;
  huelle.hidden = false;
  /* Die Zurück-Taste des Telefons soll den Dialog schließen und nicht die
     Anwendung verlassen – `app.js` legt dafür einen Verlaufseintrag an. Auch
     ein geschützter Dialog bekommt einen: „Zurück“ schließt ihn dann zwar nicht
     (er blitzt wie bei Esc), verlässt aber auch die Seite nicht – im Review
     führte es aus dem Funkdialog nach about:blank, die Formel samt „NICHT
     übernommen“ war weg. Das gilt auch über einem Link: der Eintrag trägt
     dessen Adresse, und `app.js` räumt sie beim Zurückgehen wieder ab. */
  document.dispatchEvent(new CustomEvent('fbp:ebene', { detail: { mitFragment: !!schutz } }));
  /* Reine Text-Dialoge haben im Inhalt nichts Fokussierbares – dann übernimmt
     der erste Fußknopf, sonst der Schließen-Knopf, damit die Tastatur im
     Dialog beginnt statt dahinter. */
  /* Im Fuß der Hauptknopf und nicht der erste: im Audit trug „Trotzdem
     übergeben“ den Fokus, und Enter löste genau die riskante Wahl aus – im
     Link-Dialog ebenso „Verwerfen“. */
  /* Ein Dialog, dessen Feld nur bei Bedarf gebraucht wird (`data-fokus="tipp"`),
     holt die Bildschirmtastatur nicht von selbst: sie nahm dem Dialog das
     halbe Bild, quer 360 von 375 px, samt Fuß. Der Fokus geht an den
     Hauptknopf, das Feld füllt der Trupp mit dem Tipp. */
  const ersterFokus = (feld.querySelector('[data-fokus="tipp"]') ? null
    : feld.querySelector('input,select,textarea,button'))
    || fussEl.querySelector('.knopf.primaer:not(.gefahr)')
    || fussEl.querySelector('button')
    || huelle.querySelector('[data-akt="dialog-zu"]');
  /* `preventScroll`, weil der Fokus sonst sein Feld ins Bild holt und damit
     den Text darüber hinausschiebt: die Vorschau einer Baumeldung öffnete auf
     dem Telefon bereits 117 px weggerollt, und weg war genau der Satz
     „Zusammengeführt wird nichts“ – der Planer entschied über ein
     Überschreiben, ohne den Hinweis gelesen zu haben. */
  if (ersterFokus) setTimeout(() => ersterFokus.focus({ preventScroll: true }), 30);
  /* Ein einzelnes Textfeld und ein Hauptknopf: dann ist die Eingabetaste der
     Abschluss, und zwar überall gleich. Am Telefon steht auf ihr „Los“, und
     sie blieb bisher ohne Wirkung – der Nutzer tippte sie, das Feld verlor
     den Fokus, die Tastatur ging zu, und der Knopf war ungedrückt. Bei
     mehreren Feldern nicht: dort ist unklar, welches gemeint war. Der
     Gefahrknopf zählt nie als Hauptknopf – „Endgültig löschen“ soll gedrückt
     und nicht getippt werden. */
  const hauptknopf = fussEl.querySelector('.knopf.primaer:not(.gefahr)');
  const einzeln = feld.querySelectorAll(
    'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])');
  if (hauptknopf && einzeln.length === 1) {
    einzeln[0].addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.isComposing || hauptknopf.disabled) return;
      e.preventDefault();
      hauptknopf.click();
    });
  }
  return feld;
}

/**
 * Der beiläufige Schließversuch – Esc, Tipp auf den Schleier, Schließkreuz.
 * Ein geschützter Dialog geht so nicht zu; er sagt stattdessen, was zu
 * entscheiden ist.
 *
 * @returns {boolean} ob der Dialog geschlossen wurde
 */
export function dialogAbweisen() {
  if (document.getElementById('dialog').hidden) return false;
  if (dialogSchutz) {
    if (dialogSchutzStill) {
      tippWink(document.querySelector('#dialog-fuss .knopf.primaer') ||
        document.querySelector('#dialog-fuss .knopf'));
    } else {
      hinweis(dialogSchutz, 'warnung');
    }
    return false;
  }
  schliesseDialog();
  return true;
}

/** Ob gerade ein geschützter Dialog offen steht (für die Zurück-Taste) */
export function dialogGeschuetzt() {
  return !!dialogSchutz && !document.getElementById('dialog').hidden;
}

export function schliesseDialog() {
  const huelle = document.getElementById('dialog');
  if (huelle.hidden) return;
  dialogSchutz = '';
  dialogSchutzStill = false;
  huelle.hidden = true;
  document.getElementById('app').inert = false;
  if (dialogOeffner && document.contains(dialogOeffner)) dialogOeffner.focus();
  dialogOeffner = null;
}

// ---------------------------------------------------------------- Bausteine

function el(tag, klasse, inhalt) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (inhalt !== undefined) e.innerHTML = inhalt;
  return e;
}

/* Ein Wortlaut für eine Zeile, die nicht wachsen darf: Umbrüche werden zu
   Leerzeichen, und was über `max` geht, endet mit „…“ statt mitten im Wort
   abgeschnitten im Kasten zu stehen. */
function kuerzen(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}

/* Eine Zahl, wie sie hier getippt wird: Komma als Trenner, und der Punkt
   daneben weiter erlaubt – der Bogen kommt auch einmal aus einer Tabelle.
   Geliefert wird, was aus dem Feld zu machen ist:
     `unfertig`  die Eingabe ist auf dem Weg („2,“, „-“) – nichts tun
     `zahl`      die gelesene Zahl, oder `null`, wenn es keine ist
     `text`      die bereinigte Eingabe; leer heißt „nichts eingetragen“ */
function zahlLesen(roh, tausender = false) {
  const text = String(roh ?? '').trim();
  if (text === '') return { unfertig: false, zahl: null, text: '' };
  /* Mengen schreibt die Anwendung selbst mit Tausenderpunkt („Bedarf laut
     Planung 2.023 m“), und wer es ihr gleichtut, tippt „3.120“. Das wurde
     still zu 3,12 m – im Audit der Zahlendreher in die Richtung, vor der
     keine Warnung schützt. Nur für Mengenfelder: in einem Frequenzfeld ist
     „146.250“ ein Dezimalpunkt. Die erste Gruppe beginnt nicht mit 0, damit
     „0.125“ nicht zu 125 wird. */
  if (tausender && /^[1-9]\d{0,2}([. ]\d{3})+(,\d+)?$/.test(text)) {
    const zahl = Number(text.replace(/[. ]/g, '').replace(',', '.'));
    return { unfertig: false, zahl, text: text.replace(/[. ]/g, '') };
  }
  /* Das Leerzeichen als Tausendertrenner ist auf der Zifferntastatur mancher
     Telefone erreichbar; „3 1“ ist dann der Weg zu „3 120“ und kein Fehler. */
  if (tausender && /^[1-9]\d{0,2}( \d{0,3})+$/.test(text)) return { unfertig: true, zahl: null, text };
  if (/^[-+]?$/.test(text) || /^[-+]?\d*[.,]$/.test(text)) return { unfertig: true, zahl: null, text };
  if (!/^[-+]?(\d+([.,]\d+)?|[.,]\d+)$/.test(text)) return { unfertig: false, zahl: null, text };
  const zahl = Number(text.replace(',', '.'));
  return { unfertig: false, zahl: Number.isFinite(zahl) ? zahl : null, text };
}

/** Eine Zahl für das Eingabefeld: deutsch mit Komma, leer bleibt leer */
function zahlText(wert) {
  if (wert === null || wert === undefined || wert === '') return '';
  return Number.isFinite(Number(wert)) ? String(wert).replace('.', ',') : String(wert);
}

/** Beschriftetes Eingabefeld, das direkt in den Store schreibt */
function feld(titel, wert, beiAenderung, o = {}) {
  const wrap = el('label', 'feld' + (o.klasse ? ' ' + o.klasse : ''));
  wrap.appendChild(el('span', 'feld-titel', escapeHtml(titel)));
  let ein;
  if (o.typ === 'textarea') {
    ein = document.createElement('textarea');
    ein.rows = o.zeilen || 3;
  } else if (o.typ === 'select') {
    ein = document.createElement('select');
    for (const [w, t] of o.werte) {
      const op = document.createElement('option');
      op.value = w; op.textContent = t; op.selected = String(wert) === String(w);
      ein.appendChild(op);
    }
  } else {
    /* Eine Zahl wird als `text` mit Zifferntastatur eingegeben, nicht als
       `number` – zwei Fehler am Bauort hängen daran, und beide waren nicht zu
       sehen:

       Das Komma. Die deutsche Tastatur liefert „2,5“, und ein
       `type="number"` wirft das Komma weg: aus „2,5“ wird der Wert „25“, ohne
       Warnung, ohne rote Umrandung. Im Materialnachweis stand damit die
       zehnfache Menge auf dem Bogen. Erst als `text` ist das Komma überhaupt
       zu sehen und in einen Punkt zu setzen.

       Das Raster. `step` galt als Gültigkeitsregel, und `min` ist dabei der
       Anfang des Rasters: bei `min: 1, step: 10` waren nur 1, 11, 21 … gültig
       und ausgerechnet die runden Betriebswerte 250, 500, 1000 nicht. Sie
       wurden mit „Das ist keine Zahl“ abgewiesen, und gerechnet wurde still
       mit dem alten Wert weiter – der Bauauftrag trug eine Trommellänge, die
       im Feld nicht stand. `o.step` ist deshalb nur noch eine Angabe über die
       sinnvolle Feinheit und keine Regel; geprüft werden Zahl, `min` und
       `max`.

       Was dabei wegfällt, ist das Pfeilchen am Feld. Auf dem Zielgerät gibt
       es das nicht, und am Rechner hat es Werte verstellt, wenn das Rad über
       dem Feld lief. */
    ein = document.createElement('input');
    ein.type = o.typ === 'number' ? 'text' : (o.typ || 'text');
    if (o.typ === 'number') {
      ein.inputMode = 'decimal';
      ein.autocomplete = 'off';
      /* Die Grenzen bleiben am Element stehen, damit die Prüfung in
         `geraete-pruefen.mjs` und der Blick in die Entwicklerwerkzeuge sie
         weiter finden – ausgewertet werden sie hier, nicht vom Browser. */
      if (o.min !== undefined) ein.dataset.min = o.min;
      if (o.max !== undefined) ein.dataset.max = o.max;
    } else {
      if (o.min !== undefined) ein.min = o.min;
      if (o.max !== undefined) ein.max = o.max;
      if (o.step !== undefined) ein.step = o.step;
    }
    if (o.platzhalter) ein.placeholder = o.platzhalter;
  }
  /* Angezeigt wird deutsch, mit Komma: das Feld nimmt jetzt beides an, und ein
     Punkt in einem Feld, in das der Trupp Komma tippt, sähe nach Tausender
     aus. */
  if (o.typ === 'number') ein.value = zahlText(wert);
  else if (o.typ !== 'select') ein.value = wert ?? '';
  if (o.einheit) wrap.classList.add('mit-einheit');

  /* Der letzte angenommene Wert, und der Grund, dass er mitgeführt wird: ein
     abgewiesener Text blieb im Feld stehen, während weiter mit dem alten Wert
     gerechnet wurde. Auf dem Schirm stand dann „500“ und im Bauauftrag 800 –
     ein Blatt, das dem Trupp eine Trommellänge nennt, die er nirgends
     eingestellt hat. Beim Verlassen des Feldes zählt deshalb wieder, was
     wirklich gespeichert ist. */
  let angenommen = o.typ === 'number' ? zahlText(wert) : null;
  /* Und der Wert, der beim Betreten des Feldes galt. Geschrieben wird bei
     jedem gültigen Anschlag – aus „3l20“ stand nach dem „3“ also schon 3 in
     der Planung, und das Zurücksetzen auf „den bisherigen Wert“ setzte auf
     genau diese 3. Im Audit wurden aus 2100 m Feldkabel so 3 m, unter der
     Meldung, der bisherige Wert bleibe stehen. Bisher heißt jetzt: vor der
     Eingabe, und er wird beim Verlassen auch wieder geschrieben. */
  let vorEingabe = angenommen;
  if (o.typ === 'number') {
    ein.addEventListener('focus', () => { vorEingabe = ein.value; });
    ein.addEventListener('blur', () => {
      /* Eine halbe Eingabe gilt beim Verlassen als abgewiesen. Während des
         Tippens ist „12,“ oder „1 45“ der Weg zu einer Zahl und färbt nichts;
         wer das Feld so verließ, hatte aber still den Wert des letzten
         gültigen Anschlags gespeichert – aus „1 45“ wurde 1 m, ohne Wort. */
      const halb = zahlLesen(ein.value, !!o.tausender);
      if (halb.unfertig && halb.text !== '') {
        wrap.classList.add('feld-abgewiesen');
        hinweis(`„${halb.text}“ ist keine vollständige Zahl – ` +
          (vorEingabe ? `es bleibt bei ${vorEingabe}.` : 'das Feld bleibt leer.'), 'warnung');
      }
      if (!wrap.classList.contains('feld-abgewiesen')) return;
      wrap.classList.remove('feld-abgewiesen');
      ein.value = vorEingabe;
      angenommen = vorEingabe;
      const zurueck = zahlLesen(vorEingabe, !!o.tausender);
      beiAenderung(zurueck.text === '' ? '' : zurueck.zahl);
    });
  }

  ein.addEventListener(o.typ === 'select' ? 'change' : 'input', () => {
    if (o.typ === 'number') {
      /* Was keine Zahl ergibt, wurde einmal still zu `null` – und nahm im
         Materialnachweis die ganze Zeile mit. Wer sich um ein Minus vertat,
         sah seine Menge verschwinden, ohne zu erfahren warum. Die Eingabe wird
         deshalb abgewiesen: das Feld färbt sich, der bisherige Wert bleibt
         stehen, und gemeldet wird beim Übergang – nicht bei jedem Tastendruck,
         sonst stünde die Pille dauerhaft.

         Eine halb getippte Zahl ist dabei kein Fehler: „2,“ und das einzelne
         Minus sind der Weg zu „2,5“ und „-3“. Sie färben nichts und schreiben
         nichts; der nächste Anschlag entscheidet. */
      const gelesen = zahlLesen(ein.value, !!o.tausender);
      const vorher = wrap.classList.contains('feld-abgewiesen');
      if (gelesen.unfertig) { wrap.classList.remove('feld-abgewiesen'); return; }

      const untenDrunter = gelesen.zahl !== null && o.min !== undefined && gelesen.zahl < o.min;
      const obenDrueber  = gelesen.zahl !== null && o.max !== undefined && gelesen.zahl > o.max;
      const schlecht = gelesen.zahl === null && gelesen.text !== '' || untenDrunter || obenDrueber;
      wrap.classList.toggle('feld-abgewiesen', schlecht);
      if (schlecht) {
        if (!vorher) {
          const bleibt = vorEingabe ? `es bleibt bei ${vorEingabe}` : 'das Feld bleibt leer';
          hinweis(untenDrunter ? `Keine Menge unter ${o.min} – ${bleibt}.`
            : obenDrueber ? `Keine Menge über ${o.max} – ${bleibt}.`
            : `Das ist keine Zahl – ${bleibt}.`, 'warnung');
        }
        return;
      }
      angenommen = gelesen.text;
      beiAenderung(gelesen.text === '' ? '' : gelesen.zahl);
      return;
    }
    beiAenderung(ein.value);
  });
  wrap.appendChild(ein);
  if (o.einheit) wrap.appendChild(el('span', 'feld-einheit', o.einheit));
  return wrap;
}

/** Änderung aus einem Formular: kein Neuaufbau der Seitenleiste */
let _debounceTimer = null;
let _debounceQueue = [];
let _debounceDanach = [];
/* Die Eingabe wird gesammelt und erst nach 100 ms geschrieben – sonst liefe je
   Tastendruck ein Undo-Schritt auf. Was aus ihr gerechnet wird, darf deshalb
   nicht sofort nachziehen: zum Zeitpunkt des Tastendrucks steht der neue Wert
   noch nirgends, und die Anzeige zeigte den vorherigen. Genau daran hinkten
   die abgeleiteten Felder bisher um eine Eingabe hinterher. `danach` läuft
   deshalb erst, wenn geschrieben ist. */
function debounceAendern(fn, danach) {
  _debounceQueue.push(fn);
  if (danach) _debounceDanach.push(danach);
  if (_debounceTimer) clearTimeout(_debounceTimer);
  _debounceTimer = setTimeout(formularSchreiben, 100);
}
/* Schreibt, was noch in der Warteschlange steht – sofort. Beim Verlassen der
   Seite (`pagehide` in js/app.js) läuft der Zeitgeber nicht mehr ab: wer ein
   Wort tippte und in derselben Zehntelsekunde neu lud oder die App wechselte,
   fand das Feld danach leer, obwohl `store.speichern()` dort ausdrücklich
   gerufen wird – es sicherte den Stand OHNE die letzte Eingabe. */
export function formularSchreiben() {
  if (!_debounceTimer) return;
  clearTimeout(_debounceTimer);
  const warteschlange = _debounceQueue;
  const nachlauf = _debounceDanach;
  _debounceQueue = [];
  _debounceDanach = [];
  _debounceTimer = null;
  store.aendern(() => { warteschlange.forEach(f => f()); }, 'formular');
  nachlauf.forEach(f => f());
}
function schreib(fn, danach) {
  debounceAendern(fn, danach);
}

/* Eine Sicherungsdatei wird erst zusammengestellt und dann heruntergeladen –
   seit die Lichtbilder mitgehen, dauert das einen Augenblick. Gemeldet wird
   deshalb das Ergebnis, nicht der Knopfdruck. */
function sicherungMelden(lauf, meldung) {
  lauf.then(ok => { if (ok) hinweis(meldung); })
      .catch(e => hinweis('Sichern fehlgeschlagen: ' + e.message, 'fehler'));
}

/* Sichtbar oder nicht ist ein Zustand, den man auf einen Blick erkennen muss,
   ohne beide nebeneinander zu halten: dasselbe Auge, ausgeblendet
   durchgestrichen – und dazu der zurückgenommene Zeilenton (.verborgen). */
const AUGE_OFFEN =
  `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
        stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
     <path d="M1.6 8S4 4.2 8 4.2 14.4 8 14.4 8 12 11.8 8 11.8 1.6 8 1.6 8Z"/>
     <circle cx="8" cy="8" r="1.8"/></svg>`;
const AUGE_ZU =
  `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
        stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
     <path d="M1.6 8S4 4.2 8 4.2 14.4 8 14.4 8 12 11.8 8 11.8 1.6 8 1.6 8Z"/>
     <circle cx="8" cy="8" r="1.8"/>
     <path d="M2.7 13.3 13.3 2.7"/></svg>`;

/** Schalter „auf der Karte zeigen“ – die Beschriftung nennt die Handlung */
function augenKnopf(sichtbar) {
  const was = sichtbar ? 'Auf der Karte ausblenden' : 'Auf der Karte einblenden';
  return `<button type="button" class="augen" data-akt="sichtbar" title="${was}" aria-label="${was}"
          >${sichtbar ? AUGE_OFFEN : AUGE_ZU}</button>`;
}

/**
 * Die Listen der Seitenleiste sind Nachschlagewerke: gesucht wird nach dem
 * Namen, nicht nach der Reihenfolge des Setzens. Sortiert wird deshalb nur die
 * Anzeige – die Reihenfolge im Projekt bleibt die des Anlegens, an ihr hängen
 * Farbvergabe, Ausgabe und Export.
 *
 * Verglichen wird der Text, der auch in der Zeile steht: Zeichen und Flächen
 * tragen einen eigenen Namen erst, wenn einer eingetragen wurde, und heißen
 * sonst nach ihrem Symbol bzw. ihrer Art. Nach dem leeren Feld zu sortieren
 * brächte die Liste in eine Ordnung, die auf ihr niemand sieht.
 *
 * `numeric` hält „FW 2“ vor „FW 10“, `sensitivity: 'base'` stellt Groß- und
 * Kleinschreibung gleich – und die deutsche Sortierung stellt „Ölhafen“ zu O
 * statt hinter Z.
 */
const alphabetisch = (liste, titel) => liste.slice().sort((a, b) =>
  titel(a).localeCompare(titel(b), 'de', { numeric: true, sensitivity: 'base' }));

/** Strecken, Einsatzabschnitte und Zeichengruppen tragen ihren Namen unmittelbar */
const nachName = x => x.name || '';

/**
 * Die Strecken eines Abschnitts: zuerst die, die eine Entscheidung brauchen –
 * neu eingegangen, ohne Meldung seit zwei Stunden, Prüfung nicht bestanden,
 * abgewichen –, darunter der Rest. Beide Gruppen nach dem Namen.
 *
 * Im Review stand eine durchgefallene Strecke an siebter Stelle unter sechs
 * fertigen, weil „Pumpwerk“ hinter „Deich“ kommt. Die Führungsstelle liest
 * die Liste von oben und hört auf, wenn oben alles grün ist. Eine Sammelzeile
 * über der Liste hätte dasselbe gesagt, aber eine Zeile Höhe gekostet, die der
 * Strecken-Reiter am Telefon nicht hat (zwölf Strecken, erste ohne Rollen).
 * Ohne Bau gibt es keinen Bedarf, und die Liste steht wie bisher.
 */
function streckenGeordnet(liste) {
  const sortiert = alphabetisch(liste, nachName);
  /* Nach Schwere gestuft und nicht in einem Topf: im Review standen alle mit
     „Bedarf“ alphabetisch, und die durchgefallene Prüfung hinter einer nur
     neuen Meldung. Die Stufen: Prüfung nicht bestanden, überfällig, Abweichung
     oder Punkt abseits, neu eingegangen, der Rest. Stabil sortiert – innerhalb
     einer Stufe bleibt es beim Namen. */
  const stufe = s => {
    if (bauBegonnen(s) && uebergabestand(s).durchgefallen) return 0;
    if (meldungUeberfaellig(s) || papierNachfragen(s)) return 1;
    if ((bauzeile(s) || { warnungen: [] }).warnungen.length) return 2;
    if (meldungNeu(s.id)) return 3;
    return 4;
  };
  const stufen = new Map(sortiert.map(s => [s.id, stufe(s)]));
  return sortiert.sort((a, b) => stufen.get(a.id) - stufen.get(b.id));
}
/** Beschriftung eines Zeichens in der Liste – ohne eigene der Name des Symbols */
const zeichenTitel = z => z.label || symbolById(z.symbol).name;

// ---------------------------------------------------------------- Strecken

/**
 * Bedarf und Trommeln je Kabelart, unter der Gesamtzeile. Bestellt und auf den
 * Bauplatz gefahren wird nach Leitungsart – die Gesamtsumme sagt, wie viel
 * Kabel gebraucht wird, aber nicht wovon. Aufgeschlüsselt werden dieselben
 * zwei Größen wie darüber, damit sich Teil und Ganzes gegeneinander lesen
 * lassen; gerechnet wird mit dem Bedarf einschließlich Bauzuschlag, denn
 * danach richtet sich die Trommelzahl.
 *
 * Bei einer einzigen Kabelart entfällt die Aufstellung: sie wiederholte dann
 * Wort für Wort die Zahlen der Zeile darüber.
 */
function kabelSummeHTML(ges) {
  if (ges.nachKabel.length < 2) return '';
  const zeilen = ges.nachKabel.map(e =>
    `<i title="${escapeHtml(e.kabel.name)}">${escapeHtml(e.kabel.kurz)}</i>
     <b>${formatLaenge(e.bedarf)}</b>
     ${e.kabel.funk ? '<span>Funkstrecke</span>'
       : `<span><b>${e.trommeln}</b> ${e.trommeln === 1 ? 'Trommel' : 'Trommeln'}</span>`}`).join('');
  return `<div class="summe-kabel">${zeilen}</div>`;
}

/* Woraus die Streckenliste zuletzt gebaut wurde – ihre Gliederung, siehe
   `zeichneStreckenListe`. */
let streckenListeStand = null;

export function zeichneStreckenListe() {
  const p = store.projekt;
  const liste = document.getElementById('strecken-liste');
  const abschnitte = abschnitteGeordnet(p);
  streckenSummeZeichnen(p, abschnitte);

  /* Die Liste wird nachgeführt, nicht neu gebaut, solange ihre Gliederung
     steht: welche Klammern in welcher Reihenfolge, welche Karten darin, welche
     offen, welche zugeklappt. Beim Zeichnen einer Trasse kommt jeder Punkt als
     Änderung an, und die Liste mit einer offenen Strecke von hundert Punkten
     jedes Mal neu aufzubauen kostete das Dreifache des Punktes selbst – nicht
     im Skript, sondern im Layout der hundert Zeilen mit ihren Feldern. Erst
     eine andere Gliederung räumt ab und baut neu. */
  const gliederung = signatur([
    abschnitte.map(a => [a.id, a.sichtbar !== false, a.uebergeordnet || null]),
    abschnitte.length
      ? [...abschnitte.map(a => a.id), null]
          .map(aid => streckenGeordnet(streckenIm(p, aid)).map(s => s.id))
      : streckenGeordnet(p.strecken).map(s => s.id),
    [...zugeklappt], ctx.sl.auswahl, p.strecken.length > 0,
    /* „Alle gesehen“ steht nur da, wo mehr als eine Strecke neu ist – wer das
       zählt, gehört in die Gliederung: sie ist die einzige Stelle, an der die
       Liste auf Gerätewissen neu gebaut wird, das nicht in der Planung steht. */
    p.strecken.map(s => meldungNeu(s.id))
  ]);
  if (gliederung === streckenListeStand && liste.children.length) {
    streckenListeNachfuehren(liste);
    return;
  }
  streckenListeStand = gliederung;
  liste.innerHTML = '';

  if (!p.strecken.length) {
    liste.appendChild(el('div', 'leer',
      NUR_TOUCH
        ? `<p><b>Noch keine Strecke geplant.</b></p>
           <p>Erst den Ort suchen oder heranzoomen, dann „Neue Strecke zeichnen“ wählen und
           die Trasse Punkt für Punkt antippen – vom Anfangs- zum Endpunkt. „Fertig“ schließt ab.</p>`
        : `<p><b>Noch keine Strecke geplant.</b></p>
           <p>Erst den Ort suchen oder heranzoomen, dann „Neue Strecke zeichnen“ wählen und
           die Trasse auf der Karte anklicken – Punkt für Punkt vom Anfangs- zum Endpunkt.
           Mit Doppelklick oder <kbd>Enter</kbd> abschließen.</p>`));
    if (!abschnitte.length) return;
  }

  /* Ohne Einsatzabschnitte bleibt die Liste, was sie war: eine Reihe Strecken.
     Erst wenn welche gebildet sind, tritt die Gliederung dazwischen. */
  if (!abschnitte.length) {
    const alle = streckenGeordnet(p.strecken);
    const gesehen = alleGesehenZeile(alle);
    if (gesehen) liste.appendChild(gesehen);
    for (const s of alle) liste.appendChild(streckenKarte(s));
    return;
  }

  for (const ea of obersteAbschnitte(p)) liste.appendChild(abschnittGruppe(ea, 'strecken'));
  if (streckenIm(p, null).length) liste.appendChild(abschnittGruppe(null, 'strecken'));
}

/** Die Abschnitte der obersten Ebene, alphabetisch – die Liste beginnt mit
 *  ihnen, alles Tiefere hängt als Klammer in der Klammer darunter. */
const obersteAbschnitte = p => alphabetisch(unterabschnitte(p, null), nachName);

/**
 * Wie viele Strecken auf welchem Baustand stehen, als eine Zeile – oder leer,
 * solange an keiner gebaut wird. Eine Planung, die nie in den Baumodus kommt,
 * soll kein „9 offen“ vor sich hertragen.
 *
 * Die Frage der Lagebesprechung ist „wie viele stehen?“, und die ließ sich
 * vorher nur durch Aufklappen jeder Strecke beantworten.
 */
function baustandZaehlung(strecken, getrennt = false) {
  if (!strecken.some(bauBegonnen)) return getrennt ? { stand: '', neu: 0, warnungen: [] } : '';
  const zahl = {};
  for (const s of strecken) {
    const id = bauBegonnen(s) && s.bau ? s.bau.stand : 'offen';
    zahl[id] = (zahl[id] || 0) + 1;
  }
  /* Neu Eingegangenes und Überfälliges stehen mit in der Zählung – sie ist
     das, was bei zugeklappten Abschnitten übrig bleibt. Im Audit war ein
     Trupp, der seit fast drei Stunden nicht gemeldet hatte, im Überblick
     unsichtbar, weil beides nur in der aufgeklappten Zeile stand. */
  const neu = strecken.filter(s => meldungNeu(s.id)).length;
  const spaet = strecken.filter(meldungUeberfaellig).length;
  /* Ein ausgefallenes Gerät wird nie „überfällig“ (es schweigt planmäßig) –
     aber nach `AUSFALL_NACHFRAGE_MIN` ist es Zeit, nach dem Papier zu fragen.
     Im Review stand eine solche Strecke nach vier Stunden Schweigen im
     Summenband nirgends. */
  const papier = strecken.filter(papierNachfragen).length;
  /* Die durchgefallene Prüfung zählt mit, aus demselben Grund: zugeklappt
     stand die Strecke sonst nur als eine der „gebaut“ da. */
  const durch = strecken.filter(s => bauBegonnen(s) && uebergabestand(s).durchgefallen).length;
  const gestoert = strecken.filter(s => offeneStoerungen(s).length).length;
  /* „neu“ zählt Meldungen und keinen Stand: neben den Ständen addierte es sich
     im Review zu 13 bei neun Strecken. Es steht abseits der Zähler. */
  const stand = [...BAUSTAENDE].reverse().filter(b => zahl[b.id]).map(b => `${zahl[b.id]} ${b.kurz}`);
  /* Jede Strecke, deren Übergabe die letzte Meldung aufgehoben hat und die
     noch nicht als gesehen gilt: im Summenband fehlte sonst „1 übergeben“ ohne
     jede Spur. */
  const zurueck = strecken.filter(s => meldungNeu(s.id) && (bauzeile(s) || {}).zurueck).length;
  /* Die Warnungen sind keine Baustände und stehen im Summenband nicht in
     derselben Zeile und demselben Blau: im Review las sich „⚠ 1 Prüfung nicht
     bestanden“ wie ein weiterer Zähler neben „4 im Bau“, und „2 h“ brach in
     zwei Zeilen. Die Zahl hängt mit dem nicht trennenden Leerzeichen an ihrer
     Einheit. Die Klammer eines Abschnitts hat dafür keinen Platz und führt sie
     weiter hinter den Ständen. */
  const warnungen = [
    ...(durch ? [`⚠ ${durch} Prüfung nicht bestanden`] : []),
    ...(gestoert ? [`⚠ ${gestoert} ${gestoert === 1 ? 'Störung' : 'Störungen'} nicht behoben`] : []),
    ...(zurueck ? [`⚠ ${zurueck} ${zurueck === 1 ? 'Übergabe' : 'Übergaben'} zurückgenommen`] : []),
    ...(spaet ? [`⚠ ${spaet} ohne Meldung länger als 2\u00a0h`] : []),
    ...(papier ? [`⚠ ${papier} Papier nachfragen seit ${AUSFALL_NACHFRAGE_MIN / 60}\u00a0h`] : [])
  ];
  return getrennt ? { stand: stand.join(', '), neu, warnungen }
    : [...stand, ...(neu ? [`${neu} neu`] : []), ...warnungen].join(', ');
}

/** Die Summenzeile über der Liste und der Sammeldruck-Knopf. */
function streckenSummeZeichnen(p, abschnitte) {
  const summe = document.getElementById('strecken-summe');
  const ges = gesamtKennzahlen(p.strecken);
  /* Trasse und Bedarf sind Kabellängen; die Funkstrecke steht in beiden nicht.
     Der Hinweis hängt am Wert, weil sonst nur die Aufstellung darunter verrät,
     warum die Zeilen sich nicht zur Gesamtzahl addieren. */
  const ohneFunk = ges.funkStrecken ? ' title="ohne Funkstrecken – dort liegt kein Kabel"' : '';
  const bauSumme = baustandZaehlung(p.strecken, true);
  summe.innerHTML = p.strecken.length
    ? `<span><b>${p.strecken.length}</b> ${p.strecken.length === 1 ? 'Strecke' : 'Strecken'}</span>
       ${abschnitte.length ? `<span><b>${abschnitte.length}</b> ${abschnitte.length === 1 ? 'Abschnitt' : 'Abschnitte'}</span>` : ''}
       <span${ohneFunk}>Trasse <b>${formatLaenge(ges.trasse)}</b></span>
       <span${ohneFunk}>Bedarf <b>${formatLaenge(ges.bedarf)}</b></span>
       <span><b>${ges.trommeln}</b> ${ges.trommeln === 1 ? 'Trommel' : 'Trommeln'}</span>
       ${kabelSummeHTML(ges)}
       ${bauSumme.stand ? `<span class="summe-bau">Bau: <b>${escapeHtml(bauSumme.stand)}</b></span>` : ''}
       ${bauSumme.neu ? `<span class="bz-marke bz-neu" title="Meldungen, die noch nicht als gesehen gelten">${bauSumme.neu} neu</span>` : ''}
       ${bauSumme.warnungen.length
         ? `<div class="summe-warnungen">${bauSumme.warnungen
             .map(w => `<span class="summe-warn">${escapeHtml(w)}</span>`).join('')}</div>` : ''}`
    : '';

  const sammelKnopf = document.getElementById('btn-sammel-pdf');
  const sammelGrund = document.getElementById('sammel-grund');
  if (sammelKnopf) {
    const druckbar = p.strecken.filter(s => s.punkte.length >= 2).length;
    sammelKnopf.disabled = !druckbar;
    sammelKnopf.title = druckbar
      ? `Ein Dokument mit allen ${druckbar} druckbaren Strecken der Planung`
      : 'Noch keine Strecke mit zwei Trassenpunkten';
    /* Der Grund gehört neben den Knopf und nicht in den title: auf dem
       Telefon gibt es kein Verweilen, und der gesperrte Knopf stand dort
       grau da, ohne zu sagen, was ihm fehlt. Dieselbe Zeile wie am
       Bauauftrag der einzelnen Strecke. */
    if (sammelGrund) {
      sammelGrund.hidden = !!druckbar;
      sammelGrund.textContent = druckbar ? ''
        : 'Für den Sammel-Bauauftrag wird mindestens eine Strecke mit zwei ' +
          'Trassenpunkten gebraucht.';
    }
  }
}

/**
 * Die stehende Liste an die Planung angleichen: Zähler der Klammern, dann
 * jede Karte – eine geschlossene wird ersetzt, wenn sich ihre Strecke geändert
 * hat, die offene führt sich selbst nach (`offeneKarteNachfuehren`).
 */
function streckenListeNachfuehren(liste) {
  const p = store.projekt;
  const art = LISTENARTEN.strecken;
  for (const box of liste.querySelectorAll('.ea-gruppe')) {
    const wert = box.querySelector('.ea-wert');
    const e = art.unter(p, box.dataset.aid || null);
    if (wert) wert.textContent = art.wert(e);
    const bau = box.querySelector('.ea-bau');
    if (bau) { bau.textContent = art.bau(e); bau.hidden = !bau.textContent; }
  }
  for (const karte of liste.querySelectorAll('article.eintrag[data-sid]')) {
    const s = store.strecke(karte.dataset.sid);
    if (!s) continue;
    if (karte._fbpOffen) offeneKarteNachfuehren(karte, s);
    else if (karte._fbpStand !== geschlosseneKarteStand(s)) karte.replaceWith(streckenKarte(s));
  }
}

/* Die geschlossene Karte zeigt nur die Strecke selbst und ob ihr Abschnitt sie
   zeigt. Die offene zeigt dazu Formular und Punkttabelle; die Punkte führt sie
   zeilenweise nach, alles andere geht in diese Signatur. */
/* „neu“ und „S 6 erledigt“ stehen im Gerät und nicht in der Strecke, gehen
   aber in die Bauzeile ein – sie gehören deshalb in die Signatur. Ohne sie
   blieb die Karte nach „✓ gesehen“ und „✓ erledigt“ stehen, wie sie war: der
   Tipp war gespeichert und zeigte erst nach dem Neuladen eine Wirkung. */
const geraeteStand = s => [meldungNeu(s.id), s6Liste()[s.id] || null,
  (funkformelFuer(s.id) || {}).zeit || null];
const geschlosseneKarteStand = s =>
  signatur([s, streckeSichtbar(store.projekt, s), geraeteStand(s)], [s]);
const offeneKarteStand = s => signatur(
  [{ ...s, punkte: undefined }, streckeSichtbar(store.projekt, s), store.projekt.einsatzabschnitte,
    geraeteStand(s)],
  [s]);

function offeneKarteNachfuehren(karte, s) {
  const o = karte._fbpOffen;
  if (o.stand !== offeneKarteStand(s)) { karte.replaceWith(streckenKarte(s)); return; }
  const punkteStand = signatur(
    [s.punkte, ctx.sl.aktiverPunkt, store.projekt.optionen.koordformat], s.punkte);
  if (punkteStand === o.punkteStand) return;
  o.punkteStand = punkteStand;
  o.frisch();
  if (!punktTabelleNachfuehren(o.tabelle, s)) { karte.replaceWith(streckenKarte(s)); return; }
  /* Die Querungsprüfung hängt an der Trasse und entsteht mit jedem Punkt neu –
     so war es auch, als die ganze Karte neu entstand. */
  if (o.querung) o.querung.remove();
  o.querung = !kabelById(s.kabeltyp).funk && s.punkte.length >= 2 ? querungsGruppe(s) : null;
  if (o.querung) o.tabelle.after(o.querung);
  /* Kennung und Ausgabezeile hängen ebenso an den Punkten. Sie standen hier
     nicht: die Karte entsteht beim ersten Punkt, und danach blieb der
     Bauauftrag gesperrt – „mindestens zwei Trassenpunkte“ unter einer Trasse
     mit dreien –, bis jemand die Karte zu- und wieder aufklappte. Ebenso
     zeigte die Kennung nach dem Verschieben eines Punktes den alten Plan. */
  o.kennung.innerHTML = kennungHTML(s);
  o.ausgabeNachfuehren();
}

/* Zugeklappte Abschnitte sind Ansichtssache und keine Planungsdaten: sie
   stehen deshalb hier und nicht im Projekt – sonst reisten sie in jeder
   exportierten Datei mit. */
const zugeklappt = new Set();
/* Welche bestätigte Punktzeile im Bau-Reiter ihr Formular zeigt. Modulweit und
   nicht in der Planung: das ist eine Sicht auf die Liste, keine Eintragung, und
   das Datenmodell trägt sie nicht mit in die Baumeldung. Die Liste wird bei
   jeder Änderung neu gebaut – ohne diesen Satz klappte jede Zeile dabei wieder
   zu, in die der Trupp gerade etwas schreibt. */
const bpOffen = new Set();
/* Drei Blöcke des Bau-Reiters stehen eingeklappt, und zwar die, die am Bauort
   nicht laufend gebraucht werden: der Materialnachweis wird einmal am Ende
   gefüllt, die Übernahmemessung steht am Schluss, und der Kachelvorrat wird im
   Depot geholt – das sagt der Kommentar an seiner Stelle selbst. Zusammen
   maßen sie 2.370 der 4.337 px des Reiters. Wer sie braucht, hat den Sprung
   dorthin oben im Streifen, und der klappt sie mit auf. */
const bauZu = new Set(['material', 'uebergabe', 'vorrat']);
/* Blöcke, deren Klappzustand jemand selbst gewählt hat. Nur die Bauabschnitte
   fragen danach: sie wählen ihren Vorgabezustand bei jedem Aufbau neu, und
   ohne diesen Merker klappte ein eben geöffneter Block beim nächsten Tipp
   wieder zu. */
const bauKlappGewaehlt = new Set();
/* Ob „Vor dem Ausrücken“ beim letzten Aufbau oben stand (`zeichneBauListe`). */
let vorratVorn = null;
/* Ob die Karte einer Strecke zuletzt vollständig im Gerät lag (Strecken-Id →
   wahr/falsch; unbekannt, solange `karteDabei` noch nicht geantwortet hat).
   Die Antwort kommt asynchron, der Aufbau der Liste braucht sie sofort. */
const vorratKarte = new Map();

/**
 * Einen Block des Bau-Reiters auf seine Überschrift zusammenfalten. Die
 * Überschrift bleibt eine Überschrift und bekommt den Griff hinein – so trägt
 * sie weiter die Gliederung für die Sprachausgabe und ist zugleich zu tippen.
 */
function klappbar(box, schluessel) {
  const titel = box.querySelector('.gruppen-titel');
  if (!titel) return box;
  const zu = bauZu.has(schluessel);
  box.classList.add('fg-klapp');
  box.classList.toggle('zu', zu);
  const koerper = el('div', 'fg-koerper');
  while (titel.nextSibling) koerper.appendChild(titel.nextSibling);
  box.appendChild(koerper);
  const griff = el('button', 'fg-griff',
    `<span class="fg-pfeil" aria-hidden="true">▾</span><span>${titel.innerHTML}</span>`);
  griff.type = 'button';
  griff.setAttribute('aria-expanded', String(!zu));
  griff.onclick = () => {
    bauKlappGewaehlt.add(schluessel);
    bauZu.has(schluessel) ? bauZu.delete(schluessel) : bauZu.add(schluessel);
    const jetztZu = box.classList.toggle('zu');
    griff.setAttribute('aria-expanded', String(!jetztZu));
  };
  titel.textContent = '';
  titel.appendChild(griff);
  return box;
}
const klappSchluessel = (aid, art) => art + ':' + (aid || '\u0000ohne');

/**
 * Eine Klammer über ihre Einträge: Farbpunkt, Name zum Auf- und Zuklappen,
 * Zählwert, Auge und „⋯“. Einsatzabschnitte und Zeichengruppen teilen sich
 * diese Zeile – beide Gliederungen sollen gleich aussehen und gleich zu
 * bedienen sein, deshalb steht sie nur einmal hier.
 *
 * @param o.hat          Abschnitt bzw. Gruppe; `null` steht für „nicht zugeteilt“
 * @param o.art          Merker des Klappzustandes, je Liste eigen
 * @param o.ohneName     Überschrift der Klammer ohne Zuteilung
 * @param o.wert         erzeugter Text rechts im Kopf (kein Nutzertext)
 * @param o.oeffnenTitel Beschriftung des „⋯“-Knopfes
 * @param o.oeffnen      was „⋯“ aufschlägt
 * @param o.grund        Änderungsgrund des Augenschalters
 * @param o.neu          baut die Liste nach dem Auf- und Zuklappen neu auf
 * @param o.eintraege    Strecken bzw. Zeichen dieser Klammer
 * @param o.unter        Klammern der Unterabschnitte, fertig gebaut; sie
 *                       stehen hinter den eigenen Einträgen
 * @param o.leer         Satz, wenn nichts zugeteilt ist
 * @param o.karte        baut den einzelnen Eintrag
 * @param o.neuKnopf     liefert den Knopf zum Anlegen darin; ohne Zuteilung `null`
 */
function klammerBox(o) {
  const hat = o.hat;
  const schluessel = klappSchluessel(hat ? hat.id : null, o.art);
  const zu = zugeklappt.has(schluessel);

  const box = el('section', 'ea-gruppe' + (zu ? ' zu' : '') + (hat ? '' : ' ea-ohne') +
    (hat && hat.sichtbar === false ? ' verborgen' : ''));

  const kopf = el('header', 'ea-kopf');
  kopf.innerHTML =
    `<span class="farbpunkt${hat ? '' : ' hohl'}"${hat ? ` style="${farbStil(hat.farbe)}"` : ''}></span>
     <button type="button" class="ea-name" aria-expanded="${!zu}">
       <span class="ea-pfeil" aria-hidden="true">▾</span>${escapeHtml(hat ? hat.name : o.ohneName)}
     </button>
     <span class="ea-wert">${o.wert}</span>
     ${hat ? augenKnopf(hat.sichtbar !== false) : ''}
     <button type="button" class="ea-mehr" data-akt="mehr"
             title="${o.oeffnenTitel}" aria-label="${o.oeffnenTitel}">⋯</button>
     <span class="ea-bau"${o.bau ? '' : ' hidden'}>${escapeHtml(o.bau || '')}</span>`;

  kopf.querySelector('.ea-name').onclick = () => {
    zugeklappt.has(schluessel) ? zugeklappt.delete(schluessel) : zugeklappt.add(schluessel);
    o.neu();
  };
  kopf.querySelector('[data-akt="mehr"]').onclick = o.oeffnen;
  if (hat) {
    kopf.querySelector('[data-akt="sichtbar"]').onclick = () => {
      store.aendern(() => { hat.sichtbar = hat.sichtbar === false; }, o.grund);
    };
  }
  box.appendChild(kopf);

  if (!zu) {
    const inhalt = el('div', 'ea-strecken');
    const unter = o.unter || [];
    /* Ein Abschnitt, der nur aus Unterabschnitten besteht, ist nicht leer –
       der Satz stünde sonst über einer Liste voller Klammern. */
    if (!o.eintraege.length && !unter.length) inhalt.appendChild(el('p', 'klein ea-leer', o.leer));
    const kopfzeile = o.kopfzeile ? o.kopfzeile(o.eintraege) : null;
    if (kopfzeile) inhalt.appendChild(kopfzeile);
    for (const x of o.eintraege) inhalt.appendChild(o.karte(x));
    for (const box of unter) inhalt.appendChild(box);
    /* Anlegen und Zuteilen in einem Griff: sonst müsste jeder neue Eintrag
       erst gesetzt, dann gesucht und dann von Hand zugeteilt werden. */
    if (hat && o.neuKnopf) inhalt.appendChild(o.neuKnopf());
    box.appendChild(inhalt);
  }
  return box;
}

/* Was eine Listenart in der Abschnittsklammer beisteuert. Als Tabelle und
   nicht als Kette von Bedingungen: mit der vierten Art – den Relaisstellen –
   wäre jede Zeile darin ein dreifach geschachteltes Fragezeichen geworden, und
   an drei verschiedenen Stellen dieselbe Reihenfolge zu treffen ist genau die
   Art Fehler, die niemand beim Lesen sieht. */
const LISTENARTEN = {
  strecken: {
    eintraege: (p, aid) => streckenGeordnet(streckenIm(p, aid)),
    unter: streckenUnter,
    wert: e => `${e.length} · ${formatLaenge(gesamtKennzahlen(e).trasse)}`,
    /* Der Baustand steht in einer eigenen Zeile unter dem Namen: neben dem
       Zähler drückte er am Tablet den Abschnittsnamen auf zwei Buchstaben
       zusammen, und genau der ist in der Klammer das, wonach gesucht wird. */
    bau: e => baustandZaehlung(e),
    kopfzeile: e => alleGesehenZeile(e),
    neu: () => zeichneStreckenListe(),
    karte: x => streckenKarte(x),
    leer: 'Keine Strecke zugeteilt. Die Zuteilung steht in der geöffneten Strecke oder unter „⋯“.'
  },
  zeichen: {
    eintraege: (p, aid) => alphabetisch(zeichenIm(p, aid), zeichenTitel),
    unter: zeichenUnter,
    wert: e => `${e.length} Zeichen`,
    neu: () => zeichneZeichenListe(),
    karte: x => zeichenKarte(x),
    leer: 'Kein Zeichen zugeteilt. Nicht zugeteilte Zeichen gehören ohnehin zu jedem Abschnitt.'
  },
  flaechen: {
    eintraege: (p, aid) => alphabetisch(flaechenIm(p, aid), flaechenTitel),
    unter: flaechenUnter,
    wert: e => `${e.length} ${e.length === 1 ? 'Fläche' : 'Flächen'}`,
    neu: () => zeichneFlaechenListe(),
    karte: x => flaecheKarte(x),
    leer: 'Keine Fläche zugeteilt. Nicht zugeteilte Flächen gehören ohnehin zu jedem Abschnitt.'
  },
  relais: {
    eintraege: (p, aid) => alphabetisch(relaisstellenIm(p, aid), relaisTitel),
    unter: relaisstellenUnter,
    wert: e => `${e.length} ${e.length === 1 ? 'Relaisstelle' : 'Relaisstellen'}`,
    neu: () => zeichneRelaisListe(),
    karte: x => relaisKarte(x),
    leer: 'Keine Relaisstelle zugeteilt. Nicht zugeteilte gehören ohnehin zu jedem Abschnitt.'
  }
};

/**
 * Ein Einsatzabschnitt als Klammer über seine Einträge – dieselbe Zeile über
 * den Strecken wie über den taktischen Zeichen. `art` bestimmt, was darin
 * steht und was der Kopf zählt. Die Unterabschnitte hängen als Klammern in
 * der Klammer; der Kopf zählt den ganzen Ast, denn das ist auch, was „⋯“
 * darunter druckt und sichert.
 */
function abschnittGruppe(ea, art) {
  const l = LISTENARTEN[art] || LISTENARTEN.strecken;
  const aid = ea ? ea.id : null;
  const eintraege = l.eintraege(store.projekt, aid);
  const unter = ea ? alphabetisch(unterabschnitte(store.projekt, aid), nachName)
    .map(u => abschnittGruppe(u, art)) : [];

  const box = klammerBox({
    hat: ea, art, ohneName: 'Ohne Einsatzabschnitt',
    wert: l.wert(l.unter(store.projekt, aid)),
    bau: l.bau ? l.bau(l.unter(store.projekt, aid)) : '',
    oeffnenTitel: 'Einsatzabschnitt öffnen',
    oeffnen: () => einsatzabschnittDialog(aid),
    grund: 'strecke',
    neu: l.neu,
    eintraege,
    unter,
    leer: l.leer,
    karte: l.karte,
    kopfzeile: l.kopfzeile,
    neuKnopf: ea ? () => neuKnopf(ea, art) : null
  });
  if (ea) box.dataset.aid = ea.id;
  return box;
}

/** Die Auswahlwerte eines Abschnittsfeldes: alle Abschnitte in Baumfolge, die
 *  tieferen eingerückt – ein Auswahlfeld kennt keine Klammern, die Einrückung
 *  ist alles, was von der Gliederung darin zu sehen ist. */
function abschnittWerte(p, ohne = '— keinem zugeteilt —') {
  return [['', ohne], ...abschnitteGeordnet(p)
    .map(a => [a.id, '\u2003'.repeat(abschnittTiefe(p, a.id) - 1) + a.name])];
}

/** Dieselbe Klammer über einer Zeichengruppe. Sie zählt und schaltet nur
 *  Zeichen – Strecken kennt diese Gliederung nicht. */
function zeichengruppenGruppe(gr) {
  const eintraege = alphabetisch(zeichenInGruppe(store.projekt, gr ? gr.id : null), zeichenTitel);
  const box = klammerBox({
    hat: gr, art: 'zeichengruppe', ohneName: 'Ohne Gruppe',
    wert: `${eintraege.length} Zeichen`,
    oeffnenTitel: 'Zeichengruppe öffnen',
    oeffnen: () => zeichengruppeDialog(gr ? gr.id : null),
    grund: 'zeichen',
    neu: zeichneZeichenListe,
    eintraege,
    leer: 'Kein Zeichen in dieser Gruppe. Die Zuteilung steht im geöffneten Zeichen oder unter „⋯“.',
    karte: zeichenKarte,
    neuKnopf: gr ? () => knopf('+ Zeichen in dieser Gruppe', () => {
      symbolPalette(sym => ctx.zeichenSetzen(sym, { gruppe: gr.id }));
    }, 'klein ea-neu') : null
  });
  if (gr) box.dataset.gid = gr.id;
  return box;
}

function neuKnopf(ea, art) {
  if (art === 'zeichen') {
    return knopf('+ Zeichen in diesem Abschnitt', () => {
      symbolPalette(sym => ctx.zeichenSetzen(sym, { abschnitt: ea.id }));
    }, 'klein ea-neu');
  }
  if (art === 'flaechen') {
    return knopf('+ Fläche in diesem Abschnitt', () => {
      flaechenPalette(vorlage => ctx.flaecheSetzen(vorlage, { abschnitt: ea.id }));
    }, 'klein ea-neu');
  }
  if (art === 'relais') {
    return knopf('+ Relaisstelle in diesem Abschnitt', () => {
      ctx.relaisSetzen({ abschnitt: ea.id });
    }, 'klein ea-neu');
  }
  return knopf('+ Strecke in diesem Abschnitt', () => {
    let sid;
    store.aendern(p => {
      const s = neueStrecke(p);
      s.abschnitt = ea.id;
      sid = s.id;
      p.strecken.push(s);
    }, 'strecke');
    ctx.weiterzeichnen(sid);
  }, 'klein ea-neu');
}

/* Die vier Arten, die am Bauort vorkommen, als Kacheln auf Handschuhmaß.
   Der Richtfunk stand in der Liste als zehnter Eintrag hinter neun Kabeln und
   wurde nicht gefunden – das war das Feedback. Trägt die Strecke eine andere
   Art, in der erweiterten Ansicht gewählt, steht sie als fünfte Kachel
   gedrückt dabei: die Kacheln dürfen nie etwas anderes zeigen als die
   Planung. */
const KACHEL_ARTEN = [
  ['fk2',       'Feldkabel',       'FK 1×2 – Trommel 800 m'],
  ['ffk',       'Feldfernkabel',   'FFK – Trommel 400 m'],
  ['richtfunk', 'WLAN-Richtfunk',  'Funkstrecke, keine Leitung'],
  ['sonst',     'Sonstige Leitung', 'weitere Arten in der erweiterten Ansicht']
];
function leitungswahl(s, setzen) {
  const wahl = el('div', 'leitungswahl nur-einfach');
  wahl.setAttribute('role', 'group');
  wahl.setAttribute('aria-label', 'Leitungsart');
  const arten = KACHEL_ARTEN.some(([id]) => id === s.kabeltyp) ? KACHEL_ARTEN
    : [...KACHEL_ARTEN, [s.kabeltyp, kabelById(s.kabeltyp).name, 'in der erweiterten Ansicht gewählt']];
  for (const [id, name, hinweis] of arten) {
    const b = el('button', 'lw-kachel', `${escapeHtml(name)}<small>${escapeHtml(hinweis)}</small>`);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(id === s.kabeltyp));
    b.onclick = () => setzen(id);
    wahl.appendChild(b);
  }
  return wahl;
}

/* Die Kennung des Plans (`planKennung` in state.js) – dieselbe steht im Kopf
   des gedruckten Bauauftrags. Weicht sie ab, baut der Trupp nach einem
   anderen Stand als dem auf dem Papier. */
function kennungHTML(s, erklaert = false) {
  /* Im Bau-Reiter steht dazu, was die Kennung ist: „Plan Z7NG“ blieb dort im
     Review unerklärt, und der `title` erscheint am Finger nie. In den Listen
     der Planung bleibt sie kurz – dort kennt der Planer sie. */
  /* „Plan-Nr.“ und nicht „Plan-Kennung“: daneben steht seit dem Rückweg ein
     zweiter Code aus vier Zeichen, der Rückgabe-Code der Meldung, und zwei
     „Kennungen“ wurden im Audit verwechselt. Die Nummer ist ein Begriff vom
     Papier – Auftrag-Nr., Plan-Nr. –, der Code einer vom Funk. Gesetzt wird sie
     schlicht (`.plan-nr`), der Code als Marke (`.meldungscode`). */
  return `<span class="plan-kennung${erklaert ? ' erklaert' : ''}" ` +
    `title="Steht auch im Kopf des gedruckten Bauauftrags">` +
    `Plan-Nr. <b class="plan-nr">${escapeHtml(planKennung([s]))}</b>` +
    `${erklaert ? '<span class="kennung-zusatz"> – steht auch auf dem Bauauftrag</span>' : ''}</span>`;
}

/* Wie lange die letzte Meldung her ist. Die Spanne steht neben der Uhrzeit,
   nicht an ihrer Stelle: am Funk wird die Uhrzeit genannt, in der Lage zählt
   das Alter. Nach zwei Stunden ohne Eintrag wird eine Strecke im Bau
   hervorgehoben – ein Trupp, der so lange nicht meldet, ist eine Nachfrage
   wert. Die Zahl wird minütlich nachgeführt (`altersUhr`). */
function alterText(iso) {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (min < 1) return 'gerade eben';
  if (min < 60) return `vor ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `vor ${h} h${min % 60 ? ` ${min % 60} min` : ''}`;
  return `vor ${Math.floor(h / 24)} d`;
}
/* Uhrzeit, und an einem anderen Tag als heute mit Datum: „zuletzt 17:16“ ließ
   bei einem Einsatz über mehrere Tage offen, an welchem. */
function zeitMitTag(iso) {
  const d = new Date(iso), jetzt = new Date();
  if (Number.isNaN(d.getTime()) || d.toDateString() === jetzt.toDateString()) return uhrzeit(iso);
  return `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}\u00a0${uhrzeit(iso)}`;
}
function alterHTML(iso, laeuft) {
  const min = (Date.now() - Date.parse(iso)) / 60000;
  const spaet = laeuft && min >= MELDUNG_UEBERFAELLIG_MIN;
  return `<span class="bz-alter${spaet ? ' spaet' : ''}" data-zeit="${escapeHtml(iso)}"
    data-laeuft="${laeuft ? 1 : 0}">zuletzt ${escapeHtml(zeitMitTag(iso))} · ${escapeHtml(alterText(iso))}</span>`;
}
setInterval(() => {
  for (const s of document.querySelectorAll('.bz-alter')) {
    const iso = s.dataset.zeit;
    s.textContent = `zuletzt ${zeitMitTag(iso)} · ${alterText(iso)}`;
    s.classList.toggle('spaet', s.dataset.laeuft === '1' &&
      (Date.now() - Date.parse(iso)) / 60000 >= MELDUNG_UEBERFAELLIG_MIN);
  }
  /* Die Arbeitskarte trägt „ohne Meldung“ an der Standmarke (`kartenSignale`).
     Ihre Signatur sieht nur, was sich geändert hat – das Überschreiten der
     zwei Stunden ist keine Änderung an der Planung, also wird hier gefragt.
     Steht nichts anders, bleibt die Karte stehen. */
  ctx?.sl?.zeichne();
  /* Aus demselben Grund die Streckenliste: eine überfällige Strecke rückt nach
     oben (`streckenGeordnet`). Neu gebaut wird sie nur, wenn sich ihre
     Gliederung damit ändert. */
  if (ctx && document.getElementById('strecken-liste')) zeichneStreckenListe();
}, 60000);

const KEY_NEU = 'fbp.neu.v1';
function neuListe() {
  try { return JSON.parse(localStorage.getItem(KEY_NEU) || '{}') || {}; } catch (e) { return {}; }
}
function meldungNeu(sid) { return !!neuListe()[sid]; }
function meldungGesehen(sid) { meldungenGesehen([sid]); }
function meldungenGesehen(sids) {
  const l = neuListe();
  for (const sid of sids) delete l[sid];
  try { localStorage.setItem(KEY_NEU, JSON.stringify(l)); } catch (e) { /* gilt dann nur jetzt */ }
}
/**
 * „Alle gesehen“ über den Strecken eines Abschnitts – oder `null`, solange
 * höchstens eine neu ist (dann reicht das „✓ gesehen“ an ihr). Nach der
 * Schichtübergabe stehen vier, fünf Meldungen als neu da, und jede einzeln
 * abzuhaken war der Weg, auf dem am Ende alle ungelesen blieben. Gemerkt wird
 * im Gerät wie das einzelne „gesehen“ und aus demselben Grund: es sagt, wer an
 * diesem Platz gesessen hat.
 */
function alleGesehenZeile(strecken) {
  const neue = strecken.filter(s => meldungNeu(s.id));
  if (neue.length < 2) return null;
  const zeile = el('div', 'bz-alle-gesehen');
  const knopf = el('button', 'mini-knopf bz-gesehen', `✓ Alle gesehen (${neue.length})`);
  knopf.title = `Die ${neue.length} neuen Meldungen dieses Abschnitts als gesehen markieren`;
  knopf.onclick = e => {
    e.stopPropagation(); meldungenGesehen(neue.map(s => s.id));
    zeichneStreckenListe(); ctx.sl.zeichne();
  };
  zeile.appendChild(knopf);
  return zeile;
}
const KEY_S6 = 'fbp.s6.v1';
function s6Liste() {
  try { return JSON.parse(localStorage.getItem(KEY_S6) || '{}') || {}; } catch (e) { return {}; }
}
function s6Erledigt(sid, text) { return s6Liste()[sid] === text; }
function s6Merken(sid, text) {
  const l = s6Liste();
  if (text) l[sid] = text; else delete l[sid];
  try { localStorage.setItem(KEY_S6, JSON.stringify(l)); } catch (e) { /* gilt dann nur jetzt */ }
}
/** „Meldung nicht übernommen – nachfragen (1. FmTr, Code 6JA9, 20:53)“ */
function nichtUebernommenText(n) {
  const teile = [n.von && String(n.von).split(' · ')[0], n.code && `Code ${n.code}`,
    n.zeit && zeitMitTag(n.zeit)].filter(Boolean);
  return 'Meldung nicht übernommen – nachfragen' + (teile.length ? ` (${teile.join(', ')})` : '');
}
/** „Übergabe zurückgenommen 20:53 (Pegel)“ – wann und welche Prüfung es war */
const zurueckText = z => `Übergabe zurückgenommen ${uhrzeit(z.zeit)}` +
  (z.staemme.length ? ` (${z.staemme.join(', ')})` : '');

/** Ist die letzte Meldung einer Strecke im Bau älter als zwei Stunden? */
function meldungUeberfaellig(s) { return ueberfaelligSeit(s) > 0; }

/** Schweigt ein Trupp mit ausgefallenem Gerät schon so lange, dass die
 *  Führung nach dem Papier fragen sollte? (`AUSFALL_NACHFRAGE_MIN`) */
function papierNachfragen(s) { return ausfallNachfrageSeit(s) > 0; }

/**
 * Was die Standmarke einer Strecke auf der Arbeitskarte zusätzlich trägt:
 * „neu“ und „ohne Meldung“. Beides stand bisher nur in der Liste, und wer auf
 * die Karte sah, sah sechs gleiche Marken. Beides ist Gerätewissen (siehe
 * `meldungNeu`) und keine Planung – deshalb fragt die Karte hier nach und liest
 * es nicht aus der Strecke. Die Warnungen aus dem Bau selbst (Prüfung,
 * Abweichung) setzt die Kartenebene aus `bauzeile()`.
 */
export function kartenSignale(s) {
  const signale = [];
  if (meldungNeu(s.id)) signale.push('neu');
  if (meldungUeberfaellig(s)) signale.push('spaet');
  if (papierNachfragen(s)) signale.push('nachfragen');
  /* „✉ S 6“ an der Standmarke geht mit „erledigt“ in der Liste weg – die
     Arbeitskarte zeigt, was noch zu tun ist. Die Lagekarte fragt nicht
     danach (sie bekommt keine Signale): auf dem Blatt steht, was gemeldet ist. */
  const bz = bauzeile(s);
  if (bz && bz.meldung && s6Erledigt(s.id, bz.meldung)) signale.push('s6erledigt');
  return signale;
}

/* Die Marken roh lesen und zurückschreiben – für den Fall, dass ein Einspielen
   scheitert und die Marke, die es vorab gesetzt hat, wieder weg muss. */
const neuListeRoh = () => {
  try { return localStorage.getItem(KEY_NEU); } catch (e) { return null; }
};
function neuListeSetzen(roh) {
  try {
    if (roh === null || roh === undefined) localStorage.removeItem(KEY_NEU);
    else localStorage.setItem(KEY_NEU, roh);
  } catch (e) { /* ohne Speicher gab es auch die Marke nicht */ }
}

function meldungenNeuMerken(sids) {
  const l = neuListe();
  for (const sid of sids) if (sid) l[sid] = new Date().toISOString();
  try { localStorage.setItem(KEY_NEU, JSON.stringify(l)); } catch (e) { /* gilt dann nur jetzt */ }
}

function streckenKarte(s) {
  const gewaehlt = ctx.sl.auswahl === s.id;
  const k = kennzahlen(s);
  /* Wie beim Zeichen: „verborgen“ meint den eigenen Schalter, „entzogen“ den
     des Einsatzabschnitts – sonst sieht eine Strecke, die der Abschnitt
     abgeschaltet hat, aus wie eine auf der Karte. */
  const zustand = s.sichtbar === false ? ' verborgen'
    : (streckeSichtbar(store.projekt, s) ? '' : ' entzogen');
  const karte = el('article', 'eintrag' + (gewaehlt ? ' offen' : '') + zustand);
  karte.dataset.sid = s.id;

  /* Der Handler sitzt auf der Kopfzeile, nicht auf einzelnen Feldern darin:
     sonst tut ein Klick auf die Polsterung nichts, obwohl die ganze Zeile
     anklickbar aussieht. Der Name ist zusätzlich ein Knopf – damit führt auch
     die Tabulatortaste in die Strecke hinein. */
  const kopf = el('header', 'eintrag-kopf');
  kopf.innerHTML =
    `<span class="farbpunkt" style="${farbStil(s.farbe)}"></span>
     <button type="button" class="eintrag-name" aria-expanded="${gewaehlt}">${escapeHtml(s.name)}</button>
     <span class="eintrag-wert">${formatLaenge(k.trasse)}</span>
     ${augenKnopf(s.sichtbar !== false)}`;
  kopf.onclick = () => ctx.sl.waehle(gewaehlt ? null : s.id);
  kopf.querySelector('[data-akt="sichtbar"]').onclick = e => {
    e.stopPropagation();
    store.aendern(() => { s.sichtbar = s.sichtbar === false; }, 'strecke');
  };
  karte.appendChild(kopf);

  /* Der Baustand steht schon in der zugeklappten Zeile: wer im Planungsmodus
     über die Liste geht, muss sehen können, an welcher Strecke draußen schon
     gearbeitet wird – sonst plant er auf einer Trasse weiter, die ein Trupp
     gerade anders baut. */
  const bz = bauzeile(s);
  if (bz) {
    const neu = meldungNeu(s.id);
    const zeile = el('div', 'eintrag-zeile bau-zeile',
      (neu ? '<span class="bz-marke bz-neu">neu</span>' : '') +
      `<span class="bz-marke bz-${bz.stand.id}">${escapeHtml(bz.stand.kurz)}</span>` +
      (bz.text ? `<span>${escapeHtml(bz.text)}</span>` : '') +
      (bz.zuletzt ? alterHTML(bz.zuletzt, !['gebaut', 'uebergeben'].includes(bz.stand.id)) : '') +
      /* Der Rückgabe-Code der zuletzt eingespielten Meldung. Er stand nur drei
         Sekunden in der Pille nach dem Einspielen; fragte der Trupp später
         über Funk, ob sein Code angekommen ist, war er nirgends nachzulesen. */
      /* Je Absender einer: zwei Trupps an einer Strecke überschrieben sonst
         einander den Code, und die Nachfrage des ersten über Funk bekam den
         des zweiten. */
      (s.bau && codesLesen(s.bau).length
        ? `<span class="bz-code">Code ${codesLesen(s.bau).map(z =>
            `<b class="meldungscode">${escapeHtml(z.code)}</b>${z.von
              ? ` (${escapeHtml(String(z.von).split(' · ')[0])})` : ''}`).join(', ')}</span>`
        : '') +
      bz.warnungen.map(w => `<span class="bz-warnung">⚠ ${escapeHtml(w)}${
        w === 'Prüfung nicht bestanden' && bz.durchStaemme.length
          ? ` (${escapeHtml(bz.durchStaemme.join(', '))})`
        : w === 'Störung nicht behoben' && bz.stoerStaemme.length
          ? ` (${escapeHtml(bz.stoerStaemme.join(', '))})` : ''}</span>`).join('') +
      /* Der Ausfall steht an der Strecke und nimmt der Überfälligkeit den
         Platz: wer auf Papier baut, schweigt planmäßig. */
      (bz.ausfall ? `<span class="bz-warnung">⚠ ${escapeHtml(bz.ausfall)}${
        papierNachfragen(s) ? ' nachfragen' : ''}</span>` : '') +
      /* Die Rücknahme der Übergabe bleibt stehen, bis die Meldung gesehen ist
         (dieselbe Mechanik wie „neu“): die Pille nannte sie nur kurz, und an
         der Strecke stand danach bloß „gebaut“. */
      (neu && bz.zurueck ? `<span class="bz-warnung">⚠ ${escapeHtml(zurueckText(bz.zurueck))}</span>` : '') +
      /* Eine abgewiesene Meldung ist nicht angekommen: der Trupp hält sie für
         übernommen, die Strecke zeigt sie nicht. „⚠“ und das Wort, damit der
         Planer nachfragt, statt dass „zuletzt“ und „neu“ Gegenteiliges sagen. */
      (bz.nichtUebernommen ? `<span class="bz-warnung">⚠ ${escapeHtml(nichtUebernommenText(bz.nichtUebernommen))}</span>` : ''));
    /* Was neu eingegangen ist, bleibt markiert, bis es jemand gesehen hat. Im
       Audit war die eben eingespielte Strecke nach einem Hinweis von drei
       Sekunden von den anderen nicht mehr zu unterscheiden – bei mehreren
       Meldungen und bei der Schichtübergabe wusste niemand, was bearbeitet
       ist. Gemerkt wird im Gerät, nicht in der Planung: „gesehen“ sagt, wer
       an diesem Platz sitzt. */
    if (neu) {
      const gesehen = el('button', 'mini-knopf bz-gesehen', '✓ gesehen');
      gesehen.title = 'Als gesehen markieren';
      gesehen.onclick = e => {
        e.stopPropagation(); meldungGesehen(s.id); zeichneStreckenListe(); ctx.sl.zeichne();
      };
      zeile.appendChild(gesehen);
    }
    /* Die Formel zur letzten Meldung an dieser Strecke (`funkformelMerken`). */
    const letzteFormel = funkformelFuer(s.id);
    if (letzteFormel) {
      const ff = el('button', 'mini-knopf bz-gesehen', 'Letzte Funkformel');
      ff.title = 'Den Funkspruch zur letzten Meldung noch einmal zeigen';
      ff.onclick = e => {
        e.stopPropagation();
        funkDialog(letzteFormel.satz, letzteFormel.hilfe, letzteFormel.laut, { vom: letzteFormel.zeit });
      };
      zeile.appendChild(ff);
    }
    karte.appendChild(zeile);
    /* Die Meldung an den S 6 steht im Wortlaut da und nicht als Zahl: sie ist
       die eine Auskunft, die der Trupp ausdrücklich an die Führung richtet –
       „Deich überflutet, Trasse nach Osten verlegt“. Bisher stand sie nur im
       Baumodus, also überall dort nicht, wo die Führungsstelle hinsieht. */
    /* Sie lässt sich als erledigt abhaken – gemerkt im Gerät wie „gesehen“,
       und zwar für genau diesen Wortlaut: ändert der Trupp die Meldung, steht
       sie wieder offen da. Im Audit blieb der gelbe Kasten für immer gleich,
       und die Liste wurde mit der Zeit zu einer Wand gleich aussehender
       Kästen, von denen niemand wusste, welcher bearbeitet ist. */
    if (bz.meldung) {
      const erledigt = s6Erledigt(s.id, bz.meldung);
      const m = el('div', 'eintrag-zeile bz-meldung' + (erledigt ? ' erledigt' : ''));
      m.appendChild(el('span', 'bz-meldung-text', escapeHtml((erledigt ? '✓ ' : '✉ ') + bz.meldung)));
      const griff = el('button', 'mini-knopf bz-gesehen', erledigt ? 'wieder offen' : '✓ erledigt');
      griff.onclick = e => {
        e.stopPropagation(); s6Merken(s.id, erledigt ? null : bz.meldung);
        zeichneStreckenListe(); ctx.sl.zeichne();
      };
      m.appendChild(griff);
      karte.appendChild(m);
    }
    /* Die jüngste Baumeldung als eine Zeile. Was der Trupp unterwegs
       durchgegeben hat, stand bisher nur im Baumodus; in der Liste der
       Führungsstelle hieß es „2 Baumeldungen“, und wer wissen wollte, ob eine
       davon „Kabel gerissen“ lautete, musste umschalten. Eine Zeile und
       gekürzt, damit zwölf Strecken weiter in ein Blatt passen. Sie hängt an
       `s.bau.meldungen` und damit an der Signatur der Karte. */
    const letzte = meldungenNachZeit(s).filter(x => String(x.text || '').trim()).pop();
    /* Keine Zeile, die wiederholt, was die Zeile darüber schon sagt: ist die
       Meldung zugleich der letzte Eintrag, steht ihre Uhrzeit schon als
       „zuletzt“ da, und ist sie die Meldung an den S 6, steht ihr Wortlaut im
       gelben Kasten. Im Review las sich das Paar wie zwei Meldungen. */
    if (letzte && String(letzte.text).trim() !== bz.meldung) {
      const gleicheZeit = bz.zuletzt && uhrzeit(letzte.zeit) === uhrzeit(bz.zuletzt);
      karte.appendChild(el('div', 'eintrag-zeile bz-letzte',
        (gleicheZeit ? '' : `<span class="bz-letzte-zeit">${escapeHtml(uhrzeit(letzte.zeit) || '')}</span>`) +
        `<span class="bz-letzte-text">„${escapeHtml(kuerzen(letzte.text, 120))}“</span>`));
    }
  }

  /* Wird in der Lage schon gebaut, trägt auch die noch nicht begonnene
     Strecke ihre Marke: ohne sie sah sie aus wie reine Planung und fiel beim
     Überfliegen nicht auf. Der Trupp, dem sie aufgetragen ist, steht daneben. */
  if (!bz && store.projekt.strecken.some(bauBegonnen)) {
    karte.appendChild(el('div', 'eintrag-zeile bau-zeile',
      '<span class="bz-marke bz-offen">offen</span>' +
      (s.trupp ? `<span>${escapeHtml(s.trupp)}</span>` : '')));
  }

  if (!gewaehlt) {
    karte.appendChild(el('div', 'eintrag-zeile',
      `<span>${escapeHtml(k.kabel.kurz)}${k.strom && k.strom.querschnitt
          ? ' ' + escapeHtml(querschnittText(k.strom.querschnitt)) : ''}</span>
       <span>${k.punkte} ${k.punkte === 1 ? 'Punkt' : 'Punkte'}</span>
       <span>${k.kabel.funk ? 'Funkstrecke' : `Bedarf ${formatLaenge(k.bedarf)}`}</span>`));
    karte._fbpStand = geschlosseneKarteStand(s);
    return karte;
  }

  const koerper = el('div', 'eintrag-koerper');

  // -- Kennzahlen
  const kz = el('div', 'kennzahlen' + (k.kabel.funk ? ' zweispaltig' : ''));
  kz.id = 'kz-' + s.id;
  kz.innerHTML = kennzahlenHTML(k);
  koerper.appendChild(kz);

  /* Die Sprechreichweite hängt an Kabelart, Verlegeart und der liegenden
     Kabellänge – also an denselben Feldern wie die Kennzahlen darüber. */
  const rw = el('div', 'reichweite');
  const reichweiteFrisch = kz2 => {
    const r = kz2.reichweite;
    rw.hidden = !r;
    rw.className = 'reichweite' + (r ? ' rw-' + r.stufe : '') +
      (r && r.stufe === 'darueber' ? ' warnung' : '');
    rw.innerHTML = reichweiteHTML(r);
  };

  /* Der Bauzuschlag verlängert die Leitung und damit den Spannungsfall –
     die Querschnittsanzeige hängt an denselben Feldern und wird mit erneuert. */
  let stromFrisch = () => {};
  /* Distanz und Azimut der Funkstrecke hängen an den gezeichneten Punkten –
     sie werden mit denselben Anlässen erneuert wie die Kennzahlen. */
  let funkFrisch = () => {};
  /* Das Trommelfeld zeigt die gerechnete Zahl als Platzhalter – sie ändert sich
     mit Bauzuschlag, Trommellänge und jedem gesetzten Punkt und muss deshalb
     mitlaufen, sonst stünde dort der Stand von vor drei Eingaben. */
  let trommelFrisch = () => {};
  const frisch = () => {
    const neu = kennzahlen(s);
    kz.innerHTML = kennzahlenHTML(neu);
    const kopfWert = karte.querySelector('.eintrag-wert');
    if (kopfWert) kopfWert.textContent = formatLaenge(neu.trasse);
    stromFrisch();
    funkFrisch();
    trommelFrisch(neu);
    reichweiteFrisch(neu);
  };

  // -- Stammdaten
  const g1 = el('div', 'feldgruppe');
  /* Im Baumodus steht der Auftrag zum Lesen da, nicht als Formular. Name und
     Punktart gehen in die Plan-Kennung ein: im Review benannte der Trupp
     seine Strecke um, und das zweite Öffnen desselben Links meldete „der Plan
     hat sich geändert“ und bot als Hauptknopf eine leere Kopie an – beim
     Planer fand die Meldung der umbenannten Strecke dann keine Entsprechung.
     „Ändern heißt umschalten“ gilt deshalb für jedes Feld des Plans, nicht
     nur für die Griffe an der Trasse. Text statt gesperrter Felder: ein
     graues Feld lädt zum Antippen ein und sagt nicht, warum es nicht geht. */
  g1.appendChild(feld('Bezeichnung der Strecke', s.name, v => {
    schreib(() => { s.name = v; });
    karte.querySelector('.eintrag-name').textContent = v;
  }, { klasse: 'nur-planung' }));
  const auftragTeile = [
    s.von || s.nach
      ? `von <b>${escapeHtml(s.von || '–')}</b> nach <b>${escapeHtml(s.nach || '–')}</b>` : '',
    s.trupp ? `Auftrag an <b>${escapeHtml(s.trupp)}</b>` : ''
  ].filter(Boolean);
  if (auftragTeile.length) {
    g1.appendChild(el('p', 'klein nur-baumodus bau-auftragszeile', auftragTeile.join(' · ')));
  }
  if (String(s.bemerkung || '').trim()) {
    g1.appendChild(el('p', 'klein nur-baumodus bau-auftragszeile bau-bemerkung',
      `Bemerkung zum Auftrag: ${escapeHtml(s.bemerkung)}`));
  }
  const vn = el('div', 'feld-paar nur-planung');
  vn.append(
    feld('von', s.von, v => schreib(() => { s.von = v; }), { platzhalter: 'z. B. FüSt' }),
    feld('nach', s.nach, v => schreib(() => { s.nach = v; }), { platzhalter: 'z. B. Abschnitt Nord' })
  );
  g1.appendChild(vn);
  /* Das Feld erscheint erst, wenn es etwas zu wählen gibt – ohne gebildete
     Abschnitte wäre es eine Auswahl mit einem einzigen Eintrag. */
  if ((store.projekt.einsatzabschnitte || []).length) {
    g1.appendChild(feld('Einsatzabschnitt', s.abschnitt || '', v => {
      store.aendern(() => { s.abschnitt = v || null; }, 'strecke');
    }, {
      typ: 'select', klasse: 'nur-erweitert nur-planung',
      werte: abschnittWerte(store.projekt)
    }));
  }
  /* `nur-planung`: im Baumodus vom Schirm. Der Strecken-Reiter dient dort dem
     Nachschlagen des Auftrags, und was den Plan ändert, gehört in die Planung
     (Festlegung „ändern heißt umschalten“). Ausgeblendet statt nicht gebaut,
     damit ein Moduswechsel die Karte nicht neu aufbauen muss. */
  const farben = farbwahl(s, karte);
  farben.classList.add('nur-planung');
  g1.appendChild(farben);
  koerper.appendChild(g1);

  // -- Technik
  const g2 = el('div', 'feldgruppe');
  g2.appendChild(el('h3', 'gruppen-titel', 'Leitung und Bauansatz'));
  /* Sofort und nicht über die gesammelte Formulareingabe: die Leitungsart
     entscheidet, welche Felder das Formular überhaupt zeigt (Bauansatz,
     Stromversorgung). Ein verzögertes Schreiben baute die Liste noch mit der
     alten Art auf. */
  const leitungSetzen = v => {
    if (v === s.kabeltyp) return;
    /* An einer Strecke im Bau ist die Leitungsart der Auftrag: der Trupp baut
       Feldkabel, und im Plan stünde danach Feldfernkabel, samt Trommellänge
       und Materialbedarf. Im Audit ging das mit einem Tipp auf eine Kachel –
       dieselbe Rückfrage wie beim Löschen eines Punktes. */
    if (bauBegonnen(s)) {
      dialog({
        titel: 'Leitungsart ändern?',
        /* Was mitzieht, steht dabei: Trommellänge und Bauzuschlag folgen der
           Leitungsart, solange sie nicht von Hand geändert waren. */
        inhalt: `<p>An <b>${escapeHtml(s.name)}</b> wird schon gebaut, mit
            ${escapeHtml(kabelById(s.kabeltyp).name)}. Ändert sich der Auftrag, gehört dem Trupp
            ein neuer Link.</p>
          <p class="klein">Trommellänge ${escapeHtml(meter(s.trommellaenge))} →
            ${escapeHtml(meter(s.trommellaenge === kabelById(s.kabeltyp).trommel
              ? kabelById(v).trommel : s.trommellaenge))}; Materialbedarf und Bauzeit
            werden neu gerechnet.</p>`,
        fuss: [
          { text: 'Abbrechen', tun: () => zeichneStreckenListe() },
          { text: `${kabelById(v).name} eintragen`, primaer: true, tun: () => {
            leitungSchreiben(v);
          } }
        ]
      });
      return;
    }
    leitungSchreiben(v);
  };
  const leitungSchreiben = v => {
    store.aendern(() => {
      const alt = kabelById(s.kabeltyp), neu = kabelById(v);
      s.kabeltyp = v;
      // Vorgabewerte mitziehen, solange sie nicht von Hand geändert wurden
      if (s.trommellaenge === alt.trommel) s.trommellaenge = neu.trommel;
      if (s.zuschlag === alt.zuschlag) s.zuschlag = neu.zuschlag;
      if (s.verlegeleistung === alt.leistung) s.verlegeleistung = neu.leistung;
    }, 'strecke');
  };
  /* Zwei Eingaben für dasselbe Feld, je Sicht eine (`js/sicht.js`): die
     Kacheln in der einfachen Ansicht, die volle Liste in der erweiterten.
     Beide schreiben über denselben Weg, und beide stehen im Blatt – so
     braucht ein Wechsel der Sicht keinen Neuaufbau der Karte. */
  /* Im Baumodus steht der Auftrag als Satz da statt als Wahl: die Kacheln
     ließen sich dort antippen, und ein Tipp machte aus dem Feldkabel, das der
     Trupp verlegt, im Plan ein anderes – samt Trommellänge und Bedarf. */
  const va = VERLEGEARTEN.find(v => v.id === s.verlegeart);
  g2.appendChild(el('p', 'klein nur-baumodus bau-auftragszeile',
    `<b>${escapeHtml(kabelById(s.kabeltyp).name)}</b>` +
    (!kabelById(s.kabeltyp).funk && va ? ` · ${escapeHtml(va.name)}` : '') +
    (!kabelById(s.kabeltyp).funk
      ? ` · Bauzuschlag ${escapeHtml(String(s.zuschlag))}&nbsp;% · Trommellänge ` +
        escapeHtml(meter(s.trommellaenge)) : '')));
  const kacheln = leitungswahl(s, leitungSetzen);
  kacheln.classList.add('nur-planung');
  g2.appendChild(kacheln);
  g2.appendChild(feld('Leitungsart', s.kabeltyp, leitungSetzen,
    { typ: 'select', klasse: 'nur-erweitert nur-planung',
      werte: KABELTYPEN.map(k => [k.id, k.name]) }));
  /* Eine Funkstrecke wird nicht verlegt – Verlegeart und Bauansatz hätten
     dort nichts zu sagen und blieben doch als Zahlen im Weg. */
  if (!k.kabel.funk) {
    g2.appendChild(feld('Verlegeart', s.verlegeart, v => {
      // Hoch- oder Tiefbau entscheidet über die Sprechreichweite
      schreib(() => { s.verlegeart = v; }, () => { frisch(); ctx.aufAenderung(); });
    }, { typ: 'select', klasse: 'nur-erweitert nur-planung',
      werte: VERLEGEARTEN.map(v => [v.id, v.name]) }));

    const zahlen = el('div', 'feld-dreier nur-erweitert nur-planung');
    zahlen.append(
      feld('Bauzuschlag', s.zuschlag, v => schreib(() => { s.zuschlag = v; }, () => { frisch(); ctx.aufAenderung(); }),
        { typ: 'number', min: 0, max: 100, step: 1, einheit: '%' }),
      feld('Trommellänge', s.trommellaenge, v => schreib(() => { s.trommellaenge = v; }, frisch),
        { typ: 'number', min: 1, step: 10, einheit: 'm' }),
      feld('Verlegeleistung', s.verlegeleistung, v => schreib(() => { s.verlegeleistung = v; }, frisch),
        { typ: 'number', min: 1, step: 50, einheit: 'm/h' })
    );
    g2.appendChild(zahlen);

    /* Die gerechnete Trommelzahl ist ein Vorschlag, kein Befund: sie kennt nur
       die Trasse. Wer am Bauplatz weiß, dass mehr gebraucht wird – eine
       Trommel als Rückhalt, angebrochene Reste, ein Umweg, der nicht in der
       Planung steht –, trägt seine Zahl hier ein; leer heißt weiter gerechnet.
       Die Zahl geht durch die ganze Ausgabe bis ins Materialblatt des
       Bauauftrags, deshalb bleibt daneben stehen, was gerechnet worden wäre. */
    const trommelFeld = feld('Trommeln abweichend (Stück)', s.trommelnVorgabe, v => {
      /* Auffrischen erst, wenn geschrieben ist: die Eingabe wird gesammelt, und
         eine gleich danach gerechnete Kachel zeigte den Stand davor. */
      schreib(() => {
        s.trommelnVorgabe = v === '' ? null : Math.max(0, Math.round(Number(v) || 0));
      }, frisch);
    }, { typ: 'number', min: 0, step: 1, klasse: 'nur-erweitert nur-planung' });
    const trommelHinweis = el('p', 'klein nur-erweitert nur-planung');
    g2.append(trommelFeld, trommelHinweis);
    const trommelEingabe = trommelFeld.querySelector('input');
    trommelFrisch = kz2 => {
      trommelEingabe.placeholder = `gerechnet: ${kz2.trommelnGerechnet}`;
      trommelHinweis.textContent = kz2.trommelnVonHand
        ? `Von Hand gesetzt: ${kz2.trommeln} statt gerechnet ${kz2.trommelnGerechnet}. `
          + 'Feld leeren, um wieder zu rechnen.'
        : 'Leer lassen heißt: aus Kabelbedarf und Trommellänge gerechnet.';
    };
    trommelFrisch(k);
  }
  /* Mehrere Trupps an einer Strecke bekamen bisher keine Bauabschnitte vom
     Planer – die legte nur der Trupp an, und wer es nicht tat, ersetzte beim
     Einspielen die Aufnahme des anderen. Stehen hier mehrere, wählt jeder
     beim Übernehmen seinen Namen und baut in einem eigenen Abschnitt. */
  /* Der Satz darunter sagt, was erkannt wurde: „1. FmTr und 2. FmTr“ war ein
     einziger Trupp dieses Namens, und am Feld war das nicht zu sehen. */
  /* Dieses Feld trägt NICHT `nur-erweitert`, obwohl es am Bauort nichts zu
     suchen hat (`nur-planung` blendet es im Baumodus aus): es ist Planeraufgabe,
     und wer in der einfachen Ansicht plant, konnte sonst nie zwei Trupps
     aufgeben – beim Zurückmelden waren Trupp und Truppführer dann leer, und die
     Meldung des zweiten ersetzte die des ersten. Die einfache Ansicht verspricht
     weniger Bedienung für den Trupp, nicht weniger Planung. Sichtbar bleiben das
     Feld und ein kurzer Satz; die Erklärung dazu liegt in der erweiterten. */
  const truppHinweis = el('p', 'klein nur-planung', '');
  const truppHinweisSetzen = wert => {
    const t = auftragsTrupps({ trupp: wert });
    truppHinweis.innerHTML = t.length >= 2
      ? `Erkannt: <b>${t.length} Trupps</b> – ${escapeHtml(t.join(' · '))}. Jeder wählt beim ` +
        'Übernehmen seinen Namen.'
      : 'Bauen mehrere Trupps, mit Komma oder „und“ trennen.';
  };
  truppHinweisSetzen(s.trupp);
  g2.appendChild(feld('Auftrag an (Trupp)', s.trupp, v => {
    truppHinweisSetzen(v);
    schreib(() => { s.trupp = v; });
  }, { platzhalter: 'z. B. 1. FmTr, 2. FmTr', klasse: 'nur-planung' }));
  g2.appendChild(truppHinweis);
  g2.appendChild(feld('Bemerkung zum Auftrag', s.bemerkung, v => schreib(() => { s.bemerkung = v; }),
    { typ: 'textarea', zeilen: 2, klasse: 'nur-erweitert nur-planung' }));
  koerper.appendChild(g2);

  reichweiteFrisch(k);
  koerper.appendChild(rw);

  // -- Stromversorgung (nur bei Stromleitungen)
  if (s.kabeltyp === 'strom') {
    const g3 = stromGruppe(s);
    stromFrisch = g3.aktualisieren;
    /* Leistungsfaktor, Netzform und Spannungsfall sind Rechnung für den
       Planer; in der einfachen Ansicht bleibt die Stromleitung eine Leitung. */
    g3.gruppe.classList.add('nur-erweitert');
    koerper.appendChild(g3.gruppe);
  }

  /* -- Richtfunk (nur bei der Funkstrecke). Die Angaben füllen den
     „Einzelauftrag Richtfunkstrecke WLAN“ des Bauauftrags – zwei Aufbauplätze
     und darunter, was für die Strecke als Ganzes gilt. */
  if (k.kabel.funk) {
    const g4 = richtfunkGruppe(s, frisch);
    funkFrisch = g4.aktualisieren;
    koerper.appendChild(g4.gruppe);
  }

  // -- Punkte
  const tabelle = punktTabelle(s);
  koerper.appendChild(tabelle);

  /* -- Was die Trasse kreuzt. Nur bei einer verlegten Leitung: eine Funkstrecke
     kreuzt nichts, sie fliegt darüber – für sie steht die Freileitung als
     Hindernis in der Richtfunkprüfung. */
  const querung = !k.kabel.funk && s.punkte.length >= 2 ? querungsGruppe(s) : null;
  if (querung) koerper.appendChild(querung);

  /* Was die stehende Karte zum Nachführen braucht (`offeneKarteNachfuehren`):
     die Signatur, die Auffrischung der Kennzahlen und die beiden Blöcke, die
     an den Punkten hängen. */
  karte._fbpOffen = {
    stand: offeneKarteStand(s),
    punkteStand: signatur(
      [s.punkte, ctx.sl.aktiverPunkt, store.projekt.optionen.koordformat], s.punkte),
    frisch, tabelle, querung, kennung: null, ausgabeNachfuehren: null
  };

  /* -- Aktionen, gestaffelt statt gleich laut:
     bearbeiten (gleichrangig) · Rohdaten (leise) · Löschen (leise, selten)
     und zuunterst die Ausgabezeile mit dem Bauauftrag – dem Ergebnis der
     ganzen Eingabe darüber. Sie hängt am unteren Rand der Karte fest. */
  /* Dieselbe Kennung steht im Kopf des gedruckten Bauauftrags und im
     Bau-Reiter des Trupps (`planKennung` in state.js): meldet der Trupp eine
     andere, baut er nach einem älteren Stand. */
  const kennung = el('p', 'klein', kennungHTML(s));
  karte._fbpOffen.kennung = kennung;
  koerper.appendChild(kennung);
  const tasten = el('div', 'tastenreihe');
  tasten.append(
    knopf('Weiterzeichnen', () => ctx.weiterzeichnen(s.id), 'nur-planung'),
    knopf('Auf Karte zeigen', () => { ctx.sl.zeigeStrecke(s.id); ctx.zurKarte?.(); }),
    /* Der kurze Weg zum Bautrupp: der Teilen-Dialog öffnet mit dieser Strecke
       vorgewählt. Er steht hier und nicht nur im Dateimenü, weil dort die
       Strecke erst wieder aus einer Liste zu suchen wäre – und weil der Trupp
       an der Strecke hängt, nicht an der Planung. */
    /* Im Baumodus fehlt er: der Trupp am Bauort meldet zurück und verteilt den
       Auftrag nicht weiter – das tut der Planer –, und ein zweiter Link aus
       dem Gerät des Trupps trüge einen Stand, der den des Planers überholt
       aussehen ließe. Der Rückweg heißt „Baumeldung“ und liegt im Bau-Reiter. */
    knopf('Link an den Bautrupp', () => ctx.teilenDialog?.('st:' + s.id), 'nur-planung'),
    knopf('Richtung umkehren', () => {
      store.aendern(() => {
        s.punkte.reverse();
        bauUmkehren(s);
        s.punkte.forEach((p, i) => {
          if (i === 0) p.art = 'start';
          else if (i === s.punkte.length - 1) p.art = 'ziel';
          else if (p.art === 'start' || p.art === 'ziel') p.art = 'punkt';
        });
        const h = s.von; s.von = s.nach; s.nach = h;
      }, 'strecke');
    }, 'nur-erweitert nur-planung'),
    knopf('Duplizieren', () => {
      store.aendern(p => {
        const kopie = JSON.parse(JSON.stringify(s));
        kopie.id = id();
        kopie.name = s.name + ' (Kopie)';
        kopie.punkte.forEach(pt => pt.id = id());
        /* Die Baudokumentation bleibt beim Original. Dupliziert wird eine
           Planung – eine zweite Trasse derselben Art –, und die ist noch nicht
           gebaut. Mitkopiert stünde dieselbe Aufnahme vom Bauort zweimal in der
           Planung, und ihre Verweise zeigten auf die alten Punktkennungen, die
           die Zeile darüber gerade ersetzt hat. */
        kopie.bau = null;
        kopie.farbe = FARBEN[p.strecken.length % FARBEN.length];
        p.strecken.push(kopie);
      }, 'strecke');
    /* `nur-planung`: eine Kopie ist eine neue Strecke im Plan – im Baumodus
       legte der Trupp damit am Bauort eine Trasse an, die der Planer nie
       gesehen hat und die in keine Meldung zurückfindet. */
    }, 'nur-erweitert nur-planung')
  );
  koerper.appendChild(tasten);
  /* Statt der Griffe, die im Baumodus fehlen, der Weg zu ihnen. Im Audit stand
     hier „Weiterzeichnen“, und dessen „Letzten Punkt zurück“ nahm geplante
     Punkte ohne Rückfrage weg, während die Moduserklärung „Die Planung bleibt
     unangetastet“ sagte. Ein Knopf und kein bloßer Satz: der Schalter sitzt
     oben in der Kopfzeile, und wer hier ändern will, sucht ihn. */
  const planHinweis = el('div', 'nur-baumodus bau-planhinweis');
  planHinweis.appendChild(el('p', 'klein',
    'Planung ändern – Trasse, Leitung, Farbe, Punkte löschen – geht im Planungsmodus. ' +
    'Hier steht der Auftrag zum Nachschlagen.'));
  planHinweis.appendChild(knopf('In den Planungsmodus umschalten', () => {
    document.getElementById('btn-modus').click();
  }, 'klein'));
  koerper.appendChild(planHinweis);

  const daten = el('div', 'feldgruppe rohdaten nur-erweitert');
  daten.appendChild(el('h3', 'gruppen-titel', 'Daten für andere Programme'));
  const datenTasten = el('div', 'tastenreihe');
  datenTasten.append(
    knopf('CSV', () => io.csvExportieren(s.id), 'klein'),
    knopf('GPX', () => io.gpxExportieren(s.id), 'klein'),
    knopf('GeoJSON', () => io.geoJSONExportieren(s.id), 'klein'),
    knopf('KML', () => io.kmlExportieren(s.id), 'klein')
  );
  daten.appendChild(datenTasten);
  koerper.appendChild(daten);

  /* Löschen ist selten und endgültig. Es bekommt die leiseste Stufe und
     Abstand nach oben – nicht die volle Breite neben dem Bauauftrag. */
  const entfernen = el('div', 'streckenfuss nur-planung');
  entfernen.appendChild(knopf('Strecke löschen', () => {
    dialog({
      titel: 'Strecke löschen',
      /* Die Baudokumentation wird ausdrücklich genannt: sie ist am Bauort
         entstanden und nicht zu wiederholen, und dies ist die einzige Stelle
         im Programm, die eine ganze auf einmal wegnimmt. */
      inhalt: `<p>Soll <b>${escapeHtml(s.name)}</b> mit ${s.punkte.length} Punkten wirklich gelöscht werden?</p>
               ${bauBegonnen(s) ? `<p class="bau-warnung">Dabei geht auch die Baudokumentation
                 dieser Strecke verloren: ${escapeHtml(bauUmfangText(s))}.</p>` : ''}
               <p class="klein">${RUECKGAENGIG_HTML}</p>`,
      fuss: [
        { text: 'Abbrechen' },
        { text: 'Löschen', gefahr: true, tun: () => {
            store.aendern(p => { p.strecken = p.strecken.filter(x => x.id !== s.id); }, 'strecke');
            ctx.sl.auswahl = null;
            hinweis('Strecke gelöscht');
          } }
      ]
    });
  }, 'gefahr klein'));
  koerper.appendChild(entfernen);

  const ausgabe = el('div', 'tastenreihe ausgabe');
  const bauKnopf = knopf('▤ Bauauftrag (PDF)', () => oeffneBauauftrag(s.id), 'primaer breit');
  const grund = el('p', 'ausgabe-grund',
    'Für den Bauauftrag werden mindestens zwei Trassenpunkte gebraucht.');
  ausgabe.append(bauKnopf, grund);
  karte._fbpOffen.ausgabeNachfuehren = () => {
    bauKnopf.disabled = s.punkte.length < 2;
    grund.hidden = !bauKnopf.disabled;
  };
  karte._fbpOffen.ausgabeNachfuehren();
  koerper.appendChild(ausgabe);

  karte.appendChild(koerper);
  return karte;
}

/* Eine Funkstrecke wird nicht verlegt: Bedarf, Trommeln und Bauzeit wären
   dort dieselben erfundenen Nullen, die der Bauauftrag schon weglässt
   (siehe `kennzahlenHTML` in `bauauftrag.js`). Sie trägt zwei Kacheln – die
   Luftlinie und die Zahl ihrer Abschnitte. */
function kennzahlenHTML(k) {
  const kacheln = k.kabel.funk ? [
    ['Luftlinie', formatLaenge(k.trasse)],
    ['Abschnitte', String(k.abschnitte)]
  ] : [
    ['Trasse', formatLaenge(k.trasse)],
    ['Bedarf', formatLaenge(k.bedarf)],
    ['Trommeln', String(k.trommeln) + (k.trommelnVonHand ? '*' : '')],
    ['Bauzeit', stundenKurz(k.bauzeitStunden)]
  ];
  return kacheln.map(([t, w]) =>
    `<div class="kz"><span>${t}</span><b>${escapeHtml(w)}</b></div>`).join('') +
    kabelabschnitteHTML(k);
}

/* Ein Verteiler mitten auf der Strecke schließt das Kabel ab; dahinter beginnt
   eine neue Trommel, der Rest der alten bleibt aufgewickelt. Ohne den Hinweis
   sähe die Trommelzahl nach einem Rechenfehler aus – durch die Trommellänge
   geteilt geht der Gesamtbedarf nicht auf. */
function kabelabschnitteHTML(k) {
  /* Steht eine Zahl von Hand in der Kachel, geht die Aufstellung der Abschnitte
     nicht mehr auf – der Stern wird deshalb zuerst erklärt, sonst sucht der
     Leser den Fehler in der Teilung. */
  const vonHand = k.trommelnVonHand
    ? `<p class="kz-hinweis">* Trommelzahl von Hand gesetzt –
       gerechnet wären es ${k.trommelnGerechnet}.</p>`
    : '';
  if (k.kabelabschnitte.length < 2) return vonHand;
  const teile = k.kabelabschnitte.map(a =>
    `${meter(a.bedarf)} → ${a.trommeln}`).join(' · ');
  return vonHand + `<p class="kz-hinweis"><b>${k.kabelabschnitte.length} Kabelabschnitte</b> durch
    Verteiler getrennt – je Abschnitt ganze Trommeln: ${teile}</p>`;
}

function stundenKurz(h) {
  if (!isFinite(h) || h <= 0) return '–';
  return h < 1 ? `${Math.round(h * 60)} min` : `${h.toFixed(1).replace('.', ',')} h`;
}

/* Stromleitungen tragen eine Last. Aus ihr, der Leitungslänge und dem
   zulässigen Spannungsfall folgt der Querschnitt – die Rechnung, die sonst
   auf dem Zettel neben der Planung landet. Die Felder erscheinen nur bei der
   Leitungsart „Stromleitung“; für LWL und Fernmeldekabel sind sie ohne Sinn. */
function stromGruppe(s) {
  const gruppe = el('div', 'feldgruppe');
  gruppe.appendChild(el('h3', 'gruppen-titel', 'Stromversorgung und Querschnitt'));

  const ergebnis = el('div', 'strom-ergebnis');
  const aktualisieren = () => { ergebnis.innerHTML = stromErgebnisHTML(kennzahlen(s).strom); };

  /* Bei Gleichstrom gibt es keinen Leistungsfaktor. Das Feld bleibt stehen und
     wird gesperrt – so springt die Gruppe beim Umschalten nicht in der Höhe. */
  const cosFeld = feld('Leistungsfaktor cos φ', s.strom.cosphi,
    v => schreib(() => { s.strom.cosphi = v; }, aktualisieren),
    { typ: 'number', min: 0.3, max: 1, step: 0.05 });
  const cosEingabe = cosFeld.querySelector('input');
  const cosPflegen = () => {
    const gleich = !!netzById(s.strom.netz).gleich;
    cosEingabe.disabled = gleich;
    cosFeld.classList.toggle('gesperrt', gleich);
    cosFeld.title = gleich ? 'Bei Gleichstrom ohne Bedeutung' : '';
  };
  cosPflegen();

  const oben = el('div', 'feld-paar');
  oben.append(
    feld('Netzform', s.strom.netz, v => {
      schreib(() => { s.strom.netz = v; }, () => { cosPflegen(); aktualisieren(); });
    }, { typ: 'select', werte: NETZFORMEN.map(n => [n.id, n.name]) }),
    cosFeld
  );
  gruppe.appendChild(oben);
  oben.classList.add('nur-planung');

  const unten = el('div', 'feld-dreier nur-planung');
  unten.append(
    feld('Last', s.strom.last, v => schreib(() => { s.strom.last = v; }, aktualisieren),
      { typ: 'number', min: 0, step: 0.5, platzhalter: 'z. B. 3,5' }),
    feld('Einheit', s.strom.einheit, v => schreib(() => { s.strom.einheit = v; }, aktualisieren),
      { typ: 'select', werte: LASTEINHEITEN }),
    feld('Zul. Spannungsfall', s.strom.spannungsfall,
      v => schreib(() => { s.strom.spannungsfall = v; }, aktualisieren),
      { typ: 'number', min: 0.5, max: 20, step: 0.5, einheit: '%' })
  );
  gruppe.appendChild(unten);

  /* Im Baumodus steht die Auslegung zum Lesen da. Netzform, Leistungsfaktor,
     Last und Spannungsfall bestimmen den empfohlenen Querschnitt, den der
     Bauauftrag trägt – am Bauort geändert, stimmte das Blatt des Planers nicht
     mehr mit dem Gerät überein. Das Ergebnis darunter bleibt: es ist, wonach
     der Trupp seine Trommel wählt. */
  const netz = netzById(s.strom.netz);
  const einheit = (LASTEINHEITEN.find(e => e[0] === s.strom.einheit) || [0, ''])[1];
  gruppe.appendChild(lesezeile([
    ['Netzform', netz.name],
    ...(netz.gleich ? [] : [['cos φ', String(s.strom.cosphi).replace('.', ',')]]),
    ['Last', s.strom.last !== '' && s.strom.last != null ? `${s.strom.last}\u00a0${einheit}` : ''],
    ['zul. Spannungsfall', s.strom.spannungsfall ? `${s.strom.spannungsfall}\u00a0%` : '']
  ]));

  aktualisieren();
  gruppe.appendChild(ergebnis);
  return { gruppe, aktualisieren };
}

/**
 * Angaben des Plans als Satz, für den Baumodus: leere fallen weg, die übrigen
 * stehen als „Name Wert“ nebeneinander. Das Gegenstück zu `nur-planung` an den
 * Feldern – dort steht kein graues Feld, das zum Antippen einlädt und nicht
 * sagt, warum es nicht geht (siehe die Auftragszeile der Strecke).
 */
function lesezeile(paare) {
  const teile = paare.filter(([, w]) => String(w ?? '').trim())
    .map(([n, w]) => `${escapeHtml(n)} <b>${escapeHtml(String(w).trim())}</b>`);
  return el('p', 'klein nur-baumodus bau-auftragszeile bau-bemerkung',
    teile.length ? teile.join(' · ') : '<i>nichts eingetragen</i>');
}

function stromErgebnisHTML(a) {
  if (!a) {
    return `<p class="se-leer">Last eintragen – daraus ergibt sich der nötige
            Leiterquerschnitt für diese Leitung.</p>`;
  }
  if (a.ueberLast) {
    const grenze = querschnittText(MAX_QUERSCHNITT);
    return `<p class="se-leer warnung">${a.ueberStrom
      ? `Betriebsstrom ${escapeHtml(stromText(a.strom))} – mehr, als ${escapeHtml(grenze)} tragen.
         Last aufteilen oder höhere Spannung wählen.`
      : `Auf ${escapeHtml(formatLaenge(a.laenge))} hält selbst ${escapeHtml(grenze)} den
         Spannungsfall von ${escapeHtml(grenzText(a.grenze))} nicht. Höhere Spannung wählen,
         Last verringern oder unterwegs einspeisen.`}</p>`;
  }
  const zeilen = [
    ['Betriebsstrom', stromText(a.strom)],
    ['Leistung', leistungText(a.leistung)],
    ['Spannungsfall', `${prozentText(a.spannungsfallProzent)} von ${grenzText(a.grenze)}`],
    ['Maßgebend', massgebendText(a)]
  ];
  return `<div class="se-kopf">
      <span class="se-titel">Empfohlener Querschnitt</span>
      <b class="se-wert">${escapeHtml(querschnittText(a.querschnitt))}</b>
    </div>
    <div class="se-zeilen">${zeilen.map(([t, w]) =>
      `<span><i>${t}</i><b>${escapeHtml(w)}</b></span>`).join('')}</div>
    ${a.laenge > 0 ? '' : `<p class="se-fuss">Noch keine Trasse gezeichnet – gerechnet ist
       allein die Belastbarkeit, ohne Spannungsfall über die Länge.</p>`}
    <p class="se-fuss">Richtwert für Kupferleitung, drei belastete Adern, frei in Luft.
       Aufgerollte Leitungsroller tragen deutlich weniger. Die verbindliche Auslegung
       trifft eine Elektrofachkraft.</p>`;
}

/* ---------------------------------------------------------------- Richtfunk
   Die Angaben des „Einzelauftrags Richtfunkstrecke WLAN“. Sie stehen in der
   Ordnung des Formulars: erst beide Aufbauplätze nebeneinander, dann die
   Funkparameter, die für die ganze Strecke gelten.

   Was die Planung schon weiß, wird nicht abgefragt: Koordinate, Distanz und
   Abstrahlrichtung stehen als gerechnete Werte an der jeweiligen Spalte. Die
   Geländehöhe ist der Zwitter – sie käme aus derselben Quelle wie das
   Höhenprofil, muss aber im Auftrag festgeschrieben stehen. Sie wird deshalb
   auf Knopfdruck geholt und dann als Zahl gehalten. */
/* Es gibt immer höchstens eine Funksichtfläche auf der Karte. Zwei übereinander
   wären nicht mehr auseinanderzuhalten – beide sind dasselbe Violett –, und der
   Satz daneben könnte nur für eine von beiden gelten. Der Zustand steht deshalb
   hier und nicht in der Gruppe: er muss auch dann noch erreichbar sein, wenn die
   Gruppe für eine andere Strecke neu gebaut wird. */
let schattenEbene = null, schattenBefund = null, schattenPlatz = null, schattenName = '';
/* Wofür die liegende Fläche gerechnet wurde: Strecke und Lage beider
   Aufbauplätze. Die Gruppe wird bei jeder Änderung an der Strecke neu gebaut –
   auch dann, wenn die Höhen sich selbst nachtragen –, und eine Fläche, die
   dabei jedes Mal verschwände, wäre nach dem Öffnen einer Strecke nicht
   aufzurufen. Verschwinden muss sie trotzdem, sobald sie nicht mehr gilt:
   Wechsel der Strecke oder ein verschobener Aufbauplatz. */
let schattenStrecke = null, schattenOrt = '';

/* Der Umkreis gehört zur Ansicht, nicht zur Planung: er sagt nichts über die
   Strecke aus, sondern nur, wie weit man gerade hinausschaut. Er wandert
   deshalb nicht in den Store – steht aber modulweit, damit ein Neuaufbau der
   Gruppe die eingestellte Weite nicht auf die Vorgabe zurückwirft. */
let schattenUmkreis = UMKREIS_STANDARD;

function schattenWeg() {
  if (schattenEbene && ctx && ctx.karte) ctx.karte.removeLayer(schattenEbene);
  schattenEbene = null; schattenBefund = null; schattenPlatz = null; schattenName = '';
  schattenStrecke = null; schattenOrt = '';
}

function schattenHTML() {
  if (!schattenBefund) return '';
  return `<p class="rf-gelaende">${escapeHtml(sichtText(schattenBefund, schattenName))}</p>`;
}

/* Der Zwischenstandort folgt denselben Regeln wie die Funksicht darüber: eine
   Fläche zur Zeit, nichts wird gespeichert, und ein verschobener Aufbauplatz
   räumt sie ab. Die Kandidaten stehen in der Gruppe als Liste, auf der Karte
   als Nummern – wer eine wählt, bekommt die Vorschau der beiden Teilstrecken
   und den Knopf, der sie anlegt. */
let zwischenEbene = null, zwischenBefund = null, zwischenStrecke = null, zwischenOrt = '';
let zwischenWahl = null, zwischenVorschau = null, zwischenLaeuft = false;

function zwischenWeg() {
  if (ctx && ctx.karte) {
    if (zwischenEbene) ctx.karte.removeLayer(zwischenEbene);
    if (zwischenVorschau) ctx.karte.removeLayer(zwischenVorschau);
  }
  zwischenEbene = null; zwischenBefund = null; zwischenStrecke = null; zwischenOrt = '';
  zwischenWahl = null; zwischenVorschau = null;
}

/* Die Rückwärtsfrage der Richtfunkstrecke: welche Antennenhöhe braucht das
   Ende, damit ein angetippter Ort frei wird. Sie hängt am nächsten Kartenklick
   und wird als eigener Horcher davorgelegt – der allgemeine Klickhorcher der
   Karte käme sonst zuerst an die Reihe und nähme der Strecke die Auswahl. Ein
   Tipp auf die Kartenbedienung (Zoom, Ebenen) ist keine Zielwahl. */
let rfMast = null;   // { strecke, platz, name, ziel, ergebnis }
let rfZielwahlAus = null;

function rfZielwahl(tun) {
  if (rfZielwahlAus) rfZielwahlAus();
  const c = ctx.karte.getContainer();
  L.DomUtil.addClass(c, 'modus-relais');
  const weg = () => {
    c.removeEventListener('click', h, true);
    L.DomUtil.removeClass(c, 'modus-relais');
    rfZielwahlAus = null;
  };
  const h = ev => {
    if (ev.target.closest('.leaflet-control')) return;
    weg();
    ev._fbpVerbraucht = true;
    tun(ctx.karte.mouseEventToLatLng(ev));
  };
  c.addEventListener('click', h, true);
  rfZielwahlAus = weg;
}

function rfMastHTML(s) {
  if (!rfMast || rfMast.strecke !== s.id) return '';
  const von = `Von ${rfMast.name} aus: `;
  if (rfMast.ergebnis === null) {
    return `<p class="rf-gelaende rf-laeuft">${escapeHtml(von)}Höhen werden geholt …</p>`;
  }
  const m = rfMast.ergebnis;
  const klasse = m && m.urteil === 'hoeher' ? ' rf-verdeckt'
    : m && m.urteil === 'unbeurteilbar' ? ' rf-unbeurteilbar' : '';
  return `<p class="rf-gelaende${klasse}">${escapeHtml(von + masthoeheText(m, 'der angetippte Ort'))}</p>`;
}

function zwischenHTML(s) {
  if (zwischenStrecke !== s.id) return '';
  if (zwischenLaeuft) {
    return '<p class="rf-gelaende rf-laeuft">Funksicht von beiden Aufbauplätzen wird gerechnet …</p>';
  }
  if (!zwischenBefund) return '';
  return `<p class="rf-gelaende">${escapeHtml(zwischenText(zwischenBefund))}</p>`;
}

/* Die Wahl zeichnet die beiden Teilstrecken als Vorschau in der Farbe der
   Strecke, gestrichelt wie jede Funkstrecke – so sieht man, worüber sie
   laufen, bevor sie etwas in der Planung sind. */
function zwischenWaehlen(k, i, aktualisieren) {
  const s = store.strecke(zwischenStrecke);
  const f = s && funkstrecke(s);
  if (!f) return;
  if (zwischenVorschau) ctx.karte.removeLayer(zwischenVorschau);
  zwischenWahl = i;
  zwischenVorschau = L.polyline([[f.a.lat, f.a.lng], [k.lat, k.lng], [f.b.lat, f.b.lng]], {
    pane: 'fbp-strecken', color: s.farbe, weight: 3, dashArray: '6 6', opacity: 0.9,
    interactive: false
  }).addTo(ctx.karte);
  aktualisieren();
}

/**
 * Aus der Strecke und dem gewählten Zwischenstandort zwei Funkstrecken machen.
 * Die direkte Strecke bleibt stehen: sie zu löschen wäre eine Entscheidung
 * über fremde Planung, und Undo deckt das Anlegen ohnehin ab. Die Angaben der
 * Enden wandern mit – Einheit, Rufname, Antenne –, der Zwischenstandort
 * bekommt die angenommene Masthöhe und sonst leere Felder: wer dort steht,
 * ist noch nicht entschieden.
 */
function teilstreckenAnlegen(s, k, mast) {
  const f = funkstrecke(s);
  if (!f) return;
  let erste = null;
  store.aendern(p => {
    const orig = p.strecken.find(x => x.id === s.id);
    if (!orig) return;
    const idx = p.strecken.indexOf(orig);
    const kopie = o => JSON.parse(JSON.stringify(o));
    const zwischen = () => ({ ...neuerFunkstandort(), platz: 'Zwischenstandort', antennenhoehe: mast });
    const teil = (nr, von, nach, pA, pB, standA, standB) => {
      const t = neueStrecke(p);
      Object.assign(t, {
        name: `${orig.name} – Teil ${nr}`, von, nach, farbe: orig.farbe,
        kabeltyp: 'richtfunk', abschnitt: orig.abschnitt, trupp: orig.trupp,
        punkte: [neuerPunkt(pA.lat, pA.lng), neuerPunkt(pB.lat, pB.lng)],
        richtfunk: { ...kopie(orig.richtfunk), standorte: [standA, standB] }
      });
      return t;
    };
    const st = orig.richtfunk.standorte;
    const t1 = teil(1, orig.von, 'Zwischenstandort', f.a, k, kopie(st[0]), zwischen());
    const t2 = teil(2, 'Zwischenstandort', orig.nach, k, f.b, zwischen(), kopie(st[1]));
    p.strecken.splice(idx + 1, 0, t1, t2);
    erste = t1.id;
  }, 'strecke');
  zwischenWeg();
  if (erste) ctx.sl.waehle(erste);
  hinweis('Zwei Teilstrecken angelegt – die direkte Strecke bleibt stehen, bis du sie löschst.');
}

/* Höhen und Geländeurteil führen sich selbst nach. Das hing vorher an zwei
   Knöpfen, und das war die falsche Frage an den Nutzer: er hat die
   Aufbauplätze gesetzt, damit er weiß, ob die Strecke trägt – nicht, damit er
   danach noch zweimal auslöst.

   Angestoßen wird trotzdem nicht bei jedem Tastendruck. Der Abruf holt Kacheln
   entlang der ganzen Strecke, und beim Ziehen eines Endpunkts liefe er sonst
   je Mausbewegung erneut. Deshalb eine Wartezeit nach der letzten Änderung und
   eine Sperre je Strecke: was schon läuft, wird nicht zweimal angestoßen.

   Der Ablauf ist zweistufig und läuft von selbst aus. Erst fehlen die
   Geländehöhen, sie werden geholt und geschrieben – das baut die Gruppe neu
   auf und stößt einen zweiten Lauf an. Der findet die Höhen vor, holt das
   Profil und legt das Urteil ab, ohne den Zustand anzufassen. Ein dritter Lauf
   findet das Urteil im Zwischenspeicher und tut nichts mehr. */
const HOEHEN_WARTEZEIT = 500;
const gelaendeLaeuft = new Set();
const hoehenStand = new Map();
let gelaendeTimer = null;

/* Wie lange der Abruf dauert, hängt an fremden Diensten: die Höhenkacheln
   kommen in Sekundenbruchteilen, die Gebäudeabfrage bei Overpass braucht über
   einer Stadt auch einmal zwanzig Sekunden. Ein Satz „wird geholt …“ ließ dabei
   offen, ob noch etwas läuft oder etwas hängt, und ein Ausfall war überhaupt
   nicht zu sehen: der Kasten verschwand wieder, und die Strecke stand ohne
   Geländeurteil da, als hätte niemand danach gefragt.

   Der Anteil zählt erledigte Teilschritte und ist keine Zeitschätzung – er
   springt. Gewichtet ist er nach Erfahrung: das Profil braucht die Kacheln
   entlang der Strecke, die Oberfläche drei Dienste nebeneinander, und der
   letzte davon bestimmt die Wartezeit. */
const gelaendeStand = new Map();    // s.id → { anteil, schritt }
const gelaendeFehler = new Map();   // s.id → Meldung, solange der Abruf ausfiel

function standSetzen(s, anteil, schritt, aktualisieren) {
  const alt = gelaendeStand.get(s.id);
  /* Der Balken läuft nie zurück. Die drei Oberflächenquellen melden
     nebeneinander, und ein Anteil, der dabei kurz kleiner wird, liest sich wie
     ein Rückschritt. */
  const wert = Math.max(anteil, alt ? alt.anteil : 0);
  if (alt && alt.anteil === wert && alt.schritt === schritt) return;
  gelaendeStand.set(s.id, { anteil: wert, schritt });
  aktualisieren();
}

function gelaendeFehlgeschlagen(s, meldung) {
  gelaendeStand.delete(s.id);
  gelaendeFehler.set(s.id, meldung);
}

const ortSignatur = f =>
  `${f.a.lat.toFixed(5)},${f.a.lng.toFixed(5)}|${f.b.lat.toFixed(5)},${f.b.lng.toFixed(5)}`;

function gelaendePlanen(s, aktualisieren) {
  if (gelaendeTimer) clearTimeout(gelaendeTimer);
  gelaendeTimer = setTimeout(() => gelaendeNachfuehren(s, aktualisieren), HOEHEN_WARTEZEIT);
}

function gelaendeNachfuehren(s, aktualisieren) {
  const f = funkstrecke(s);
  if (!f || gelaendeLaeuft.has(s.id)) return;
  const ort = ortSignatur(f);

  /* Die Geländehöhe gehört zum Ort, nicht zum Formular: zieht jemand einen
     Aufbauplatz um, ist die alte Höhe falsch und wird ersetzt. Geschrieben
     wird über das übergebene Projekt und nicht über den mitgeschleppten
     Schnappschuss – zwischen Anstoß und Antwort kann die Strecke gelöscht
     worden sein. */
  /* Eine fehlende Geländehöhe stößt den Abruf erneut an – jemand kann das Feld
     geleert haben, ohne den Aufbauplatz zu verschieben. Nach einem gemeldeten
     Ausfall gilt das nicht mehr: der Abruf würde sich sonst alle halbe Sekunde
     selbst wiederholen, solange der Dienst nicht antwortet. Weiter geht es dann
     über den Knopf im Fehlerkasten oder über einen verschobenen Aufbauplatz. */
  const hoeheOffen = f.hoehen.some(h => h.grund === null) && !gelaendeFehler.has(s.id);
  if (hoehenStand.get(s.id) !== ort || hoeheOffen) {
    gelaendeLaeuft.add(s.id);
    gelaendeFehler.delete(s.id);
    standSetzen(s, 0.02, 'Geländehöhen der Aufbauplätze', aktualisieren);
    let da = 0;
    Promise.all([f.a, f.b].map(pt => hoeheAn(pt.lat, pt.lng)
      .finally(() => standSetzen(s, 0.02 + 0.13 * (++da / 2),
        'Geländehöhen der Aufbauplätze', aktualisieren))))
      .then(hoehen => {
        hoehenStand.set(s.id, ort);
        if (hoehen.some(h => h !== null)) {
          store.aendern(p => {
            const st = p.strecken.find(x => x.id === s.id);
            if (!st) return;
            hoehen.forEach((h, i) => {
              if (h !== null) st.richtfunk.standorte[i].hoehe = Math.round(h);
            });
          }, 'strecke');
        }
        /* Ohne beide Geländehöhen steht die Antennenmitte nicht fest, und ohne
           sie ist kein Urteil zu bilden – das ist der Ausfall, nicht erst der
           leere Kachelabruf. Gemeldet wird auch der halbe Fall: eine Strecke,
           deren eines Ende eine Höhe hat und das andere nicht, sähe sonst aus
           wie eine, an der niemand gerechnet hat. */
        const fehlt = hoehen.filter((h, i) => h === null && f.hoehen[i].grund === null).length;
        if (fehlt === 2) {
          gelaendeFehlgeschlagen(s, 'Die Geländehöhen der Aufbauplätze waren nicht zu holen.');
        } else if (fehlt === 1) {
          gelaendeFehlgeschlagen(s, 'Für einen der beiden Aufbauplätze war keine Geländehöhe zu holen.');
        }
      })
      .catch(() => gelaendeFehlgeschlagen(s, 'Die Geländehöhen der Aufbauplätze waren nicht zu holen.'))
      /* Nach einem Ausfall verschwindet der Balken, sonst bleibt er stehen:
         gleich läuft der zweite Durchgang, und ein Balken, der dazwischen für
         eine halbe Sekunde verschwindet, sieht aus wie ein Abbruch. Angestoßen
         wird der zweite Durchgang vom Neuaufbau, den das Schreiben der Höhen
         auslöst – von hier aus ginge er mit dieser Fassung der Strecke los, und
         die hat die eben geholten Höhen noch nicht. */
      .finally(() => {
        gelaendeLaeuft.delete(s.id);
        if (gelaendeFehler.has(s.id)) gelaendeStand.delete(s.id);
        aktualisieren();
      });
    return;
  }

  if (urteilLesen(s) !== undefined) { gelaendeStand.delete(s.id); return; }
  /* Ohne beide Geländehöhen stünde die Antennenmitte auf NaN und das Urteil
     gälte für eine Strecke, die es so nicht gibt. Gemeldet ist der Ausfall an
     dieser Stelle längst – hier bleibt nur, das Profil nicht zu holen. */
  if (f.hoehen.some(h => h.grund === null)) return;
  gelaendeLaeuft.add(s.id);
  gelaendeFehler.delete(s.id);
  standSetzen(s, 0.15, 'Höhenprofil der Strecke', aktualisieren);
  profil(f.a, f.b, 25, (fertig, gesamt) => standSetzen(s, 0.15 + 0.35 * (fertig / gesamt),
    'Höhenprofil der Strecke', aktualisieren))
    /* Erst das Gelände, dann die Oberfläche darauf: die Oberflächenquellen
       brauchen die Stützpunkte, und ohne Geländehöhe wäre eine Hindernishöhe
       über Grund gar nicht zu bilden. Fällt die Ergänzung aus, wird mit dem
       Gelände allein geurteilt – wie vor der Oberflächenschicht, und der
       Vorbehalt sagt es dann auch. */
    .then(async punkte => {
      /* Kein einziger Stützpunkt mit Höhe heißt: die Kacheln sind nicht
         angekommen. Ein Profil aus lauter Lücken zu zeichnen wäre schlimmer als
         keines – es sähe aus wie ebenes Gelände. */
      if (punkte.every(p => p.h === null)) {
        return gelaendeFehlgeschlagen(s, 'Für diese Strecke waren keine Höhen zu holen.');
      }
      let teile = 0;
      standSetzen(s, 0.5, 'Oberfläche: Modell, Gebäude und Bewuchs', aktualisieren);
      const ergaenzt = await oberflaechenprofil(punkte, () =>
        standSetzen(s, 0.5 + 0.45 * (++teile / 3),
          'Oberfläche: Modell, Gebäude und Bewuchs', aktualisieren))
        .catch(() => ({ punkte, dsm: false, gebaeude: false, bewuchs: false }));
      standSetzen(s, 0.95, 'Sichtlinie wird beurteilt', aktualisieren);
      const mitte = f.hoehen.map(h => h.grund + (h.antenne || 0));
      /* Mitgespeichert werden auch die Stützpunkte: das Blatt zeichnet später
         dasselbe Profil und darf dafür nicht nachladen. */
      urteilMerken(s, {
        ...gelaendeurteil(ergaenzt.punkte, mitte[0], mitte[1], f.mhz, ergaenzt),
        profil: ergaenzt.punkte, mitten: mitte, mhz: f.mhz,
        quellen: {
          dsm: ergaenzt.dsm, gebaeude: ergaenzt.gebaeude, bewuchs: ergaenzt.bewuchs
        }
      });
    })
    .catch(() => gelaendeFehlgeschlagen(s, 'Das Höhenprofil der Strecke war nicht zu holen.'))
    .finally(() => { gelaendeLaeuft.delete(s.id); gelaendeStand.delete(s.id); aktualisieren(); });
}

function richtfunkGruppe(s, frisch) {
  const gruppe = el('div', 'feldgruppe');
  const jetzt = funkstrecke(s);
  if (schattenStrecke !== s.id || (jetzt && schattenOrt !== ortSignatur(jetzt))) schattenWeg();
  if (zwischenStrecke !== s.id || (jetzt && zwischenOrt !== ortSignatur(jetzt))) zwischenWeg();
  if (rfMast && (rfMast.strecke !== s.id || (jetzt && rfMast.ort !== ortSignatur(jetzt)))) rfMast = null;
  gruppe.appendChild(el('h3', 'gruppen-titel', 'Richtfunkstrecke (WLAN)'));

  const v = s.richtfunk;
  const ergebnis = el('div', 'rf-ergebnis');
  const spalten = el('div', 'rf-spalten');
  const bandbreiteFeld = () => feld('Bandbreite', v.bandbreite,
    w => schreib(() => { v.bandbreite = Number(w); }, aktualisieren),
    { typ: 'select', werte: bandById(v.band).bandbreiten.map(b => [b, `${b} MHz`]) });

  /* Die Kandidatenliste des Zwischenstandorts hängt am selben Befund wie der
     Ergebniskasten und zieht deshalb mit ihm nach; sie wird erst weiter unten
     gebaut und hängt sich hier ein. */
  let nachErgebnis = () => {};
  const aktualisieren = () => {
    ergebnis.innerHTML = richtfunkErgebnisHTML(s);
    ablesungBinden(ergebnis, s);
    erneutBinden(ergebnis, s, aktualisieren);
    spalten.querySelectorAll('.rf-abgeleitet').forEach((el2, i) => {
      el2.innerHTML = standortAbgeleitetHTML(s, i);
    });
    nachErgebnis();
  };

  // -- Die beiden Aufbauplätze, in der Spaltenordnung des Formulars
  for (const [i, ort] of v.standorte.entries()) {
    const spalte = el('div', 'rf-spalte');
    const titel = (i === 0 ? s.von : s.nach) || `Aufbauplatz ${i === 0 ? 'A' : 'B'}`;
    spalte.appendChild(el('h4', 'rf-spalten-titel', escapeHtml(titel)));

    spalte.appendChild(feld('Einheit', ort.einheit, w => schreib(() => { ort.einheit = w; }),
      { platzhalter: 'z. B. OV Musterstadt' }));
    const kontakt = el('div', 'feld-paar');
    kontakt.append(
      feld('Ansprechpartner', ort.ansprechpartner, w => schreib(() => { ort.ansprechpartner = w; })),
      feld('Erreichbarkeit', ort.erreichbarkeit, w => schreib(() => { ort.erreichbarkeit = w; }),
        { platzhalter: 'Rufnummer' })
    );
    spalte.appendChild(kontakt);
    spalte.appendChild(feld('Rufname', ort.rufname, w => schreib(() => { ort.rufname = w; }),
      { platzhalter: 'z. B. Heros Musterstadt 21' }));
    spalte.appendChild(feld('Aufbauplatz / Adresse', ort.platz,
      w => schreib(() => { ort.platz = w; }), { typ: 'textarea', zeilen: 2 }));
    /* Die Adresse steht schon im Feld – von hier aus den Aufbauplatz auf die
       Karte zu bringen ist ein Knopf, kein zweites Formular. Er geht nach
       außen (Nominatim) und deshalb nur auf Tipp, nie beim Tippen. */
    spalte.appendChild(knopf('Adresse suchen, Platz setzen', () => {
      const text = (ort.platz || '').trim();
      if (!text) return hinweis('Erst eine Adresse oder einen Ortsnamen ins Feld schreiben.');
      ortsDialog(text, tr => {
        store.aendern(p => {
          const st = p.strecken.find(x => x.id === s.id);
          if (!st) return;
          const pt = neuerPunkt(tr.lat, tr.lng);
          if (st.punkte.length === 0) st.punkte.push(pt);
          else if (st.punkte.length === 1) i === 0 ? st.punkte.unshift(pt) : st.punkte.push(pt);
          else {
            const ziel = i === 0 ? st.punkte[0] : st.punkte[st.punkte.length - 1];
            ziel.lat = tr.lat; ziel.lng = tr.lng;
          }
        }, 'strecke');
        ctx.karte.setView([tr.lat, tr.lng], Math.max(ctx.karte.getZoom(), 15));
        hinweis(`${titel} gesetzt: ${trefferKurz(tr)}`);
      });
    }, 'klein'));

    const masse = el('div', 'feld-paar');
    masse.append(
      feld('Höhe über NN', ort.hoehe ?? '',
        w => schreib(() => { ort.hoehe = w === '' ? null : Number(w); }, aktualisieren),
        { typ: 'number', step: 1, einheit: 'm' }),
      feld('Antennenhöhe', ort.antennenhoehe,
        w => schreib(() => { ort.antennenhoehe = w === '' ? null : Number(w); }, aktualisieren),
        { typ: 'number', min: 0, step: 0.5, einheit: 'm' })
    );
    spalte.appendChild(masse);
    /* Gewinn und Zuleitungsdämpfung stehen neben der Antennenhöhe, weil sie
       dieselbe Frage beantworten: was oben am Mast hängt. Beide gehen in die
       EIRP-Prüfung ein, beide bleiben leer, solange niemand das Datenblatt
       aufgeschlagen hat. */
    const leistung = el('div', 'feld-paar');
    leistung.append(
      feld('Antennengewinn', ort.antennengewinn ?? '',
        w => schreib(() => { ort.antennengewinn = w === '' ? null : Number(w); }, aktualisieren),
        { typ: 'number', step: 0.5, einheit: 'dBi', platzhalter: 'lt. Datenblatt' }),
      feld('Zuleitungsdämpfung', ort.kabeldaempfung ?? '',
        w => schreib(() => { ort.kabeldaempfung = w === '' ? null : Number(w); }, aktualisieren),
        { typ: 'number', min: 0, step: 0.5, einheit: 'dB' })
    );
    spalte.appendChild(leistung);
    spalte.appendChild(feld('Neigung (Elevation)', ort.neigung,
      w => schreib(() => { ort.neigung = w; })));

    /* Im Baumodus Text statt Felder, und der Knopf „Adresse suchen, Platz
       setzen“ geht mit: er schob den geplanten Endpunkt der Strecke und damit
       die Plan-Nr. Die gerechneten Werte darunter bleiben. */
    for (const c of [...spalte.children]) {
      if (!c.matches('.rf-spalten-titel')) c.classList.add('nur-planung');
    }
    spalte.appendChild(lesezeile([
      ['Einheit', ort.einheit], ['Rufname', ort.rufname],
      ['Ansprechpartner', ort.ansprechpartner], ['Erreichbarkeit', ort.erreichbarkeit],
      ['Platz', ort.platz],
      ['Höhe über NN', ort.hoehe != null && ort.hoehe !== '' ? `${ort.hoehe}\u00a0m` : ''],
      ['Antennenhöhe', ort.antennenhoehe !== '' && ort.antennenhoehe != null
        ? `${ort.antennenhoehe}\u00a0m` : ''],
      ['Gewinn', ort.antennengewinn != null && ort.antennengewinn !== ''
        ? `${ort.antennengewinn}\u00a0dBi` : ''],
      ['Zuleitungsdämpfung', ort.kabeldaempfung != null && ort.kabeldaempfung !== ''
        ? `${ort.kabeldaempfung}\u00a0dB` : ''],
      ['Neigung', ort.neigung]
    ]));
    const abgeleitet = el('div', 'rf-abgeleitet');
    spalte.appendChild(abgeleitet);
    spalten.appendChild(spalte);
  }
  gruppe.appendChild(spalten);

  /* Höhen und Geländeurteil laufen von selbst, sobald beide Aufbauplätze
     stehen: es war ein Formular mit zwei Knöpfen, die man drücken musste, um
     die Angaben zu bekommen, die man ohnehin wollte. Nicht bei jedem
     Tastendruck – die Nachführung hängt an der Geometrie und wird abgewartet
     (siehe gelaendePlanen). */
  const tastenreihe = el('div', 'tastenreihe');

  /* Die Funksichtfläche ist ein Blick, kein Planungsinhalt: sie wird angestoßen,
     angesehen und wieder weggenommen. Deshalb kein Dialog, keine Farbwahl und
     keine Liste – Standort und Antennenhöhe stehen ohnehin schon in der Spalte
     darüber. Gespeichert wird nichts: eine Fläche, die eine Planung überdauert,
     wäre irgendwann für eine andere Masthöhe gerechnet als die, die danebensteht.

     Beide Enden bekommen eine eigene Taste. Gefragt ist nicht nur, wohin Platz A
     kommt: liegt eine Strecke schief, entscheidet sich am Gegenende, ob der
     Mast dort ein paar hundert Meter weiter besser steht – und das sieht man
     nur an dessen eigener Fläche. Sichtbar bleibt trotzdem immer nur eine.
     Zwei übereinander wären nicht zu unterscheiden, beide sind dasselbe
     Violett, und der Satz daneben könnte nur für eine von beiden gelten. */
  const plaetze = [0, 1].map(i => (i === 0 ? s.von : s.nach) ||
    `Platz ${i === 0 ? 'A' : 'B'}`);
  const tasten = [];

  const tastenNachziehen = () => tasten.forEach((t, i) => {
    t.disabled = false;
    t.textContent = schattenPlatz === i
      ? `${plaetze[i]} ausblenden`
      : `Funksicht von ${plaetze[i]}`;
    t.classList.toggle('an', schattenPlatz === i);
  });

  const funksichtZeigen = i => {
    const f = funkstrecke(s);
    if (!f) return hinweis('Erst beide Aufbauplätze auf der Karte setzen.');
    const war = schattenPlatz;
    schattenWeg();
    if (war === i) return (tastenNachziehen(), aktualisieren());
    tasten.forEach(t => { t.disabled = true; });
    tasten[i].textContent = 'Höhen werden geholt …';
    const ort = i === 0 ? f.a : f.b;
    /* Gerechnet wird mit der Antennenhöhe dieses Endes, und dieselbe Höhe gilt
       als Annahme für das Gegenüber: eine Fläche, in der man mit 3 m stünde,
       sagt einem Mast von 10 m nichts. */
    const hoch = Number(s.richtfunk.standorte[i].antennenhoehe) || 3;
    const weite = schattenUmkreis;
    funksicht(ort, hoch, f.mhz, weite, hoch).then(e => {
      if (!e) return hinweis('Für diesen Umkreis liegen keine Höhen vor.', 'fehler');
      schattenEbene = zeichneFunksicht(ctx.karte, e);
      schattenBefund = e;
      schattenPlatz = i;
      schattenName = plaetze[i];
      schattenStrecke = s.id;
      schattenOrt = ortSignatur(f);
      aktualisieren();
    }).catch(() => hinweis('Die Höhendaten waren nicht zu erreichen.', 'fehler'))
      .finally(() => { tastenNachziehen(); aktualisieren(); });
  };

  /* Der Umkreis ist ein Regler und kein Zahlenfeld: „wie weit komme ich von
     hier“ beantwortet man, indem man schiebt und zusieht, nicht indem man
     8000 tippt. Er steht über den Tasten, weil er für beide Enden gilt.

     Gerechnet wird beim Loslassen, nicht beim Schieben – jeder Zwischenwert
     wäre ein eigener Kachelabruf. Und er sagt an, was er kostet: der Abruf
     wächst mit dem Quadrat der Weite, 30 km sind über hundert Kacheln. Diese
     Zahl steht am Regler, damit niemand in eine Wartezeit läuft, deren Grund
     er nicht sieht. */
  const umkreisZeile = el('div', 'rf-umkreis');
  umkreisZeile.appendChild(el('span', 'rf-umkreis-titel', 'Umkreis'));
  const regler = document.createElement('input');
  regler.type = 'range';
  regler.min = 1; regler.max = Math.round(UMKREIS_HOECHSTENS / 1000); regler.step = 1;
  regler.value = Math.round(schattenUmkreis / 1000);
  regler.setAttribute('aria-label', 'Umkreis der Funksicht in Kilometern');
  const umkreisWert = el('b', 'rf-umkreis-wert');
  const umkreisFuss = el('p', 'rf-umkreis-fuss');
  const weiteNachziehen = () => {
    umkreisWert.textContent = `${Math.round(schattenUmkreis / 1000)} km`;
    const f = funkstrecke(s);
    const kacheln = f ? kachelbedarf(f.a.lat, schattenUmkreis) : 0;
    umkreisFuss.textContent = kacheln > 25
      ? `Rund ${kacheln} Höhenkacheln – der Abruf dauert entsprechend.` : '';
  };
  regler.addEventListener('input', () => {
    schattenUmkreis = Number(regler.value) * 1000;
    weiteNachziehen();
  });
  /* Steht schon eine Fläche, wird sie mit der neuen Weite neu gerechnet: eine
     stehengebliebene Fläche neben einem verschobenen Regler behauptete einen
     Umkreis, für den sie nicht gilt. */
  regler.addEventListener('change', () => {
    if (schattenPlatz !== null) {
      const i = schattenPlatz;
      schattenWeg(); tastenNachziehen();
      funksichtZeigen(i);
    }
  });
  umkreisZeile.append(regler, umkreisWert);
  weiteNachziehen();

  for (const i of [0, 1]) {
    const t = knopf('', () => funksichtZeigen(i), 'klein');
    tasten.push(t);
    tastenreihe.appendChild(t);
  }
  tastenNachziehen();
  gruppe.append(umkreisZeile, umkreisFuss, tastenreihe);

  /* Zwei weitere Fragen an dasselbe Höhenmodell. „Masthöhe bis hierhin“
     beantwortet, was die Funksicht nur färbt: wie viel Mast fehlt, damit ein
     bestimmter Ort frei wird – gerechnet auf dem Profil und mit dem Freiraum
     der Richtfunkplanung. „Zwischenstandort suchen“ ist die Frage danach, wenn
     kein Mast mehr reicht: von wo aus sind beide Enden frei. Beide stehen
     immer da, nicht erst nach einem verdeckten Urteil – auch eine knappe
     Strecke will wissen, wo der Mast besser stünde. */
  const fragen = el('div', 'tastenreihe');
  const mastTaste = knopf('Masthöhe bis hierhin', () => {
    const f = funkstrecke(s);
    if (!f) return hinweis('Erst beide Aufbauplätze auf der Karte setzen.');
    /* Gefragt wird vom Ende aus, dessen Fläche gerade liegt – sonst von A. */
    const i = schattenPlatz === null ? 0 : schattenPlatz;
    if (f.hoehen[i].grund === null) {
      return hinweis('Für diesen Aufbauplatz fehlt noch die Geländehöhe.', 'warnung');
    }
    hinweis(`Auf der Karte antippen, wohin die Sicht von ${plaetze[i]} reichen soll.`);
    mastTaste.classList.add('an');
    rfZielwahl(ziel => {
      mastTaste.classList.remove('an');
      hinweisAus();
      rfMast = { strecke: s.id, platz: i, name: plaetze[i], ziel, ergebnis: null, ort: ortSignatur(f) };
      aktualisieren();
      const hoch = Number(s.richtfunk.standorte[i].antennenhoehe) || 3;
      const gegen = Number(s.richtfunk.standorte[1 - i].antennenhoehe) || 3;
      noetigeMasthoehe(i === 0 ? f.a : f.b, ziel, f.mhz, hoch, gegen, { freiraum: true })
        .then(m => { if (rfMast && rfMast.ziel === ziel) rfMast.ergebnis = m; })
        .catch(() => { rfMast = null; hinweis('Die Höhendaten waren nicht zu erreichen.', 'fehler'); })
        .finally(aktualisieren);
    });
  }, 'klein');
  const zwischenTaste = knopf('', () => {
    if (zwischenStrecke === s.id && (zwischenBefund || zwischenLaeuft)) {
      zwischenWeg(); zwischenNachziehen(); aktualisieren();
      return;
    }
    const f = funkstrecke(s);
    if (!f) return hinweis('Erst beide Aufbauplätze auf der Karte setzen.');
    const hA = Number(s.richtfunk.standorte[0].antennenhoehe) || 3;
    const hB = Number(s.richtfunk.standorte[1].antennenhoehe) || 3;
    /* Der dritte Mast wird so hoch angenommen wie der höhere der beiden
       Enden: das ist das Gerät, das der Trupp ohnehin dabeihat. */
    const mast = Math.max(hA, hB);
    zwischenWeg();
    zwischenStrecke = s.id; zwischenOrt = ortSignatur(f); zwischenLaeuft = true;
    zwischenNachziehen(); aktualisieren();
    zwischenstandorte(f.a, hA, f.b, hB, f.mhz, mast).then(e => {
      zwischenLaeuft = false;
      if (zwischenStrecke !== s.id) return;
      zwischenBefund = e;
      if (e && e.zellen) {
        zwischenEbene = zeichneZwischenraum(ctx.karte, e,
          (k, i) => zwischenWaehlen(k, i, aktualisieren));
      }
    }).catch(() => {
      zwischenLaeuft = false;
      zwischenWeg();
      hinweis('Die Höhendaten waren nicht zu erreichen.', 'fehler');
    }).finally(() => { zwischenNachziehen(); aktualisieren(); });
  }, 'klein');
  const zwischenNachziehen = () => {
    const an = zwischenStrecke === s.id && (zwischenBefund || zwischenLaeuft);
    zwischenTaste.textContent = zwischenLaeuft && an ? 'Höhen werden geholt …'
      : an ? 'Zwischenstandort ausblenden' : 'Zwischenstandort suchen';
    zwischenTaste.classList.toggle('an', !!an);
    zwischenTaste.disabled = !!(zwischenLaeuft && an);
  };
  zwischenNachziehen();
  fragen.append(mastTaste, zwischenTaste);
  gruppe.appendChild(fragen);

  /* Die Kandidatenliste steht unter den Tasten und nicht im Ergebniskasten:
     sie hat Knöpfe, und der Kasten wird als HTML neu gesetzt. */
  const kandidatenListe = el('div', 'rf-kandidaten');
  const kandidatenNachziehen = () => {
    kandidatenListe.innerHTML = '';
    if (zwischenStrecke !== s.id || !zwischenBefund || !zwischenBefund.kandidaten.length) return;
    zwischenBefund.kandidaten.forEach((k, i) => {
      const zeile = el('button', 'rf-kandidat' + (zwischenWahl === i ? ' an' : ''));
      zeile.type = 'button';
      zeile.innerHTML = `<span class="rf-kandidat-nr">${i + 1}</span>` +
        `<span>${escapeHtml(kandidatText(k))}</span>`;
      zeile.onclick = () => zwischenWaehlen(k, i, aktualisieren);
      kandidatenListe.appendChild(zeile);
    });
    if (zwischenWahl !== null && zwischenBefund.kandidaten[zwischenWahl]) {
      const k = zwischenBefund.kandidaten[zwischenWahl];
      kandidatenListe.appendChild(knopf(`Kandidat ${zwischenWahl + 1} als zwei Teilstrecken anlegen`,
        () => teilstreckenAnlegen(s, k, zwischenBefund.mast), 'klein rf-anlegen nur-planung'));
    }
  };
  gruppe.appendChild(kandidatenListe);
  nachErgebnis = kandidatenNachziehen;

  // -- Was für die Strecke als Ganzes gilt
  const betrieb = el('div', 'feld-paar');
  betrieb.append(
    feld('Betriebsbereit bis', v.betriebsbereit, w => schreib(() => { v.betriebsbereit = w; }),
      { platzhalter: 'z. B. 200800jun24' }),
    feld('Betriebszeit', v.betriebszeit, w => schreib(() => { v.betriebszeit = w; }),
      { platzhalter: 'z. B. rund um die Uhr' })
  );
  gruppe.appendChild(betrieb);

  const geraet = el('div', 'feld-paar');
  geraet.append(
    feld('Typ Access Point', v.accesspoint, w => schreib(() => { v.accesspoint = w; }),
      { platzhalter: 'z. B. LANCOM OAP 1702B' }),
    feld('Typ Antenne', v.antenne, w => schreib(() => { v.antenne = w; }),
      { platzhalter: 'z. B. 9° Sektor' })
  );
  gruppe.appendChild(geraet);

  /* Sendeleistung und TPC gelten für die Strecke: beide Enden werden gleich
     eingestellt. Ohne TPC verlangt die Zuteilung 3 dB weniger – das ist keine
     Feinheit, sondern die Hälfte der Leistung, und es steht deshalb als
     eigenes Feld da statt in einer Fußnote. */
  const leistungStrecke = el('div', 'feld-paar');
  leistungStrecke.append(
    feld('Sendeleistung am Gerät', v.sendeleistung ?? '',
      w => schreib(() => { v.sendeleistung = w === '' ? null : Number(w); }, aktualisieren),
      { typ: 'number', step: 1, einheit: 'dBm', platzhalter: 'z. B. 20' }),
    feld('Leistungsregelung (TPC)', v.tpc ? 'ja' : 'nein',
      w => schreib(() => { v.tpc = w === 'ja'; }, aktualisieren),
      { typ: 'select', werte: [['ja', 'vorhanden'], ['nein', 'nicht vorhanden']] })
  );
  gruppe.appendChild(leistungStrecke);

  /* Nicht jedes Band kennt jede Bandbreite. Der Bandwechsel baut das
     Bandbreitenfeld deshalb neu und rückt den Wert mit – sonst stünde nach
     dem Wechsel auf 2,4 GHz dort eine Bandbreite, die es dort nicht gibt. */
  const funkA = el('div', 'feld-dreier');
  const bandbreite = bandbreiteFeld();
  funkA.append(
    feld('Frequenzband', v.band, w => {
      store.aendern(() => {
        v.band = w;
        v.bandbreite = gueltigeBandbreite(w, v.bandbreite);
      }, 'strecke');
    }, { typ: 'select', werte: FREQUENZBAENDER.map(b => [b.id, b.name]) }),
    bandbreite,
    feld('Kanal Strecke', v.kanal, w => schreib(() => { v.kanal = w; }), { platzhalter: 'z. B. 44' })
  );
  gruppe.appendChild(funkA);

  const funkB = el('div', 'feld-dreier');
  funkB.append(
    feld('MIMO', v.mimo, w => schreib(() => { v.mimo = w; }, aktualisieren),
      { typ: 'select', werte: MIMO_ARTEN.map(m => [m.id, m.name]) }),
    feld('Polarisation', v.polarisation, w => schreib(() => { v.polarisation = w; }),
      { typ: 'select', werte: POLARISATIONEN.map(pl => [pl.id, pl.name]) }),
    feld('Modulation', v.modulation, w => schreib(() => { v.modulation = w; }, aktualisieren),
      { typ: 'select', werte: MODULATIONEN.map(m => [m.id, m.name]) })
  );
  gruppe.appendChild(funkB);

  const kommentar = feld('Kommentar', v.kommentar, w => schreib(() => { v.kommentar = w; }),
    { typ: 'textarea', zeilen: 2 });
  gruppe.appendChild(kommentar);

  /* Wie bei den Aufbauplätzen: im Baumodus der Satz statt der Felder. Band,
     Kanal und Modulation sind am Mast eingestellt, nicht am Gerät des Trupps
     geplant – und eine Änderung hier führte zu einem Bauauftrag, den der Planer
     nicht kennt. */
  for (const f of [betrieb, geraet, leistungStrecke, funkA, funkB, kommentar]) {
    f.classList.add('nur-planung');
  }
  const nameVon = (liste, id) => (liste.find(x => x.id === id) || {}).name || '';
  gruppe.appendChild(lesezeile([
    ['Betriebsbereit bis', v.betriebsbereit], ['Betriebszeit', v.betriebszeit],
    ['Access Point', v.accesspoint], ['Antenne', v.antenne],
    ['Sendeleistung', v.sendeleistung != null && v.sendeleistung !== ''
      ? `${v.sendeleistung}\u00a0dBm` : ''],
    ['TPC', v.tpc ? 'vorhanden' : 'nicht vorhanden'],
    ['Band', nameVon(FREQUENZBAENDER, v.band)],
    ['Bandbreite', v.bandbreite ? `${v.bandbreite}\u00a0MHz` : ''],
    ['Kanal', v.kanal], ['MIMO', nameVon(MIMO_ARTEN, v.mimo)],
    ['Polarisation', nameVon(POLARISATIONEN, v.polarisation)],
    ['Modulation', nameVon(MODULATIONEN, v.modulation)],
    ['Kommentar', v.kommentar]
  ]));

  aktualisieren();
  gruppe.appendChild(ergebnis);
  gelaendePlanen(s, aktualisieren);
  return { gruppe, aktualisieren };
}

/** Koordinate, Abstrahlrichtung und Antennenmitte eines Aufbauplatzes –
 *  alles gerechnet, nichts davon einzutragen. */
function standortAbgeleitetHTML(s, i) {
  const f = funkstrecke(s);
  if (!f) return '<p class="rf-leer">Noch nicht auf der Karte gesetzt.</p>';
  const pt = i === 0 ? f.a : f.b;
  const zeilen = [
    ['Koordinate', toMGRS(pt.lat, pt.lng, 5)],
    ['Abstrahlrichtung', azimutText(f.azimut[i], f.richtung[i])],
    /* Am Aufbauplatz liegt eine Bussole, keine Nordreferenz: ohne die
       missweisende Peilung ist die rechtweisende dort nicht zu gebrauchen.
       Beide stehen mit Kürzel da, weil eine nackte Gradzahl in einem Werkzeug,
       das drei Norde kennt, eine Falle wäre. */
    ['Peilung', peilungText(f.peilungen[i])]
  ];
  if (f.hoehen[i].grund !== null) {
    zeilen.push(['Antenne über NN', meter(f.hoehen[i].grund + (f.hoehen[i].antenne || 0))]);
  }
  return zeilen.map(([t, w]) =>
    `<span><i>${t}</i><b>${escapeHtml(w)}</b></span>`).join('');
}

function richtfunkErgebnisHTML(s) {
  const f = funkstrecke(s);
  const v = s.richtfunk;
  if (!f) {
    return `<p class="se-leer">Beide Aufbauplätze auf der Karte setzen – daraus ergeben
            sich Distanz und Abstrahlrichtung der Strecke.</p>`;
  }
  const zeilen = [
    ['Distanz (Luftlinie)', formatLaenge(f.distanz)],
    ['Frequenz / Bandbreite', `${bandById(v.band).kurz} · ${v.bandbreite} MHz`],
    /* Die Mindesthöhe ist die eine Zahl, die ohne jede Höhenkachel belastbar
       ist: sie entscheidet am Kartentisch zwischen Dreibein und Teleskopmast. */
    ['Antennenhöhe mindestens', meterText(f.mindesthoehe.hoehe)],
    ['Höhenunterschied', f.hoehenunterschied === null
      ? 'Geländehöhen fehlen' : meter(Math.abs(f.hoehenunterschied))]
  ];
  if (f.neigung) zeilen.push(['Neigung rechnerisch', f.neigung.satz.split('.')[0] + '.']);

  return `<div class="se-kopf">
      <span class="se-titel">Datenrate der Funkschnittstelle</span>
      <b class="se-wert">${escapeHtml(datenrateText(v))}</b>
    </div>
    <div class="se-zeilen">${zeilen.map(([t, w]) =>
      `<span><i>${t}</i><b>${escapeHtml(w)}</b></span>`).join('')}</div>
    ${bandHinweisHTML(v)}
    ${eirpHTML(s, f)}
    ${gelaendeHTML(s)}
    ${schattenHTML()}
    ${rfMastHTML(s)}
    ${zwischenHTML(s)}
    <p class="se-fuss">Bruttorate der Funkschnittstelle bei höchstem Modulationsschema –
       nicht der Durchsatz über die Strecke. Die Mindesthöhe gilt über ebenem, freiem
       Gelände; sie ist eine untere Schranke, keine Zusage.</p>`;
}

/* Ein Band, das eine ortsfeste Strecke im Freien nicht trägt, ist kein
   Randfall, sondern der häufigste Planungsfehler: 6 GHz und 5250–5350 MHz
   stehen im Gerät zur Wahl und sind draußen unzulässig. Der Hinweis steht
   deshalb über der Leistungsrechnung – wer erst die Leistung einstellt und
   dann das Band verwirft, hat zweimal gerechnet. */
function bandHinweisHTML(v) {
  const b = regelBandById(v.band);
  if (!b || b.ortsfestDraussen) return '';
  return `<p class="rf-auflage"><b>Im Freien nicht zulässig.</b>
    ${escapeHtml(b.ausschluss || b.auflagen[0] || '')}
    <span class="rf-fundstelle">${escapeHtml(b.fundstelle)}</span></p>`;
}

/* Die EIRP-Grenze bindet schärfer, als sie aussieht: sie gilt einschließlich
   Antennengewinn, und bei MIMO zählt die Summe über alle Ketten. Ausgegeben
   wird deshalb nicht nur „passt/passt nicht“, sondern die Zahl, die am Gerät
   eingestellt wird – alles andere müsste der Planer selbst zurückrechnen. */
function eirpHTML(s, f) {
  const v = s.richtfunk;
  const o = v.standorte;
  const gewinn = o.map(x => x.antennengewinn).find(x => x !== null && x !== '');
  const p = eirpPruefung({
    band: v.band, sendeleistung: v.sendeleistung,
    antennengewinn: gewinn, kabeldaempfung: o[0].kabeldaempfung,
    bandbreite: v.bandbreite, ketten: mimoById(v.mimo).streams, tpc: v.tpc
  });
  if (!p) return '';
  const kopf = p.passt
    ? `<b>${escapeHtml(eirpLeistungText(p.eirp))} EIRP</b> – innerhalb der Grenze
       von ${escapeHtml(eirpLeistungText(p.grenze))}.`
    : `<b>${escapeHtml(eirpLeistungText(p.eirp))} EIRP – ${escapeHtml(abstandText(p.ueber))}
       über der Grenze</b> von
       ${escapeHtml(eirpLeistungText(p.grenze))}. Sendeleistung höchstens
       ${escapeHtml(eirpLeistungText(p.hoechstSendeleistung))}.`;
  return `<p class="rf-auflage${p.passt ? '' : ' rf-ueber'}">${kopf}
    <span class="rf-fundstelle">${escapeHtml(eirpMassgebendText(p))} · ${escapeHtml(p.fundstelle)}</span></p>`;
}

/* Das Geländeurteil erscheint erst, wenn es geholt wurde – und es spricht nur
   in eine Richtung. „Kein Hindernis“ ist keine Freigabe: Bewuchs und Bebauung
   stehen in diesen Höhen nicht. Der Vorbehalt steht deshalb im Satz selbst
   (funkrechnung.js), nicht als Fußnote darunter. */
function gelaendeHTML(s) {
  /* Ein Ausfall geht dem Urteil vor: das alte Urteil kann von einem früheren
     Ort stammen, und ein Balken, der nach einem Abbruch weiterläuft, verspricht
     etwas, das nicht mehr kommt. */
  const fehler = gelaendeFehler.get(s.id);
  if (fehler) return gelaendeFehlerHTML(fehler);
  /* Solange geholt wird, steht das auch da. Ein Kasten, der sich nach ein paar
     Sekunden stillschweigend um einen Absatz erweitert, wirkt wie ein Fehler. */
  const stand = gelaendeStand.get(s.id);
  if (stand) return gelaendeFortschrittHTML(stand);
  const u = urteilLesen(s);
  if (u === undefined) return '';
  if (u === null) return '<p class="rf-gelaende">Das Gelände ließ sich nicht beurteilen.</p>';
  return `${profilBildHTML(u)}
    <p class="rf-gelaende rf-${escapeHtml(u.urteil)}">${escapeHtml(u.satz)}</p>
    ${engstelleHTML(u)}`;
}

/* Der Fortschritt in Worten und als Balken. Beides zusammen, weil beides etwas
   anderes beantwortet: der Balken, ob überhaupt etwas vorangeht, der Schritt,
   worauf gerade gewartet wird – bleibt die Anzeige bei „Gebäude und Bewuchs“
   stehen, liegt es an Overpass und nicht am Gerät. Die Zahl steht groß daneben,
   weil am Kartentisch aus zwei Metern Abstand auf den Schirm gesehen wird.
   Der Balken selbst trägt kein aria-live: er würde bei jeder Kachel vorlesen. */
function gelaendeFortschrittHTML(stand) {
  const v = Math.round(stand.anteil * 100);
  return `<div class="rf-gelaende rf-laeuft">
    <p class="rf-laeuft-kopf"><span>Gelände- und Oberflächenhöhen werden geholt …</span>
      <b>${v} %</b></p>
    <div class="rf-balken" role="progressbar" aria-valuemin="0" aria-valuemax="100"
         aria-valuenow="${v}" aria-valuetext="${v} % – ${escapeHtml(stand.schritt)}"
      ><i style="width:${v}%"></i></div>
    <p class="rf-laeuft-schritt">${escapeHtml(stand.schritt)}</p>
  </div>`;
}

/* Was der Kasten nach einem Ausfall sagen muss, ist nicht „Fehler“, sondern
   woran es lag und was jetzt gilt: die Strecke rechnet weiter, nur das Gelände
   ist unbeurteilt. Der Knopf steht dabei, weil der Ausfall meistens der Dienst
   ist und der zweite Versuch kurz darauf durchgeht. */
function gelaendeFehlerHTML(meldung) {
  return `<div class="rf-gelaende rf-fehlgeschlagen" role="status">
    <p class="rf-fehler-text">${escapeHtml(meldung)}</p>
    <p class="rf-fehler-fuss">Höhen und Oberfläche kommen von fremden Diensten – ohne
      Netzverbindung oder bei deren Überlastung bleibt das Gelände unbeurteilt. Die
      übrigen Werte der Strecke sind davon nicht berührt.</p>
    <button type="button" class="knopf klein" data-gelaende-erneut>Erneut versuchen</button>
  </div>`;
}

/* Die knappste Stelle in Zahlen – das, was der Satz oben in Worte fasst. Sie
   steht auch dann da, wenn die Strecke unauffällig ist: „wie knapp ist knapp“
   entscheidet, ob man den Mast eine Stufe höher stellt, und das ist am
   Kartentisch die eigentliche Frage. Der Abstand zur Fresnelzone kann negativ
   sein; dann ragt die Oberfläche hinein, ohne die Sichtlinie zu berühren. */
function engstelleHTML(u) {
  const e = u && u.engste;
  if (!e || !isFinite(e.abstandSichtlinie)) return '';
  const anteil = u.freiraumAnteil === null ? null : Math.round(u.freiraumAnteil * 100);
  /* Steht die Oberfläche über der Sichtlinie, ist der Anteil der Fresnelzone
     keine Aussage mehr – er wäre negativ und läse sich wie ein Maß. Dann sagt
     die Zeile nur noch, wie weit darüber. */
  const daneben = e.abstandSichtlinie < 0;
  const teile = [
    `knappste Stelle ${formatLaenge(e.d, true)}`,
    `Oberfläche ${meterText(e.hoehe)}`,
    `${meterText(Math.abs(e.abstandSichtlinie))} ${daneben ? 'über' : 'unter'} der Sichtlinie`,
    daneben || anteil === null ? null : `erste Fresnelzone zu ${anteil} % frei`
  ].filter(Boolean);
  return `<p class="rf-engstelle">${escapeHtml(teile.join(' · '))}</p>`;
}

/* Das Bild steht über dem Satz, nicht darunter: es zeigt, worauf der Satz
   beruht, und wer das Urteil liest, hat den Schnitt dann schon gesehen. Die
   Engstelle wird nur eingezeichnet, wenn sie auch gemeldet wird – sonst stünde
   eine Marke an der knappsten Stelle einer Strecke, die frei ist. */
function profilBildHTML(u) {
  if (!u.profil) return '';
  const svg = profilSVG(u.profil, u.mitten[0], u.mitten[1], u.mhz,
    { engste: u.urteil === 'verdeckt' ? u.engste : null, schirm: true });
  if (!svg) return '';
  /* Die Ablesezeile steht zwischen Bild und Erklärung und trägt im Ruhezustand
     den Hinweis, dass es sie gibt – ein leeres Feld, das erst beim Überfahren
     etwas anzeigt, findet niemand. */
  /* aria-live, weil die Zeile die Antwort des Bildes ist: wer mit den
     Pfeiltasten durch das Profil geht, hört den Wert sonst nie. Sie ändert
     sich nur auf eine Handlung hin, wird also kein Dauerton. */
  return `<figure class="hp-bild">${svg}
    <p class="hp-ablesung" data-ablesung aria-live="polite"><span class="hp-ruhe">Zum Ablesen
      über das Profil fahren oder mit den Pfeiltasten gehen.</span></p>
    ${profilLegendeHTML()}
    <figcaption>${escapeHtml(profilVorbehalt(u.profil, u.quellen))}</figcaption></figure>`;
}

/* Der zweite Versuch nach einem Ausfall. Er beginnt beim Anfang und nicht beim
   Rest: der gemerkte Ort wird vergessen, damit auch die Geländehöhen der
   Aufbauplätze neu geholt werden – wer den Knopf drückt, hat den ganzen Abruf
   gemeint. Gebunden wird wie das Ablesen nach jedem Neuaufbau der Anzeige. */
function erneutBinden(wurzel, s, aktualisieren) {
  const knopf = wurzel.querySelector('[data-gelaende-erneut]');
  if (!knopf) return;
  knopf.addEventListener('click', () => {
    gelaendeFehler.delete(s.id);
    hoehenStand.delete(s.id);
    kachelfehlerVergessen();
    gelaendeNachfuehren(s, aktualisieren);
  });
}

/* Das Ablesen am Profil. Am Kartentisch wird auf eine Stelle gezeigt und
   gefragt „was steht da“ – bisher konnte das Bild darauf nicht antworten, weil
   es eine reine Zeichenkette ist. Die Zahlen kommen deshalb nicht aus dem SVG,
   sondern aus denselben Stützpunkten, aus denen es gezeichnet wurde; das Bild
   liefert nur die Umrechnung von der Zeigerstelle in eine Entfernung.

   Gebunden wird nach jedem Neuaufbau der Ergebnisanzeige – sie wird über
   innerHTML ersetzt, und damit sind alte Ereignisbindungen ohnehin fort. */
function ablesungBinden(wurzel, s) {
  const u = urteilLesen(s);
  const svg = wurzel.querySelector('.hp-bild .hp-svg');
  const zeile = wurzel.querySelector('[data-ablesung]');
  if (!svg || !zeile || !u || !u.profil) return;

  const punkte = u.profil.filter(p => isFinite(p.h));
  if (punkte.length < 2) return;
  const x0 = Number(svg.dataset.x0), x1 = Number(svg.dataset.x1);
  const D = Number(svg.dataset.d);
  const zeiger = svg.querySelector('.hp-zeiger');
  const ruhe = zeile.innerHTML;
  if (!(D > 0) || !(x1 > x0)) return;

  /* Ein Stützpunkt, eine Anzeige – Zeiger und Tastatur laufen beide hier
     hinein und unterscheiden sich nur darin, wie sie den Punkt finden. */
  let stelle = -1;
  const anStelle = i => {
    stelle = Math.min(punkte.length - 1, Math.max(0, i));
    const p = punkte[stelle];
    if (zeiger) {
      const x = x0 + p.d / D * (x1 - x0);
      zeiger.setAttribute('x1', x); zeiger.setAttribute('x2', x);
      zeiger.hidden = false;
    }
    zeile.innerHTML = ablesungHTML(p);
  };

  const zeigen = ev => {
    const kasten = svg.getBoundingClientRect();
    if (!kasten.width) return;
    /* Von Bildschirmpixeln in die Maße des viewBox. Das Bild füllt seine
       Breite und behält sein Seitenverhältnis, deshalb genügt ein Faktor. */
    const xv = (ev.clientX - kasten.left) * (svg.viewBox.baseVal.width / kasten.width);
    const d = Math.min(D, Math.max(0, (xv - x0) / (x1 - x0) * D));
    let nah = 0;
    punkte.forEach((p, i) => { if (Math.abs(p.d - d) < Math.abs(punkte[nah].d - d)) nah = i; });
    anStelle(nah);
  };
  const ruhen = () => { stelle = -1; if (zeiger) zeiger.hidden = true; zeile.innerHTML = ruhe; };

  /* Zeigerereignisse statt Mausereignisse: auf dem Tablett am Kartentisch wird
     mit dem Finger gezeigt, und `pointer` deckt beides ab. */
  svg.addEventListener('pointermove', zeigen);
  svg.addEventListener('pointerdown', zeigen);
  svg.addEventListener('pointerleave', ruhen);

  /* Derselbe Weg ohne Zeiger. Am Kartentisch wird gezeigt, am Schreibtisch
     aber auch mit der Tastatur gearbeitet – und wer keine Maus führen kann,
     kam an die Höhen entlang der Strecke bisher gar nicht heran. Die
     Pfeiltasten gehen von Stützpunkt zu Stützpunkt, Umschalt springt in
     Zehnerschritten über die 260 Punkte eines langen Profils. */
  svg.tabIndex = 0;
  svg.addEventListener('keydown', e => {
    const weite = e.shiftKey ? 10 : 1;
    const schritt = { ArrowRight: weite, ArrowLeft: -weite };
    if (e.key === 'Home') { e.preventDefault(); return anStelle(0); }
    if (e.key === 'End') { e.preventDefault(); return anStelle(punkte.length - 1); }
    if (!(e.key in schritt)) return;
    e.preventDefault();
    anStelle(stelle < 0 ? (schritt[e.key] > 0 ? 0 : punkte.length - 1) : stelle + schritt[e.key]);
  });
  svg.addEventListener('blur', ruhen);
}

/* Was an einem Stützpunkt abzulesen ist. Die Herkunft steht dabei, und wo
   nichts über dem Boden bekannt ist, steht das ausdrücklich – „0 m Hindernis“
   wäre an dieser Stelle eine Behauptung. */
function ablesungHTML(p) {
  const teile = [
    `Entfernung <b>${escapeHtml(formatLaenge(p.d, true))}</b>`,
    `Gelände <b>${escapeHtml(meterText(p.h))}</b>`
  ];
  if (isFinite(p.oberflaeche)) {
    teile.push(`Oberfläche <b>${escapeHtml(meterText(p.oberflaeche))}</b>`);
    teile.push(`Hindernis über Gelände <b>${escapeHtml(meterText(p.hindernis))}</b>` +
      (p.hindernis > 0.05
        ? ` (${escapeHtml(ARTTEXT[p.art] || '')}, ${escapeHtml(QUELLTEXT[p.quelle] || '')})`
        : ''));
  } else {
    teile.push('Oberflächendaten: <b>nicht verfügbar</b>');
  }
  if (p.gebaeudeOhneHoehe) teile.push('hier steht ein <b>Gebäude ohne Höhenangabe</b>');
  return teile.join(' · ');
}

/* Die Vorschrift nennt für die Sprechreichweite eine Erfahrungsspanne, keinen
   gerechneten Wert (KatS-Dv 861, 3.2). Deshalb „etwa“, deshalb runde Kilometer
   und deshalb drei Tonlagen statt einer Zahl. */
const kmSpanne = (min, max) => `${Math.round(min / 1000)}–${Math.round(max / 1000)} km`;

function reichweiteHTML(r) {
  if (!r) return '';
  const spanne = 'etwa ' + kmSpanne(r.min, r.max);
  const bedarf = formatLaenge(r.laenge, true);

  /* Im Hochbau ist der Hochbau kein Ausweg mehr; dann bleibt nur die
     Vermittlung. */
  const rat = r.bauart === 'Hochbau'
    ? 'Eine Vermittlung zwischenschalten.'
    : 'Hochbau vorsehen oder eine Vermittlung zwischenschalten.';

  const satz = r.stufe === 'darueber'
    ? `Kabelbedarf ${bedarf} überschreitet die Sprechreichweite des ${r.bauart}s (${spanne}). ${rat}`
    : `Sprechreichweite ${r.bauart}: ${spanne}. Kabelbedarf ${bedarf} liegt ` +
      (r.stufe === 'grenze' ? 'im Grenzbereich.' : 'darunter.');

  const fuss = [];
  if (r.gemischt) fuss.push('Bei gemischtem Bau ist der Tiefbau angesetzt.');
  fuss.push(fundstelleText(r));

  return `<p class="rw-satz">${escapeHtml(satz)}</p>
          <p class="rw-fuss">${escapeHtml(fuss.join(' · '))}</p>`;
}

function farbwahl(s, karte) {
  const wrap = el('div', 'feld');
  wrap.appendChild(el('span', 'feld-titel', 'Farbe auf der Karte'));
  const reihe = el('div', 'farbreihe');
  for (const f of FARBEN) {
    const b = el('button', 'farbe' + (f === s.farbe ? ' aktiv' : ''));
    b.style.setProperty('--farbe', f);
    b.title = f;
    b.onclick = () => {
      store.aendern(() => { s.farbe = f; }, 'strecke');
    };
    reihe.appendChild(b);
  }
  wrap.appendChild(reihe);
  return wrap;
}

// -------------------------------------------------- Querungen aus OpenStreetMap

/* Der Befund ist ein Vorschlag und wird es auch bleiben: übernommen wird jede
   Kreuzung einzeln oder auf einmal, aber immer durch einen Griff des Planers.
   Selbsttätig gesetzte Punkte stünden mit der Verbindlichkeit des Bauauftrags
   auf dem Blatt, ohne dass jemand sie angesehen hätte – und die Kartierung
   sagt nichts darüber, ob die Leitung an dieser Stelle 8 m oder 25 m hoch
   hängt. Genau das ist die Frage, die der Erkunder beantwortet. */
function querungsGruppe(s) {
  const gruppe = el('div', 'feldgruppe querungspruefung');
  gruppe.appendChild(el('h3', 'gruppen-titel', 'Querungen aus OpenStreetMap'));

  const inhalt = el('div', 'qp-inhalt');
  gruppe.appendChild(inhalt);
  let laeuft = false;

  const uebernehmen = funde => {
    /* Von hinten nach vorn eingefügt: jeder Punkt verschiebt die Nummern der
       Segmente hinter sich. Wer vorne anfängt, setzt den zweiten Punkt eine
       Ecke zu früh. */
    const reihe = [...funde].sort((a, b) => b.abAnfang - a.abAnfang);
    store.aendern(p => {
      const st = p.strecken.find(x => x.id === s.id);
      if (!st) return;
      for (const f of reihe) {
        const pt = neuerPunkt(f.lat, f.lng, 'querung');
        pt.querungsart = f.art.id;
        pt.name = f.bezeichnung;
        /* Von Hand gesetzt heißt es hier auch: die Punktart darf nicht später
           beim Löschen eines Nachbarn auf Anfang oder Ende umspringen. */
        pt._manuell = true;
        st.punkte.splice(Math.min(f.segment + 1, st.punkte.length), 0, pt);
      }
    }, 'strecke');
    hinweis(`${reihe.length} Querung${reihe.length === 1 ? '' : 'en'} übernommen – ` +
      RUECKGAENGIG_TEXT);
  };

  const pruefen = () => {
    if (laeuft) return;
    laeuft = true;
    zeichnen();
    pruefeQuerungen(s)
      .catch(() => hinweis('OpenStreetMap war nicht zu erreichen.', 'fehler'))
      .finally(() => { laeuft = false; zeichnen(); });
  };

  function zeichnen() {
    inhalt.innerHTML = '';
    const b = querungsbefund(s);

    const satz = el('p', 'klein qp-befund');
    satz.textContent = laeuft
      ? 'Die Trasse wird bei OpenStreetMap abgefragt …'
      : querungsbefundText(b);
    inhalt.appendChild(satz);

    if (b && !b.aktuell) {
      inhalt.appendChild(el('p', 'qp-veraltet',
        'Die Trasse wurde seit dieser Prüfung verändert – der Befund gilt für ihren ' +
        'früheren Verlauf.'));
    }

    const tasten = el('div', 'tastenreihe');
    const pruefTaste = knopf(b ? 'Erneut prüfen' : 'Trasse auf Querungen prüfen', pruefen);
    pruefTaste.disabled = laeuft;
    if (laeuft) pruefTaste.textContent = 'wird geprüft …';
    tasten.appendChild(pruefTaste);

    const offen = b
      ? b.funde.filter(f => f.klasse === 'kreuzung' && !schonEingetragen(s, f))
      : [];
    if (offen.length > 1) {
      /* Übernehmen setzt Punkte in den Plan – im Baumodus nicht (siehe die
         Streckenkarte); gelesen wird der Befund dort weiter. */
      tasten.appendChild(knopf(`Alle ${offen.length} Kreuzungen übernehmen`,
        () => uebernehmen(offen), 'nur-planung'));
    }
    inhalt.appendChild(tasten);

    if (!b || !b.funde.length) return;

    const liste = el('div', 'qp-liste');
    for (const f of b.funde) {
      const zeile = el('div', 'qp-fund qp-' + f.klasse);
      const kopf = el('div', 'qp-kopf');
      kopf.appendChild(el('span', 'qp-marke',
        f.klasse === 'kreuzung' ? 'Kreuzung' : 'Abstand'));
      kopf.appendChild(el('span', 'qp-art', escapeHtml(f.art.name)));
      zeile.appendChild(kopf);
      zeile.appendChild(el('p', 'qp-satz', escapeHtml(f.satz)));

      const fuss = el('div', 'qp-fuss');
      const zeigen = el('button', 'mini-knopf', '⌖');
      zeigen.title = 'Stelle auf der Karte zeigen';
      zeigen.onclick = () => {
        ctx.karte.setView([f.lat, f.lng], Math.max(ctx.karte.getZoom(), 16));
        ctx.zurKarte?.();
      };
      fuss.appendChild(zeigen);

      if (f.klasse === 'kreuzung') {
        if (schonEingetragen(s, f)) {
          fuss.appendChild(el('span', 'qp-schon', 'als Querung eingetragen'));
        } else {
          fuss.appendChild(knopf('Als Querung übernehmen', () => uebernehmen([f]), 'klein nur-planung'));
        }
      } else {
        /* Eine Unterschreitung des Mindestabstands ist keine Kreuzung: sie
           bekommt keinen Punkt, weil sie keine Stelle hat, sondern eine
           Strecke. Sie gehört in die Bemerkung zum Auftrag. */
        fuss.appendChild(el('span', 'qp-schon', 'kein Querungspunkt – Auflage prüfen'));
      }
      zeile.appendChild(fuss);
      liste.appendChild(zeile);
    }
    inhalt.appendChild(liste);
    inhalt.appendChild(el('p', 'qp-quelle', escapeHtml(QUERUNGS_QUELLE)));
  }

  zeichnen();
  return gruppe;
}

function punktTabelle(s) {
  const wrap = el('div', 'feldgruppe punkte');
  const kopf = el('div', 'gruppen-kopf');
  const titel = el('h3', 'gruppen-titel', `Trassenpunkte (${s.punkte.length})`);
  kopf.appendChild(titel);
  const format = el('select', 'mini-select');
  [['mgrs', 'MGRS'], ['ddm', 'GPS Grad/Min.'], ['dez', 'Dezimalgrad']].forEach(([w, t]) => {
    const o = document.createElement('option');
    o.value = w; o.textContent = t;
    o.selected = store.projekt.optionen.koordformat === w;
    format.appendChild(o);
  });
  format.onchange = () => {
    store.aendern(p => { p.optionen.koordformat = format.value; }, 'formular');
    zeichneStreckenListe();
  };
  kopf.appendChild(format);
  wrap.appendChild(kopf);

  if (!s.punkte.length) {
    wrap.appendChild(el('p', 'klein', 'Noch keine Punkte. Über „Weiterzeichnen“ die Trasse auf der Karte aufnehmen.'));
    return wrap;
  }

  const liste = el('div', 'punktliste');
  /* Die Zeilen bleiben mit ihrer Signatur an der Tabelle hängen: beim
     nächsten Punkt werden nur die ersetzt, deren Punkt, Nummer oder Maß sich
     geändert hat (`punktTabelleNachfuehren`). */
  wrap._fbpPunkte = { titel, liste, zeilen: new Map() };
  punktTabelleNachfuehren(wrap, s);
  wrap.appendChild(liste);
  return wrap;
}

/**
 * Die Zeilen der Punkttabelle an die Strecke angleichen. `false`, wenn die
 * Tabelle dafür nicht steht – ohne Punkte gebaut oder ohne Punkte gefragt –,
 * dann muss die Karte neu entstehen.
 */
function punktTabelleNachfuehren(wrap, s) {
  const t = wrap._fbpPunkte;
  if (!t || !s.punkte.length) return false;
  t.titel.textContent = `Trassenpunkte (${s.punkte.length})`;
  const seg = segmentLaengen(s);
  const kum = kumuliert(s.punkte);
  const format = store.projekt.optionen.koordformat;
  const bleiben = new Set();
  s.punkte.forEach((pt, i) => {
    bleiben.add(pt.id);
    const aktiv = ctx.sl.aktiverPunkt === pt.id;
    /* Die Summe hängt an allen Punkten davor, die Nummer an der Stellung:
       ein eingefügter Punkt ersetzt deshalb auch die Zeilen hinter sich. */
    const stand = signatur([pt, i, aktiv, seg[i - 1], kum[i], format], [pt, s]);
    let z = t.zeilen.get(pt.id);
    if (!z || z.stand !== stand) {
      z = { zeile: punktZeile(s, pt, i, aktiv, seg, kum), stand };
      t.zeilen.set(pt.id, z);
    }
    if (t.liste.children[i] !== z.zeile) t.liste.insertBefore(z.zeile, t.liste.children[i] || null);
  });
  while (t.liste.children.length > s.punkte.length) t.liste.lastChild.remove();
  for (const id of [...t.zeilen.keys()]) if (!bleiben.has(id)) t.zeilen.delete(id);
  return true;
}

function punktZeile(s, pt, i, aktiv, seg, kum) {
  const zeile = el('div', 'punktzeile' + (aktiv ? ' aktiv' : ''));

  const kopf = el('div', 'pz-kopf');
  kopf.appendChild(el('span', 'pz-nr', String(i + 1)));

  /* Im Baumodus Text statt Wahl: die Punktart geht in die Plan-Kennung ein
     (siehe die Streckenkarte). Bezeichnung, Querungsart, Bauweise und Reserve
     darunter ebenso – sie gehören zum Auftrag, den der Trupp in der Hand hat. */
  const sel = el('select', 'mini-select pz-art nur-planung');
  /* Die PLANpunktarten: „Art noch offen“ gibt es nur am Bauort (Schema 16).
     Ein geplanter Punkt ohne Art stünde im Bauauftrag, und den kann niemand
     ansteuern. */
  PLANPUNKTARTEN.forEach(a => {
    const o = document.createElement('option');
    o.value = a.id; o.textContent = a.name; o.selected = pt.art === a.id;
    sel.appendChild(o);
  });
  /* Der Grund „strecke“ baut die Streckenliste neu auf (siehe app.js) – nur
     deshalb kommt und geht die Querungsauswahl darunter beim Umschalten. */
  sel.onchange = () => store.aendern(() => { pt.art = sel.value; pt._manuell = true; }, 'strecke');
  kopf.appendChild(sel);
  const artText = (PLANPUNKTARTEN.find(a => a.id === pt.art) || {}).name || pt.art || '';
  kopf.appendChild(el('span', 'pz-art pz-lesen nur-baumodus',
    `<b>${escapeHtml(artText)}</b>${pt.name ? ' · ' + escapeHtml(pt.name) : ''}`));

  const zeigen = el('button', 'mini-knopf', '⌖');
  zeigen.title = 'Punkt auf der Karte zeigen';
  zeigen.onclick = () => {
    ctx.karte.setView([pt.lat, pt.lng], Math.max(ctx.karte.getZoom(), 16));
    ctx.sl.waehle(s.id, pt.id);
    ctx.zurKarte?.();
  };
  kopf.appendChild(zeigen);
  zeile.appendChild(kopf);

  if (pt.art === 'querung') {
    const art = querungsartById(pt.querungsart);
    zeile.appendChild(feld('Art der Querung', art.id,
      v => store.aendern(() => { pt.querungsart = v; }, 'strecke'),
      { typ: 'select', werte: QUERUNGSARTEN.map(a => [a.id, a.name]),
        klasse: 'pz-querung nur-planung' }));
    const bw = bauweiseById(pt.bauweise);
    zeile.appendChild(el('p', 'klein nur-baumodus pz-lesen',
      `${escapeHtml(art.name)} · ${escapeHtml(bw.name)} · ` +
      `Zeitansatz ${escapeHtml(String(pt.querungszeit ?? bw.minuten))}&nbsp;min`));
    zeile.appendChild(auflagenZeile(art));
    zeile.appendChild(bauweiseZeile(pt));
  }
  if (pt.art === 'reserve') {
    zeile.appendChild(reserveZeile(pt));
    zeile.appendChild(el('p', 'klein nur-baumodus pz-lesen',
      `Kabelreserve ${escapeHtml(meter(pt.reserve ?? KABELRESERVE_STANDARD))}`));
  }

  const name = document.createElement('input');
  name.type = 'text'; name.className = 'mini-input pz-name nur-planung';
  name.value = pt.name || ''; name.placeholder = 'Bezeichnung des Punktes';
  name.oninput = () => schreib(() => { pt.name = name.value; });
  zeile.appendChild(name);

  const fuss = el('div', 'pz-fuss');
  const kb = el('button', 'koord-knopf', escapeHtml(koordText(pt)));
  kb.title = 'Alle Koordinatenformate anzeigen oder Position ändern';
  kb.onclick = () => koordinatenDialog(s, pt, i);
  fuss.appendChild(kb);
  fuss.appendChild(el('span', 'pz-mass',
    (i === 0 ? '<span class="pz-start">Anfang</span>' : meter(seg[i - 1])) +
    ` <span class="pz-summe">Σ ${meter(kum[i])}</span>`));

  /* Löschen sitzt am rechten Rand hinter der Koordinatenzeile, nicht neben
     „auf Karte zeigen“ – mit Handschuhen waren die beiden nicht zu trennen. */
  /* `nur-planung`: im Baumodus ändert der Trupp den Plan nicht (siehe die
     Streckenkarte); gelesen wird die Tabelle dort weiter. */
  const weg = el('button', 'mini-knopf gefahr pz-weg nur-planung', '✕');
  weg.title = `Punkt ${i + 1} löschen`;
  weg.setAttribute('aria-label', `Punkt ${i + 1} löschen`);
  const loeschen = () => {
    store.aendern(() => {
      s.punkte = s.punkte.filter(x => x.id !== pt.id);
      sollPunktGeloescht(s, pt.id, i + 1);
      s.punkte.forEach((q, j) => {
        if (q._manuell) return;
        if (j === 0) q.art = 'start';
        else if (j === s.punkte.length - 1) q.art = 'ziel';
      });
    }, 'strecke');
    hinweis(`Punkt ${i + 1} gelöscht – ${RUECKGAENGIG_TEXT}`);
  };
  /* An einer Strecke, an der schon gebaut wird, ist ein gelöschter Punkt kein
     Tippfehler der Planung mehr: der Trupp hat den Auftrag mit diesem Punkt in
     der Hand, und seine Aufnahme dort verliert ihren Bezug. Im Audit reichte
     ein Tipp auf das ✕ neben der Koordinate, und aus „3/3 Punkte“ wurde still
     „2/2“. Dort wird gefragt – beim Planen ohne Bau bleibt es beim Tipp. */
  weg.onclick = () => {
    if (!bauBegonnen(s)) { loeschen(); return; }
    const ist = istZuSoll(s, pt.id);
    dialog({
      titel: `Punkt ${i + 1} löschen?`,
      inhalt: `<p>An <b>${escapeHtml(s.name)}</b> wird schon gebaut. Der Trupp hat den Auftrag
          mit diesem Punkt; ändert sich die Planung, gehört ihm ein neuer Link.</p>
        ${ist ? '<p class="bau-warnung">Der Punkt ist am Bauort schon bestätigt – die Aufnahme bleibt, ' +
          'verliert aber ihren Bezug zum Plan.</p>' : ''}`,
      fuss: [
        { text: 'Abbrechen' },
        { text: 'Punkt löschen', gefahr: true, tun: loeschen }
      ]
    });
  };
  fuss.appendChild(weg);
  zeile.appendChild(fuss);

  return zeile;
}

/* Am Bauort wird nach dem Maß gefragt, nicht nach dem Namen der Querungsart:
   die Auflage steht deshalb ungefragt unter der Auswahl. Der volle Wortlaut der
   Vorschrift hängt am title – eine Zeile trägt ihn nicht. */
const AUFLAGE_ZEICHEN = 110;

/** Regeltext auf Zeilenlänge, gekürzt am Satzende statt mitten im Wort */
function kurzRegel(text) {
  const t = String(text || '').trim();
  if (t.length <= AUFLAGE_ZEICHEN) return t;
  const satz = t.lastIndexOf('. ', AUFLAGE_ZEICHEN);
  if (satz > 40) return t.slice(0, satz + 1);
  const luecke = t.lastIndexOf(' ', AUFLAGE_ZEICHEN);
  return t.slice(0, luecke > 40 ? luecke : AUFLAGE_ZEICHEN).trim() + ' …';
}

function auflagenZeile(art) {
  /* Wo die Vorschrift das Überbauen verbietet, ist das Mindestmaß
     gegenstandslos – dann steht dort das Verbot der Art und sonst nichts. */
  const mass = massText(art);
  const kern = art.verbot && art.verbotstext
    ? art.verbotstext
    : (mass !== '–' ? mass : kurzRegel(art.regel));

  const stuecke = [`<b>${escapeHtml(kern)}</b>`,
    `<span class="pz-fundstelle">${escapeHtml(fundstelleText(art))}</span>`];
  if (art.genehmigung) {
    stuecke.push(`<span class="pz-genehmigung">Genehmigung: ${escapeHtml(art.genehmigung)}</span>`);
  }

  const p = el('p', 'pz-auflage' + (art.verbot ? ' warnung' : ''), stuecke.join(' · '));
  p.title = art.regel;
  return p;
}

/* Die Bauweise am Hindernis und ihr Zeitansatz stehen nebeneinander: der
   Zeitansatz ist die Folge der Bauweise, und wer sie umstellt, sieht sofort,
   was das die Bauzeit kostet. Ein leeres Zeitfeld heißt „Richtwert der
   Bauweise“ – der steht als Platzhalter darin. Der Grund „strecke“ baut die
   Liste neu auf, damit der Platzhalter der neuen Bauweise folgt. */
function bauweiseZeile(pt) {
  const zeile = el('div', 'pz-bauweise nur-planung');
  zeile.appendChild(feld('Bauweise am Hindernis', bauweiseById(pt.bauweise).id,
    v => store.aendern(() => { pt.bauweise = v; }, 'strecke'),
    { typ: 'select', werte: QUERUNG_BAUWEISEN.map(b => [b.id, b.name]), klasse: 'pz-querung' }));
  const zeit = feld('Zeitansatz', pt.querungszeit ?? '',
    v => schreib(() => { pt.querungszeit = v === '' ? null : Math.max(0, v); }),
    { typ: 'number', min: 0, step: 5, einheit: 'min', klasse: 'pz-querung pz-zeit',
      platzhalter: String(bauweiseById(pt.bauweise).minuten) });
  zeile.appendChild(zeit);
  return zeile;
}

/* Die Kabelreserve steht als Länge am Punkt und nicht nur als Merkzeichen auf
   der Karte: sie ist Kabel, das gebraucht, aber nicht verlegt wird, und war
   bisher in keiner Zahl des Bauauftrags enthalten – der Trupp fuhr mit dem
   Bedarf los, den die Trasse ergab, und legte die Schleifen davon ab. Ein
   leeres Feld heißt „Vorgabewert“, der steht als Platzhalter darin. */
function reserveZeile(pt) {
  return feld('Kabelreserve am Punkt', pt.reserve ?? '',
    v => schreib(() => { pt.reserve = v === '' ? null : Math.max(0, v); }),
    { typ: 'number', min: 0, step: 5, einheit: 'm', klasse: 'pz-querung pz-reserve nur-planung',
      platzhalter: String(KABELRESERVE_STANDARD) });
}

function koordText(pt) {
  const f = store.projekt.optionen.koordformat;
  if (f === 'ddm') return toDDM(pt.lat, pt.lng);
  if (f === 'dez') return `${pt.lat.toFixed(5)}, ${pt.lng.toFixed(5)}`;
  return toMGRS(pt.lat, pt.lng, 5);
}

function koordinatenDialog(s, pt, i) {
  const f = alleFormate(pt.lat, pt.lng);
  /* Im Baumodus nur ablesen und kopieren: das Feld darunter verschob den
     geplanten Punkt, und die Baustelle bekam einen anderen Auftrag als den,
     der gedruckt in der Hand liegt. */
  const planen = !document.body.classList.contains('baumodus');
  const box = el('div', 'koord-dialog');
  box.innerHTML =
    `<div class="koord-liste">
      ${[['MGRS', f.mgrs], ['MGRS 10 m', f.mgrs10], ['UTM', f.utm],
         ['GPS Grad/Dez.-Min.', f.ddm], ['GPS Grad/Min./Sek.', f.dms],
         ['Dezimalgrad', f.dez], ['Roh (lat, lon)', f.latlng]]
        .map(([t, w]) => `<div class="kd-zeile"><span>${t}</span><code>${escapeHtml(w)}</code>
          <button class="mini-knopf" data-kopie="${escapeHtml(w)}" title="Kopieren">⧉</button></div>`).join('')}
     </div>` + (planen ? `
     <label class="feld"><span class="feld-titel">Punkt auf neue Koordinate setzen</span>
       <input type="text" id="kd-neu" placeholder="MGRS, Dezimalgrad oder Grad/Minuten">
     </label>
     <p class="klein" id="kd-status">Erkannt werden z. B. <code>32U LB 56560 45282</code>,
       <code>50.9413, 6.9583</code> oder <code>N 50 56.478 O 006 57.498</code>.</p>`
     /* Der Satz nennt auch den Weg für den gebauten Punkt: der Baunachweis
        schickt mit einer Koordinate vom Blatt hierher, und der Trupp suchte
        an diesem Dialog ein Eingabefeld, das es im Baumodus nicht gibt. */
     : `<p class="klein">Den geplanten Punkt verschieben geht im Planungsmodus. Wurde
        anderswo gebaut: im Bau-Reiter unter „Punkte“ „Vom Baunachweis nachtragen“ und am
        Punkt „⌖ Koordinate“.</p>`);

  /* Die beiden Wege per Tipp stehen hier, am Punkt, und nicht als weitere
     Griffe in jeder Tabellenzeile: dort stehen schon Art, Zeigen und Löschen,
     und ein vierter Griff pro Zeile machte die Tabelle zum Suchbild. */
  if (ctx.planTipp && !document.body.classList.contains('baumodus')) {
    const tasten = el('div', 'tastenreihe kd-tipp');
    tasten.appendChild(knopf('✛ Auf der Karte neu setzen', () => {
      schliesseDialog(); ctx.planTipp(s.id, pt.id, 'verschieben');
    }, 'klein'));
    tasten.appendChild(knopf('⊕ Danach einen Punkt einfügen', () => {
      schliesseDialog(); ctx.planTipp(s.id, pt.id, 'einfuegen');
    }, 'klein'));
    box.prepend(tasten);
  }
  /* Dieselbe Einsicht wie beim Löschen eines Punktes: an einer Strecke, an der
     gebaut wird, ändert jede Verschiebung den Auftrag, den der Trupp in der
     Hand hat. Gefragt wird hier nicht – verschieben ist umkehrbar und kein
     Verlust –, aber gesagt. */
  if (bauBegonnen(s)) {
    box.prepend(el('p', 'bau-warnung',
      'An dieser Strecke wird schon gebaut. Nach einer Änderung braucht der Trupp einen neuen Link.'));
  }

  box.addEventListener('click', e => {
    const b = e.target.closest('[data-kopie]');
    if (!b) return;
    navigator.clipboard?.writeText(b.dataset.kopie)
      .then(() => hinweis('Koordinate kopiert'))
      .catch(() => hinweis('Kopieren nicht möglich', 'fehler'));
  });

  dialog({
    titel: `Punkt ${i + 1} – ${punktartById(pt.art).name}`,
    inhalt: box,
    fuss: !planen ? [{ text: 'Schließen', primaer: true }] : [
      { text: 'Schließen' },
      { text: 'Übernehmen', primaer: true, tun: () => {
          const wert = box.querySelector('#kd-neu').value.trim();
          if (!wert) return true;
          const k = parseKoordinate(wert);
          if (!k) {
            box.querySelector('#kd-status').innerHTML =
              '<b class="fehlertext">Diese Koordinate wurde nicht erkannt.</b>';
            return false;
          }
          store.aendern(() => { pt.lat = k.lat; pt.lng = k.lng; }, 'strecke');
          ctx.karte.setView([k.lat, k.lng], Math.max(ctx.karte.getZoom(), 15));
          hinweis(`Punkt gesetzt (${k.format})`);
        } }
    ]
  });
}

// ---------------------------------------------------------------- Einsatzabschnitte

/* Die Zuteilungsliste im selben Dialog trägt den Namen ein zweites Mal – in
   jedem Auswahlfeld. Wird oben umbenannt, muss sie nachziehen, ohne dass die
   Liste neu gebaut wird: das verlöre den Bildlauf mitten in der Eingabe. */
function benenneAuswahlNach(kennung, name) {
  document.querySelectorAll(`#dialog-inhalt .mini-select option[value="${kennung}"]`)
    .forEach(o => { o.textContent = name; });
}

/** Neuen Einsatzabschnitt bilden und gleich zur Bearbeitung öffnen –
 *  `uebergeordnet` legt ihn als Unterabschnitt darunter an. */
export function abschnittAnlegen(uebergeordnet = null) {
  let aid;
  store.aendern(p => {
    const ea = neuerEinsatzabschnitt(p, uebergeordnet);
    aid = ea.id;
    p.einsatzabschnitte.push(ea);
  }, 'strecke');
  einsatzabschnittDialog(aid);
}

/**
 * Ein Einsatzabschnitt an einem Ort: benennen, Strecken zuteilen, als
 * Teilplanung weitergeben und als Sammelauftrag drucken.
 * `aid = null` öffnet dieselbe Ansicht für die nicht zugeteilten Strecken;
 * dort gibt es nichts zu benennen, wohl aber zuzuteilen und auszugeben.
 */
export function einsatzabschnittDialog(aid) {
  const p = store.projekt;
  const ea = abschnittById(p, aid);
  if (aid && !ea) return;

  const box = el('div', 'ea-dialog');

  if (ea) {
    const g = el('div', 'feldgruppe');
    g.appendChild(feld('Bezeichnung', ea.name, v => {
      schreib(() => { ea.name = v; });
      /* Nur die Zeilen nachziehen: die Liste bei jedem Tastendruck neu zu bauen
         verlöre Bildlauf und Tastenfokus in den offenen Strecken darunter.
         Der Abschnitt steht in beiden Listen – Strecken und Zeichen –, beide
         stehen gleichzeitig im DOM. */
      document.querySelectorAll(`.ea-gruppe[data-aid="${ea.id}"] .ea-name`)
        .forEach(zeile => { zeile.lastChild.textContent = v; });
      benenneAuswahlNach(ea.id, v);
      document.getElementById('dialog-titel').textContent = v || 'Einsatzabschnitt';
    }, { platzhalter: 'z. B. Einsatzabschnitt Nord' }));
    g.appendChild(feld('Leitung / Verantwortlich', ea.leiter, v => schreib(() => { ea.leiter = v; }),
      { platzhalter: 'Name, Funktion – steht auf dem Sammelauftrag' }));
    g.appendChild(klammerFarbwahl(ea, 'Farbe des Abschnitts', 'aid'));
    g.appendChild(feld('Bemerkung', ea.bemerkung, v => schreib(() => { ea.bemerkung = v; }),
      { typ: 'textarea', zeilen: 2 }));
    box.appendChild(g);
    box.appendChild(gliederungsFeldgruppe(ea));
  } else {
    box.appendChild(el('p', 'klein',
      `Diese Strecken und Zeichen gehören zu keinem Einsatzabschnitt. Sie bleiben auf
       der Karte sichtbar; nicht zugeteilte Zeichen erscheinen zudem in jedem Abschnitt.`));
  }

  const pdf = knopf('▤ Sammel-Bauauftrag (PDF)', () => {
    schliesseDialog();
    oeffneSammeldruck(aid);
  }, 'primaer');
  const lage = knopf('▦ Lagekarte (PDF)', () => {
    schliesseDialog();
    oeffneLagekarte(aid);
  });
  const datei = knopf('Als Datei sichern (.json)', () => {
    sicherungMelden(io.abschnittExportieren(aid),
      'Einsatzabschnitt als eigene Planungsdatei gesichert');
  });
  /* Ausgeben lässt sich nur, was da ist – die Knöpfe folgen der Zuteilung,
     die im selben Dialog gerade geändert wird. */
  const ausgabeAuffrischen = () => {
    /* Gedruckt und gesichert wird der ganze Ast – die Knöpfe zählen ihn mit. */
    const strecken = streckenUnter(store.projekt, aid);
    const zeichen = zeichenUnter(store.projekt, aid);
    const flaechen = flaechenUnter(store.projekt, aid);
    pdf.disabled = !strecken.filter(s => s.punkte.length >= 2).length;
    // Ein Abschnitt darf auch aus Zeichen oder Flächen allein bestehen – etwa
    // als Lagebild eines Abschnitts, dessen Strecken erst noch geplant werden.
    // Die Lagekarte gibt genau das aus, der Sammelauftrag braucht Trassen.
    lage.disabled = datei.disabled = !strecken.length && !zeichen.length && !flaechen.length;
  };

  const zut = el('div', 'feldgruppe');
  zut.appendChild(el('h3', 'gruppen-titel', 'Strecken zuteilen'));
  const stand = el('p', 'klein ea-stand');
  zut.appendChild(zuteilungsliste('strecken', aid, stand, ausgabeAuffrischen));
  zut.appendChild(stand);
  box.appendChild(zut);

  if (p.zeichen.length) {
    const zz = el('div', 'feldgruppe');
    zz.appendChild(el('h3', 'gruppen-titel', 'Taktische Zeichen zuteilen'));
    const zstand = el('p', 'klein ea-stand');
    zz.appendChild(zuteilungsliste('zeichen', aid, zstand, ausgabeAuffrischen));
    zz.appendChild(zstand);
    box.appendChild(zz);
  }

  if ((p.flaechen || []).length) {
    const ff = el('div', 'feldgruppe');
    ff.appendChild(el('h3', 'gruppen-titel', 'Flächen zuteilen'));
    const fstand = el('p', 'klein ea-stand');
    ff.appendChild(zuteilungsliste('flaechen', aid, fstand, ausgabeAuffrischen));
    ff.appendChild(fstand);
    box.appendChild(ff);
  }

  const aus = el('div', 'feldgruppe');
  aus.appendChild(el('h3', 'gruppen-titel', 'Ausgabe'));
  const tasten = el('div', 'tastenreihe');
  ausgabeAuffrischen();
  tasten.append(pdf, lage, datei);
  aus.appendChild(tasten);
  aus.appendChild(el('p', 'klein',
    `Der Sammelauftrag fasst alle Strecken dieses Abschnitts${
       ea && unterabschnitte(p, ea.id).length ? ' samt seinen Unterabschnitten' : ''
     } in einem Dokument
     zusammen – Deckblatt mit Übersichtskarte, Streckenverzeichnis und je Strecke
     das gewohnte Kartenblatt. Die Lagekarte ist dagegen ein einzelnes Blatt,
     auf dem die Karte alles ist – bis A0 und in freiem Maß, zum Aushängen in
     der Führungsstelle. Die Datei enthält nur diesen Ausschnitt und lässt
     sich beim Empfänger über <b>Datei → Planung oder KML laden</b> öffnen.
     Alle drei führen die Zeichen dieses Abschnitts mit und dazu die nicht
     zugeteilten – die gehören zum gemeinsamen Lagebild.`));
  box.appendChild(aus);

  const fuss = [];
  if (ea) fuss.push({ text: 'Abschnitt auflösen', gefahr: true,
    tun: () => { abschnittAufloesen(ea); return false; } });
  fuss.push({ text: 'Schließen', primaer: true });

  dialog({
    titel: ea ? (ea.name || 'Einsatzabschnitt') : 'Strecken ohne Einsatzabschnitt',
    inhalt: box, breit: true, fuss
  });
}

/** Liste aller Strecken bzw. Zeichen mit ihrer Zuteilung – von hier aus wandern
 *  sie zwischen den Klammern, ohne dass jede einzeln geöffnet werden muss.
 *  `art`: 'strecken' und 'zeichen' teilen einem Einsatzabschnitt zu,
 *  'zeichengruppe' einer Zeichengruppe. */
function zuteilungsliste(art, ziel, stand, danach = () => {}) {
  const p = store.projekt;
  const flaechenliste = art === 'flaechen';
  const zeichenliste = art !== 'strecken' && !flaechenliste;
  const nachGruppe = art === 'zeichengruppe';
  const titel = zeichenliste ? zeichenTitel : flaechenliste ? flaechenTitel : nachName;
  const alle = alphabetisch(
    zeichenliste ? p.zeichen : flaechenliste ? (p.flaechen || []) : p.strecken, titel);
  const feldname = nachGruppe ? 'gruppe' : 'abschnitt';
  const klammern = nachGruppe
    ? alphabetisch(p.zeichengruppen || [], nachName).map(k => [k.id, k.name])
    : abschnittWerte(p).slice(1);
  const bezeichner = nachGruppe ? 'Zeichengruppe' : 'Einsatzabschnitt';
  const box = el('div', 'ea-zuteilung');

  const eigene = () => {
    if (nachGruppe) return zeichenInGruppe(store.projekt, ziel);
    if (flaechenliste) return flaechenIm(store.projekt, ziel);
    return zeichenliste ? zeichenIm(store.projekt, ziel) : streckenIm(store.projekt, ziel);
  };

  const standSchreiben = () => {
    const eigen = eigene();
    if (nachGruppe) {
      stand.innerHTML = eigen.length
        ? `<b>${eigen.length}</b> in dieser Gruppe. Das Auge der Gruppe blendet sie
           gemeinsam ein und aus.`
        : 'Noch kein Zeichen in dieser Gruppe.';
      return;
    }
    if (zeichenliste || flaechenliste) {
      const was = flaechenliste ? 'Flächen' : 'Zeichen';
      stand.innerHTML = eigen.length
        ? `<b>${eigen.length}</b> zugeteilt. Nicht zugeteilte ${was} erscheinen ohnehin
           in jedem Abschnitt.`
        : `Keine ${was} zugeteilt – die nicht zugeteilten gelten für jeden Abschnitt.`;
      return;
    }
    const ges = gesamtKennzahlen(eigen);
    stand.innerHTML = eigen.length
      ? `<b>${eigen.length}</b> ${eigen.length === 1 ? 'Strecke' : 'Strecken'} ·
         Trasse <b>${formatLaenge(ges.trasse)}</b> · Bedarf <b>${formatLaenge(ges.bedarf)}</b> ·
         <b>${ges.trommeln}</b> ${ges.trommeln === 1 ? 'Trommel' : 'Trommeln'}`
      : 'Noch keine Strecke zugeteilt.';
  };

  if (!alle.length) {
    box.appendChild(el('p', 'klein',
      zeichenliste ? 'Diese Planung enthält noch kein taktisches Zeichen.'
        : flaechenliste ? 'Diese Planung enthält noch keine Fläche.'
        : 'Diese Planung enthält noch keine Strecke.'));
    standSchreiben();
    return box;
  }

  for (const x of alle) {
    const bezeichnung = titel(x);
    const zeile = el('div', 'ez-zeile');
    zeile.innerHTML = zeichenliste
      ? `<span class="mini-symbol">${symbolSVG({ symbol: x.symbol, breite: 24 })}</span>
         <span class="ez-name">${escapeHtml(bezeichnung)}</span>`
      : flaechenliste
      ? `<span class="mini-flaeche">${flaechenVorschau(x.art, 24)}</span>
         <span class="ez-name">${escapeHtml(bezeichnung)}</span>
         <span class="ez-wert">${escapeHtml(flaechenWert(x))}</span>`
      : `<span class="farbpunkt" style="${farbStil(x.farbe)}"></span>
         <span class="ez-name">${escapeHtml(bezeichnung)}</span>
         <span class="ez-wert">${formatLaenge(kennzahlen(x).trasse)}</span>`;

    const wahl = document.createElement('select');
    wahl.className = 'mini-select';
    wahl.setAttribute('aria-label', `${bezeichner} für ${bezeichnung}`);
    for (const [wert, text] of [['', '— ohne —'], ...klammern]) {
      const o = document.createElement('option');
      o.value = wert; o.textContent = text; o.selected = (x[feldname] || '') === wert;
      wahl.appendChild(o);
    }
    wahl.onchange = () => {
      store.aendern(() => { x[feldname] = wahl.value || null; },
        zeichenliste ? 'zeichen' : flaechenliste ? 'flaeche' : 'strecke');
      zeile.classList.toggle('eigen', (x[feldname] || null) === (ziel || null));
      standSchreiben();
      danach();
    };
    zeile.classList.toggle('eigen', (x[feldname] || null) === (ziel || null));
    zeile.appendChild(wahl);
    box.appendChild(zeile);
  }
  standSchreiben();
  return box;
}

/** Farbwahl für eine Klammer – `merkmal` benennt das Datenattribut, an dem die
 *  offenen Listen ihren Farbpunkt tragen (`aid` Abschnitt, `gid` Gruppe).
 *  Die Strecken haben ihre eigene `farbwahl`: dort hängt an der Farbe auch die
 *  Linie auf der Karte, hier nur der Punkt in der Kopfzeile. */
function klammerFarbwahl(hat, titel, merkmal) {
  const wrap = el('div', 'feld');
  wrap.appendChild(el('span', 'feld-titel', titel));
  const reihe = el('div', 'farbreihe');
  FARBEN.forEach(f => {
    const b = el('button', 'farbe' + (hat.farbe === f ? ' aktiv' : ''));
    b.style.background = f;
    b.title = f;
    b.setAttribute('aria-label', 'Farbe ' + f);
    b.onclick = () => {
      schreib(() => { hat.farbe = f; });
      reihe.querySelectorAll('.farbe').forEach(x => x.classList.remove('aktiv'));
      b.classList.add('aktiv');
      // Ebenso in beiden Listen; der Punkt im Gruppenkopf, nicht die der Einträge.
      document.querySelectorAll(`.ea-gruppe[data-${merkmal}="${hat.id}"] .ea-kopf .farbpunkt`)
        .forEach(punkt => { farbStilSetzen(punkt, f); });
    };
    reihe.appendChild(b);
  });
  wrap.appendChild(reihe);
  return wrap;
}

/* Auflösen, nicht löschen: die Strecken bleiben, sie gehören danach dem
   Abschnitt darüber – auf der obersten Ebene heißt das: keinem mehr. Ebenso
   rücken die Unterabschnitte eine Ebene hinauf; ihr Inhalt bleibt ihnen.
   Deshalb reicht eine Rückfrage ohne Namenseingabe – rückgängig machen lässt
   es sich ohnehin. */
function abschnittAufloesen(ea) {
  const p = store.projekt;
  const oben = abschnittById(p, ea.uebergeordnet);
  const strecken = streckenIm(p, ea.id).length;
  const zeichen = zeichenIm(p, ea.id).length;
  const flaechen = flaechenIm(p, ea.id).length;
  const relais = relaisstellenIm(p, ea.id).length;
  const unter = unterabschnitte(p, ea.id).length;
  const anzahl = strecken + zeichen + flaechen + relais;
  const teile = [];
  if (strecken) teile.push(`${strecken} ${strecken === 1 ? 'Strecke' : 'Strecken'}`);
  if (zeichen) teile.push(`${zeichen} Zeichen`);
  if (flaechen) teile.push(`${flaechen} ${flaechen === 1 ? 'Fläche' : 'Flächen'}`);
  if (relais) teile.push(`${relais} ${relais === 1 ? 'Relaisstelle' : 'Relaisstellen'}`);
  const wohin = oben ? `zu <b>${escapeHtml(oben.name)}</b>` : 'als nicht zugeteilt';
  dialog({
    titel: 'Einsatzabschnitt auflösen',
    inhalt: `<p>Soll <b>${escapeHtml(ea.name)}</b> aufgelöst werden?</p>
      <p class="klein">${anzahl
        ? `${teile.join(', ')} ${anzahl === 1 ? 'bleibt' : 'bleiben'} erhalten und
           ${anzahl === 1 ? 'gehört' : 'gehören'} danach ${wohin}.`
        : 'Diesem Abschnitt ist nichts zugeteilt.'}
        ${unter ? `${unter} ${unter === 1 ? 'Unterabschnitt rückt' : 'Unterabschnitte rücken'}
           ${oben ? `unter <b>${escapeHtml(oben.name)}</b>` : 'auf die oberste Ebene'}.` : ''}
        ${RUECKGAENGIG_HTML}</p>`,
    fuss: [
      { text: 'Abbrechen', tun: () => { einsatzabschnittDialog(ea.id); return false; } },
      { text: 'Auflösen', gefahr: true, tun: () => {
          store.aendern(p => {
            const ziel = ea.uebergeordnet || null;
            const um = x => { if (x.abschnitt === ea.id) x.abschnitt = ziel; };
            p.strecken.forEach(um);
            p.zeichen.forEach(um);
            (p.flaechen || []).forEach(um);
            (p.relaisstellen || []).forEach(um);
            p.einsatzabschnitte.forEach(a => {
              if (a.uebergeordnet === ea.id) a.uebergeordnet = ziel;
            });
            p.einsatzabschnitte = p.einsatzabschnitte.filter(a => a.id !== ea.id);
          }, 'strecke');
          hinweis('Einsatzabschnitt aufgelöst');
        } }
    ]
  });
}

/**
 * Wo der Abschnitt in der Führungsorganisation steht: der Abschnitt darüber,
 * die Unterabschnitte darunter, und ein Knopf für einen neuen. Vier Ebenen
 * sind die Grenze – als Elternabschnitt steht nur zur Wahl, worunter der
 * ganze Ast noch Platz hat; der eigene Ast selbst nie, das wäre ein Kreis.
 */
function gliederungsFeldgruppe(ea) {
  const p = store.projekt;
  const g = el('div', 'feldgruppe');
  g.appendChild(el('h3', 'gruppen-titel', 'Gliederung'));

  const eigener = abschnittBaum(p, ea.id);
  const hoehe = astHoehe(p, ea.id);
  const waehlbar = abschnitteGeordnet(p).filter(a =>
    !eigener.has(a.id) && abschnittTiefe(p, a.id) + hoehe <= ABSCHNITT_EBENEN);
  g.appendChild(feld('Gehört zu', ea.uebergeordnet || '', v => {
    store.aendern(() => { ea.uebergeordnet = v || null; }, 'strecke');
    /* Der Dialog zeigt Ebene und Unterabschnitte – nach dem Umhängen stimmt
       beides nicht mehr, deshalb wird er neu aufgeschlagen. */
    einsatzabschnittDialog(ea.id);
  }, {
    typ: 'select',
    werte: [['', '— oberste Ebene —'],
      ...waehlbar.map(a => [a.id, '\u2003'.repeat(abschnittTiefe(p, a.id) - 1) + a.name])]
  }));

  const tiefe = abschnittTiefe(p, ea.id);
  const unter = alphabetisch(unterabschnitte(p, ea.id), nachName);
  const stand = el('p', 'klein');
  stand.innerHTML = `Ebene <b>${tiefe}</b> von ${ABSCHNITT_EBENEN}` + (unter.length
    ? ` · <b>${unter.length}</b> ${unter.length === 1 ? 'Unterabschnitt' : 'Unterabschnitte'}`
    : '');
  g.appendChild(stand);

  if (unter.length) {
    const liste = el('div', 'ea-unterliste');
    for (const u of unter) {
      const zeile = el('button', 'ea-unter',
        `<span class="farbpunkt" style="${farbStil(u.farbe)}"></span>
         <span class="ez-name">${escapeHtml(u.name)}</span>
         <span class="ez-wert">${streckenUnter(p, u.id).length} · ${
           formatLaenge(gesamtKennzahlen(streckenUnter(p, u.id)).trasse)}</span>`);
      zeile.type = 'button';
      zeile.title = 'Unterabschnitt öffnen';
      zeile.onclick = () => einsatzabschnittDialog(u.id);
      liste.appendChild(zeile);
    }
    g.appendChild(liste);
  }

  if (tiefe < ABSCHNITT_EBENEN) {
    g.appendChild(knopf('+ Unterabschnitt', () => abschnittAnlegen(ea.id), 'klein ea-neu'));
  } else {
    g.appendChild(el('p', 'klein',
      `Die vierte Ebene ist die unterste – tiefer lässt sich nicht gliedern.`));
  }
  return g;
}

// ---------------------------------------------------------------- Zeichengruppen

/** Neue Zeichengruppe bilden und gleich zur Bearbeitung öffnen */
export function zeichengruppeAnlegen() {
  let gid;
  store.aendern(p => {
    const gr = neueZeichengruppe(p);
    gid = gr.id;
    /* Ältere Stände kennen das Feld nicht; die Migration legt es an, ein per
       Rückgängig zurückgeholter Zwischenstand aber nicht zwingend. */
    p.zeichengruppen = p.zeichengruppen || [];
    p.zeichengruppen.push(gr);
  }, 'zeichen');
  zeichengruppeDialog(gid);
}

/**
 * Eine Zeichengruppe an einem Ort: benennen, einfärben, Zeichen zuteilen.
 * `gid = null` öffnet dieselbe Ansicht für die nicht gruppierten Zeichen –
 * dort gibt es nichts zu benennen, wohl aber zuzuteilen.
 *
 * Anders als der Einsatzabschnitt gibt die Gruppe nichts aus: sie ordnet das
 * Lagebild auf dem Schirm, sie ist keine Zuständigkeit, für die ein eigener
 * Bauauftrag oder eine Teildatei entstünde.
 */
export function zeichengruppeDialog(gid) {
  const p = store.projekt;
  const gr = zeichengruppeById(p, gid);
  if (gid && !gr) return;

  const box = el('div', 'ea-dialog');

  if (gr) {
    const g = el('div', 'feldgruppe');
    g.appendChild(feld('Bezeichnung', gr.name, v => {
      schreib(() => { gr.name = v; });
      // Nur die Zeile nachziehen – ein Neuaufbau verlöre Bildlauf und Fokus.
      document.querySelectorAll(`.ea-gruppe[data-gid="${gr.id}"] .ea-name`)
        .forEach(zeile => { zeile.lastChild.textContent = v; });
      benenneAuswahlNach(gr.id, v);
      document.getElementById('dialog-titel').textContent = v || 'Zeichengruppe';
    }, { platzhalter: 'z. B. Gefahrenstellen, Kräfte, Fernmeldemittel' }));
    g.appendChild(klammerFarbwahl(gr, 'Farbe der Gruppe', 'gid'));
    g.appendChild(feld('Bemerkung', gr.bemerkung, v => schreib(() => { gr.bemerkung = v; }),
      { typ: 'textarea', zeilen: 2 }));
    box.appendChild(g);
  } else {
    box.appendChild(el('p', 'klein',
      `Diese Zeichen gehören zu keiner Gruppe. Sie bleiben auf der Karte sichtbar –
       nur wer in einer Gruppe steht, lässt sich mit ihr gemeinsam ausblenden.`));
  }

  const zut = el('div', 'feldgruppe');
  zut.appendChild(el('h3', 'gruppen-titel', 'Zeichen zuteilen'));
  const stand = el('p', 'klein ea-stand');
  zut.appendChild(zuteilungsliste('zeichengruppe', gid, stand));
  zut.appendChild(stand);
  box.appendChild(zut);

  const fuss = [];
  if (gr) fuss.push({ text: 'Gruppe auflösen', gefahr: true,
    tun: () => { zeichengruppeAufloesen(gr); return false; } });
  fuss.push({ text: 'Schließen', primaer: true });

  dialog({
    titel: gr ? (gr.name || 'Zeichengruppe') : 'Zeichen ohne Gruppe',
    inhalt: box, breit: true, fuss
  });
}

/* Auflösen, nicht löschen: die Zeichen bleiben stehen und sind danach nur
   ungruppiert. Ein ausgeblendetes Zeichen käme dabei unbemerkt zurück – deshalb
   sagt die Rückfrage es an, wenn die Gruppe gerade ausgeblendet ist. */
function zeichengruppeAufloesen(gr) {
  const anzahl = zeichenInGruppe(store.projekt, gr.id).length;
  dialog({
    titel: 'Zeichengruppe auflösen',
    inhalt: `<p>Soll <b>${escapeHtml(gr.name)}</b> aufgelöst werden?</p>
      <p class="klein">${anzahl
        ? `${anzahl} ${anzahl === 1 ? 'Zeichen bleibt' : 'Zeichen bleiben'} erhalten und
           ${anzahl === 1 ? 'gilt' : 'gelten'} danach als ungruppiert.` +
          (gr.sichtbar === false
            ? ` Da die Gruppe ausgeblendet ist, ${anzahl === 1 ? 'erscheint es' : 'erscheinen sie'}
               danach wieder auf der Karte.`
            : '')
        : 'Dieser Gruppe ist kein Zeichen zugeteilt.'}
        ${RUECKGAENGIG_HTML}</p>`,
    fuss: [
      { text: 'Abbrechen', tun: () => { zeichengruppeDialog(gr.id); return false; } },
      { text: 'Auflösen', gefahr: true, tun: () => {
          store.aendern(p => {
            p.zeichen.forEach(z => { if (z.gruppe === gr.id) z.gruppe = null; });
            p.zeichengruppen = p.zeichengruppen.filter(g => g.id !== gr.id);
          }, 'zeichen');
          hinweis('Zeichengruppe aufgelöst');
        } }
    ]
  });
}

// ---------------------------------------------------------------- Taktische Zeichen

/* Zwei Gliederungen liegen quer zueinander: der Einsatzabschnitt sagt, wer
   zuständig ist, die Zeichengruppe, was im Lagebild zusammengehört. Ineinander
   geschachtelt wäre die Liste in der schmalen Seitenleiste nicht mehr zu lesen –
   sie zeigt deshalb eine von beiden. Wonach gegliedert wird, ist Ansichtssache
   und steht wie der Klappzustand außerhalb des Projekts. */
let zeichenGliederung = 'gruppen';

export function zeichneZeichenListe() {
  const p = store.projekt;
  const liste = document.getElementById('zeichen-liste');
  const wahlbox = document.getElementById('zeichen-gliederung');
  const abschnitte = obersteAbschnitte(p);
  const gruppen = alphabetisch(p.zeichengruppen || [], nachName);
  liste.innerHTML = '';

  /* Der Umschalter darf nicht auf eine Gliederung zeigen, die es nicht mehr
     gibt – die letzte Gruppe kann eben aufgelöst worden sein. */
  if (!gruppen.length) zeichenGliederung = 'abschnitte';
  else if (!abschnitte.length) zeichenGliederung = 'gruppen';

  wahlbox.innerHTML = '';
  wahlbox.hidden = !(gruppen.length && abschnitte.length);
  if (!wahlbox.hidden) wahlbox.appendChild(gliederungsWahl());

  if (!p.zeichen.length) {
    liste.appendChild(el('div', 'leer',
      `<p><b>Noch keine taktischen Zeichen gesetzt.</b></p>
       <p>„Taktisches Zeichen setzen“ wählen, Symbol aus der Auswahl nehmen und
       auf der Karte platzieren.</p>`));
    if (!abschnitte.length && !gruppen.length) return;
  }

  if (zeichenGliederung === 'gruppen' && gruppen.length) {
    for (const gr of gruppen) liste.appendChild(zeichengruppenGruppe(gr));
    if (zeichenInGruppe(p, null).length) liste.appendChild(zeichengruppenGruppe(null));
    return;
  }

  if (!abschnitte.length) {
    for (const z of alphabetisch(p.zeichen, zeichenTitel)) liste.appendChild(zeichenKarte(z));
    return;
  }

  for (const ea of abschnitte) liste.appendChild(abschnittGruppe(ea, 'zeichen'));
  if (zeichenIm(p, null).length) liste.appendChild(abschnittGruppe(null, 'zeichen'));
}

/** Umschalter zwischen den beiden Gliederungen der Zeichenliste */
function gliederungsWahl() {
  const reihe = el('div', 'gl-wahl');
  reihe.appendChild(el('span', 'gl-titel', 'Gliedern nach'));
  for (const [wert, text] of [['gruppen', 'Gruppen'], ['abschnitte', 'Einsatzabschnitten']]) {
    const b = el('button', 'gl-knopf' + (zeichenGliederung === wert ? ' aktiv' : ''), text);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(zeichenGliederung === wert));
    b.onclick = () => { zeichenGliederung = wert; zeichneZeichenListe(); };
    reihe.appendChild(b);
  }
  return reihe;
}

function zeichenKarte(z) {
  const gewaehlt = ctx.zl.auswahl === z.id;
  const basis = symbolById(z.symbol);
  /* Ein Zeichen kann auch dann von der Karte verschwunden sein, wenn sein
     eigenes Auge offen steht – dann hat es seine Gruppe oder sein Abschnitt
     ausgeblendet. Das muss die Zeile zeigen, sonst wird es auf der Karte
     vergeblich gesucht. „entzogen“ dämpft dafür wie „verborgen“, lässt aber
     das Auge in Ruhe: dieser Schalter steht ja weiter offen. */
  const zustand = z.sichtbar === false ? ' verborgen'
    : (zeichenSichtbar(store.projekt, z) ? '' : ' entzogen');
  const karte = el('article', 'eintrag' + (gewaehlt ? ' offen' : '') + zustand);

  const kopf = el('header', 'eintrag-kopf');
  kopf.innerHTML =
    `<span class="mini-symbol">${symbolSVG({ symbol: z.symbol, breite: 26 })}</span>
     <button type="button" class="eintrag-name" aria-expanded="${gewaehlt}">${escapeHtml(zeichenTitel(z))}</button>
     ${augenKnopf(z.sichtbar !== false)}`;
  kopf.onclick = () => ctx.zl.waehle(gewaehlt ? null : z.id);
  kopf.querySelector('[data-akt="sichtbar"]').onclick = e => {
    e.stopPropagation();
    store.aendern(() => { z.sichtbar = z.sichtbar === false; }, 'zeichen');
  };
  karte.appendChild(kopf);

  if (gewaehlt) karte.appendChild(zeichenFormular(z, basis));
  return karte;
}

function zeichenFormular(z, basis) {
  const koerper = el('div', 'eintrag-koerper');

  const symZeile = el('div', 'feld');
  symZeile.appendChild(el('span', 'feld-titel', 'Symbol'));
  const symKnopf = el('button', 'symbol-waehler');
  symKnopf.innerHTML = `${symbolSVG({ symbol: z.symbol, breite: 34 })}
    <span>${escapeHtml(basis.name)}</span><span class="pfeil">▾</span>`;
  symKnopf.onclick = () => symbolPalette(sym => {
    store.aendern(() => { z.symbol = sym; }, 'zeichen');
  });
  symZeile.appendChild(symKnopf);
  koerper.appendChild(symZeile);

  const g = el('div', 'feldgruppe');
  g.appendChild(feld('Beschriftung auf der Karte', z.label, v => {
    schreib(() => { z.label = v; });
    ctx.zl.zeichne();
  }, { platzhalter: basis.name }));

  /* Wie bei den Strecken: erst wenn Abschnitte gebildet sind, gibt es hier
     etwas zu wählen. Nicht zugeteilt heißt „gehört zu jedem Abschnitt“. */
  if ((store.projekt.einsatzabschnitte || []).length) {
    g.appendChild(feld('Einsatzabschnitt', z.abschnitt || '', v => {
      store.aendern(() => { z.abschnitt = v || null; }, 'zeichen');
    }, {
      typ: 'select',
      werte: abschnittWerte(store.projekt, '— keinem zugeteilt (gilt für alle) —')
    }));
  }

  /* Die Gruppe steht neben dem Abschnitt, nicht an seiner Stelle: das eine sagt,
     wer zuständig ist, das andere, was zusammen ein- und ausgeblendet wird. */
  if ((store.projekt.zeichengruppen || []).length) {
    g.appendChild(feld('Zeichengruppe', z.gruppe || '', v => {
      store.aendern(() => { z.gruppe = v || null; }, 'zeichen');
    }, {
      typ: 'select',
      werte: [['', '— ohne Gruppe —'],
        ...alphabetisch(store.projekt.zeichengruppen, nachName).map(gr => [gr.id, gr.name])]
    }));
  }

  const paar2 = el('div', 'feld-paar');
  paar2.append(
    feld('Drehung', z.drehung || 0, v => {
      schreib(() => { z.drehung = v; });
      ctx.zl.zeichne();
    }, { typ: 'number', min: 0, max: 359, step: 5, einheit: '°' }),
    feld('Größe', z.groesse || 1, v => {
      schreib(() => { z.groesse = v; });
      ctx.zl.zeichne();
    }, { typ: 'number', min: 0.5, max: 2.5, step: 0.1, einheit: '×' })
  );
  g.appendChild(paar2);
  g.appendChild(feld('Bemerkung', z.bemerkung, v => schreib(() => { z.bemerkung = v; }),
    { typ: 'textarea', zeilen: 2 }));
  koerper.appendChild(g);

  koerper.appendChild(el('p', 'klein mono koord-hinweis',
    `${toMGRS(z.lat, z.lng, 5)}<br>${toDDM(z.lat, z.lng)}`));

  const tasten = el('div', 'tastenreihe');
  tasten.append(
    knopf('Auf Karte zeigen', () => {
      ctx.karte.setView([z.lat, z.lng], Math.max(ctx.karte.getZoom(), 15));
      ctx.zurKarte?.();
    }),
    knopf('Duplizieren', () => {
      store.aendern(p => {
        const k = { ...z, id: id(), lat: z.lat + 0.0004, lng: z.lng + 0.0006 };
        p.zeichen.push(k);
      }, 'zeichen');
    }),
    knopf('Löschen', () => {
      store.aendern(p => { p.zeichen = p.zeichen.filter(x => x.id !== z.id); }, 'zeichen');
      ctx.zl.auswahl = null;
      hinweis(`Zeichen gelöscht – ${RUECKGAENGIG_TEXT}`);
    }, 'gefahr')
  );
  koerper.appendChild(tasten);
  return koerper;
}

/**
 * Symbolauswahl mit Suche und Kategorien.
 *
 * Die Sammlung bringt rund 900 Zeichen mit. Alle gleichzeitig als SVG in den
 * Dialog zu hängen macht das Öffnen spürbar zäh, deshalb zeigt die Auswahl
 * immer nur eine Kategorie — und schaltet erst bei einer Suche über den
 * gesamten Bestand.
 */
export function symbolPalette(beiWahl) {
  const box = el('div', 'palette');
  box.innerHTML = `<div class="palette-kopf">
      <input type="search" class="palette-suche" placeholder="Alle Zeichen durchsuchen …" aria-label="Zeichen suchen">
      <select class="palette-kat-wahl" aria-label="Kategorie"></select>
    </div>
    <div class="palette-gitter"></div>`;
  const gitter = box.querySelector('.palette-gitter');
  const suche = box.querySelector('.palette-suche');
  const katWahl = box.querySelector('.palette-kat-wahl');

  for (const kat of KATEGORIEN) {
    const opt = document.createElement('option');
    opt.value = kat.id;
    opt.textContent = kat.name;
    katWahl.appendChild(opt);
  }
  const start = KATEGORIEN.find(k => k.id === 'fernmeldewesen') || KATEGORIEN[0];
  katWahl.value = start.id;

  const abschnitt = (titel, treffer) => {
    gitter.appendChild(el('h4', 'palette-kat', escapeHtml(titel)));
    const reihe = el('div', 'palette-reihe');
    for (const s of treffer) {
      const b = el('button', 'palette-knopf');
      b.innerHTML = `${symbolSVG({ symbol: s.id, breite: 40 })}<span>${escapeHtml(s.name)}</span>`;
      b.title = s.name;
      b.onclick = () => { beiWahl(s.id); schliesseDialog(); };
      reihe.appendChild(b);
    }
    gitter.appendChild(reihe);
  };

  const bauen = () => {
    gitter.innerHTML = '';
    const f = suche.value.trim().toLowerCase();
    katWahl.disabled = !!f;

    if (!f) {
      const kat = KATEGORIEN.find(k => k.id === katWahl.value) || KATEGORIEN[0];
      abschnitt(kat.name, SYMBOLE.filter(s => s.kat === kat.id));
      return;
    }

    let gefunden = 0;
    for (const kat of KATEGORIEN) {
      const treffer = SYMBOLE.filter(s => s.kat === kat.id &&
        (s.name.toLowerCase().includes(f) || s.id.includes(f)));
      if (!treffer.length) continue;
      abschnitt(kat.name, treffer);
      gefunden += treffer.length;
    }
    if (!gefunden) gitter.appendChild(el('p', 'klein', 'Kein Zeichen gefunden.'));
  };

  suche.oninput = bauen;
  katWahl.onchange = bauen;
  bauen();

  /* Füllend, damit es bei EINEM Rollbereich bleibt: der Dialoginhalt rollte
     bisher selbst, und das Gitter darin noch einmal. Beim Fingerrollen sprang
     die Bewegung zwischen beiden hin und her, und dabei rollten Suchfeld und
     Kategorie weg – die Palette ist zum Durchsehen gedacht, und das Suchfeld
     war nach dem ersten Rollen nicht mehr da. */
  dialog({ titel: 'Taktisches Zeichen wählen', inhalt: box, breit: true, fuellend: true,
           fuss: [{ text: 'Abbrechen' }] });
}

// ---------------------------------------------------------------- Flächen

/* Eine Fläche sagt, wie viel Platz etwas braucht: der FüKomKW mit Ausschub,
   der Anhänger mit Mast und Deichsel, das Zelt, der ganze Aufbauplatz. Sie
   ist kein taktisches Zeichen – das sagt, *was* dort steht, die Fläche, wie
   groß es ist – und wird deshalb maßstäblich gezeichnet. Zugeteilt wird sie
   wie ein Zeichen dem Einsatzabschnitt; Zeichengruppen kennt sie nicht. */

export function zeichneFlaechenListe() {
  const p = store.projekt;
  const liste = document.getElementById('flaechen-liste');
  const summe = document.getElementById('flaechen-summe');
  if (!liste) return;
  liste.innerHTML = '';
  const flaechen = p.flaechen || [];
  const abschnitte = obersteAbschnitte(p);

  /* Anschlüsse stehen in derselben Liste, zählen aber nicht als Grundfläche –
     ihr Platzhaltermaß von einem Meter verfälschte sonst die Summe. */
  const grundrisse = flaechen.filter(f => !flaechenartById(f.art).punkt);
  const anschluesse = flaechen.length - grundrisse.length;
  const qm = grundrisse.reduce((n, f) => n + f.breite * f.laenge, 0);
  summe.innerHTML = (grundrisse.length
    ? `<span><b>${grundrisse.length}</b> ${grundrisse.length === 1 ? 'Fläche' : 'Flächen'}</span>
       <span>zusammen <b>${Math.round(qm).toLocaleString('de-DE')} m²</b></span>`
    : '') + (anschluesse
    ? `<span><b>${anschluesse}</b> ${anschluesse === 1 ? 'Anschluss' : 'Anschlüsse'}</span>`
    : '');

  if (!flaechen.length) {
    liste.appendChild(el('div', 'leer',
      `<p><b>Noch keine Fläche eingezeichnet.</b></p>
       <p>„Fläche einzeichnen“ wählen – FüKomKW, Anhänger FüLa, Zelt SG 300, den
       Aufbauplatz der Führungsstelle, Container, Toilettenkabinen, einen
       Bauzaun oder eine freie Fläche mit eigenen Maßen – und auf der Karte die
       Mitte anklicken. Unter derselben Schaltfläche stehen die Anschlüsse:
       wo Strom und Wasser abgeholt und Abwasser eingeleitet wird, mit
       Kapazität. Die Fläche steht dann maßstäblich
       da; am Griff über der Fläche lässt sie sich drehen, am Eintrag die Maße
       anpassen.</p>
       <p class="klein">Die Maße stammen aus dem Erkundungsblatt „Aufbauplatz
       THW-FüSt“: jeweils aufgebaut, mit Ausschub, Mast und Deichsel.</p>`));
    if (!abschnitte.length) return;
  }

  if (!abschnitte.length) {
    for (const f of alphabetisch(flaechen, flaechenTitel)) liste.appendChild(flaecheKarte(f));
    return;
  }
  for (const ea of abschnitte) liste.appendChild(abschnittGruppe(ea, 'flaechen'));
  if (flaechenIm(p, null).length) liste.appendChild(abschnittGruppe(null, 'flaechen'));
}

function flaecheKarte(f) {
  const gewaehlt = ctx.fl.auswahl === f.id;
  const zustand = f.sichtbar === false ? ' verborgen'
    : (flaecheSichtbar(store.projekt, f) ? '' : ' entzogen');
  const karte = el('article', 'eintrag' + (gewaehlt ? ' offen' : '') + zustand);

  const kopf = el('header', 'eintrag-kopf');
  kopf.innerHTML =
    `<span class="mini-flaeche">${flaechenVorschau(f.art, 26)}</span>
     <button type="button" class="eintrag-name" aria-expanded="${gewaehlt}">${escapeHtml(flaechenTitel(f))}</button>
     <span class="eintrag-wert">${escapeHtml(flaechenWert(f))}</span>
     ${augenKnopf(f.sichtbar !== false)}`;
  kopf.onclick = () => ctx.fl.waehle(gewaehlt ? null : f.id);
  kopf.querySelector('[data-akt="sichtbar"]').onclick = e => {
    e.stopPropagation();
    store.aendern(() => { f.sichtbar = f.sichtbar === false; }, 'flaeche');
  };
  karte.appendChild(kopf);

  if (gewaehlt) karte.appendChild(flaecheFormular(f));
  return karte;
}

function flaecheFormular(f) {
  const art = flaechenartById(f.art);
  if (art.punkt) return anschlussFormular(f, art);
  const koerper = el('div', 'eintrag-koerper');
  const g = el('div', 'feldgruppe');

  g.appendChild(feld('Beschriftung auf der Karte', f.name, v => {
    schreib(() => { f.name = v; });
    ctx.fl.zeichne();
  }, { platzhalter: art.kurz }));

  /* Der Wechsel der Vorlage setzt die Maße auf ihre Werte – wer vom Zelt zum
     Anhänger wechselt, will den Anhänger und nicht ein Zelt mit anderem Bild. */
  g.appendChild(feld('Vorlage', f.art, v => {
    const neu = flaechenartById(v);
    store.aendern(() => { f.art = neu.id; f.breite = neu.breite; f.laenge = neu.laenge; }, 'flaeche');
  }, { typ: 'select', werte: FLAECHENARTEN.filter(a => !a.punkt).map(a => [a.id, a.name]) }));

  const masse = el('div', 'feld-paar');
  masse.append(
    feld('Breite', f.breite, v => {
      if (!(v > 0)) return;
      schreib(() => { f.breite = v; });
      ctx.fl.zeichne();
    }, { typ: 'number', min: 0.5, max: 500, step: 0.1, einheit: 'm' }),
    feld('Länge', f.laenge, v => {
      if (!(v > 0)) return;
      schreib(() => { f.laenge = v; });
      ctx.fl.zeichne();
    }, { typ: 'number', min: 0.5, max: 500, step: 0.1, einheit: 'm' })
  );
  g.appendChild(masse);

  g.appendChild(feld('Drehung', Math.round(f.drehung || 0), v => {
    schreib(() => { f.drehung = ((Number(v) || 0) % 360 + 360) % 360; });
    ctx.fl.zeichne();
  }, { typ: 'number', min: 0, max: 359, step: 5, einheit: '°' }));

  const farbe = el('div', 'feld');
  farbe.appendChild(el('span', 'feld-titel', 'Farbe auf der Karte'));
  const reihe = el('div', 'farbreihe');
  for (const c of ['#003399', ...FARBEN]) {
    const b = el('button', 'farbe' + (c === f.farbe ? ' aktiv' : ''));
    b.style.setProperty('--farbe', c);
    b.style.background = c;
    b.title = c;
    b.onclick = () => store.aendern(() => { f.farbe = c; }, 'flaeche');
    reihe.appendChild(b);
  }
  farbe.appendChild(reihe);
  g.appendChild(farbe);

  if ((store.projekt.einsatzabschnitte || []).length) {
    g.appendChild(feld('Einsatzabschnitt', f.abschnitt || '', v => {
      store.aendern(() => { f.abschnitt = v || null; }, 'flaeche');
    }, {
      typ: 'select',
      werte: abschnittWerte(store.projekt, '— keinem zugeteilt (gilt für alle) —')
    }));
  }

  g.appendChild(feld('Bemerkung', f.bemerkung, v => schreib(() => { f.bemerkung = v; }),
    { typ: 'textarea', zeilen: 2 }));
  koerper.appendChild(g);

  const qm = Math.round(f.breite * f.laenge * 10) / 10;
  koerper.appendChild(el('p', 'klein',
    `${escapeHtml(art.name)} · ${qm.toLocaleString('de-DE')} m²` +
    (f.verbund ? ' · Teil einer Aufstellung: wird mit den anderen Teilen verschoben und gedreht.' : '')));
  koerper.appendChild(el('p', 'klein mono koord-hinweis',
    `${toMGRS(f.lat, f.lng, 5)}<br>${toDDM(f.lat, f.lng)}`));

  const tasten = el('div', 'tastenreihe');
  tasten.append(
    knopf('Auf Karte zeigen', () => {
      ctx.karte.setView([f.lat, f.lng], Math.max(ctx.karte.getZoom(), 18));
      ctx.zurKarte?.();
    }),
    knopf('Duplizieren', () => {
      store.aendern(p => {
        /* Die Kopie steht neben dem Original und gehört zu keinem Verbund –
           sonst zöge sie beim nächsten Griff die Aufstellung mit. */
        const k = { ...f, id: id(), verbund: null, lat: f.lat, lng: f.lng + 0.00006 * f.breite };
        p.flaechen.push(k);
        ctx.fl.auswahl = k.id;
      }, 'flaeche');
    })
  );
  if (f.verbund) {
    tasten.append(knopf('Aus der Aufstellung lösen', () => {
      store.aendern(() => { f.verbund = null; }, 'flaeche');
      hinweis('Die Fläche steht jetzt für sich.');
    }));
  }
  tasten.append(knopf('Löschen', () => {
    store.aendern(p => { p.flaechen = p.flaechen.filter(x => x.id !== f.id); }, 'flaeche');
    ctx.fl.auswahl = null;
    hinweis(`Fläche gelöscht – ${RUECKGAENGIG_TEXT}`);
  }, 'gefahr'));
  koerper.appendChild(tasten);
  return koerper;
}

/* Der Anschluss hat statt Maß und Drehung die Angaben, nach denen am Ort
   gefragt wird: welche Kupplung oder Steckdose, und was dort abgeholt oder
   eingeleitet werden darf. Die Kapazität ist freier Text – „22 kW“,
   „400 l/min bei 4 bar“, „nur Grauwasser“ –, weil sie vom Versorger kommt und
   selten in eine einzige Einheit passt. */
function anschlussFormular(f, art) {
  const koerper = el('div', 'eintrag-koerper');
  const g = el('div', 'feldgruppe');

  g.appendChild(feld('Beschriftung auf der Karte', f.name, v => {
    schreib(() => { f.name = v; });
    ctx.fl.zeichne();
  }, { platzhalter: art.kurz }));

  g.appendChild(feld('Art', f.art, v => {
    const neu = flaechenartById(v);
    store.aendern(() => { f.art = neu.id; f.farbe = neu.farbe; f.anschluss = ''; }, 'flaeche');
  }, { typ: 'select', werte: FLAECHENARTEN.filter(a => a.punkt).map(a => [a.id, a.name]) }));

  /* Ein Wert, der nicht in der Liste steht – aus einer Datei, die eine andere
     Fassung geschrieben hat –, bleibt wählbar statt still zu verschwinden. */
  const werte = [['', '— nicht angegeben —'], ...art.anschluesse.map(a => [a, a])];
  if (f.anschluss && !art.anschluesse.includes(f.anschluss)) werte.push([f.anschluss, f.anschluss]);
  g.appendChild(feld('Anschluss', f.anschluss || '', v => {
    store.aendern(() => { f.anschluss = v; }, 'flaeche');
  }, { typ: 'select', werte }));

  g.appendChild(feld('Kapazität', f.kapazitaet, v => {
    schreib(() => { f.kapazitaet = v; });
    ctx.fl.zeichne();
  }, { platzhalter: art.kapazitaetBeispiel }));

  if ((store.projekt.einsatzabschnitte || []).length) {
    g.appendChild(feld('Einsatzabschnitt', f.abschnitt || '', v => {
      store.aendern(() => { f.abschnitt = v || null; }, 'flaeche');
    }, {
      typ: 'select',
      werte: abschnittWerte(store.projekt, '— keinem zugeteilt (gilt für alle) —')
    }));
  }

  g.appendChild(feld('Bemerkung', f.bemerkung, v => schreib(() => { f.bemerkung = v; }),
    { typ: 'textarea', zeilen: 2 }));
  koerper.appendChild(g);

  koerper.appendChild(el('p', 'klein mono koord-hinweis',
    `${toMGRS(f.lat, f.lng, 5)}<br>${toDDM(f.lat, f.lng)}`));

  const tasten = el('div', 'tastenreihe');
  tasten.append(
    knopf('Auf Karte zeigen', () => {
      ctx.karte.setView([f.lat, f.lng], Math.max(ctx.karte.getZoom(), 18));
      ctx.zurKarte?.();
    }),
    knopf('Löschen', () => {
      store.aendern(p => { p.flaechen = p.flaechen.filter(x => x.id !== f.id); }, 'flaeche');
      ctx.fl.auswahl = null;
      hinweis(`Anschluss gelöscht – ${RUECKGAENGIG_TEXT}`);
    }, 'gefahr')
  );
  koerper.appendChild(tasten);
  return koerper;
}

/**
 * Auswahl der Vorlage: erst die beiden Aufstellungen des Erkundungsblatts,
 * dann die einzelnen Flächen. `beiWahl` bekommt die gewählte Vorlage –
 * eine Art (`{id, …}`) oder eine Aufstellung (`{teile, …}`).
 */
export function flaechenPalette(beiWahl) {
  const box = el('div', 'fl-palette');
  const gruppe = (titel, eintraege) => {
    const teil = el('div');
    teil.appendChild(el('h4', '', escapeHtml(titel)));
    const reihe = el('div', 'fl-reihe');
    for (const e of eintraege) {
      const b = el('button', 'fl-knopf');
      b.type = 'button';
      b.innerHTML = `${e.bild}<span><b>${escapeHtml(e.name)}</b><small>${escapeHtml(e.masse)}</small></span>`;
      b.onclick = () => { beiWahl(e.vorlage); schliesseDialog(); };
      reihe.appendChild(b);
    }
    teil.appendChild(reihe);
    box.appendChild(teil);
  };

  gruppe('Führungsstelle nach Erkundungsblatt', AUFSTELLUNGEN.map(a => ({
    name: a.name, masse: a.masse, vorlage: a,
    bild: `<span class="fl-bild fl-reihe-bild">${a.teile.map(t => flaechenVorschau(t.art, 40)).join('')}</span>`
  })));
  const einzeln = a => ({
    name: a.name, masse: a.punkt ? 'Punkt mit Kapazität' : flaechenWert({ ...a, art: a.id }), vorlage: a,
    bild: `<span class="fl-bild">${flaechenVorschau(a.id, 44)}</span>`
  });
  gruppe('Einzelne Flächen', FLAECHENARTEN.filter(a => !a.gruppe).map(einzeln));
  gruppe('Container, Toiletten und Bauzaun', FLAECHENARTEN.filter(a => a.gruppe === 'lager').map(einzeln));
  gruppe('Anschlüsse für Strom, Wasser und Abwasser',
    FLAECHENARTEN.filter(a => a.gruppe === 'anschluss').map(einzeln));
  box.appendChild(el('p', 'klein',
    `Die Fläche steht nach dem Klick auf die Karte maßstäblich dort; am Griff
     über der Fläche lässt sie sich drehen, im Eintrag die Maße ändern. Eine
     Aufstellung setzt ihre Teile Kante an Kante und hält sie beim Verschieben
     und Drehen zusammen. Ein Anschluss steht als Symbol in fester Größe; Anschluss
     und Kapazität kommen in seinen Eintrag.`));

  dialog({ titel: 'Fläche einzeichnen', inhalt: box, breit: true, fuss: [{ text: 'Abbrechen' }] });
}

// ---------------------------------------------------------------- Relaisstellen

/* Eine Relaisstelle beantwortet eine andere Frage als die Richtfunkstrecke.
   Dort steht fest, wohin es gehen soll, und gefragt ist, ob die eine Strecke
   trägt. Hier steht fest, wo der Mast steht, und gefragt ist, wohin man von
   dort überhaupt kommt – die Antwort ist eine Fläche und keine Linie.

   Das prägt das Formular: die Stellschrauben stehen oben (Band, Masthöhe,
   Gegenstelle, Umkreis), darunter, was sich daraus rechnet, und ganz unten die
   Fläche. Wer an der Masthöhe dreht, sieht die Strahlerlänge und den
   Funkhorizont sofort mitgehen; die Fläche kostet dagegen einen Kachelabruf und
   wird deshalb auf Knopfdruck geholt – aber nicht gespeichert (siehe den
   Zwischenspeicher in relais.js). */

/* Antwort der Rückwärtsrechnung je Relaisstelle: welchen Ort jemand angeklickt
   hat und was dabei herauskam. Flüchtig wie der Befund selbst – sie gilt für
   eine Masthöhe, und die kann im nächsten Griff eine andere sein. */
const masthoehen = new Map();

/* Die Geländehöhe führt sich selbst nach, wie beim Richtfunk auch: sie ist eine
   Angabe, die der Nutzer nicht abtippen soll, aber im Auftrag festgeschrieben
   stehen muss. Angestoßen wird sie beim Aufbau des Formulars und nur, solange
   sie fehlt – die Sperre verhindert, dass der Neuaufbau, den das Schreiben
   auslöst, den Abruf gleich noch einmal anwirft. */
const hoehenLaeuft = new Set();

function grundhoehePlanen(r) {
  if (r.grundhoehe !== null && r.grundhoehe !== undefined) return;
  if (hoehenLaeuft.has(r.id)) return;
  hoehenLaeuft.add(r.id);
  hoeheAn(r.lat, r.lng)
    .then(h => {
      if (h === null || !isFinite(h)) return;
      /* Ohne Undo-Punkt: der Nutzer hat diese Zahl nicht eingegeben, und ein
         Rückgängig, das nur eine nachgeschlagene Höhe zurücknimmt, ginge ins
         Leere. */
      store.aendern(() => { r.grundhoehe = Math.round(h); }, 'relais', { undo: false });
      zeichneRelaisListe();
    })
    .catch(() => { /* ohne Höhe bleibt das Feld leer und ist von Hand zu füllen */ })
    .finally(() => hoehenLaeuft.delete(r.id));
}

export function zeichneRelaisListe() {
  const p = store.projekt;
  const liste = document.getElementById('relais-liste');
  const summe = document.getElementById('relais-summe');
  if (!liste) return;
  liste.innerHTML = '';
  const stellen = p.relaisstellen || [];
  const abschnitte = obersteAbschnitte(p);

  /* Vor allem anderen: die liegenden Flächen an den Stand angleichen. Wer die
     Masthöhe ändert, ändert den Befund – und die Fläche zur alten Höhe darf
     nicht liegen bleiben, während das Formular schon die neue zeigt. Erst
     danach steht fest, was die Kopfzeile und die Knöpfe zu melden haben. */
  if (ctx.rl) ctx.rl.flaechenNachfuehren();

  /* Die Kopfzeile trägt die Überdeckung, sobald sie liegt: sie ist die Aussage
     über die Planung als Ganzes und gehört deshalb über die Liste und nicht in
     einen einzelnen Eintrag. */
  const roh = ctx.rl && ctx.rl.ueberdeckungAn ? ctx.rl.ueberdeckungBefund() : null;
  const gesamt = roh === 'zu_weit' ? null : roh;
  summe.innerHTML = !stellen.length ? ''
    : gesamt
      ? `<span><b>${stellen.length}</b> ${stellen.length === 1 ? 'Relaisstelle' : 'Relaisstellen'}</span>
         <span>frei <b>${escapeHtml(flaecheText(gesamt.flaecheFrei))}</b></span>
         <span>Rand <b>${escapeHtml(flaecheText(gesamt.flaecheRand))}</b></span>`
      : `<span><b>${stellen.length}</b> ${stellen.length === 1 ? 'Relaisstelle' : 'Relaisstellen'}</span>`;

  if (roh === 'zu_weit') {
    liste.appendChild(el('p', 'rl-befund rl-warnung',
      'Die Relaisstellen liegen zu weit auseinander für eine gemeinsame Fläche. ' +
      'Sie überdecken einander dann ohnehin nicht – die Flächen sind einzeln zu ' +
      'betrachten.'));
  } else if (gesamt) {
    liste.appendChild(el('p', 'rl-befund', escapeHtml(ausbreitungText(gesamt))));
    liste.appendChild(zonenErklaerung());
  }

  if (!stellen.length) {
    liste.appendChild(el('div', 'leer',
      `<p><b>Noch keine Relaisstelle gesetzt.</b></p>
       <p>„Relaisstelle setzen“ wählen und den Standort auf der Karte anklicken.
       Band, Antennenhöhe über Grund und die Höhe der Gegenstelle stehen dann im
       Eintrag; auf Knopfdruck wird die Fläche gerechnet, die von dort über das
       Gelände erreicht wird.</p>
       <p class="klein">Gerechnet wird Sichtlinie mit Erdkrümmung und dazu die
       Beugung an der Geländekante. Bewuchs und Bebauung stehen in den Höhendaten
       nicht – die Fläche ist die günstigste Annahme und kein Empfangsnachweis.</p>`));
    if (!abschnitte.length) return;
  }

  if (!abschnitte.length) {
    for (const r of alphabetisch(stellen, relaisTitel)) liste.appendChild(relaisKarte(r));
    return;
  }
  for (const ea of abschnitte) liste.appendChild(abschnittGruppe(ea, 'relais'));
  if (relaisstellenIm(p, null).length) liste.appendChild(abschnittGruppe(null, 'relais'));
}

/** Die drei Zonen in Worten – neben jeder Fläche, nie in einer Hilfe. */
function zonenErklaerung() {
  const box = el('div', 'rl-zonen');
  const klasse = { 3: 'z-frei', 2: 'z-rand', 1: 'z-schatten' };
  for (const z of ZONEN_ERKLAERUNG) {
    box.appendChild(el('p', 'rl-zone ' + klasse[z.zone],
      `<span></span><span><b>${escapeHtml(z.name)}</b> <i>${escapeHtml(z.text)}</i></span>`));
  }
  return box;
}

function relaisKarte(r) {
  const gewaehlt = ctx.rl.auswahl === r.id;
  const zustand = r.sichtbar === false ? ' verborgen'
    : (relaisstelleSichtbar(store.projekt, r) ? '' : ' entzogen');
  const karte = el('article', 'eintrag' + (gewaehlt ? ' offen' : '') + zustand);

  const kopf = el('header', 'eintrag-kopf');
  kopf.innerHTML =
    `<span class="farbpunkt" style="${farbStil(r.farbe || '#6a1b9a')}"></span>
     <button type="button" class="eintrag-name" aria-expanded="${gewaehlt}">${escapeHtml(relaisTitel(r))}</button>
     <span class="eintrag-wert">${escapeHtml(relaisKurz(r))}</span>
     ${augenKnopf(r.sichtbar !== false)}`;
  kopf.onclick = () => ctx.rl.waehle(gewaehlt ? null : r.id);
  kopf.querySelector('[data-akt="sichtbar"]').onclick = e => {
    e.stopPropagation();
    store.aendern(() => { r.sichtbar = r.sichtbar === false; }, 'relais');
    ctx.rl.flaechenZeichnen();
  };
  karte.appendChild(kopf);

  if (gewaehlt) karte.appendChild(relaisFormular(r));
  return karte;
}

function relaisFormular(r) {
  grundhoehePlanen(r);
  const koerper = el('div', 'eintrag-koerper');
  const band = bosBandById(r.band);
  const aktualisieren = () => zeichneRelaisListe();

  const g = el('div', 'feldgruppe');
  /* Das Neuzeichnen der Marke gehört in den Nachlauf von `schreib` und nicht
     daneben: die Eingabe wird gesammelt und erst nach 100 ms geschrieben: eine
     Marke, die sofort neu gezeichnet wird, trägt noch den vorigen Wert und
     hinkt der Eingabe um einen Anschlag hinterher. */
  g.appendChild(feld('Bezeichnung', r.name, v => {
    schreib(() => { r.name = v; }, () => ctx.rl.zeichne());
  }, { platzhalter: 'z. B. Relais Kuppe Nord' }));

  const funk = el('div', 'feld-paar');
  funk.append(
    /* Der Bandwechsel zieht den Umkreis NICHT mit: er ist beim Anlegen eine
       Vorgabe des Bandes, danach eine Entscheidung des Planers, und eine
       Entscheidung soll ein Wechsel des Bandes nicht überschreiben. */
    feld('Frequenzband', r.band, v => {
      store.aendern(() => { r.band = bosBandById(v).id; }, 'relais');
      ctx.rl.zeichne();
    }, { typ: 'select', werte: BOS_BAENDER.map(b => [b.id, b.name]) }),
    feld('Kanal', r.kanal, v => schreib(() => { r.kanal = v; }),
      { platzhalter: 'lt. Frequenzzuteilung' })
  );
  g.appendChild(funk);

  const masse = el('div', 'feld-paar');
  masse.append(
    feld('Antennenhöhe über Grund', r.antennenhoehe, v => {
      if (!(v > 0)) return;
      schreib(() => { r.antennenhoehe = v; }, () => { ctx.rl.zeichne(); aktualisieren(); });
    }, { typ: 'number', min: 1, max: 100, step: 0.5, einheit: 'm' }),
    feld('Mast / Träger', r.mast, v => schreib(() => { r.mast = v; }),
      { platzhalter: 'z. B. Teleskopmast 10 m' })
  );
  g.appendChild(masse);

  const umgebung = el('div', 'feld-paar');
  umgebung.append(
    /* Die Gegenstelle steht als eigene Wahl da und nicht als stille Annahme:
       eine Fläche für die Fahrzeugantenne gilt für das Handfunkgerät am Mann
       nicht mehr, und der Unterschied ist erheblich. */
    feld('Gegenstelle', r.gegenstelle, v => {
      store.aendern(() => { r.gegenstelle = gegenstelleById(v).id; }, 'relais');
      ctx.rl.zeichne();
    }, { typ: 'select', werte: GEGENSTELLEN.map(x => [x.id, x.name]) }),
    feld('Umkreis der Rechnung', Math.round(r.umkreis / 1000), v => {
      if (!(v > 0)) return;
      schreib(() => {
        r.umkreis = Math.min(UMKREIS_MAX, Math.max(UMKREIS_MIN, Math.round(v) * 1000));
      }, aktualisieren);
    }, { typ: 'number', min: 1, max: UMKREIS_MAX / 1000, step: 1, einheit: 'km' })
  );
  g.appendChild(umgebung);

  /* Der Schalter steht bei den Stellschrauben und nicht bei den Anzeigen: er
     ändert die Rechnung und nicht die Darstellung. Beide Stellungen sind
     brauchbar – die Fläche ohne Bewuchs sagt, was das Gelände allein hergibt,
     und der Unterschied zwischen beiden sagt, was der Wald kostet. */
  g.appendChild(feld('Bewuchs und Bebauung', r.mitBewuchs === false ? 'nein' : 'ja', v => {
    store.aendern(() => { r.mitBewuchs = v === 'ja'; }, 'relais');
  }, {
    typ: 'select',
    werte: [['ja', 'verdecken mit (Oberflächenmodell)'], ['nein', 'nur nacktes Gelände']]
  }));

  g.appendChild(feld('Geländehöhe am Standort', r.grundhoehe ?? '', v => {
    schreib(() => { r.grundhoehe = v === '' ? null : Number(v); }, aktualisieren);
  }, {
    typ: 'number', step: 1, einheit: 'm NN',
    platzhalter: hoehenLaeuft.has(r.id) ? 'wird geholt …' : 'aus dem Geländemodell'
  }));

  if ((store.projekt.einsatzabschnitte || []).length) {
    g.appendChild(feld('Einsatzabschnitt', r.abschnitt || '', v => {
      store.aendern(() => { r.abschnitt = v || null; }, 'relais');
    }, {
      typ: 'select',
      werte: abschnittWerte(store.projekt, '— keinem zugeteilt (gilt für alle) —')
    }));
  }

  g.appendChild(feld('Trupp / Betreiber', r.trupp, v => schreib(() => { r.trupp = v; })));

  /* Dieselbe Bedienform wie beim taktischen Zeichen: ein Knopf mit Vorschau und
     Namen, nicht ein schreibgeschütztes Textfeld. Das Zeichen wird gewählt und
     nicht getippt – und der Name ist lang genug, dass er in der Schmalansicht
     in einem halbbreiten Feld abgeschnitten würde. */
  const symZeile = el('div', 'feld');
  symZeile.appendChild(el('span', 'feld-titel', 'Taktisches Zeichen'));
  const symKnopf = el('button', 'symbol-waehler');
  symKnopf.type = 'button';
  symKnopf.innerHTML = `${symbolSVG({ symbol: r.symbol, breite: 34 })}
    <span>${escapeHtml(symbolById(r.symbol).name)}</span><span class="pfeil">▾</span>`;
  symKnopf.onclick = () => symbolPalette(sym => {
    store.aendern(() => { r.symbol = sym; }, 'relais');
    ctx.rl.zeichne();
  });
  symZeile.appendChild(symKnopf);
  g.appendChild(symZeile);

  g.appendChild(feld('Bemerkung', r.bemerkung, v => schreib(() => { r.bemerkung = v; }),
    { typ: 'textarea', zeilen: 2 }));
  koerper.appendChild(g);

  // -- Was sich aus den Angaben rechnet, ohne eine einzige Höhenkachel
  koerper.appendChild(werteHTML(r, band));
  koerper.appendChild(el('p', 'klein', escapeHtml(GEGENGEWICHT_HINWEIS)));
  for (const h of band.hinweise) koerper.appendChild(el('p', 'klein', escapeHtml(h)));

  koerper.appendChild(el('p', 'klein mono koord-hinweis',
    `${toMGRS(r.lat, r.lng, 5)}<br>${toDDM(r.lat, r.lng)}`));

  // -- Die Fläche und die Rückwärtsrechnung
  const tasten = el('div', 'tastenreihe');
  const liegt = ctx.rl.zeigtFlaeche(r.id);
  tasten.append(
    knopf(liegt ? 'Ausbreitung ausblenden' : 'Ausbreitung zeigen', ev => {
      const taste = ev && ev.currentTarget;
      if (taste && !liegt) { taste.disabled = true; taste.textContent = 'Höhen werden geholt …'; }
      ctx.rl.flaecheUmschalten(r)
        .then(e => {
          if (e === null) hinweis('Für diesen Umkreis liegen keine Höhen vor.', 'fehler');
          aktualisieren();
        })
        .catch(() => {
          hinweis('Die Höhendaten waren nicht zu erreichen.', 'fehler');
          aktualisieren();
        });
    }, 'klein'),
    knopf(ctx.rl.zielModus === r.id ? 'Zielwahl abbrechen' : 'Masthöhe bis zu einem Ort …', () => {
      if (ctx.rl.zielModus === r.id) { ctx.rl.beendeZielwahl(); return aktualisieren(); }
      ctx.rl.starteZielwahl(r.id);
      ctx.zurKarte?.();
      hinweis('Den Ort auf der Karte anklicken, der erreicht werden soll.');
      aktualisieren();
    }, 'klein')
  );
  koerper.appendChild(tasten);

  const befund = befundLesen(r);
  if (liegt && befund) {
    /* Der Ausfall des Oberflächenmodells bekommt die Warnfarbe: die Fläche
       sieht dann aus wie eine mit Bewuchs und ist keine. */
    const ausgefallen = befund.bewuchsGewuenscht && !befund.mitBewuchs;
    koerper.appendChild(el('p', 'rl-befund' + (ausgefallen ? ' rl-warnung' : ''),
      escapeHtml(ausbreitungText(befund, band))));
    /* Steht der Mast im Bestand, ist das die Ursache einer schwarzen Karte –
       und dieser Satz erspart die Suche nach dem Fehler an der falschen Stelle. */
    const bestand = bestandText(befund);
    if (bestand) koerper.appendChild(el('p', 'rl-befund rl-warnung', escapeHtml(bestand)));
    koerper.appendChild(zonenErklaerung());
  }

  const mh = masthoehen.get(r.id);
  if (mh) {
    const warnt = mh.ergebnis && mh.ergebnis.urteil === 'hoeher';
    const schwach = !mh.ergebnis || mh.ergebnis.urteil === 'unbeurteilbar';
    const kasten = el('p', 'rl-befund' + (warnt ? ' rl-warnung' : schwach ? ' rl-schwach' : ''),
      escapeHtml(masthoeheText(mh.ergebnis, 'der Ort ' + toMGRS(mh.ziel.lat, mh.ziel.lng, 4))));
    koerper.appendChild(kasten);
  }

  const weiter = el('div', 'tastenreihe');
  weiter.append(
    knopf('Auf Karte zeigen', () => {
      ctx.karte.setView([r.lat, r.lng], Math.max(ctx.karte.getZoom(), 14));
      ctx.zurKarte?.();
    }),
    knopf('Duplizieren', () => {
      store.aendern(p => {
        /* Die Kopie steht daneben und trägt keine Geländehöhe: die gehört zum
           Standort des Originals und wäre hier eine Behauptung. */
        const k = { ...r, id: id(), name: r.name + ' (Kopie)', lng: r.lng + 0.002, grundhoehe: null };
        p.relaisstellen.push(k);
        ctx.rl.auswahl = k.id;
      }, 'relais');
      ctx.rl.zeichne();
    }),
    knopf('Löschen', () => {
      store.aendern(p => { p.relaisstellen = p.relaisstellen.filter(x => x.id !== r.id); }, 'relais');
      ctx.rl.auswahl = null;
      masthoehen.delete(r.id);
      ctx.rl.gezeigt.delete(r.id);
      ctx.rl.flaechenZeichnen();
      ctx.rl.zeichne();
      hinweis(`Relaisstelle gelöscht – ${RUECKGAENGIG_TEXT}`);
    }, 'gefahr')
  );
  koerper.appendChild(weiter);
  return koerper;
}

/* Die abgeleiteten Werte. Alle vier brauchen keine einzige Höhenkachel und
   stehen deshalb sofort da – sie sind die Zahlen, mit denen am Mastfuß
   gearbeitet wird, während die Fläche noch geholt wird.

   Der Funkhorizont ist eine obere Schranke über glatter Kugel und wird auch so
   benannt: „bis“ und nicht „reicht“. Ohne dieses Wort läse er sich als
   Reichweitenzusage, und das ist er nicht (siehe bosfunk.js). */
function werteHTML(r, band) {
  const st = strahlermasse(band);
  const zielhoehe = gegenstellenhoehe(r.gegenstelle, r.antennenhoehe);
  const horizont = sichtweite(r.antennenhoehe, zielhoehe);
  const nn = r.grundhoehe === null || r.grundhoehe === undefined
    ? null : Number(r.grundhoehe) + Number(r.antennenhoehe || 0);
  const km = m => (Math.round(m / 100) / 10).toLocaleString('de-DE',
    { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km';

  const zeilen = [
    ['λ/4-Strahler', `${strahlerText(st.mitte)}`],
    ['Spanne über das Band', `${strahlerText(st.kurz)} – ${strahlerText(st.lang)}`],
    ['Antennenmitte', nn === null ? '–' : `${Math.round(nn).toLocaleString('de-DE')} m NN`],
    ['Sichtweite bis', km(horizont)]
  ];
  const box = el('div', 'rl-werte');
  box.innerHTML = zeilen.map(([t, w]) =>
    `<span><i>${escapeHtml(t)}</i><b>${escapeHtml(w)}</b></span>`).join('');
  return box;
}

/**
 * Antwort auf die Zielwahl: welche Masthöhe die Relaisstelle bis zu diesem Ort
 * bräuchte. Wird von der Kartenebene über app.js hereingereicht.
 */
export function relaisZielAntwort(rid, ziel) {
  const r = store.relaisstelle(rid);
  if (!r) return;
  masthoehen.set(rid, { ziel, ergebnis: null });
  zeichneRelaisListe();
  masthoeheFuer(r, ziel)
    .then(m => { masthoehen.set(rid, { ziel, ergebnis: m }); zeichneRelaisListe(); })
    .catch(() => {
      masthoehen.delete(rid);
      hinweis('Die Höhendaten waren nicht zu erreichen.', 'fehler');
      zeichneRelaisListe();
    });
}

/** Überdeckung aller sichtbaren Relaisstellen ein- und ausschalten. */
export function ueberdeckungUmschalten(taste) {
  const an = ctx.rl.ueberdeckungAn;
  if (taste && !an) { taste.disabled = true; taste.textContent = 'Höhen werden geholt …'; }
  const fertig = () => {
    if (taste) {
      taste.disabled = false;
      taste.textContent = ctx.rl.ueberdeckungAn ? '◍ Überdeckung ausblenden' : '◍ Überdeckung aller';
    }
    zeichneRelaisListe();
  };
  ctx.rl.ueberdeckungUmschalten()
    .then(e => {
      if (e === 'zu_weit') {
        hinweis('Die Relaisstellen liegen zu weit auseinander für eine gemeinsame Fläche.', 'warnung');
      } else if (e === null) {
        hinweis('Keine sichtbare Relaisstelle, oder keine Höhen zu bekommen.', 'warnung');
      }
      fertig();
    })
    .catch(() => { hinweis('Die Höhendaten waren nicht zu erreichen.', 'fehler'); fertig(); });
}

// ---------------------------------------------------------------- Lichtbilder

/* Ein Lichtbild vom Bauort beantwortet Fragen, für die es keine Zeichenerklärung
   gibt: wie der Mast steht, wo die Einführung sitzt, wie breit der Graben werden
   muss. Es tritt deshalb neben die taktischen Zeichen und nicht in sie hinein –
   ein Bild ist keine Aussage über die Lage, sondern ein Beleg.

   Bewusst ohne Zuteilung zu Einsatzabschnitt und Zeichengruppe: die beiden
   Gliederungen tragen das Lagebild, und ein Beleg gehört zu jedem, der an der
   Stelle baut. */

export function zeichneBilderListe() {
  const p = store.projekt;
  const liste = document.getElementById('bilder-liste');
  const summe = document.getElementById('bilder-summe');
  if (!liste) return;
  liste.innerHTML = '';

  const bilder = p.bilder || [];
  const ohneOrt = bilder.filter(b => b.lat === null).length;
  summe.innerHTML = bilder.length
    ? `<span><b>${bilder.length}</b> ${bilder.length === 1 ? 'Bild' : 'Bilder'}</span>
       <span>Belegt <b>${Math.round(bilderBelegung(p) / 1024)} kB</b></span>
       ${ohneOrt ? `<span class="summe-mahnung"><b>${ohneOrt}</b> ohne Ort</span>` : ''}
       ${bildmarkenAn(p) ? '' : `<span class="summe-mahnung" title="Kartenoptionen → Bildmarken">Auf der Karte ausgeblendet</span>`}`
    : '';

  if (!bilder.length) {
    liste.appendChild(el('div', 'leer',
      `<p><b>Noch keine Bilder in dieser Planung.</b></p>
       <p>„Bilder vom Gerät hinzufügen“ wählen – oder Bilddateien aus einem Ordner
       auf die Karte ziehen. Jedes Bild setzt sich an den Ort, den die Kamera beim
       Auslösen aufgezeichnet hat; auf der Karte steht dort ein Punkt, der beim
       Überfahren aufgeht.</p>
       <p class="klein">JPEG und HEIC vom iPhone. Die Bilder bleiben wie die Planung
       auf diesem Gerät. Sie gehen in die Sicherungsdatei ein, erscheinen aber nicht
       im Bauauftrag und nicht in den Austauschformaten.</p>`));
    return;
  }

  for (const b of alphabetisch(bilder, bildSchluessel)) liste.appendChild(bildKarte(b));
}

function bildKarte(b) {
  const gewaehlt = ctx.bl.auswahl === b.id;
  /* Ohne Ort steht das Bild nicht auf der Karte – das ist kein Ausblenden,
     sondern eine offene Aufgabe und wird als solche benannt. */
  const zustand = b.sichtbar === false ? ' verborgen' : (b.lat === null ? ' ortlos' : '');
  const karte = el('article', 'eintrag' + (gewaehlt ? ' offen' : '') + zustand);

  /* Zweizeilig: abgeschnitten wird am Ende, und dort steht bei einer
     zusammengesetzten Ortsbezeichnung das Unterscheidende – „…-Nordseite“
     gegen „…-Suedseite“, „…-vorher“ gegen „…-nachher“. Bei 320 px fehlten
     210 px des Namens. Darunter steht, was zwei Aufnahmen desselben Ortes
     ebenfalls trennt: die Uhrzeit und die Gitterangabe. */
  const kennung = [
    b.aufgenommen ? zeitpunkt(b.aufgenommen) : '',
    b.lat === null ? '' : toMGRS(b.lat, b.lng, 3)
  ].filter(Boolean).join(' · ');
  const kopf = el('header', 'eintrag-kopf');
  kopf.innerHTML =
    `<span class="mini-bild"></span>
     <button type="button" class="eintrag-name bild-name" aria-expanded="${gewaehlt}">
       <b>${escapeHtml(bildTitel(b))}</b>
       ${kennung ? `<span class="bild-kennung">${escapeHtml(kennung)}</span>` : ''}
     </button>
     ${b.lat === null ? '<span class="eintrag-wert ortlos-marke">ohne Ort</span>' : ''}
     ${augenKnopf(b.sichtbar !== false)}`;
  vorschauEinsetzen(kopf.querySelector('.mini-bild'), b, miniUrl);
  kopf.onclick = () => ctx.bl.waehle(gewaehlt ? null : b.id);
  kopf.querySelector('[data-akt="sichtbar"]').onclick = e => {
    e.stopPropagation();
    store.aendern(() => { b.sichtbar = b.sichtbar === false; }, 'bild');
  };
  karte.appendChild(kopf);

  if (gewaehlt) karte.appendChild(bildFormular(b));
  return karte;
}

/** Beschriftung, unter der ein Bild in Liste und Vorschau steht */
const bildTitel = b => b.name || (b.aufgenommen ? zeitpunkt(b.aufgenommen) : 'Lichtbild');

/* Sortiert wird wie überall nach dem Text der Zeile – nur trägt ein Bild ohne
   eigenen Namen dort seine Aufnahmezeit, und die steht deutsch mit dem Tag
   voran. Nach dieser Schreibweise zu sortieren stellte den 5. März vor den
   12. Januar; verglichen wird deshalb der ISO-Zeitpunkt. Er beginnt mit einer
   Ziffer und bringt die noch unbenannten Bilder damit gemeinsam an den Anfang
   der Liste, untereinander in der Reihenfolge des Auslösens. */
const bildSchluessel = b => b.name || b.aufgenommen || 'Lichtbild';

/* Einmal angelegt: `toLocaleString` mit Optionen baut je Aufruf einen neuen
   Formatierer, und die Liste ruft das je Bild – bei sechzig Bildern war das
   ein Zwanzigstel des ganzen Neuzeichnens. */
const zeitFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' });
function zeitpunkt(iso) {
  const d = new Date(iso);
  return isNaN(d) ? '' : zeitFormat.format(d);
}

/* Die Bilddaten kommen aus dem Bildspeicher und damit erst nach dem Aufbau der
   Zeile. Das Feld hat deshalb schon vorher seine Größe – sonst zuckte die
   ganze Liste, sobald die Bilder eintreffen. */
function vorschauEinsetzen(halter, b, adresse) {
  if (!halter) return;
  adresse(b.id).then(url => {
    if (!url || !halter.isConnected) return;
    const bild = document.createElement('img');
    bild.src = url;
    bild.alt = '';
    halter.appendChild(bild);
  }).catch(() => { /* fehlt das Bild, bleibt das Feld leer – die Angaben stehen weiter */ });
}

function bildFormular(b) {
  const koerper = el('div', 'eintrag-koerper');

  const schau = el('button', 'bild-schau');
  schau.type = 'button';
  schau.title = 'Bild groß ansehen';
  vorschauEinsetzen(schau, b, bildUrl);
  schau.onclick = () => bildAnsehen(b);
  koerper.appendChild(schau);

  const g = el('div', 'feldgruppe');
  g.appendChild(feld('Beschriftung', b.name, v => schreib(() => { b.name = v; }),
    { platzhalter: 'z. B. Mastfuß an der Einfahrt' }));
  g.appendChild(feld('Bemerkung', b.bemerkung, v => schreib(() => { b.bemerkung = v; }),
    { typ: 'textarea', zeilen: 2 }));
  koerper.appendChild(g);

  const angaben = [];
  if (b.aufgenommen) angaben.push(`Aufgenommen ${escapeHtml(zeitpunkt(b.aufgenommen))}`);
  if (b.richtung !== null) {
    angaben.push(`Blickrichtung ${Math.round(b.richtung)}° (${himmelsrichtung(b.richtung)})`);
  }
  if (angaben.length) koerper.appendChild(el('p', 'klein', angaben.join(' · ')));

  koerper.appendChild(el('p', 'klein mono koord-hinweis', b.lat === null
    ? 'Die Kamera hat keinen Ort aufgezeichnet.'
    : `${toMGRS(b.lat, b.lng, 5)}<br>${toDDM(b.lat, b.lng)}`));

  /* Woher der Ort stammt, entscheidet, ob die Marke am Griff hängt. Das gehört
     an die Koordinate und nicht nur in die Sperre selbst – sonst sucht man auf
     der Karte nach einem Griff, den es aus gutem Grund nicht gibt. */
  if (b.lat !== null) {
    koerper.appendChild(el('p', 'klein', b.ortAusKamera
      ? 'Ort <b>von der Kamera aufgezeichnet</b>. Er ist auf der Karte gegen Verschieben '
        + 'gesichert – zu ändern nur über „Ort von Hand setzen“.'
      : 'Ort <b>von Hand gesetzt</b>. Die Marke lässt sich auf der Karte verschieben.'));
  }

  const tasten = el('div', 'tastenreihe');
  tasten.append(knopf('Groß ansehen', () => bildAnsehen(b)));
  if (b.lat === null) {
    tasten.append(knopf('Ort auf Karte setzen', () => ctx.bildOrtSetzen(b.id), 'primaer'));
  } else {
    tasten.append(
      knopf('Auf Karte zeigen', () => {
        ctx.karte.setView([b.lat, b.lng], Math.max(ctx.karte.getZoom(), 16));
        ctx.zurKarte?.();
      }),
      knopf(b.ortAusKamera ? 'Ort von Hand setzen' : 'Ort neu setzen',
        () => ctx.bildOrtSetzen(b.id))
    );
  }
  tasten.append(knopf('Löschen', () => {
    store.aendern(p => { p.bilder = p.bilder.filter(x => x.id !== b.id); }, 'bild');
    ctx.bl.auswahl = null;
    hinweis(`Bild gelöscht – ${RUECKGAENGIG_TEXT}`);
  }, 'gefahr'));
  koerper.appendChild(tasten);
  return koerper;
}

/**
 * Das Bild in voller Größe – am Bauort der einzige Weg, es genau anzusehen.
 *
 * Ein Blatt und kein gewöhnlicher Dialog: das Bild bekommt, was zwischen Kopf
 * und Angaben übrig bleibt, und die Angaben stehen fest darunter. Vorher war
 * das Bild auf `88vh - 180px` gedeckelt und die Angaben rutschten bei einem
 * hochkant aufgenommenen Bild unter die Blattkante – dort, wo niemand sie
 * sucht. Quer war es überdies kleiner als die Vorschau in der Liste, aus der
 * man es geöffnet hatte.
 */
export function bildAnsehen(b) {
  const box = el('div', 'bild-gross');
  const flaeche = el('div', 'bg-bild');
  box.appendChild(flaeche);
  bildUrl(b.id).then(url => {
    if (!url || !box.isConnected) {
      flaeche.appendChild(el('p', 'klein fehlertext',
        'Zu diesem Eintrag liegen keine Bilddaten vor.'));
      return;
    }
    const bild = document.createElement('img');
    bild.src = url;
    bild.alt = bildTitel(b);
    flaeche.appendChild(bild);
  });

  /* Untereinander und nicht in einem Satz mit Mittelpunkten: die Bemerkung
     vom Bauort ist ein Satz und keine Angabe, und zwischen zwei Angaben
     gelesen geht sie unter. */
  const angaben = el('div', 'bg-angaben');
  if (b.bemerkung) angaben.appendChild(el('p', 'bg-bemerkung', escapeHtml(b.bemerkung)));
  const zeilen = [];
  if (b.aufgenommen) zeilen.push(`Aufgenommen ${escapeHtml(zeitpunkt(b.aufgenommen))}`);
  if (b.richtung !== null) {
    zeilen.push(`Blick ${Math.round(b.richtung)}° (${himmelsrichtung(b.richtung)})`);
  }
  if (zeilen.length) angaben.appendChild(el('p', 'klein', zeilen.join(' · ')));
  angaben.appendChild(el('p', 'klein mono', b.lat === null
    ? 'Ohne Ort – die Kamera hat keinen aufgezeichnet.'
    : escapeHtml(toMGRS(b.lat, b.lng, 5))));
  box.appendChild(angaben);

  dialog({ titel: bildTitel(b), inhalt: box, breit: true, fuellend: true,
           fuss: [{ text: 'Schließen', primaer: true }] });
}

/**
 * Bilddateien übernehmen und das Ergebnis in einem Satz melden.
 * Aufgerufen aus der Dateiauswahl und vom Abwurf auf die Karte.
 */
export async function bilderUebernehmen(dateien) {
  const anzahl = Array.from(dateien || []).length;
  if (!anzahl) return;

  let ergebnis;
  try {
    ergebnis = await bilderAufnehmen(dateien, ({ nr, anteil }) => fortschritt(
      anzahl === 1 ? 'Bild wird übernommen …' : `Bild ${nr} von ${anzahl} wird übernommen …`,
      anteil));
  } catch (e) {
    return hinweis('Bilder konnten nicht übernommen werden: ' + e.message, 'fehler');
  }

  const { angenommen, ohneOrt, abgewiesen } = ergebnis;
  if (!angenommen.length) {
    // Der Grund kommt aus verschiedenen Quellen und bringt seinen Punkt teils mit
    const grund = (abgewiesen[0]?.grund || '').replace(/\.$/, '');
    hinweis(grund ? `Kein Bild übernommen – ${grund}.` : 'Kein Bild übernommen.', 'fehler');
    return ergebnis;
  }

  /* Der Satz nennt beides: was angekommen ist und was fehlt. Ein Bild ohne
     Ortsangabe verschwindet sonst still in der Liste, und der Nutzer sucht es
     auf der Karte. */
  const teile = [`${angenommen.length} ${angenommen.length === 1 ? 'Bild' : 'Bilder'} übernommen`];
  if (ohneOrt) teile.push(`${ohneOrt} davon ohne Ortsangabe der Kamera`);
  if (abgewiesen.length) teile.push(`${abgewiesen.length} nicht lesbar`);
  hinweis(teile.join(' – '), ohneOrt || abgewiesen.length ? 'warnung' : 'info');
  return ergebnis;
}

// ---------------------------------------------------------------- Baudokumentation

/* Der Reiter des Baumodus. Er sieht anders aus als die übrigen Listen, weil er
   woanders bedient wird: mit Handschuh, bei Tageslicht, einhändig, oft im
   Stehen. Deshalb keine aufklappbaren Einträge und keine Dialoge für den
   Normalfall – die Punkte stehen untereinander, und an jedem hängen die drei
   Griffe, die es gibt: bestätigen, hier peilen, auf der Karte setzen.

   Die Reihenfolge folgt der Planung, nicht der Uhrzeit: beim abschnittsweisen
   Bau laufen zwei Trupps aufeinander zu (Hdb Feldfernkabelbau, 3.6), und der eine
   beginnt am Ende der Trasse. */

export function zeichneBauListe() {
  const p = store.projekt;
  const liste = document.getElementById('bau-liste');
  const summe = document.getElementById('bau-summe');
  const wahl = document.getElementById('bau-strecke');
  if (!liste || !wahl) return;
  /* Wahl von Strecke und Abschnitt geschieht hier – die Bauleiste nennt sie. */
  bauzielNachfuehren();

  /* Die Liste wird bei jeder Änderung neu gebaut, und ein Auswahlfeld, das
     dabei den Fokus verliert, ist mit der Tastatur nicht in einem Zug zu
     bedienen: „offen“ → „im Bau“ → „gebaut“ verlangte drei Mal neu zugreifen.
     Textfelder trifft es nicht, die schreiben über `schreib()` mit dem Grund
     „formular“ und lösen keinen Neuaufbau aus. Gerettet wird über die Marke am
     Feld und nicht über das Element – nach dem Neuaufbau gibt es das alte
     nicht mehr. */
  const warFokus = document.activeElement;
  const marke = warFokus && liste.contains(warFokus) ? warFokus.dataset.bauFeld : null;

  const s = baustrecke();
  wahl.innerHTML = '';
  for (const st of p.strecken) {
    const op = document.createElement('option');
    op.value = st.id;
    op.textContent = st.name + (bauBegonnen(st) ? ` · ${baustandById(st.bau.stand).kurz}` : '');
    op.selected = s && st.id === s.id;
    wahl.appendChild(op);
  }
  wahl.onchange = () => {
    /* Ein laufender Setzmodus gehört der bisherigen Strecke: der nächste Tipp
       auf die Karte landete sonst in der Baudokumentation einer Strecke, die
       der Trupp gerade nicht baut – und die einzige Stelle, die noch die alte
       nennt, ist die Modusleiste, die schmal hinter der Liste liegt. */
    ctx.sl.beendeIstSetzen();
    ctx.modusAnzeigen?.();
    baustreckeSetzen(wahl.value);
    zeichneBauListe();
    ctx.sl.zeichne();
  };

  /* Der Rollstand wird über den Neuaufbau an einem Anker gehalten. Mit dem
     ersten Punkt wandert „Vor dem Ausrücken“ ans Listenende (`vorratVorn`
     unten), und die Zeile, die der Trupp eben antippte, rutschte um die Höhe
     des Blocks – im Review von y 443 nach y −327 –, so dass die Liste unter
     dem Finger wegsprang. Der Anker ist das erste Ding im Bild, das den
     Neuaufbau überlebt: ein Planpunkt oder der Vorratsblock. */
  const rollkasten = liste.closest('.reiter-inhalt');
  let anker = null;
  /* Gewünscht ist der Anker nach einer Bestätigung die Zeile des NÄCHSTEN
     offenen Punktes (`ankerWunsch`): die bestätigte Zeile ändert ihre Höhe
     (aus drei Griffen werden Chips), und alles darunter rutschte um den
     Unterschied – im Stresstest stand der Knopf von Punkt 2 nach jeder
     Bestätigung 60 px weiter unten, und das rhythmische Weitertippen traf
     zwischen die Knöpfe. Sonst die erste Punktzeile im Bild, nie der
     Vorratsblock: wandert er ans Listenende, sprang die Liste von 1100 auf
     2500 px und glitt zurück, weil sein Anker dann am Ende lag. */
  const wunsch = ankerWunsch;
  ankerWunsch = null;
  if (rollkasten && rollkasten.scrollTop > 0) {
    const oben = rollkasten.getBoundingClientRect().top;
    const kandidaten = [...liste.querySelectorAll('.bp-zeile[data-pid]')];
    const gewuenscht = wunsch && kandidaten.find(k => k.dataset.pid === wunsch);
    const k = gewuenscht ||
      kandidaten.find(z => z.getBoundingClientRect().bottom > oben) ||
      liste.querySelector('.bau-vorrat');
    if (k) anker = { pid: k.dataset.pid || null, abstand: k.getBoundingClientRect().top - oben,
      gewuenscht: !!gewuenscht };
  }
  liste.innerHTML = '';
  /* Das Auswahlfeld geht mit, solange es nichts zu wählen gibt: ein leeres
     Feld mit der Überschrift „Diese Strecke wird gebaut“ behauptet eine Wahl,
     die es nicht gibt, und lässt den Nutzer daran ziehen. */
  const wahlFeld = wahl.closest('.bau-wahl');
  if (wahlFeld) {
    wahlFeld.hidden = !p.strecken.length || !s;
    /* Bei einer einzigen Strecke gibt es nichts zu wählen: das Feld nahm in
       der einfachen Ansicht 126 px vor der ersten Punktzeile. */
    wahlFeld.classList.toggle('nur-erweitert', p.strecken.length < 2);
  }
  if (!p.strecken.length || !s) {
    summe.innerHTML = '';
    const leer = el('div', 'leer',
      `<p><b>Noch keine Strecke in dieser Planung.</b></p>
       <p>Der Baumodus schreibt fest, was an einer geplanten Strecke gebaut wurde.
       Ohne Planung gibt es nichts zu dokumentieren – im Planungsmodus eine
       Strecke zeichnen oder eine Planung laden.</p>`);
    /* Der Weg dorthin steht als Griff da und nicht nur als Satz: der
       Moduswechsel sitzt oben in der Kopfzeile, und wer hier landet, sucht
       ihn. Gegriffen wird derselbe Knopf, den auch die Kopfzeile trägt – ein
       zweiter Weg in denselben Zustand wäre einer zu viel. */
    leer.appendChild(knopf('Zur Planung', () => {
      document.getElementById('btn-modus').click();
    }, 'primaer breit'));
    liste.appendChild(leer);
    /* Der Vorratsblock bleibt trotzdem stehen. Sonst wäre „Vorrat löschen“
       genau dann unerreichbar, wenn es darauf ankommt: wer seine Planung
       gelöscht hat und die mitgenommenen Kacheln loswerden will, stünde vor
       einem leeren Reiter – und die Zusage in `datenschutz.html`, dass sich der
       Vorrat hier wegräumen lässt, wäre nicht eingelöst. */
    liste.appendChild(kartenvorratBlock(null));
    return;
  }

  const k = baukennzahlen(s);
  /* Der Zähler nennt BEIDE Zahlen. Vorher stand dort „0 von 4 Punkten“ neben
     „gebaut 65 m“, wenn der Trupp zwei zusätzliche Punkte aufgenommen hatte –
     zwei Angaben über denselben Sachverhalt, die einander widersprechen. Wer
     vor dem Absetzen am Zähler prüft, ob alles drin ist, las die Null.
     „Bestätigt“ statt bloß „von“: die Zahl sagt, wie viele GEPLANTE Punkte
     angesteuert wurden, und nicht, wie viel aufgenommen ist. */
  summe.innerHTML =
    `<span>Stand <b>${escapeHtml(k.stand.name)}</b></span>
     <span><b>${k.bestaetigt}</b> von ${k.sollPunkte} geplanten bestätigt</span>` +
    (k.zusaetzlich
      ? `<span><b>${k.zusaetzlich}</b> zusätzlich aufgenommen</span>` : '') +
    /* Die oberste Zeile ist die, die abgelesen und per Funk durchgegeben wird –
       sie trägt die Warnung selbst. Im Audit stand dort „gebaut 81,26 km“ in
       normaler Zahlenfarbe, während die Kachel weiter unten „prüfen“ sagte. */
    (k.laenge ? ((k.laengeFraglich || k.abseits.length)
      ? `<span class="bau-abw">gebaut <b>⚠ ${escapeHtml(formatLaenge(k.laenge))} – prüfen</b></span>`
      : `<span>gebaut <b>${escapeHtml(formatLaenge(k.laenge))}</b></span>`) : '') +
    /* Die Lücke steht neben der gebauten Länge und nicht in ihr: zwischen zwei
       Bauabschnitten liegt noch Trasse, und wer „gebaut 1,56 km“ bei
       1,57 km geplant liest, meldet fertig. */
    (k.lueckeLaenge
      ? `<span class="bau-abw">Lücke <b>${escapeHtml(formatLaenge(k.lueckeLaenge))}</b></span>` : '') +
    (k.abweichungen.length
      ? `<span class="bau-abw"><b>${k.abweichungen.length}</b> ${k.abweichungen.length === 1 ? 'Abweichung' : 'Abweichungen'}</span>`
      : '') +
    (k.abseits.length
      ? `<span class="bau-abw"><b>${k.abseits.length}</b> ${k.abseits.length === 1 ? 'Punkt' : 'Punkte'} abseits der Trasse</span>`
      : '') +
    /* Was aufgenommen, aber nicht ausgesagt ist, steht neben den Abweichungen
       und nicht darunter: beides ist eine Nachfrage an den Trupp, und diese
       hier lässt sich am Bauort noch beantworten. */
    /* Als Griff und nicht als Satz: er schlägt den ersten Punkt auf, dem die
       Angabe fehlt, auf der Karte und mit dem Blatt, das danach fragt. Nach
       dem Neuladen stand die Anwendung hier, und „1 ohne Angabe“ sagte nicht,
       wo – gesucht wurde in einer Liste von Schirmlängen. */
    (k.luecken
      ? `<button type="button" class="bau-abw bau-luecke">` +
        /* Was fehlt, steht am Griff: „1 ohne Angabe“ ließ offen, welche Angabe –
           gemeint ist die Art des Punktes oder die Bauweise der Querung. */
        [k.ohneArt.length && `<b>${k.ohneArt.length}</b> ${k.ohneArt.length === 1
          ? 'Punkt ohne Art' : 'Punkte ohne Art'}`,
        k.querungOhneBauweise.length && `<b>${k.querungOhneBauweise.length}</b> ` +
          `${k.querungOhneBauweise.length === 1 ? 'Querung' : 'Querungen'} ohne Bauweise`]
          .filter(Boolean).join(', ') + ' ›</button>' : '');
  const lueckenGriff = summe.querySelector('.bau-luecke');
  if (lueckenGriff) lueckenGriff.onclick = () => ersteLueckeZeigen(s);

  /* „Vor dem Ausrücken“ steht oben und offen, solange an dieser Strecke
     nichts aufgenommen ist. Im Review stand der Block am Ende des Reiters und
     zugeklappt, und ein Erstnutzer fand weder die Karte noch den Baunachweis –
     beides ist vor der Abfahrt dran und danach nicht mehr. Mit dem ersten
     Punkt ist der Trupp draußen: dann rückt der Block ans Ende und klappt zu,
     wie bisher. Wer selbst auf- oder zuklappt, behält seine Wahl. */
  /* Gesetzt wird nur beim Wechsel: die Liste entsteht bei jeder Änderung neu,
     und ein über den Chip geöffneter Block klappte sonst beim nächsten
     „Karte holen“ wieder zu. */
  const vorAbfahrt = !istPunkte(s).length;
  /* Liegt die Karte der Strecke schon im Gerät, ist der Handgriff vor dem
     Ausrücken getan, und der offene Block (701 px bei 390 Breite) stünde
     zwischen dem Trupp am Bauort und seiner ersten Zeile: im Review lag das
     erste „✓ wie geplant“ 1.373 px unter dem Reiterkopf. Dann bleibt er oben,
     aber zu – „offen“ gilt, solange es etwas zu tun gibt. */
  if (!bauKlappGewaehlt.has('vorrat') && vorratVorn !== vorAbfahrt) {
    if (vorAbfahrt && vorratKarte.get(s.id) !== true) bauZu.delete('vorrat'); else bauZu.add('vorrat');
  }
  const umsortiert = vorratVorn !== null && vorratVorn !== vorAbfahrt;
  vorratVorn = vorAbfahrt;
  const bloecke = {
    punkte: bauPunktBlock(s),
    meldungen: bauMeldungBlock(s),
    material: klappbar(bauMaterialBlock(s, k), 'material'),
    uebergabe: klappbar(bauUebergabeBlock(s, k), 'uebergabe'),
    rueckweg: bauRueckwegBlock(s),
    vorrat: klappbar(kartenvorratBlock(s), 'vorrat')
  };
  /* Der Sprungstreifen steht VOR dem Kopfblock. Dahinter lag er bei 390×690 in
     der Grundstellung des Reiters mit seiner zweiten Reihe – „Absetzen“,
     „Karte mitnehmen“, „▤ Doku“ – halb unter dem Umschalter Liste/Karte, der
     dort festliegt: sichtbar genug, um danach zu greifen, und ein Tipp darauf
     traf den Umschalter und warf den Trupp auf die Karte. Betroffen war
     ausgerechnet der Chip, der am häufigsten gebraucht wird.

     Die Reihenfolge stimmt auch sachlich: erst wohin, dann die Zahlen. Wer den
     Reiter öffnet, sucht eine Stelle darin – die Kennzahlen liest er, wenn er
     dort ist. */
  liste.appendChild(sprungstreifen(bloecke, s, vorAbfahrt));
  const speicherWarn = speicherWarnblock(bloecke);
  if (speicherWarn) liste.appendChild(speicherWarn);
  /* Der Nachtrag steht über allem, solange er läuft: er ändert, was JEDER
     Griff darunter schreibt, und wer ihn vergisst, nimmt am nächsten Morgen
     mit dem Tag von gestern auf. */
  if (nachtragTag()) liste.appendChild(nachtragBlock(s));
  else {
    const wieder = nachtragWiederBlock(s);
    if (wieder) liste.appendChild(wieder);
  }
  liste.appendChild(baukopfBlock(s, k));
  if (vorAbfahrt) liste.appendChild(bloecke.vorrat);
  /* Die Bauabschnitte klappen zu, solange es keinen oder einen gibt und
     keiner nach Aufmerksamkeit verlangt: bei 390×844 begann die erste
     Trassenpunktzeile sonst am unteren Bildrand, und ein einzelner Abschnitt,
     der aufnimmt, ist keine Frage mehr. Die Überschrift sagt, was darin steht.
     Wer selbst auf- oder zuklappt, behält seine Wahl. */
  if (!bauKlappGewaehlt.has('abschnitte')) {
    const abschnitte = bauabschnitte(s);
    const ruhig = abschnitte.length === 0 ||
      (abschnitte.length === 1 && aktiverBauabschnitt(s)?.id === abschnitte[0].id);
    if (ruhig) bauZu.add('abschnitte'); else bauZu.delete('abschnitte');
  }
  liste.appendChild(klappbar(bauabschnittBlock(s), 'abschnitte'));
  liste.appendChild(bloecke.punkte);
  /* Die Baumeldungen stehen VOR dem Materialnachweis, obwohl der Ablauf
     andersherum liest. Der Grund ist der Daumen: gemeldet wird laufend, nach
     jeder Kabellänge, der Bogen wird einmal am Ende gefüllt. Hinter dem
     Materialnachweis läge der Griff „Meldung mitschreiben“ rund tausend Bildpunkte
     tief im Blatt – genau der Griff, der am häufigsten gebraucht wird. */
  liste.appendChild(bloecke.meldungen);
  liste.appendChild(bloecke.material);
  liste.appendChild(bauSchlussBlock(s, k));
  liste.appendChild(bloecke.uebergabe);
  liste.appendChild(bloecke.rueckweg);
  /* Der Kachelvorrat steht ganz am Ende, sobald aufgenommen wird. Er stand
     zuerst immer vorn – anderthalb Bildschirme, bevor der erste Trassenpunkt
     kam –, dabei geschieht das Mitnehmen im Depot und nie am Bauort. Wer es
     dann noch braucht, hat den Sprung dorthin oben im Streifen. */
  if (!vorAbfahrt) liste.appendChild(bloecke.vorrat);

  if (marke) {
    const wieder = liste.querySelector(`[data-bau-feld="${CSS.escape(marke)}"]`);
    if (wieder) wieder.focus();
  }
  /* Nur wenn sich etwas verschoben hat – der Vorratsblock hat den Platz
     gewechselt oder eine Bestätigung die Zeilenhöhe geändert –, sonst bliebe
     es beim Rollstand, den der Browser ohnehin hält. Ohne Gleiten: ein
     Anker, der erst dem Finger hinterherrollt, ist keiner. */
  if ((umsortiert || (anker && anker.gewuenscht)) && anker) {
    const neu = anker.pid
      ? liste.querySelector(`.bp-zeile[data-pid="${CSS.escape(anker.pid)}"]`)
      : liste.querySelector('.bau-vorrat');
    if (neu) {
      const oben = rollkasten.getBoundingClientRect().top;
      const ziel = rollkasten.scrollTop + neu.getBoundingClientRect().top - oben - anker.abstand;
      rollkasten.scrollTo({ top: ziel, behavior: 'instant' });
    }
  }
}

window.addEventListener('online', () => vorratAuffrischen());
window.addEventListener('offline', () => vorratAuffrischen());

/**
 * Ob die Karte einer Strecke im Gerät liegt, in der eingestellten Karte.
 *
 * Gemessen wird die GEPLANTE Trasse und nicht der Bestand: im Audit sagte der
 * Chip „Karte dabei ✓“, sobald irgendeine Kachel im Gerät lag – eine einzige
 * weit abseits, oder 10 von 300 nach einem abgebrochenen Lauf –, und am
 * Bauort blieb die Karte grau. Die Ist-Punkte zählen hier nicht mit, obwohl
 * „Karte holen“ sie mitnimmt: sie entstehen erst am Bauort, ohne Netz, und
 * eine vollständig mitgenommene Karte hieße sonst nach dem ersten Punkt
 * „unvollständig“, ohne dass sich daran noch etwas ändern ließe. Die Liste
 * der Planung ist ein Teil dessen, was „Karte holen“ abarbeitet
 * (`kachellisteLinien` rechnet jede Linie für sich), die Antwort also ehrlich.
 */
export async function karteDabei(s) {
  const basis = basiskarteById(store.projekt.ansicht.basemap);
  const { gesamt, da } = s && s.punkte?.length
    ? await kachelAbdeckung(basis.url, [s.punkte])
    : { gesamt: 0, da: 0 };
  return { gesamt, da, vollstaendig: gesamt > 0 && da === gesamt, basis };
}

/* Chips und Vorratsblöcke, die gerade stehen, nach einer Änderung am Vorrat
   oder am Netz neu beschriften. Die Liste wird dafür nicht neu gebaut: sie
   trägt Eingaben, und ein Abruf, der im Hintergrund fertig wird, soll dem
   Trupp nicht den Fokus aus dem Feld nehmen. */
function vorratAuffrischen() {
  document.querySelectorAll('.vorrat-chip').forEach(chip => vorratChip(chip));
  document.querySelectorAll('.bau-vorrat').forEach(box => box._vorratZeigen?.());
}

function vorratChip(chip, s) {
  chip.classList.add('vorrat-chip');
  if (s) chip.dataset.strecke = s.id;
  const strecke = s || store.strecke(chip.dataset.strecke);
  karteDabei(strecke).then(b => {
    const vorher = vorratKarte.get(strecke.id);
    vorratKarte.set(strecke.id, b.vollstaendig);
    /* Erste Auskunft „Karte ist da“, während der Block noch offen vorn steht
       und niemand etwas gerollt oder gewählt hat: jetzt zuklappen. Nach einem
       „Karte holen“ gilt das nicht – dort war die Antwort vorher „nein“, und
       der Block soll dem Trupp nicht unter dem Finger zugehen. */
    if (s && vorher === undefined && b.vollstaendig && vorratVorn && !bauZu.has('vorrat') &&
        !bauKlappGewaehlt.has('vorrat') && baustrecke()?.id === strecke.id) {
      const kasten = document.getElementById('bau-liste')?.closest('.reiter-inhalt');
      if (kasten && kasten.scrollTop === 0) { bauZu.add('vorrat'); zeichneBauListe(); return; }
    }
    const netz = navigator.onLine !== false;
    const teil = b.da > 0 && !b.vollstaendig;
    /* Der Mahnton gilt allem, was nicht vollständig ist – eine halbe Karte
       lässt den Trupp am Bauort ebenso im Grauen stehen wie keine. Ohne
       Trassenpunkte gibt es nichts mitzunehmen und nichts zu mahnen. */
    chip.classList.toggle('vorrat-leer', b.gesamt > 0 && !b.vollstaendig);
    /* Kurz, denn der Streifen soll in wenigen Zeilen stehen: die Marke sagt
       den Zustand, der Mahnton den Handlungsbedarf. */
    /* Derselbe Name wie im Hinweis nach „Bau beginnen“ („oben ‚Karte
       mitnehmen‘“) – im Audit suchten vier Prüfer einen Knopf, der auf dem
       Schirm „Karte fehlt“ hieß. Ohne Netz steht das im Chip selbst: der
       Titel erscheint am Finger nie, und die Statusleiste liegt in der
       Listenansicht unter dem Umschalter. Die halbe Karte nennt ihre Zahl:
       „unvollständig“ allein ließe offen, ob drei Kacheln fehlen oder alle
       bis auf drei. */
    chip.textContent = (b.vollstaendig ? 'Karte dabei ✓'
      : teil ? `Karte unvollständig ${b.da}/${b.gesamt}` : 'Karte mitnehmen') +
      (chip.dataset.baunachweis ? ' + Baunachweis' : '') +
      (netz ? '' : ' · kein Netz');
    chip.title = b.vollstaendig
      ? `Die Karte „${b.basis.name}“ liegt entlang der ganzen Trasse im Gerät` +
        (netz ? '' : ' · kein Netz')
      : teil
        ? `${b.da} von ${b.gesamt} Kacheln der Trasse im Gerät – ` +
          (netz ? 'noch einmal holen, solange Netz da ist' : 'ohne Netz nicht nachzuholen')
        : netz ? 'Die Karte dieser Strecke ist nicht im Gerät – mitnehmen, solange Netz da ist'
          : 'Die Karte dieser Strecke ist nicht im Gerät, und es ist kein Netz da';
  }).catch(() => { /* dann bleibt die Beschriftung */ });
}

/** Den ersten aufgenommenen Punkt, dem Art oder Bauweise fehlt, auf der Karte
 *  zeigen und sein Blatt aufschlagen */
function ersteLueckeZeigen(s) {
  const pt = istPunkte(s).find(x => x.art === 'offen' || (x.art === 'querung' && !x.bauweise));
  if (!pt) return;
  ctx.karte.setView([pt.lat, pt.lng], Math.max(ctx.karte.getZoom(), 16), { animate: false });
  punktkarteOeffnen(s, { ist: pt });
}

/* Der Sprungstreifen: die Liste des Bau-Reiters ist tausende Bildpunkte lang,
   und am Bauort wird darin nach einer Stelle gesucht, nicht gelesen. Die Chips
   springen an die Blöcke, die dort gebraucht werden; gerollt wird im
   Reiterinhalt, in dem die Liste steht.

   Zwei Chips sind dazugekommen. „Absetzen“ führt zum Rückmeldeblock – der
   Abschluss jedes Bauabschnitts, nach Vorschrift wiederholt abzusetzen, und
   ausgerechnet er fehlte in der Reihe; vom ersten Punkt aus lagen fast sieben
   Schirmhöhen dazwischen. „▤ Doku“ springt nicht, sondern schlägt die
   Baudokumentation auf: sie ist das Blatt, das beim Trupp verbleibt, und ihr
   einziger Aufruf stand am Ende der Liste – eine Stelle, die mit jeder
   Eintragung weiter wandert und an der niemand suchen kann.

   Die Chips brechen um, statt waagerecht zu rollen. Vorher ragte die Reihe
   469 px in eine 296 px breite Ansicht, ohne Rollbalken: bei 320 px war vom
   letzten Chip nichts zu sehen, bei 390 px zwei Buchstaben. Wer den Chip nicht
   sieht, rollt doch – dann verfehlt die Leiste ihren Zweck, ohne dass es
   auffällt. */
function sprungstreifen(bloecke, s, vorAbfahrt = false) {
  const streifen = el('nav', 'bau-sprung');
  streifen.setAttribute('aria-label', 'Im Bau-Reiter springen');
  /* „Karte mitnehmen“ und nicht „Karte“: der Umschalter zwischen Liste und
     Karte steht schmal gleichzeitig im Bild und heißt ebenso. Ein Tipp auf den
     falschen der beiden führte in den Kachelvorrat statt auf die Karte – und
     der Rückweg kostete am Bauort zwei weitere Griffe. */
  /* „Zurückmelden“ statt „Absetzen“: neben „Meldungen“ las sich „Absetzen“ wie
     ein zweiter Weg zu denselben Funkmeldungen, und das Wort versprach, dass
     etwas beim Empfänger ankommt. Der Chip führt zum Rückweg an den Planer.
     „Karte mitnehmen“ steht vorn: sie ist der erste Handgriff, solange noch
     Netz da ist, und nicht der letzte. */
  const ziele = [
    ['vorrat', 'Karte mitnehmen'], ['punkte', 'Punkte'], ['meldungen', 'Meldungen'],
    ['material', 'Material'], ['uebergabe', 'Übergabe'], ['rueckweg', 'Zurückmelden']
  ];
  /* Was hinter dem Chip steht, in Worten des Bauorts. „Übergabe“, „Zurück-
     melden“ und „Baudoku“ sind Fachwörter der Anwendung, und ein Erstnutzer
     tippte sie an, um zu erfahren, was sie sind. Der Titel erscheint am
     Finger nie, hilft aber am Rechner und der Sprachausgabe; die Überschriften
     der Blöcke, zu denen die Chips springen, sagen es dem Finger. */
  const erklaerung = {
    vorrat: 'Karte dieser Strecke ins Gerät holen, solange Netz da ist',
    punkte: 'Die geplanten Punkte, die der Trupp bestätigt oder zusätzlich aufnimmt',
    meldungen: 'Funkmeldungen mitschreiben: wann, was, wie viel Kabel',
    material: 'Verbrauchtes Material eintragen',
    uebergabe: 'Prüfung und Übergabe der fertigen Leitung an den Auftraggeber',
    rueckweg: 'Den Stand dem Planer zurückschicken – als Link oder Datei'
  };
  for (const [schluessel, text] of ziele) {
    const chip = knopf(schluessel === 'vorrat' && vorAbfahrt ? `${text} + Baunachweis` : text, () => {
      /* Ein Sprung auf einen zugeklappten Block zeigte nur dessen Überschrift –
         der Chip klappt ihn deshalb mit auf. */
      const ziel = bloecke[schluessel];
      bauZu.delete(schluessel);
      ziel.classList.remove('zu');
      const griff = ziel.querySelector('.fg-griff');
      if (griff) griff.setAttribute('aria-expanded', 'true');
      ziel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 'klein');
    if (schluessel !== 'vorrat') chip.title = erklaerung[schluessel];   // der Kartenchip setzt seinen selbst
    streifen.appendChild(chip);
    /* Der Chip der Karte sagt, was im Gerät liegt – und ob gerade Netz da ist.
       Im Audit sah er mit leerem Vorrat genauso aus wie mit vollem, und der
       Trupp konnte in der Liste nicht sagen, ob er die Karte dabei hat. */
    /* Vor der Abfahrt nennt der Chip beides, was im Block steht: „Karte
       mitnehmen“ allein verschwieg den Baunachweis auf Papier, und den
       suchte im Review ein Erstnutzer vergeblich. */
    if (schluessel === 'vorrat') {
      if (vorAbfahrt) chip.dataset.baunachweis = '1';
      vorratChip(chip, s);
    }
  }
  /* „Baudoku“ statt „Doku“, und nie gesperrt: der graue Chip wirkte im Review
     wie ein Schaden, und „Doku“ sagte einem Erstnutzer nichts. Ohne Aufnahme
     sagt ein Tipp, warum es noch nichts zu zeigen gibt. */
  const doku = knopf('▤ Baudoku', () => {
    if (!bauBegonnen(s)) {
      hinweis(`An „${s.name}“ ist noch nichts aufgenommen – die Baudokumentation ` +
        'füllt sich mit dem ersten Punkt.', 'info');
      return;
    }
    oeffneBaudoku(s.id);
  }, 'klein bau-sprung-doku');
  doku.title = 'Baudokumentation als PDF';
  streifen.appendChild(doku);
  return streifen;
}

/* Der Gerätespeicher im Bau-Reiter. Die Warnung davor, dass er voll wird, stand
   nur im Projekt-Reiter – und dort ist am Bauort niemand. Wer im Baumodus
   aufnimmt, merkte es erst, wenn der rote Hinweis erschien, der nach ein paar
   Sekunden wieder ging; im weiten Fenster blieb danach ein „nicht gespeichert“
   ohne Folge. Der Block steht darum im Reiter selbst, solange etwas zu sagen ist:
   ab vier Fünfteln Belegung als Vorwarnung, bei einem Fehlschlag als Stand, der
   bleibt, bis ein Schreibvorgang gelingt (`speicherfehlerSetzen`, aus app.js).
   Der Ausweg heißt „Zurückmelden“ und nicht nur „Als Datei sichern“: der Planer
   braucht die Aufnahme, und eine Datei am Telefon bringt sie nicht zu ihm. */
export const SPEICHER_VORWARNUNG = 0.8;
let speicherfehlerStand = null;       // { n }: Aufnahmen, die nur im Fenster stehen
export function speicherfehlerSetzen(stand) {
  const vorher = speicherfehlerStand;
  speicherfehlerStand = stand;
  /* Auch eine andere Zahl ist ein Wechsel: die Warnung zählt mit, sonst stand
     nach der zweiten Aufnahme weiter „Die letzte Aufnahme“. */
  return (!!vorher !== !!stand) || (!!stand && vorher.n !== stand.n);
}
function speicherWarnblock(bloecke) {
  const fehler = speicherfehlerStand;
  const anteil = speicherBelegung() / SPEICHER_KONTINGENT;
  if (!fehler && anteil < SPEICHER_VORWARNUNG) return null;
  const box = el('div', 'feldgruppe bau-warnung bau-speicherwarnung' + (fehler ? ' fehler' : ''));
  const tasten = el('div', 'tastenreihe');
  if (fehler) {
    const n = fehler.n;
    /* „✖“ und die Rotfläche (`.bau-warnung.fehler` in css/app.css) wie im Band
       und im Kopf: der Block hatte einen roten Rand auf amberfarbenem Grund und
       sah aus wie die Vorwarnung darüber. „Im Fenster“ ist Browsersprache;
       der Trupp weiß, ob etwas im Gerät liegt oder nicht. */
    box.appendChild(el('p', 'klein',
      '<b>Nicht im Gerät gespeichert.</b> ' + (n === 1
        ? 'Die letzte Aufnahme steht nur auf dem Bildschirm und geht'
        : n > 1 ? `Die letzten ${n} Aufnahmen stehen nur auf dem Bildschirm und gehen`
        : 'Die letzten Änderungen stehen nur auf dem Bildschirm und gehen') +
      ' mit dem Schließen verloren – jetzt zurückmelden oder als Datei sichern.'));
    tasten.appendChild(knopf('Zurückmelden', () => {
      const ziel = bloecke.rueckweg;
      bauZu.delete('rueckweg');
      ziel.classList.remove('zu');
      const griff = ziel.querySelector('.fg-griff');
      if (griff) griff.setAttribute('aria-expanded', 'true');
      ziel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 'klein primaer'));
  } else {
    box.appendChild(el('p', 'klein',
      `<b>Der Gerätespeicher ist zu rund ${Math.round(anteil * 100)} % belegt.</b> ` +
      'Bald lässt sich nichts Neues mehr ablegen. Die Planung als Datei sichern und ' +
      'nicht mehr gebrauchte Planungen löschen, bevor die Aufnahme stockt.'));
  }
  tasten.appendChild(knopf('Als Datei sichern', () => {
    sicherungMelden(io.projektExportieren(), 'Planung als Datei gesichert');
  }, 'klein' + (fehler ? '' : ' primaer')));
  box.appendChild(tasten);
  return box;
}

/* Datum und Uhrzeit sind am Bauplatz die teuerste Eingabe überhaupt: ein
   schmales Feld, ein Kalenderaufsatz darüber, zwei Hände. Baubeginn, Bauende
   und der Zeitpunkt der Übergabe blieben deshalb leer – und damit fehlten im
   Kopf der Baudokumentation genau die Zeiten, die sie belegen soll. Den Griff
   gab es im Bestand schon, aber nur am Planungskopf.

   Gerechnet wird mit der ORTSZEIT und nicht über `toISOString()`: das Feld
   `datetime-local` erwartet sie so, wie die Uhr sie zeigt, und eine
   UTC-Angabe säße im Sommer zwei Stunden daneben. */
const jetztFuerFeld = () => {
  const d = new Date();
  const zwei = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}` +
         `T${zwei(d.getHours())}:${zwei(d.getMinutes())}`;
};

/** Ein Zeitfeld mit dem Griff „Jetzt“ daneben */
function zeitfeld(titel, wert, beiAenderung, marke = '') {
  const reihe = el('div', 'zeit-reihe');
  /* Im Nachtrag steht der Tag schon fest – oben auf dem Blatt, im Kopf des
     Nachtrags. Baubeginn, Bauende und Übergabe verlangten ihn trotzdem noch
     einmal, in einem Feld, das für den Bautag den Kalender des Telefons
     aufschlägt; die Geräteausfall-Zeile übernahm ihn dagegen längst. Gefragt
     wird nur die Uhrzeit, und „Jetzt“ entfällt: die Uhrzeit des Abtippens ist
     genau die, die ein Nachtrag nicht eintragen soll. Steht schon ein Wert an
     einem anderen Tag, bleibt das volle Feld, damit er sichtbar bleibt. */
  const tag = nachtragTag();
  if (tag && (!wert || String(wert).slice(0, 10) === tag)) {
    const nur = feld(`${titel} · ${tagKurz(tag)}`, wert ? String(wert).slice(11, 16) : '', w => {
      beiAenderung(/^\d{2}:\d{2}$/.test(w) ? `${tag}T${w}` : '');
    }, { typ: 'time' });
    if (marke) nur.querySelector('input').dataset.bauFeld = marke;
    reihe.appendChild(nur);
    return reihe;
  }
  const f = feld(titel, wert, beiAenderung, { typ: 'datetime-local' });
  const ein = f.querySelector('input');
  if (marke) ein.dataset.bauFeld = marke;
  reihe.appendChild(f);
  reihe.appendChild(knopf('Jetzt', () => {
    const jetzt = jetztFuerFeld();
    ein.value = jetzt;
    beiAenderung(jetzt);
  }, 'klein'));
  return reihe;
}

/** Ein Feld, das den Fokus über den Neuaufbau der Liste behält */
function merkeFeld(el, marke) {
  const ein = el.querySelector('input,select,textarea');
  if (ein) ein.dataset.bauFeld = marke;
  return el;
}

/* Rund 20 kB je Kachel – ab einem Megabyte wird in MB gerechnet, darunter
   bliebe eine fünfstellige Kilobytezahl stehen, die niemand liest. */
const mengenText = bytes => bytes >= 1024 * 1024
  ? `${(bytes / 1024 / 1024).toLocaleString('de-DE', { maximumFractionDigits: 1 })}\u00a0MB`
  : `${Math.round(bytes / 1024)}\u00a0kB`;

/* Der laufende Abruf steht modulweit und nicht im Block: die Liste wird bei
   jeder Änderung an der Planung neu gebaut, und ein Griff, der dabei verloren
   geht, lässt sich nicht mehr abbrechen – der Abruf liefe im Hintergrund bis
   zum Deckel weiter, während der Knopf schon wieder Bereitschaft meldet. */
let vorratLaeuft = null;

/* „Abbrechen“ nimmt in der ersten Sekunde nach dem Start keinen Tipp an. Es
   stand früher an derselben Stelle wie „Karte holen“, und ein Doppeltipp mit
   Handschuh – oder ein prellender Finger – brach den Abruf ab, kaum dass er
   lief. Ein eigener Knopf daneben allein genügt nicht: wenn er erscheint,
   rückt „Karte holen“ zusammen, und der zweite Tipp auf dessen rechte Hälfte
   träfe ihn. */
const ABBRUCH_SPERRE = 1000;

/* Nach so langer Zeit ohne neue Kachel im Gerät sagt die Anzeige, dass nichts
   kommt. Ein Abruf an schwachem Netz stand sonst still unter einem Balken, der
   sich nicht rührte, und niemand wusste, ob warten oder abbrechen. */
const STILLSTAND = 10000;

/* Der laufende Stand in Pille UND Bestandszeile. Die Pille steht unten über
   dem Block und deckte dabei genau die Zeile zu, die den Bestand nennt – die
   Zahl steht deshalb auch dort, und sie wandert mit, wenn der Block während
   des Abrufs neu gebaut wird. */
function abrufStandText(l) {
  const { da, gesamt, fehler } = l.stand;
  const still = Date.now() - l.letzteKachel >= STILLSTAND;
  const sekunden = Math.floor((Date.now() - l.letzteKachel) / 1000);
  return {
    still,
    pille: still
      ? `Seit ${sekunden}\u00a0s kommt nichts – Netz schwach. Abbrechen oder warten.`
      : `Karte wird geholt … ${da} von ${gesamt} Kacheln im Gerät` +
        (fehler ? ` · ${fehler} ohne Antwort` : ''),
    zeile: `Wird geholt: <b>${da.toLocaleString('de-DE')} von ${gesamt.toLocaleString('de-DE')} ` +
      'Kacheln</b> im Gerät' + (fehler ? `, ${fehler.toLocaleString('de-DE')} ohne Antwort` : '') +
      (still ? ` – <b class="vorrat-warnung">seit ${sekunden}\u00a0s kommt nichts, Netz schwach</b>` : '') + '.'
  };
}

function abrufZeigen(pilleAuch = true) {
  const l = vorratLaeuft;
  if (!l) return;
  const t = abrufStandText(l);
  if (pilleAuch) fortschritt(t.pille, l.stand.gesamt ? l.stand.da / l.stand.gesamt : 0);
  document.querySelectorAll('.bau-vorrat .vorrat-stand').forEach(z => { z.innerHTML = t.zeile; });
  return t;
}

/* Der Block „Vor dem Ausrücken“. Er steht im Baumodus und nicht in den
   Kartenoptionen: geholt wird die Karte vor dem Ausrücken, und wer sie
   braucht, ist schon hier.

   Ohne sie ist der Baumodus am Bauort blind – die Anwendung startet dank des
   Wächters in `sw.js` zwar ohne Netz, aber die Karte bliebe grau, und
   „antippen, wo der Punkt wirklich liegt“ ginge ins Leere. Und ohne Papier
   steht der Trupp ganz ohne Nachweis da, wenn das Gerät ausfällt – deshalb
   steht der Baunachweis daneben. Wer nur über den Link arbeitet, erfuhr von
   ihm sonst nichts: der Bauauftrag ist im Baumodus nur über den
   Strecken-Reiter zu erreichen, und das Wort kam im Bau-Reiter nicht vor. */
function kartenvorratBlock(s) {
  const box = el('div', 'feldgruppe bau-vorrat');
  /* Ohne Strecke (leere Planung) bleibt nur das Wegräumen des Vorrats – ein
     Baunachweis ohne Strecke hat nichts, worauf er sich bezöge. */
  box.appendChild(el('h3', 'gruppen-titel', s ? 'Vor dem Ausrücken' : 'Karte für den Bauort mitnehmen'));
  /* Keine zweite Überschrift „Karte mitnehmen“ unter „Vor dem Ausrücken“: im
     Review las sich das als zwei Blöcke, dabei ist es einer. Der Satz darunter
     beginnt mit denselben Worten wie der Chip im Sprungstreifen, der hierher
     führt – wer „Karte mitnehmen“ tippt, findet sie wieder.
     Der Nutzen zuerst, in einem Satz. Vorher standen vor dem Knopf zwei
     Absätze über Nutzungsbedingungen und Datenschutz, und wer vor dem
     Ausrücken nur wissen wollte, wozu der Knopf da ist, las zuerst, warum er
     ihn besser nicht drückt. */
  box.appendChild(el('p', 'klein vorrat-nutzen',
    (s ? '<b>Karte mitnehmen:</b> ' : '') +
    'Holt die Karte entlang der Trasse ins Gerät – am Bauort steht sie dann auch ohne Netz.'));

  const umfangZeile = el('p', 'klein vorrat-umfang');
  const standZeile = el('p', 'klein vorrat-stand');
  const basis = basiskarteById(store.projekt.ansicht.basemap);
  box.appendChild(umfangZeile);

  const linienFuer = alles => {
    const strecken = alles ? store.projekt.strecken : (s ? [s] : []);
    /* Ein Ist-Punkt weit abseits der Trasse – eine Ortung 80 km daneben –
       zog den Korridor bis dorthin, und die Deckelung fraß die feinen Stufen
       der echten Trasse. Er kommt nicht mit; genommen wird, was plausibel am
       Bauort liegt. Plan und Ist sind zwei Linien, jede Strecke hat ihre
       eigenen (`kachellisteLinien` in kacheln.js). */
    return strecken.flatMap(st => {
      const fern = new Set(baukennzahlen(st).abseits.map(a => a.ist));
      return [st.punkte || [], istPunkte(st).filter(pt => !fern.has(pt))];
    }).filter(l => l.length);
  };
  let allesMitnehmen = !s;
  let bisZoom = ZOOM_BIS;

  /* Bei einer einzigen Strecke gibt es zwischen „diese“ und „alle“ nichts zu
     wählen; das Feld nahm vor der ersten Punktzeile 86 px. */
  if (s && store.projekt.strecken.length > 1) {
    box.appendChild(feld('Umfang', 'diese', w => {
      allesMitnehmen = w === 'alle'; umfangZeigen(); tastenZeigen();
    }, {
      typ: 'select',
      werte: [['diese', 'nur diese Strecke'], ['alle', 'alle Strecken der Planung']]
    }));
  }
  /* Die Feinheit ist eine echte Entscheidung und kein Feinschliff: über der
     obersten mitgenommenen Stufe zeigt die Karte am Bauort nur noch die
     gröbere vergrößert (`_ersatzSetzen` in map.js), und der FMBauplaner lässt
     bis Stufe 22 zoomen – beim Einmessen einer Muffe wird genau dorthin
     gezoomt. Eine Stufe mehr kostet dabei das Vierfache. */
  box.appendChild(feld('Feinheit', String(ZOOM_BIS), w => { bisZoom = Number(w); umfangZeigen(); }, {
    typ: 'select',
    werte: [[String(ZOOM_BIS), `bis Stufe ${ZOOM_BIS} – Häuser erkennbar`],
            [String(ZOOM_BIS + 1), `bis Stufe ${ZOOM_BIS + 1} – viermal so viele Kacheln`]]
  }));

  function umfangZeigen() {
    const linien = linienFuer(allesMitnehmen);
    if (!linien.length) {
      umfangZeile.innerHTML = 'Ohne Trassenpunkte gibt es keinen Ausschnitt zum Mitnehmen.';
      return;
    }
    const u = kachelUmfang(linien, { zoomBis: bisZoom });
    umfangZeile.innerHTML =
      `<b>${escapeHtml(basis.name)}</b> entlang der Trasse, ${PUFFER}&nbsp;m beiderseits, ` +
      `Zoomstufen ${ZOOM_VON} bis ${bisZoom}: ` +
      `etwa <b>${u.anzahl.toLocaleString('de-DE')} Kacheln</b> (geschätzt ${escapeHtml(mengenText(u.bytes))})` +
      (u.ausgelassen
        ? `. <b class="vorrat-warnung">${u.ausgelassen.toLocaleString('de-DE')} Kacheln bleiben liegen</b> – ` +
          `mehr als ${KACHEL_HOECHSTENS.toLocaleString('de-DE')} werden nicht geholt.`
        : '.') +
      `<br>Feiner als Stufe ${bisZoom} zeigt die Karte am Bauort nur diese Stufe vergrößert.`;
  }
  umfangZeigen();

  /* Grenzen und Datenschutz stehen eingeklappt, aber VOR dem Knopf: was der
     Kartenanbieter beim Mitnehmen sieht, muss erreichbar sein, bevor gedrückt
     wird, und nicht danach. Die Zeile, die es aufklappt, nennt deshalb genau
     das – wer sie liest, weiß, dass es etwas zu wissen gibt. */
  const mehr = document.createElement('details');
  mehr.className = 'vorrat-mehr klein';
  mehr.appendChild(el('summary', '', 'Mehr: Grenzen und was der Kartenanbieter dabei sieht'));
  mehr.appendChild(el('p', 'klein',
    'Geholt wird nur der Korridor der Trasse, mit Bedacht und gedeckelt: die ' +
    'Nutzungsbedingungen der Kartenanbieter untersagen das massenhafte ' +
    'Vorabladen, und wer dort auffällt, steht am Ende ganz ohne Karte da. ' +
    'Mitnehmen lassen sich deshalb nur die Karten des BKG. Die Karte im ' +
    'Bauauftrag und auf der Lagekarte bleibt ohne Netz leer – sie wird in ' +
    'Graustufen gezeichnet, und die sind nicht im Vorrat. Das Blatt kommt aus ' +
    'der Unterkunft mit.'));
  /* Beim Betrachten sieht der Anbieter den Ausschnitt, in dem gearbeitet wird.
     Beim Vorladen sieht er mehr: die Kacheln kommen in einem Zug und liegen in
     einem schmalen Band – und dieses Band ist die Trasse, auf Kachelbreite
     gerundet. Das ist ein Unterschied, den der Nutzer vor dem Knopfdruck
     kennen muss und nicht danach. */
  mehr.appendChild(el('p', 'klein vorrat-hinweis',
    'Der Kartenanbieter sieht dabei mehr als beim gewöhnlichen Betrachten: die ' +
    'Kacheln kommen in einem Zug und liegen in einem schmalen Band. Daraus ist ' +
    'der Verlauf der Trasse auf einige hundert Meter genau abzulesen – nicht ' +
    'ihre Punkte, aber ihr Weg; und wo Ist-Punkte aufgenommen sind, zählen die ' +
    'mit. Wer das nicht möchte, nimmt die Karte nicht mit und baut ohne sie.'));
  box.appendChild(mehr);

  const tasten = el('div', 'tastenreihe bau-tasten');
  const holen = knopf('↓ Karte holen', () => {
    if (vorratLaeuft) return;
    const linien = linienFuer(allesMitnehmen);
    if (!linien.length) return hinweis('Diese Strecke hat noch keine Trassenpunkte.', 'warnung');
    /* Ohne Netz lief der Abruf bis zum vollen Balken durch und meldete danach
       „Karte mitgenommen: 0 Kacheln“ – im Vorbeigehen liest man das erste
       Wort und rückt ein zweites Mal ohne Karte aus. Die Kacheln kommen aus
       dem Netz, auch wenn sie danach im Gerät liegen. */
    if (navigator.onLine === false) {
      return hinweis('Ohne Netz ist nichts zu holen – die Kacheln kommen von außen, ' +
        'auch wenn sie danach im Gerät liegen.', 'warnung');
    }
    /* Nicht jede Karte darf mitgenommen werden – siehe das Kennzeichen
       `vorrat` in `js/map.js`. Die Meldung nennt den Ausweg, weil der Nutzer
       ihn sonst suchen müsste. */
    if (!basis.vorrat) {
      return hinweis(`„${basis.name}“ lässt sich nicht mitnehmen: ihre Nutzungs-` +
        'bedingungen erlauben kein Vorabladen. In den Kartenoptionen auf eine ' +
        'Karte des BKG wechseln – TopPlusOpen oder basemap.de.', 'warnung');
    }
    vorratLaeuft = kachelVorladen(basis.url, basis.id, linien, {
      zoomBis: bisZoom,
      /* Gezählt werden die Kacheln, die wirklich im Gerät liegen, und nicht
         die erledigten Abrufe. Ohne Netz lief der Balken sonst bis ans Ende
         durch, während nichts ankam – und wer daneben steht, liest den vollen
         Balken als „fertig“ und rückt aus. */
      beiFortschritt: (fertig, gesamt, stand) => {
        const l = vorratLaeuft;
        if (!l) return;
        const da = stand.geholt + stand.vorhanden;
        if (da > l.stand.da) l.letzteKachel = Date.now();
        l.stand = { da, gesamt, fehler: stand.fehler };
        abrufZeigen();
      }
    });
    vorratLaeuft.seit = vorratLaeuft.letzteKachel = Date.now();
    vorratLaeuft.stand = { da: 0, gesamt: vorratLaeuft.gesamt, fehler: 0 };
    /* Die Uhr für den Stillstand: ohne neue Kachel ruft niemand die Anzeige,
       sie muss also selbst nachsehen. Die Pille übernimmt sie erst, wenn
       wirklich nichts kommt – sonst nähme sie jeder anderen Meldung jede
       Sekunde den Platz. */
    const wache = setInterval(() => {
      const l = vorratLaeuft;
      if (!l) return clearInterval(wache);
      abrufZeigen(Date.now() - l.letzteKachel >= STILLSTAND);
    }, 1000);
    tastenZeigen();
    abrufZeigen();
    vorratLaeuft.lauf.finally(() => clearInterval(wache));
    vorratLaeuft.lauf.then(e => {
      vorratLaeuft = null;
      /* Was am Ende zählt, ist die Zahl im Gerät – das Geholte und das, was
         schon dalag. Wer denselben Ausschnitt ein zweites Mal mitnimmt, hört
         sonst „0 Kacheln“, obwohl die Karte vollständig da ist. */
      const da = e.geholt + e.vorhanden;
      if (e.speicherVoll) {
        hinweis(`Das Gerät ist voll – ${da} Kacheln liegen da, der Rest fehlt. ` +
          'Platz schaffen und noch einmal holen.', 'fehler');
      } else {
        /* Der Kopf der Meldung richtet sich nach dem Ergebnis: ist keine
           Kachel angekommen, ist die Karte NICHT mitgenommen – und das gehört
           in die ersten beiden Wörter. Im Vorbeigehen liest man nicht weiter,
           und eine Null hinter einem „mitgenommen“ schickt den Trupp ein
           zweites Mal ohne Karte los. */
        hinweis(e.abgebrochen
          ? `Abgebrochen – ${da} von ${e.gesamt} Kacheln liegen im Gerät.`
          : !da
            ? `Karte nicht mitgenommen – keine von ${e.gesamt} Kacheln angekommen, ` +
              `${e.fehler} Abrufe ohne Antwort. Das Netz ist weg oder die Karte ` +
              'lässt sich nicht mitnehmen.'
            /* Dasselbe für die halbe Karte: „mitgenommen: 60 von 222“
               las sich als Erfolg, und die 162 fehlenden standen am Ende. */
            : e.fehler
              ? `Karte unvollständig: ${da} von ${e.gesamt} – noch einmal holen, solange Netz da ist.`
              : `Karte mitgenommen: ${da} von ${e.gesamt} Kacheln, ${mengenText(e.bytes)}`,
          !da ? 'fehler' : e.fehler ? 'warnung' : 'info');
      }
      /* Aufgefrischt wird, was JETZT steht – der Block, in dem gedrückt wurde,
         kann längst neu gebaut sein. */
      vorratAuffrischen();
    }).catch(f => {
      vorratLaeuft = null;
      hinweis('Karte konnte nicht geholt werden: ' + f.message, 'fehler');
      vorratAuffrischen();
    });
  }, 'bau-taste primaer');
  const abbrechen = knopf('Abbrechen', () => {
    if (!vorratLaeuft || Date.now() - vorratLaeuft.seit < ABBRUCH_SPERRE) return;
    vorratLaeuft.abbrechen();
  }, 'bau-taste vorrat-abbrechen');
  let sperrUhr = null;
  function tastenZeigen() {
    const laeuft = !!vorratLaeuft;
    /* Ohne Trassenpunkte gesperrt: im Review war der Knopf an einer leeren
       Strecke blau und sagte erst nach dem Tipp, dass es nichts zu holen gibt.
       Die Begründung steht darüber in der Umfangszeile. */
    holen.disabled = laeuft || !linienFuer(allesMitnehmen).length;
    holen.textContent = laeuft ? 'Karte wird geholt …' : '↓ Karte holen';
    abbrechen.hidden = !laeuft;
    const rest = laeuft ? ABBRUCH_SPERRE - (Date.now() - vorratLaeuft.seit) : 0;
    abbrechen.disabled = rest > 0;
    clearTimeout(sperrUhr);
    if (rest > 0) sperrUhr = setTimeout(tastenZeigen, rest);
  }
  tasten.append(holen, abbrechen);
  tastenZeigen();
  box.appendChild(tasten);
  box.appendChild(standZeile);

  /* „Vorrat löschen“ stand 16 px neben „Karte holen“ und leerte auf einen
     Tipp den ganzen Kachelspeicher – ohne Rückfrage, an einer Stelle, über der
     „Umfang: nur diese Strecke“ stand. Jetzt steht es eine Zeile tiefer,
     unter dem Bestand, auf den es sich bezieht, fragt nach und fehlt, solange
     nichts da ist.

     Gelöscht wird weiter ALLES und nicht nur diese Strecke. Der Speicher legt
     Kacheln unter ihrer Adresse ab, nicht unter einer Strecke, und eine
     Kachel gehört jeder Strecke, deren Korridor sie berührt: wer „nur diese“
     löschte, risse still Löcher in die Karte der Nachbarstrecke. Die
     Rückfrage sagt deshalb, dass es alle sind. */
  const loeschReihe = el('div', 'vorrat-loeschen');
  const loeschen = knopf('Vorrat löschen …', () => {
    kachelBestand().then(b => {
      if (!b.anzahl) { standZeigen(); return; }
      const namen = b.karten.map(id => basiskarteById(id).name);
      dialog({
        titel: 'Alle mitgenommenen Karten löschen?',
        inhalt: `<p>Im Gerät liegen <b>${b.anzahl.toLocaleString('de-DE')} Kacheln</b> ` +
          `(${escapeHtml(mengenText(b.bytes))})` +
          (namen.length ? ` für ${escapeHtml(namen.join(', '))}` : '') + '. ' +
          'Gelöscht werden <b>alle</b> – auch die Karten anderer Strecken und Planungen' +
          (s ? `, nicht nur die von „${escapeHtml(s.name)}“` : '') + '.</p>' +
          '<p><b>Ohne Netz ist kein Ersatz zu holen</b> – am Bauort bliebe die Karte ' +
          'danach grau. „Rückgängig“ bringt sie nicht zurück.</p>',
        fuss: [
          { text: 'Behalten', primaer: true },
          { text: 'Alle löschen', gefahr: true, tun: () => {
            kachelVorratLeeren().then(() => {
              hinweis(`Kartenvorrat gelöscht – ${b.anzahl.toLocaleString('de-DE')} Kacheln`);
              vorratAuffrischen();
            }).catch(f => hinweis('Löschen fehlgeschlagen: ' + f.message, 'fehler'));
          } }
        ]
      });
    });
  }, 'klein');
  loeschen.hidden = true;
  loeschReihe.appendChild(loeschen);
  box.appendChild(loeschReihe);

  function standZeigen() {
    if (vorratLaeuft) { standZeile.innerHTML = abrufStandText(vorratLaeuft).zeile; return; }
    Promise.all([kachelBestand(), s ? karteDabei(s) : null]).then(([b, d]) => {
      loeschen.hidden = !b.anzahl;
      if (!b.anzahl) { standZeile.innerHTML = 'Noch nichts im Gerät.'; return; }
      /* Welche Karte im Vorrat liegt, gehört dazu: der Vorrat hängt an der
         Kartenwahl, und wer nach dem Holen die Karte wechselt, steht am Bauort
         vor einer grauen Fläche, während hier ein stattlicher Bestand steht. */
      const namen = b.karten.map(id => basiskarteById(id).name);
      const passt = b.karten.includes(basis.id);
      /* Und was davon dieser Strecke gilt – dieselbe Zahl wie im Chip. Der
         Bestand allein sagt darüber nichts: er zählt jede Kachel im Gerät,
         auch die anderer Planungen. */
      const strecke = d && d.gesamt && passt
        ? (d.vollstaendig
          ? ` Die Trasse von „${escapeHtml(s.name)}“ ist <b>vollständig</b> dabei.`
          : ` <b class="vorrat-warnung">Von der Trasse von „${escapeHtml(s.name)}“ fehlen ` +
            `${(d.gesamt - d.da).toLocaleString('de-DE')} von ${d.gesamt.toLocaleString('de-DE')} ` +
            'Kacheln</b> – noch einmal holen.')
        : '';
      standZeile.innerHTML =
        `Im Gerät: <b>${b.anzahl.toLocaleString('de-DE')} Kacheln</b> ` +
        `(${escapeHtml(mengenText(b.bytes))})` +
        (namen.length ? ` für ${escapeHtml(namen.join(', '))}` : '') + '.' + strecke +
        (passt ? '' : ` <b class="vorrat-warnung">Die eingestellte Karte „${escapeHtml(basis.name)}“ ` +
          'ist nicht dabei – am Bauort bliebe sie leer.</b>');
    }).catch(() => { /* dann bleibt der bisherige Stand stehen */ });
  }
  standZeigen();
  /* Der Abruf und das Löschen enden, ohne dass die Liste neu gebaut wird –
     über diesen Griff holt `vorratAuffrischen()` Knöpfe und Bestand nach. */
  box._vorratZeigen = () => { tastenZeigen(); standZeigen(); };

  if (s && !kabelById(s.kabeltyp).funk) box.appendChild(baunachweisTeil(s));
  return box;
}

/* Der Baunachweis zum Ausfüllen ist das letzte Blatt des Bauauftrags und die
   Rückfallebene, wenn das Gerät ausfällt: Akku leer, Schirm gebrochen, nass.
   Der Griff öffnet den Bauauftrag dieser Strecke, denn dort steht der
   Nachweis – ein eigenes Blatt nur dafür gäbe es zweimal, mit zwei Ständen.
   Bei der Funkstrecke gibt es keinen Baunachweis, und der Teil fehlt. */
function baunachweisTeil(s) {
  const teil = el('div', 'vorrat-baunachweis');
  teil.appendChild(el('h4', 'bau-untertitel', 'Baunachweis ausdrucken – falls das Gerät ausfällt'));
  teil.appendChild(el('p', 'klein',
    'Fällt das Gerät aus, schreibt der Trupp auf Papier weiter – in denselben Feldern wie ' +
    'hier, damit das Nachtragen eine Abschrift ist. Das Blatt „Baunachweis zum Ausfüllen“ ' +
    'steht am Ende des Bauauftrags.'));
  const druck = knopf('▤ Bauauftrag mit Baunachweis', () => oeffneBauauftrag(s.id), 'bau-taste');
  if (s.punkte.length < 2) {
    druck.disabled = true;
    druck.title = 'Für den Bauauftrag braucht die Strecke mindestens zwei Trassenpunkte.';
  }
  teil.appendChild(druck);
  return teil;
}

/* Kopf: der Baustand und die Zahlen, die ihn stützen. Der Stand ist ein
   Auswahlfeld und kein Knopfweg – er springt nicht nur vorwärts: eine Leitung,
   die bei der Übernahmemessung durchfällt, geht von „übergeben“ zurück auf
   „gebaut“ (Hdb Feldfernkabelbau, 3.5). */
function baukopfBlock(s, k) {
  const box = el('div', 'feldgruppe bau-kopf');

  /* Die Frage „Welcher Trupp seid ihr?“ ruht nach zweimal „Später“ (sie kam
     sonst nach jedem Punkt als Dialog). Statt dessen steht sie hier, bis sie
     beantwortet ist – ohne Wahl hat das Gerät keinen Bauabschnitt, und die
     Meldung ersetzt beim Planer die des anderen Trupps. */
  if (truppWahlOffen(s) && truppFrageRuht(s)) {
    const w = el('div', 'bau-warnung bau-trupp-offen',
      '<b>Welcher Trupp seid ihr?</b> Ohne Wahl hat dieses Gerät an dieser Strecke ' +
      'keinen Bauabschnitt.');
    w.appendChild(knopf('Trupp wählen', () => document.dispatchEvent(
      new CustomEvent('fbp:truppwahl', { detail: { id: s.id } })), 'klein primaer'));
    box.appendChild(w);
  }

  /* Die Warnung steht über allem, nicht bei den Zahlen: sie ist das, was der
     Truppführer vor dem Absetzen sehen muss, und wer unter Zeitdruck auf den
     Schirm sieht, liest die erste Zeile und nicht die vierte. Im Audit stand
     „gebaut 143,49 km“ bei 2,71 km Plan in derselben Schrift wie jede andere
     Zahl – ein Zusatzpunkt war 82 km neben der Trasse geortet worden. */
  if (k.abseits.length || k.laengeFraglich) {
    const w = el('div', 'bau-warnung bau-kopf-warnung');
    const a = k.abseits[0];
    /* Sind es mehrere, sagt der Kasten das: im Audit meldete der Kopf „3 Punkte
       abseits“, und der Kasten darunter nannte nur einen. */
    const weitere = k.abseits.length > 1
      ? ` Dazu ${k.abseits.length - 1} ${k.abseits.length === 2 ? 'weiterer' : 'weitere'} – siehe „Abweichungen“.` : '';
    w.innerHTML = a && a.soll
      ? `<b>Prüfen:</b> Punkt ${s.punkte.indexOf(a.soll) + 1} ist ` +
        `${escapeHtml(formatLaenge(a.meter))} neben seinem geplanten Ort bestätigt. ` +
        'Stimmt die Ortung?' + weitere
      : a
      ? `<b>Prüfen:</b> ein zusätzlicher Punkt liegt ${escapeHtml(formatLaenge(a.meter))} ` +
        'neben der geplanten Trasse. Stimmt der Standort?' + weitere
      : `<b>Prüfen:</b> die gebaute Trasse ist mit ${escapeHtml(formatLaenge(k.laenge))} ` +
        `weit länger als die geplante (${escapeHtml(formatLaenge(k.sollLaenge))}).`;
    if (a) {
      w.appendChild(knopf('Auf der Karte zeigen', () => {
        ctx.karte.setView([a.ist.lat, a.ist.lng], Math.max(ctx.karte.getZoom(), 16));
        ctx.zurKarte?.();
      }, 'klein'));
    }
    box.appendChild(w);
  }

  const standFeld = feld('Stand des Baus', k.stand.id, wert => {
    /* „Übergeben“ ist ein Abschluss mit Unterschrift, kein Zwischenstand. Er
       geht mit der Baumeldung an den Planer, und dort las er sich als geprüfte
       Leitung. Im Audit ließ er sich wählen, ohne dass jemand, irgendwann oder
       irgendetwas gemessen war. Gesperrt wird nicht – die Übergabe kann auf
       Papier geschehen sein –, aber gefragt, mit dem, was fehlt. */
    const ue = uebergabestand(s);
    const fehlt = [];
    if (wert === 'uebergeben') {
      if (!ue.an) fehlt.push('an wen übergeben wurde');
      if (!ue.zeit) fehlt.push('wann übergeben wurde');
      if (!ue.zeilen) fehlt.push('eine Messung oder Sprechprobe');
      else if (ue.offen) fehlt.push(`${ue.offen} ungeprüfte ${ue.offen === 1 ? 'Leitung' : 'Leitungen'}`);
      if (ue.durchgefallen) fehlt.push(`${ue.durchgefallen} durchgefallene Prüfung`);
    }
    const setzen = () => store.aendern(() => { bauSichern(s).stand = wert; }, 'bau');
    if (!fehlt.length) { setzen(); return; }
    /* Das Feld springt sofort zurück: geht der Dialog über Esc oder den
       Schleier zu, stünde sonst „übergeben“ im Feld und etwas anderes in der
       Planung. */
    standFeld.querySelector('select').value = k.stand.id;
    dialog({
      titel: 'Als übergeben melden?',
      inhalt: `<p>Für eine Übergabe fehlt noch:</p>
               <ul>${fehlt.map(f => `<li>${escapeHtml(f)}</li>`).join('')}</ul>
               <p class="klein">Der Stand geht mit der nächsten Baumeldung an den Planer
               und steht dort als fertige Leitung.</p>`,
      /* Hervorgehoben ist der Weg zur Übergabe, nicht an ihr vorbei: unter
         Zeitdruck wird der blaue Knopf getippt, und im Audit war das
         „Trotzdem übergeben“. */
      fuss: [
        { text: 'Trotzdem übergeben', tun: setzen },
        { text: 'Übergabe erfassen', primaer: true, tun: () => {
          bauZu.delete('uebergabe');
          zeichneBauListe();
          setTimeout(() => document.querySelector('.bau-uebergabe')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
        } }
      ]
    });
  }, { typ: 'select', werte: BAUSTAENDE.map(b => [b.id, b.name]), klasse: 'bau-stand' });
  /* Wo es weitergeht. Nach einer Unterbrechung – Anruf, Funk, der Browser hat
     den Reiter weggeräumt – stand im Audit die Liste wieder von oben, und
     niemand wusste, welcher Punkt zuletzt dran war. Der letzte Eintrag steht
     deshalb in der Beschriftung des Standes – dort kostet er keine eigene
     Zeile. Ein Tipp darauf öffnet sein Blatt. */
  const letzter = istPunkte(s).reduce((a, b) => (!a || (b.zeit || '') > (a.zeit || '') ? b : a), null);
  const titel = standFeld.querySelector('.feld-titel');
  if (titel) {
    titel.classList.add('bau-stand-titel');
    if (letzter) {
      const nr = letzter.sollPunkt ? s.punkte.findIndex(p => p.id === letzter.sollPunkt) + 1 : 0;
      /* Ein `span` mit Knopfrolle und kein `button`: ein Knopf im Label wäre
         dessen erstes beschriftbares Element und nähme dem Auswahlfeld seine
         Beschriftung. */
      const z = el('span', 'bau-zuletzt',
        `zuletzt ${escapeHtml(nr ? `Punkt ${nr}` : letzter.art === 'offen'
          ? 'ein Punkt ohne Art' : punktartText(letzter))}` +
        `${letzter.zeit ? ` · ${escapeHtml(uhrzeit(letzter.zeit))}` : ''}`);
      z.setAttribute('role', 'button');
      z.tabIndex = 0;
      z.title = 'Dieses Blatt öffnen';
      const oeffnen = e => {
        e.preventDefault();
        ctx.karte.setView([letzter.lat, letzter.lng], Math.max(ctx.karte.getZoom(), 16));
        ctx.zurKarte?.();
        punktkarteOeffnen(s, { ist: letzter });
      };
      z.onclick = oeffnen;
      z.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') oeffnen(e); };
      titel.appendChild(z);
    }
  }
  box.appendChild(merkeFeld(standFeld, 'stand'));
  /* Die Plan-Nr. steht unter dem Stand und nicht in seiner Beschriftung: dort
     las sie sich im Review als Teil von „Stand des Baus“, als sei „Plan-Nr.
     Z7NG – steht auch auf dem Bauauftrag“ eine Auskunft über den Stand. */
  box.appendChild(el('p', 'klein bau-kennung', kennungHTML(s, true)));

  const zahlen = el('div', 'bau-zahlen');
  const zeile = (titel, wert, klasse = '') =>
    `<div class="bz ${klasse}"><span class="bz-titel">${escapeHtml(titel)}</span>
     <span class="bz-wert">${wert}</span></div>`;
  /* Hervorgehoben wird der Unterschied erst, wenn die Aufnahme steht. Während
     des Baus ist er keine Abweichung, sondern der Rest des Weges: bei zwei von
     vier aufgenommenen Punkten stand dort „−702 m“ in Warnfarbe, und das las
     sich wie ein Befund über eine Trasse, die noch gar nicht fertig
     dokumentiert ist. Maßgeblich ist der Baustand und nicht die Punktzahl – der
     Trupp setzt ihn, wenn er fertig ist, und nur er weiß das. */
  const fertigGebaut = k.stand.id === 'gebaut' || k.stand.id === 'uebergeben';
  const fraglich = k.laengeFraglich || k.abseits.length > 0;
  zahlen.innerHTML =
    zeile('geplant', escapeHtml(formatLaenge(k.sollLaenge))) +
    /* Ist die gebaute Länge unplausibel, steht sie selbst als fraglich da und
       nicht in derselben Zahlenfarbe wie jede andere. Im Audit wurde „81 km
       gebaut“ abgelesen und so durchgegeben. */
    (fraglich
      ? zeile('gebaut – prüfen', `⚠ ${escapeHtml(formatLaenge(k.laenge))}`, 'bz-fraglich')
      : zeile('gebaut', k.laenge ? escapeHtml(formatLaenge(k.laenge)) : '–')) +
    /* Die Beschriftung sagt, dass die Zahl noch nicht gilt – das spart den
       Erklärsatz darunter, den der Reiter am Bauort nicht auch noch tragen
       kann. */
    zeile(fertigGebaut ? 'Unterschied' : 'Unterschied (offen)', k.laengenUnterschied
      ? `${k.laengenUnterschied > 0 ? '+' : '−'}${escapeHtml(formatLaenge(Math.abs(k.laengenUnterschied)))}`
      : '–', fraglich ? 'bz-fraglich' : fertigGebaut && Math.abs(k.laengenUnterschied) > 0 ? 'bz-merken' : '') +
    /* Nur wenn es eine gibt, und hinter den dreien: ohne Lücke wäre sie ein
       „–“ mehr in einem Reiter, der am Bauort um jede Zeile ringt, und davor
       gesetzt risse sie die Reihe geplant – gebaut – Unterschied auseinander. */
    (k.lueckeLaenge
      ? zeile('Lücke (offen)', `⚠ ${escapeHtml(formatLaenge(k.lueckeLaenge))}`, 'bz-merken') : '');
  /* Solange nichts gebaut ist, sind es drei Striche und eine Plan-Länge, die
     in der einfachen Ansicht die erste Punktzeile weiter nach unten schieben;
     das Summenband darüber nennt „0 von 8 bestätigt“ ohnehin. */
  zahlen.classList.toggle('nur-erweitert', !k.laenge && !k.lueckeLaenge);
  box.appendChild(zahlen);


  if (k.laenge) {
    box.appendChild(el('p', 'klein',
      'Gebaut = Trasse zwischen den aufgenommenen Punkten, ohne Zuschlag und Reserve' +
      (k.lueckeLaenge ? ' und ohne die Lücken dazwischen. ' : '. ') +
      'Den Kabelverbrauch sagt der Materialnachweis.'));
  }
  return box;
}

/* Was ein Bauabschnitt trägt, in Worten für die Rückfrage vor dem Löschen.
   Der Name zählt nicht mit: „Bauabschnitt 2“ vergibt die Anwendung selbst,
   und ein Abschnitt, der nur ihn trägt, ist ein Doppeltipp auf „+“. */
function abschnittInhalt(s, a) {
  const bau = s.bau || {};
  const zahl = (n, eins, viele) => n ? `${n} ${n === 1 ? eins : viele}` : '';
  const zugeordnet = liste => (liste || []).filter(x => x.abschnitt === a.id).length;
  return [
    a.trupp && `Trupp „${a.trupp}“`,
    a.fuehrer && `Truppführer ${a.fuehrer}`,
    (a.beginn || a.ende) && 'Bauzeiten',
    zahl(zugeordnet(bau.punkte), 'Punkt', 'Punkte'),
    zahl(zugeordnet(bau.material), 'Materialzeile', 'Materialzeilen'),
    zahl(zugeordnet(bau.meldungen), 'Meldung', 'Meldungen')
  ].filter(Boolean);
}

/* Bauabschnitte: die Aufteilung EINER Strecke unter mehrere Trupps. Sie ist
   freiwillig – eine Strecke, die ein Trupp allein baut, braucht keine. */
function bauabschnittBlock(s) {
  const box = el('div', 'feldgruppe bau-abschnitte');
  const abschnitte = bauabschnitte(s);
  /* Die Überschrift trägt die Zusammenfassung mit: zugeklappt ist sie alles,
     was vom Block zu sehen ist, und „Bauabschnitte“ allein sagte nicht, ob
     überhaupt einer da ist und ob er aufnimmt. */
  const aktiv = aktiverBauabschnitt(s);
  /* Sind mehrere Trupps aufgetragen, aber noch kein Abschnitt da (nach
     „Später“), war „keiner – die ganze Strecke ist ein Auftrag“ falsch: der
     Planer hat sie aufgeteilt, nur dieses Gerät hat noch nicht gewählt. */
  const aufgetragen = auftragsTrupps(s);
  const zusammenfassung = !abschnitte.length
    ? (aufgetragen.length >= 2
      ? `aufgetragen: ${aufgetragen.join(', ')} – dieses Gerät hat noch nicht gewählt`
      : 'keiner – die ganze Strecke ist ein Auftrag')
    : abschnitte.length === 1
      ? `${abschnitte[0].trupp || abschnitte[0].name}${aktiv ? ', nimmt auf' : ', nimmt nicht auf'}`
      : `${abschnitte.length}, ${aktiv ? `es nimmt auf: ${aktiv.trupp || aktiv.name}` : 'keiner nimmt auf'}`;
  box.appendChild(el('h3', 'gruppen-titel', 'Bauabschnitte und Trupps' +
    `<span class="fg-zusatz"> · ${escapeHtml(zusammenfassung)}</span>`));

  if (!abschnitte.length && aufgetragen.length >= 2) {
    const p = el('p', 'klein', 'Der Planer hat die Strecke auf mehrere Trupps aufgeteilt. ' +
      'Wählt ihr euren, bekommt ihr einen eigenen Bauabschnitt.');
    box.appendChild(p);
    if (truppWahlOffen(s)) {
      const r = el('div', 'tastenreihe');
      r.appendChild(knopf('Trupp wählen', () => document.dispatchEvent(
        new CustomEvent('fbp:truppwahl', { detail: { id: s.id } })), 'klein primaer'));
      box.appendChild(r);
    }
  } else if (!abschnitte.length) {
    box.appendChild(el('p', 'klein',
      'Ohne Bauabschnitt gilt die ganze Strecke als ein Auftrag. Bauen zwei ' +
      'Trupps aufeinander zu, bekommt jeder seinen.'));
  }

  for (const a of abschnitte) {
    const zeile = el('div', 'ba-eintrag');
    zeile.style.setProperty('--farbe', a.farbe);
    /* Der Abschnitt eines anderen Trupps kam mit dem Auftrag herein und steht
       hier zur Ansicht: er geht mit der Meldung dieses Geräts nicht hinaus
       (`eigeneAbschnitte` in baudoku.js). Ein Feld, in das man schreiben kann,
       ohne dass es irgendwo ankommt, wäre schlimmer als keins – deshalb ohne
       Felder, ohne Löschgriff und ohne „hier eintragen“. */
    if (fremderAbschnitt(s, a)) {
      zeile.classList.add('ba-fremd');
      const zahl = istPunkte(s).filter(pt => pt.abschnitt === a.id).length;
      zeile.appendChild(el('div', 'ba-kopf',
        `<span class="ba-marke ba-marke-fremd"><span class="ba-name">${escapeHtml(a.name)}</span>` +
        `<span class="ba-zustand">${escapeHtml(a.trupp || 'anderer Trupp')}` +
        `${zahl ? ` · ${zahl} ${zahl === 1 ? 'Punkt' : 'Punkte'}` : ''} – nur zur Ansicht, ` +
        'meldet selbst</span></span>'));
      box.appendChild(zeile);
      continue;
    }
    const kopf = el('div', 'ba-kopf');
    /* Der Zustand steht als Wort daneben und nicht nur in der Farbe: am Bauort
       gibt es keinen `title`, und ein Knopf, der wie eine Überschrift aussieht,
       wird nicht gedrückt – dann trägt kein einziger Punkt seinen Trupp. */
    const aktivHier = a.id === (aktiverBauabschnitt(s) || {}).id;
    const marke = el('button', 'ba-marke' + (aktivHier ? ' aktiv' : ''),
      `<span class="ba-name">${escapeHtml(a.name)}</span>` +
      `<span class="ba-zustand">${aktivHier
        ? 'nimmt neue Punkte auf' : 'antippen, um hier einzutragen'}</span>`);
    marke.type = 'button';
    marke.setAttribute('aria-pressed', String(aktivHier));
    marke.onclick = () => {
      bauabschnittAktivSetzen(aktivHier ? null : a.id);
      zeichneBauListe();
    };
    kopf.appendChild(marke);
    const weg = el('button', 'mini-knopf gefahr', '✕');
    weg.title = `${a.name} löschen`;
    const loeschen = () => {
      store.aendern(() => bauabschnittLoeschen(s, a.id), 'bau');
      if (bauabschnittAktivId() === a.id) bauabschnittAktivSetzen(null);
      hinweis(`${a.name} gelöscht – die aufgenommenen Punkte bleiben stehen. ` +
        `${RUECKGAENGIG_TEXT.replace(/ es /, ' die Zuordnung ')}.`);
    };
    /* Dieselbe Regel wie bei der Meldung: ein leerer Abschnitt geht mit einem
       Tipp, ein gefüllter fragt nach. Das ✕ steht mit 44 px unmittelbar neben
       der großen Marke, und ein Fehlgriff nahm Trupp, Truppführer und Zeiten
       mit – und Punkten, Materialzeilen und Meldungen ihre Zuordnung, ohne
       dass irgendwo stand, wie viele es waren. */
    weg.onclick = () => {
      const verlust = abschnittInhalt(s, a);
      /* Bauen mehrere Trupps an der Strecke, hat das Löschen eine Folge beim
         Planer, die hier niemand sieht: ohne Abschnitt geht die nächste Meldung
         als „ohne Bauabschnitt“ hinaus. Bleibt kein Abschnitt übrig, tritt sie
         beim Planer an die Stelle des ganzen Bogens – auch der Aufnahme des
         anderen Trupps. */
      const mehrere = auftragsTrupps(s).length >= 2;
      if (!verlust.length && !mehrere) { loeschen(); return; }
      const uebrig = abschnitte.filter(x => x.id !== a.id).length;
      const folge = !mehrere ? '' : uebrig
        ? '<p class="bau-warnung">Beim Planer: die Einträge gehen danach ohne Bauabschnitt ' +
          'hinaus und ersetzen dort, was ohne Abschnitt steht. Die übrigen Abschnitte gehen ' +
          'mit dem Stand dieses Geräts mit – auch die anderer Trupps.</p>'
        : '<p class="bau-warnung">Beim Planer: an dieser Strecke bauen ' +
          `${auftragsTrupps(s).length} Trupps. Ohne Bauabschnitt tritt die nächste Meldung ` +
          'dort an die Stelle des ganzen Bogens – auch der Aufnahme der anderen Trupps.</p>';
      dialog({
        titel: `${a.name} löschen?`,
        inhalt: (verlust.length
          ? `<p>Darin steht: ${verlust.map(escapeHtml).join(', ')}.</p>` +
            '<p>Die Einträge selbst bleiben stehen, gehören danach aber keinem ' +
            'Bauabschnitt mehr an.</p>'
          : '<p>Der Abschnitt ist leer.</p>') + folge,
        fuss: [{ text: 'Abbrechen' }, { text: 'Löschen', gefahr: true, tun: loeschen }]
      });
    };
    kopf.appendChild(weg);
    zeile.appendChild(kopf);

    const felder = el('div', 'ba-felder');
    felder.appendChild(feld('Bezeichnung', a.name, w => schreib(() => { a.name = w; }), {}));
    felder.appendChild(feld('Trupp', a.trupp, w => schreib(() => { a.trupp = w; }),
      { platzhalter: 'z. B. 1. FmTr' }));
    felder.appendChild(feld('Truppführer', a.fuehrer, w => schreib(() => { a.fuehrer = w; }), {}));
    felder.appendChild(zeitfeld('Baubeginn', a.beginn, w => schreib(() => { a.beginn = w; })));
    felder.appendChild(zeitfeld('Bauende', a.ende, w => schreib(() => { a.ende = w; })));
    /* Von Punkt bis Punkt, wie im Kopf des Baunachweises. Die Felder gab es
       im Datenmodell von Anfang an, nur keine Stelle, an der sie jemand
       füllte – der Bogen fragte danach, und die Antwort ging beim Nachtragen
       verloren. Gewählt wird aus den geplanten Punkten: gespeichert wird die
       Kennung, und die übersteht Umkehren und Einfügen. */
    /* Ein eigenes Raster, damit „von“ und „bis“ nebeneinander stehen – im
       Raster darüber fiele „von“ neben „Bauende“. */
    const punkte = [['', '–'], ...planpunktWahl(s)];
    const strecke = el('div', 'ba-felder');
    strecke.appendChild(merkeFeld(feld('von Punkt', a.vonPunkt || '',
      w => store.aendern(() => { a.vonPunkt = w || null; }, 'bau'),
      { typ: 'select', werte: punkte }), 'ba-von-' + a.id));
    strecke.appendChild(merkeFeld(feld('bis Punkt', a.bisPunkt || '',
      w => store.aendern(() => { a.bisPunkt = w || null; }, 'bau'),
      { typ: 'select', werte: punkte }), 'ba-bis-' + a.id));
    zeile.appendChild(felder);
    zeile.appendChild(strecke);
    zeile.appendChild(ausfallFelder(s, a, () => a));
    box.appendChild(zeile);
  }

  const tasten = el('div', 'tastenreihe');
  tasten.appendChild(knopf('+ Bauabschnitt', () => {
    let neu = null;
    store.aendern(() => { neu = bauabschnittAnlegen(s); }, 'bau');
    if (neu) bauabschnittAktivSetzen(neu.id);
    /* Der neue Abschnitt will ausgefüllt werden – der Block bleibt offen,
       auch wenn er mit einem einzigen, aufnehmenden Abschnitt sonst zuklappt. */
    bauKlappGewaehlt.add('abschnitte');
    bauZu.delete('abschnitte');
    zeichneBauListe();
  }, 'klein'));
  if (truppAmGeraet().trupp || abschnitte.some(a => a.trupp)) {
    tasten.appendChild(knopf('Trupp wechseln …', () => truppWechselnDialog(s), 'klein trupp-griff'));
  }
  box.appendChild(tasten);
  return box;
}

/* Der Griff im Rückmeldeblock: dort steht der Absender, und dort fällt eine
   Fehlwahl auf. Die Felder „Trupp“ und „Truppführer“ sind ausgeblendet, sobald
   ein Abschnitt einen Trupp trägt – das Gerät blieb „2. FmTr“, der Abschnitt
   hieß „1. FmTr“, und eine Fehlwahl ließ sich nur über drei Stellen
   zurückholen. */
function truppWechselnGriff(s) {
  const r = el('div', 'tastenreihe bau-trupp-wechseln');
  r.appendChild(knopf('Trupp wechseln …', () => truppWechselnDialog(s), 'klein trupp-griff'));
  return r;
}

/**
 * „Trupp wechseln“ – Gerät, Bauabschnitt und Absender gemeinsam umstellen.
 *
 * Der bisherige eigene Abschnitt bekommt den neuen Namen, wenn nichts darin
 * steht; steht etwas darin, entscheidet der Trupp: umbenennen (die Einträge
 * gehörten von Anfang an ihm – die Fehlwahl) oder einen neuen anlegen (das
 * Gerät wechselt den Trupp, die Einträge bleiben beim alten, gehen aber nicht
 * mehr mit). Beides gilt für alle Strecken des Geräts, sonst bliebe an der
 * nächsten ein Abschnitt unter dem alten Namen, der von da an „fremd“ wäre.
 *
 * Was die Wahl kostet, steht VOR den Feldern und nicht dahinter: auf dem
 * Telefon quer liegt der Rollbereich bei 251 von 454 px, und die Folge-Sätze
 * standen unter dem Falz, während die Fußknöpfe schon im Bild waren – gewählt
 * wurde, bevor jemand sie gelesen hatte.
 */
export function truppWechselnDialog(s) {
  const v = truppAmGeraet();
  const alt = v.trupp.trim();
  const trupps = auftragsTrupps(s).filter(x => truppSchluessel(x) !== truppSchluessel(alt));
  const betroffen = (store.projekt.strecken || [])
    .map(x => ({ x, set: eigeneAbschnitte(x) }))
    .filter(e => e.set && e.set.size);
  const belegt = betroffen.flatMap(e => bauabschnitte(e.x)
    .filter(a => e.set.has(a.id)).map(a => ({ e, x: e.x, a, inhalt: abschnittZahlen(e.x, a.id) })))
    .filter(b => b.inhalt.summe);
  const inhaltText = i => [
    i.punkte && `${i.punkte} ${i.punkte === 1 ? 'Punkt' : 'Punkte'}`,
    i.material && `${i.material} ${i.material === 1 ? 'Materialzeile' : 'Materialzeilen'}`,
    i.meldungen && `${i.meldungen} ${i.meldungen === 1 ? 'Meldung' : 'Meldungen'}`
  ].filter(Boolean).join(', ');
  /* Der Abschnitt des neuen Trupps, der an dieser Strecke schon steht: dorthin
     wandern bei „Nur Namen korrigieren“ die Einträge. */
  const zielIn = (e, name) => bauabschnitte(e.x).find(a => !e.set.has(a.id) &&
    truppSchluessel(a.trupp ? a.trupp : a.name) === truppSchluessel(name));
  const punktNr = nr => !nr.length ? 'Ein Punkt' : nr.length === 1 ? `Punkt ${nr[0]}`
    : `Punkte ${nr.slice(0, -1).join(', ')} und ${nr.at(-1)}`;
  const gemeldet = belegt.filter(b => b.x.bau.abgesetzt && b.x.bau.abgesetzt.zeit);

  const box = el('div', 'trupp-wechseln' + (belegt.length ? ' trupp-wechseln-wege' : ''));
  box.dataset.fokus = 'tipp';
  /* Das Feld „Truppführer“ steht leer da: mit dem alten Führer vorbelegt, ging
     der bei einem Wechsel auf einen anderen Trupp unbemerkt mit. Nur
     „Umbenennen“ – dort gehörten die Einträge von Anfang an dem neuen Namen –
     behält ihn, wenn das Feld leer bleibt; der Platzhalter sagt es. */
  let kopf = `<p>Dieses Gerät heißt bisher: <b>${escapeHtml(alt || 'kein Trupp eingetragen')}</b>.</p>`;
  if (belegt.length) {
    /* Je Strecke eine Zeile mit Zahlen: der Wechsel wirkt an allen Strecken des
       Geräts, und der Dialog nannte nur eine Summe. */
    kopf += '<p class="bau-warnung">Es stehen schon Eintragungen darin – was soll mit ihnen ' +
      'geschehen?</p><ul class="tw-strecken">' + belegt.map(b => `<li><b>${escapeHtml(b.x.name)}</b>` +
      ` · ${escapeHtml(b.a.trupp || b.a.name)}: ${inhaltText(b.inhalt)}` +
      (gemeldet.includes(b) ? ` – gemeldet um ${uhrzeit(b.x.bau.abgesetzt.zeit)}` : '') +
      '</li>').join('') + '</ul>' +
      (betroffen.length > 1 ? `<p class="klein">Der Wechsel gilt an allen ${betroffen.length} ` +
        'Strecken, an denen dieses Gerät baut.</p>' : '');
    /* Je Knopf ein Satz, mit dem Wort des Knopfes und dem Anlass vorn: der
       Hauptknopf hieß „Umbenennen“ und nahm Einträge mit, die der bisherige
       Trupp gebaut hatte. Keiner ist hervorgehoben: welcher stimmt, weiß nur
       der Trupp. Der erste Satz war eine Schachtel aus zwei Strichen und einem
       Nebensatz; was bei vorhandenem Abschnitt geschieht, steht jetzt unter
       dem Feld, sobald der Name feststeht. */
    kopf += '<ul class="folge-liste">' +
      '<li><b>Nur Namen korrigieren</b> – falsch gewählt: die Einträge gehören dem neuen ' +
      'Trupp und gehen mit.' + (gemeldet.length ? ' Schon Gemeldetes: erneut melden, der ' +
        'Planer ersetzt den alten Abschnitt.' : '') + '</li>' +
      '<li><b>Anderer Trupp übernimmt</b> – der andere Trupp baut weiter: die Einträge ' +
      'bleiben beim bisherigen Trupp und gehen mit der Meldung dieses Geräts nicht mehr ' +
      'hinaus.' + (gemeldet.length ? ' Schon Gemeldetes bleibt beim Planer beim bisherigen ' +
        'Trupp.' : '') + '</li></ul>';
  }
  box.innerHTML = kopf +
    (trupps.length ? '<p class="klein">Aufgetragene Trupps – antippen übernimmt den Namen ins Feld:</p>' +
      '<div class="trupp-chips" role="group" aria-label="Trupp">' +
      trupps.map(x => `<button type="button" class="trupp-chip" aria-pressed="false" ` +
        `data-trupp="${escapeHtml(x)}">${escapeHtml(x)}</button>`).join('') + '</div>' : '') +
    '<label class="feld" id="tw-trupp-feld"><span class="feld-titel">Neuer Trupp</span>' +
    '<input type="text" id="tw-trupp" placeholder="z. B. 1. FmTr" autocomplete="off"></label>' +
    '<div class="tw-ueberschneidung" aria-live="polite"></div>' +
    '<label class="feld"><span class="feld-titel">Truppführer <span class="klein">(kann ' +
    'entfallen)</span></span><input type="text" id="tw-fuehrer" ' +
    `placeholder="${escapeHtml(v.fuehrer ? `bisher: ${v.fuehrer}` : 'Name')}" autocomplete="off"></label>` +
    `<p class="klein">Falsch entschieden? ${NUR_TOUCH ? '„↶“ oben' : '„↶“ oder Strg+Z'} nimmt ` +
    'den ganzen Wechsel zurück.</p>';
  const feldTrupp = box.querySelector('#tw-trupp');
  const feldRahmen = box.querySelector('#tw-trupp-feld');
  /* Keine Pille: sie läge über dem Fußknopf „Abbrechen“. Das Feld selbst trägt
     Rahmen und Meldung. */
  const feldFehler = text => {
    feldRahmen.classList.add('feld-abgewiesen');
    let m = feldRahmen.querySelector('.feld-meldung');
    if (!m) { m = el('span', 'feld-meldung'); m.setAttribute('role', 'alert'); feldRahmen.appendChild(m); }
    m.textContent = '✖ ' + text;
    feldTrupp.focus();
  };
  /* Doppeltes zusammenführen: nur anbieten, wo es um wenige Punkte geht – bei
     vielen ist „welcher gilt“ keine Frage, die ein Haken beantwortet. */
  let zusammen = false;
  const ZUSAMMEN_HOECHSTENS = 5;
  const ueberschneidung = () => {
    const feld = box.querySelector('.tw-ueberschneidung');
    const name = aufgetragenerTrupp(s, feldTrupp.value.trim()) || feldTrupp.value.trim();
    const zeilen = [];
    let punkteGesamt = 0, warnt = false;
    if (name && belegt.length) {
      for (const b of belegt) {
        const ziel = zielIn(b.e, name);
        if (!ziel) continue;
        const u = abschnittUeberschneidung(b.x, b.a.id, ziel.id);
        let z = `<b>${escapeHtml(b.x.name)}</b>: „Nur Namen korrigieren“ hängt die Einträge in ` +
          `den vorhandenen Abschnitt von ${escapeHtml(ziel.trupp || ziel.name)}.`;
        if (u.punkte.length) {
          punkteGesamt += u.punkte.length; warnt = true;
          z += ` ${punktNr(u.punkte.map(d => d.nr).filter(Boolean))} steht in beiden ` +
            'Abschnitten – er stünde doppelt.';
        }
        for (const m of u.material) {
          warnt = true;
          const e = m.einheit ? ' ' + escapeHtml(m.einheit) : '';
          const summe = Number.isFinite(m.alt) && Number.isFinite(m.ziel)
            ? ` = ${m.alt + m.ziel}${e}` : '';
          z += ` ${escapeHtml(m.name)} ${m.alt ?? '–'}${e} + ${m.ziel ?? '–'}${e}${summe} ` +
            'wird addiert.';
        }
        zeilen.push(z);
      }
    }
    const haken = punkteGesamt > 0 && punkteGesamt <= ZUSAMMEN_HOECHSTENS;
    const html = !zeilen.length ? '' :
      `<div class="${warnt ? 'bau-warnung' : 'klein'}">` +
      zeilen.map(z => `<p>${z}</p>`).join('') + '</div>' +
      (haken ? '<label class="tw-haken"><input type="checkbox" id="tw-zusammen">' +
        '<span>Doppelte Punkte zusammenführen – es gilt der jüngere Eintrag</span></label>' : '');
    if (feld.dataset.stand === html) return;
    feld.dataset.stand = html;
    feld.innerHTML = html;
    const h = feld.querySelector('#tw-zusammen');
    if (h) { h.checked = zusammen; h.onchange = () => { zusammen = h.checked; }; }
    else zusammen = false;
  };
  /* Ein Chip trägt nur dann den gewählten Zustand, wenn das Feld ihn zeigt:
     vorher sah der einzige Chip gewählt aus, bevor jemand ihn angetippt hatte –
     Fokusring und Füllung ließen sich nicht unterscheiden. */
  const chipsNachziehen = () => {
    for (const c of box.querySelectorAll('.trupp-chip')) {
      c.setAttribute('aria-pressed',
        String(truppSchluessel(feldTrupp.value) === truppSchluessel(c.dataset.trupp)));
    }
    feldRahmen.classList.remove('feld-abgewiesen');
    feldRahmen.querySelector('.feld-meldung')?.remove();
    ueberschneidung();
  };
  for (const chip of box.querySelectorAll('.trupp-chip')) {
    chip.onclick = () => { feldTrupp.value = chip.dataset.trupp; chipsNachziehen(); };
  }
  feldTrupp.addEventListener('input', chipsNachziehen);

  const wechseln = umbenennen => {
    /* Die Schreibweise des Planers gewinnt: „1. fmtr“ legte sonst einen
       eigenen Abschnitt neben dem aufgetragenen an. */
    const eingabe = feldTrupp.value.trim();
    const neu = aufgetragenerTrupp(s, eingabe) || eingabe;
    if (!neu) { feldFehler('Erst den neuen Trupp eintragen.'); return false; }
    /* Die Chips schließen den bisherigen Trupp aus, das Feld nicht: „Anderer
       Trupp übernimmt“ unter dem eigenen Namen wäre ohne Sinn, und „Nur Namen
       korrigieren“ hätte nichts zu korrigieren. */
    if (alt && truppSchluessel(neu) === truppSchluessel(alt)) {
      feldFehler(neu === alt ? 'Das ist schon euer Trupp.'
        : 'Das ist schon euer Trupp – nur die Schreibweise weicht ab.');
      return false;
    }
    /* Leer lassen heißt bei „Namen korrigieren“: der Führer bleibt. */
    const fuehrer = box.querySelector('#tw-fuehrer').value.trim() ||
      (umbenennen && belegt.length ? v.fuehrer : '');
    /* Gerätetrupp und Abschnitt sind ein Schritt für „↶“ (`truppSchrittMerken`):
       sonst hieß der Abschnitt danach wieder „1. FmTr“, das Gerät blieb
       „2. FmTr“, und die Meldung trug null Punkte. */
    const vorherStand = store.projekt.geaendert;
    const vorherVermerk = truppAmGeraet();
    truppAmGeraetSetzen({ trupp: neu, fuehrer });
    let eigener = null;
    let zusammengefuehrt = 0;
    const doppelt = [], vereint = [], summen = [];
    store.aendern(() => {
      for (const e of betroffen) {
        /* Gibt es an dieser Strecke schon einen Abschnitt des neuen Trupps,
           wird nicht noch einer umbenannt: zwei gleichen Namens hießen beim
           Planer, sie seien einer. */
        const ziel = zielIn(e, neu);
        for (const a of bauabschnitte(e.x).filter(b => e.set.has(b.id))) {
          const n = abschnittZahlen(e.x, a.id).summe;
          if (ziel) {
            /* „Nur Namen korrigieren“ heißt: die Einträge gehörten von Anfang
               an dem neuen Trupp. Dessen Abschnitt steht schon da – also gehen
               sie dorthin. Vorher blieben sie im alten stehen, der nun als
               fremd galt, und die Meldung trug 0 Strecken, obwohl der Dialog
               „sie gehen mit“ versprach. Umgehängt wird die Zuordnung, nichts
               wird kopiert. Was dabei doppelt stünde, hat der Dialog vorher
               genannt; die Pille sagt es noch einmal. */
            if (n && umbenennen) {
              const r = eintraegeUmhaengen(e.x, a.id, ziel.id, { zusammenfuehren: zusammen });
              zusammengefuehrt += r.verschoben;
              doppelt.push(...r.doppelt.map(nr => ({ strecke: e.x.name, nr })));
              vereint.push(...r.zusammengefuehrt.map(nr => ({ strecke: e.x.name, nr })));
              summen.push(...r.material);
            }
            continue;
          }
          if (n && !umbenennen) continue;
          /* Der Name folgt dem Trupp nur, wo er ihn bisher trug – eine eigene
             Bezeichnung („Nordteil“) soll ein Wechsel nicht überschreiben. */
          if (!a.name || a.name === a.trupp || a.name === alt) a.name = neu;
          a.trupp = neu;
          if (fuehrer) a.fuehrer = fuehrer;
        }
      }
      /* Die gewählte Strecke bekommt in jedem Fall einen Abschnitt des neuen
         Trupps – sonst bliebe der Wechsel dort ohne Wirkung auf die Punkte. */
      eigener = eigenenAbschnittSichern(s, neu, fuehrer);
    }, 'bau');
    truppSchrittMerken(store.projekt, vorherStand, vorherVermerk, truppAmGeraet());
    bauabschnittAktivSetzen(eigener ? eigener.id : null);
    zeichneBauListe();
    /* Eine Überschneidung steht in der Pille, nicht nur im Dialog davor: wer
       „Nur Namen korrigieren“ tippt, hat den Satz dort womöglich nicht
       gelesen. Dann hat die Pille Warnfarbe. */
    const mehrere = (store.projekt.strecken || []).length > 1;
    const nrText = liste => liste.map(d =>
      `${mehrere ? d.strecke + ' ' : ''}Pkt. ${d.nr || '?'}`).join(', ');
    const zusatz = [
      doppelt.length ? `${nrText(doppelt)} steht jetzt doppelt` : '',
      vereint.length ? `${nrText(vereint)} zusammengeführt` : '',
      summen.length ? 'Material addiert' : ''
    ].filter(Boolean).join(' · ');
    hinweis((zusammengefuehrt
      ? `${zusammengefuehrt} ${zusammengefuehrt === 1 ? 'Eintrag' : 'Einträge'} in den ` +
        `vorhandenen Abschnitt von ${neu} übernommen – neue Punkte gehen an ${neu}`
      : `Neue Punkte gehen an ${neu}`) + (zusatz ? ` – ${zusatz}` : ''),
    doppelt.length ? 'warnung' : 'info');
  };
  /* „Abbrechen“ steht zuletzt und abgesetzt (css/app.css): erst zwei Wege, die
     Einträge umhängen oder stehen lassen, dann Abstand. Es stand links neben
     dem ersten Weg, 8 px davon, und mit dem Handschuh traf man quer einen Weg
     statt abzubrechen. */
  const fuss = [];
  if (belegt.length) {
    fuss.push({ text: 'Anderer Trupp übernimmt', tun: () => wechseln(false) });
    fuss.push({ text: 'Nur Namen korrigieren', tun: () => wechseln(true) });
    fuss.push({ text: 'Abbrechen' });
  } else {
    fuss.push({ text: 'Abbrechen' });
    fuss.push({ text: 'Wechseln', primaer: true, tun: () => wechseln(true) });
  }
  dialog({ titel: 'Trupp wechseln', inhalt: box, fuss });
  /* Der Fokus liegt auf dem Feld und nicht auf dem ersten Chip (`dialog()`
     nimmt sonst den ersten Knopf im Inhalt): dessen Ring las sich wie eine
     Wahl. Ein Fokus im Feld holt am Telefon die Tastatur – deshalb auf den
     Rahmen und nicht ins Feld. */
  /* Ohne Chips auf den Rahmen des Dialogs: der Fokus läge sonst auf dem ersten
     Fußknopf, und der ist seit der Umstellung „Anderer Trupp übernimmt“ – mit
     der Eingabetaste ein Weg, der Einträge anfasst. */
  const rahmen = box.querySelector('.trupp-chips') || box;
  rahmen.tabIndex = -1;
  setTimeout(() => { if (rahmen.isConnected) rahmen.focus({ preventScroll: true }); }, 60);
}

/**
 * Wer an diesem Gerät baut – zwei Felder im Rückmeldeblock.
 *
 * Die Frage wurde vorher nirgends gestellt: Trupp und Truppführer standen nur
 * am Bauabschnitt, und der ist freiwillig. Wer ohne Abschnitt baute – der
 * Regelfall bei einer Strecke, die ein Trupp allein macht –, setzte eine
 * Meldung ab, die niemanden nennt. Beim Planer hieß sie dann „ohne
 * Bauabschnitt“, und meldete ein zweiter Trupp an derselben Strecke, trat
 * dessen Aufnahme an die Stelle der ersten. Gewarnt wurde nur der Planer.
 *
 * Sie steht hier und nicht oben bei den Bauabschnitten, und zwar aus zwei
 * Gründen: hier WIRKT der Name – er geht in diesem Augenblick hinaus –, und
 * der Reiter trägt am Bauort keine Zeile, die nur ein Feld weiter oben
 * ankündigt. Wer Abschnitte angelegt hat, braucht ihn nicht: dann sagt der
 * Abschnitt, wer gebaut hat.
 *
 * Der Name liegt im GERÄTESPEICHER und nicht in der Planung (siehe
 * `truppAmGeraet` in `baudoku.js`) – er sagt, wer gerade am Gerät steht, und
 * geht mit der Baumeldung hinaus, nicht mit der weitergereichten Planung.
 */
function truppAmGeraetFelder() {
  const v = truppAmGeraet();
  const box = el('div', 'bau-geraet' + (v.trupp || v.fuehrer ? '' : ' bau-geraet-offen'));
  const felder = el('div', 'ba-felder');
  /* Geschrieben wird sofort und nicht über `schreib()`: der Vermerk liegt im
     Gerätespeicher und nicht in der Planung – es gibt keinen Undo-Schritt, der
     hier aufliefe. Die Liste wird erst beim nächsten Neuaufbau nachgezogen,
     damit das Feld den Fokus behält; beim Absetzen steht der Name richtig da. */
  felder.appendChild(feld('Trupp', v.trupp,
    w => truppAmGeraetSetzen({ ...truppAmGeraet(), trupp: w }),
    { platzhalter: 'z. B. 1. FmTr' }));
  felder.appendChild(feld('Truppführer', v.fuehrer,
    w => truppAmGeraetSetzen({ ...truppAmGeraet(), fuehrer: w }), {}));
  box.appendChild(felder);
  return box;
}

// ------------------------------------------- Nachtragen vom Baunachweis

/* Der Tag, mit dem ein Nachtrag beginnt: der des letzten Eintrags, sonst
   heute. Abgeschrieben wird meist am Abend desselben Tages oder am nächsten
   Morgen – und dann ist der Tag des letzten Eintrags im Gerät der Tag, an dem
   das Gerät ausfiel. */
function nachtragVorschlag(s) {
  /* Wartet ein beendeter Nachtrag auf seine Uhrzeiten, geht er an demselben
     Tag weiter – nicht an dem des letzten Eintrags vom Bauort. */
  const weiter = nachtragFortsetzTag(s);
  if (weiter) return weiter;
  const z = zuletztVomBau(s);
  const d = z && !Number.isNaN(Date.parse(z)) ? new Date(z) : new Date();
  return isoTag(d > new Date() ? new Date() : d);
}

function nachtragBeginnen(s) {
  nachtragEndeMerken('');
  nachtragSetzen(nachtragVorschlag(s));
  zeichneBauListe();
  setTimeout(() => document.querySelector('#bau-liste .bau-nachtrag')
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
}

/**
 * Den Nachtrag beenden – und SAGEN, was das heißt.
 *
 * Er endet mit dem Bau-Reiter (Festlegung der fünften Runde: sonst nähme der
 * Trupp am nächsten Morgen still mit dem Tag von gestern auf). Aber er endete
 * auch beim Neuladen und beim Reiterwechsel, ohne ein Wort – und die Zeilen,
 * die noch auf ihre Uhrzeit warteten, standen danach im Mahnton da, ohne dass
 * jemand erfuhr, warum und was zu tun ist. Die Festlegung bleibt; geändert ist,
 * dass das Ende benannt wird und die offenen Zeilen ihren Tag selbst tragen
 * (`nachtragTag` am Eintrag, Schema 20).
 *
 * Beim Reiterwechsel bleibt der Nachtrag NICHT an: die Festlegung gilt dem
 * Bau-Reiter, und ein Nachtrag, der in einem Reiter ohne Liste weiterliefe,
 * schriebe Einträge ohne Uhrzeit, ohne dass irgendwo ein Feld dafür stünde.
 * Auf der Karte (Umschalter, nicht Reiter) läuft er weiter – dort zeigt ihn
 * die Marke an der Bauleiste.
 */
export function nachtragBeenden({ absichtlich = false } = {}) {
  const tag = nachtragTag();
  if (!tag) return;
  nachtragSetzen(null);
  nachtragEndeGesagt = true;
  /* Wer „Nachtrag beenden“ drückt, weiß es: kein Block danach, der fragt. */
  nachtragEndeMerken(absichtlich ? '' : tag);
  zeichneBauListe();
  const s = baustrecke();
  const n = s ? nachtragOffene(s).length : 0;
  hinweis(`Nachtrag vom ${tagKurz(tag)} beendet – ` + (n
    ? `${n} ${n === 1 ? 'Zeile' : 'Zeilen'} ohne Uhrzeit; im Bau-Reiter „Nachtrag fortsetzen“`
    : 'neue Einträge bekommen wieder die Uhrzeit des Tipps'));
}

/* Der Tag eines Nachtrags, der ENDETE, ohne dass jemand „beenden“ drückte –
   Neuladen, Reiterwechsel, Planungsmodus. Er steht im Sitzungsspeicher, bis der
   Trupp entscheidet („Nachtrag fortsetzen“ oder „Ist gewollt“). Die Pille
   allein reichte nicht: sie war nach drei Sekunden weg, und die nächste Zeile
   vom Papier bekam still die Uhrzeit des Tipps – auch dann, wenn keine Zeile
   auf ihre Uhrzeit wartete und der Block darum gar nicht erschien. */
const NACHTRAGENDE_SCHLUESSEL = 'fbp.nachtragende.v1';
const nachtragEndeLesen = () => {
  try { return sessionStorage.getItem(NACHTRAGENDE_SCHLUESSEL) || ''; } catch { return ''; }
};
function nachtragEndeMerken(tag) {
  try {
    if (tag) sessionStorage.setItem(NACHTRAGENDE_SCHLUESSEL, tag);
    else sessionStorage.removeItem(NACHTRAGENDE_SCHLUESSEL);
  } catch { /* ohne Vermerk bleibt es bei der Pille */ }
}

/* Der Nachtrag, der LÄUFT, steht schon im Sitzungsspeicher – nicht erst, wenn
   er endet. Beim Neuladen läuft kein Code mehr, der das Ende vermerken könnte;
   enden ließ ihn nur das Verlassen des Reiters oder ein bewusstes „beenden“.
   Trugen alle Zeilen eine Uhrzeit, gab es weder Block noch Pille, und die
   nächste Zeile vom Blatt bekam die Uhrzeit des Tippens. „Beenden“ räumt den
   Vermerk wieder (`nachtragBeenden`, `nachtragBeginnen`).

   Dazu der Vermerk im GERÄT, dass hier je ein Nachtrag begonnen wurde: Zeilen
   ohne Uhrzeit kommen auch mit einer eingespielten Baumeldung herein, und der
   Planer, der nie einen Nachtrag begonnen hat, las danach „Nachtrag vom 15.10.
   beendet“ – und die Pille verdrängte die mit dem Rückgabe-Code. */
const NACHTRAGGERAET_SCHLUESSEL = 'fbp.nachtraggeraet.v1';
const nachtragAmGeraet = () => {
  try { return localStorage.getItem(NACHTRAGGERAET_SCHLUESSEL) === '1'; } catch { return false; }
};
nachtragBeobachten(() => {
  const tag = nachtragTag();
  /* Wird er im Lauf des Programms beendet, räumt das den Vermerk – wer ihn
     „ohne Zutun“ beenden lässt, tut es mit `nachtragBeenden`, das danach den
     Tag wieder einträgt. Stehen bleibt der Vermerk nur, wenn kein Code mehr
     läuft: beim Neuladen. */
  if (!tag) { nachtragEndeMerken(''); return; }
  try { localStorage.setItem(NACHTRAGGERAET_SCHLUESSEL, '1'); } catch { /* bleibt bei der Pille */ }
  nachtragEndeMerken(tag);
});

/* Ob das Ende des Nachtrags in dieser Sitzung schon genannt wurde – die Pille
   nach dem Neuladen kommt einmal und nicht bei jedem Neuaufbau der Liste. */
let nachtragEndeGesagt = false;

/* Ein Nachtrag, der nicht mehr läuft, aber Zeilen ohne Uhrzeit hinterlassen
   hat: der Block steht oben im Bau-Reiter und bietet das Fortsetzen an. Er
   steht dort, solange es solche Zeilen gibt, nicht nur einmal – die Pille
   dazu (einmal je Sitzung) ist bald weg, die Zeilen nicht. Wer die Uhrzeiten
   nicht nachträgt, weil das Blatt sie nicht kennt, lässt den Block stehen;
   er nimmt wenig Platz. */
function nachtragWiederBlock(s) {
  if (nachtragTag() || !nachtragAmGeraet()) return null;
  const offene = nachtragOffene(s);
  const geendet = nachtragEndeLesen();
  if (!offene.length && !geendet) return null;
  const tag = nachtragFortsetzTag(s) || geendet;
  if (!tag) return null;
  const n = offene.length;
  const box = el('div', 'feldgruppe bau-nachtrag-wieder');
  /* Gesagt wird, was jetzt gilt und was „fortsetzen“ bewirkt – „gilt auf ihrem
     Bautag“ las sich als Rechtsbegriff. Zwei Sätze: was neu aufgenommen wird,
     und wohin die Uhrzeit vom Blatt kommt. */
  box.appendChild(el('p', 'klein',
    `<b>Nachtrag vom ${escapeHtml(tagKurz(tag))} ist aus.</b> Neue Einträge bekommen ` +
    'jetzt wieder die Uhrzeit von jetzt. ' + (n
      ? `${n} abgeschriebene ${n === 1 ? 'Zeile hat' : 'Zeilen haben'} noch keine Uhrzeit – ` +
        `„Nachtrag fortsetzen“ geht auf dem Blatt vom ${escapeHtml(tagKurz(tag))} weiter, ` +
        'und die Uhrzeit vom Blatt kommt auf diesen Tag, nicht auf heute.'
      : `Wer weiter vom Papier abschreibt, setzt den Nachtrag fort.`)));
  const tasten = el('div', 'tastenreihe');
  tasten.appendChild(knopf('Nachtrag fortsetzen', () => {
    nachtragEndeMerken('');
    nachtragSetzen(tag);
    zeichneBauListe();
  }, 'klein primaer bau-nachtrag-an'));
  if (!n) {
    tasten.appendChild(knopf('Ist gewollt', () => {
      nachtragEndeMerken('');
      zeichneBauListe();
    }, 'klein'));
  }
  box.appendChild(tasten);
  if (!nachtragEndeGesagt) {
    nachtragEndeGesagt = true;
    /* Aus dem Aufbau heraus und nicht sofort: die Liste ist beim Neuladen noch
       nicht fertig, und die Pille käme vor dem Block, auf den sie zeigt. */
    setTimeout(() => hinweis(`Nachtrag vom ${tagKurz(tag)} beendet – ` + (n
      ? `${n} ${n === 1 ? 'Zeile' : 'Zeilen'} ohne Uhrzeit. „Nachtrag fortsetzen“ im Bau-Reiter.`
      : 'neue Einträge bekommen die Uhrzeit von jetzt.')), 80);
  }
  return box;
}

/* Der Tag, auf dem die Uhrzeit einer Zeile gilt, solange sie fehlt – leer, wenn
   die Zeile nicht vom Papier stammt oder ihre Uhrzeit hat. */
const ohneUhrTag = (s, e) => e.nachgetragen && !e.zeit ? nachtragTagVon(s, e) : '';

/* „Sa., 17.10.2026“ für einen Tag im Format des Datumsfeldes */
const NACHTRAG_RUECKTAGE = 30;   // weiter zurück fragt der Nachtrag nach dem Jahr
const tagText = iso => {
  const [j, m, t] = String(iso || '').split('-').map(Number);
  return j ? new Date(j, m - 1, t).toLocaleDateString('de-DE',
    { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
};

/**
 * Der Kopf des Nachtrags: welcher Tag, wann das Gerät ausfiel, und der Weg
 * hinaus.
 *
 * Der Bogen verspricht seit der zweiten Runde, dass sich Uhrzeit und Datum so
 * nachtragen lassen, wie sie dort stehen. Eingelöst war es nicht: „✓ wie
 * geplant“ stempelte die Uhrzeit des Abtippens, das Bauende der Dokumentation
 * war damit die Zeit am Küchentisch, der Tag war an jedem Punkt einzeln zu
 * wählen, und Meldungen kannten nur heute und gestern. Ein Zustand für die
 * ganze Abschrift statt eines Feldes je Zeile: der Tag steht EINMAL oben auf
 * dem Blatt, und so wird er auch eingegeben.
 */
function nachtragBlock(s) {
  const box = el('div', 'feldgruppe bau-nachtrag');
  box.appendChild(el('h3', 'gruppen-titel', 'Nachtrag vom Baunachweis'));
  /* Ein Satz für alle, der Rest für die erweiterte Ansicht: der fünfzeilige
     Absatz las sich in der einfachen wie Fachtext. */
  box.appendChild(el('p', 'klein',
    'Ihr schreibt vom Papier ab: neue Einträge bekommen den Tag unten, die Uhrzeit ' +
    'tragt ihr in der Zeile ein.'));
  box.appendChild(el('p', 'klein nur-erweitert',
    'Eine Uhrzeit ist freiwillig – hat das Blatt keine, bleibt sie leer. Die ' +
    'Baudokumentation nennt diese Einträge „nachgetragen“.'));
  const heute = isoTag(new Date());
  const tageZurueck = iso => Math.round(
    (new Date(`${heute}T12:00`) - new Date(`${iso}T12:00`)) / 86400000);
  const annehmen = w => { nachtragSetzen(w); zeichneBauListe(); };
  /* Geprüft wird beim Verlassen des Feldes und nur das Eindeutige schon beim
     Tippen: ein Datumsfeld meldet beim Eintippen des Jahres jede Zwischenstufe
     („0002“, „0020“ …) als Wert, und eine Rückfrage bei jeder wäre unbrauchbar.
     Was abgewiesen wird, verschwindet danach auch aus dem Feld – der abgewiesene
     Wert blieb sichtbar stehen („10/03/2027“), während der Nachtrag beim alten
     Tag blieb. */
  const tag = merkeFeld(feld('Baudatum auf dem Blatt', nachtragTag(), w => {
    /* Eine Zukunft ist nie die Zwischenstufe einer Eingabe (die Jahre davor
       liegen alle zurück), also wird sie sofort benannt. */
    if (w && w > heute) {
      hinweis(`${tagText(w)} liegt in der Zukunft – es bleibt bei ${tagText(nachtragTag())}.`, 'warnung');
      return;
    }
    if (!w || tageZurueck(w) > NACHTRAG_RUECKTAGE) return;
    if (w !== nachtragTag()) annehmen(w);
  }, { typ: 'date', klasse: 'bn-tag' }), 'nachtrag-tag');
  const datumsfeld = tag.querySelector('input');
  datumsfeld.max = heute;
  const zurueckSetzen = () => { datumsfeld.value = nachtragTag() || ''; };
  datumsfeld.addEventListener('blur', () => {
    const w = datumsfeld.value;
    if (w === nachtragTag()) return;
    /* Leeren ist keine Antwort: ein Nachtrag braucht einen Tag, und der alte
       gilt weiter. Gesagt, nicht still ignoriert. */
    if (!w) {
      zurueckSetzen();
      hinweis(`Ein Nachtrag braucht einen Tag – es bleibt bei ${tagText(nachtragTag())}. ` +
        '„Nachtrag beenden“ hört ganz auf.', 'warnung');
      return;
    }
    /* Ein Eintrag vom Bauort liegt nie in der Zukunft. Gesagt und nicht still
       auf heute gesetzt: ein Tippfehler im Jahr wurde sonst zu einem anderen
       Tag, ohne dass es jemand bemerkte. */
    if (w > heute) { zurueckSetzen(); return; }
    /* Weit zurück ist möglich – das Blatt kann eine Woche im Fahrzeug gelegen
       haben –, aber ein Zahlendreher im Jahr („2016“ statt „2026“) sieht genauso
       aus. Also die Rückfrage, mit der Spanne im Text. */
    const tage = tageZurueck(w);
    if (tage > NACHTRAG_RUECKTAGE) {
      const monate = Math.round(tage / 30.44);
      /* Dativ im Titel („Vor 40 Tagen“), Nominativ im Satz („40 Tage“): beides
         aus einem Wort gebaut, hieß es „liegt 10 Jahren zurück“. */
      const zahl = n => tage < 60 ? `${tage} ${tage === 1 ? 'Tag' : 'Tage'}`
        : monate < 36 ? `${monate} Monate` : `${n} Jahre`;
      const jahre = Math.round(monate / 12);
      const vor = tage < 60 ? `${tage} Tagen` : monate < 36 ? `${monate} Monaten` : `${jahre} Jahren`;
      /* „Stimmt das Jahr?“ nur, wenn das Datum in einem anderen Jahr liegt als
         heute: „Vor 40 Tagen – stimmt das Jahr?“ stand auch über einem Datum im
         selben Jahr, und der Zahlendreher saß dort im Monat oder Tag. */
      const anderesJahr = w.slice(0, 4) !== heute.slice(0, 4);
      dialog({
        titel: `Vor ${vor} – stimmt das ${anderesJahr ? 'Jahr' : 'Datum'}?`,
        inhalt: `<p>Das Baudatum <b>${escapeHtml(tagText(w))}</b> liegt ${escapeHtml(zahl(jahre))} zurück. ` +
          (anderesJahr ? 'Ein Zahlendreher im Jahr ist die häufigste Ursache.'
            : 'Ein Dreher im Monat oder Tag ist die häufigste Ursache.') + '</p>' +
          `<p class="klein">Bisher gilt ${escapeHtml(tagText(nachtragTag()))}.</p>`,
        schutz: 'Bitte entscheiden: Datum prüfen oder übernehmen.',
        fuss: [
          { text: 'Datum prüfen', primaer: true, tun: () => {
            zurueckSetzen();
            setTimeout(() => datumsfeld.focus({ preventScroll: true }), 60);
          } },
          { text: `Ja, ${tagKurz(w)}${w.slice(0, 4)}`, tun: () => annehmen(w) }
        ]
      });
    }
  });
  box.appendChild(tag);

  /* Der Geräteausfall steht hier, wenn die Strecke keinen Bauabschnitt hat;
     mit Abschnitten trägt jeder seinen eigenen (unter „Bauabschnitte“) –
     beim abschnittsweisen Bau fällt das Gerät des einen Trupps aus und das des
     anderen nicht. */
  if (!bauabschnitte(s).length) {
    box.appendChild(ausfallFelder(s, s.bau || {}, () => bauSichern(s)));
  } else {
    box.appendChild(el('p', 'klein',
      'Wann das Gerät ausfiel, steht je Trupp unter „Bauabschnitte und Trupps“.'));
  }
  const tasten = el('div', 'tastenreihe');
  tasten.appendChild(knopf('Nachtrag beenden', () => nachtragBeenden({ absichtlich: true }),
    'klein primaer'));
  box.appendChild(tasten);
  return box;
}

/* „Gerät ausgefallen um … nach Punkt …“ – der Kopf des Baunachweises fragt
   seit der vierten Runde danach, das Gerät konnte es nicht aufnehmen. Ab dem
   Ausfall gilt das Papier; was davor aufgenommen wurde, steht im Gerät und
   wird nicht doppelt nachgetragen. `ziel` liest, `sichern` schreibt – am
   Bau-Block muss der erst angelegt werden, am Abschnitt nicht. */
function ausfallFelder(s, ziel, sichern) {
  const box = el('div', 'bau-ausfall');
  /* Beides freiwillig, und das steht da: im Review fragte ein Erstnutzer, ob
     er die zwei Felder ausfüllen müsse, weil der Kopf des Bogens sie hat. Nur
     wenn das Gerät wirklich ausfiel, gilt ab dort das Papier. */
  box.appendChild(el('p', 'klein',
    'Nur wenn das Gerät ausfiel: ab dort gilt das Papier. Was davor aufgenommen wurde, ' +
    'steht im Gerät und wird nicht noch einmal abgeschrieben.'));
  box.appendChild(zeitWahl(ziel.ausfallZeit || '', 'Gerät ausgefallen um (freiwillig)', iso =>
    store.aendern(() => { sichern().ausfallZeit = iso; }, 'bau')));
  box.appendChild(merkeFeld(feld('nach Punkt (freiwillig)', ziel.ausfallNach || '', w =>
    store.aendern(() => { sichern().ausfallNach = w || null; }, 'bau'),
  { typ: 'select', werte: [['', '–'], ...planpunktWahl(s)] }),
  'ausfall-nach-' + (ziel.id || 'bau')));
  return box;
}

/* Die geplanten Punkte als Auswahl – „Punkt 3 · Muffe“. Die Nummer zuerst:
   auf dem Bogen steht sie in der ersten Spalte, und nach ihr wird gesucht. */
const planpunktWahl = s => s.punkte.map((pt, i) =>
  [pt.id, `Punkt ${i + 1} · ${punktartById(pt.art).name}${pt.name ? ' ' + pt.name : ''}`]);

/**
 * Einen gebauten Punkt aus einer Koordinate aufnehmen – MGRS, UTM oder GPS,
 * wie sie auf dem Baunachweis unter „abweichend“ steht.
 *
 * Der Bogen schickte den Trupp seit der zweiten Runde zu einem Feld
 * „Koordinate“, das es im Baumodus nicht gab: der Koordinatendialog ist dort
 * nur zum Ablesen, die Ortssuche springt nur an. Die gebaute Lage eines
 * abweichenden Punktes ließ sich damit nur durch Antippen nach Augenmaß
 * übernehmen – also gerade nicht so, wie sie auf dem Papier steht.
 *
 * Geschrieben wird der IST-Punkt mit der Herkunft „Papier“; der geplante
 * bleibt, wo er ist. Liegt die Eingabe weiter als `ABSEITS_SCHWELLE` vom
 * geplanten Punkt, ist ein Zahlendreher wahrscheinlicher als eine solche
 * Umgehung – übernommen wird dann erst nach einem eigenen Haken, wie bei der
 * fernen Ortung in der Punktkarte.
 */
function istKoordinateDialog(s, soll = null) {
  const nr = soll ? s.punkte.indexOf(soll) + 1 : 0;
  const box = el('div', 'ist-koordinate');
  box.innerHTML = `
    <label class="feld"><span class="feld-titel">Gebaute Lage vom Blatt</span>
      <input type="text" id="ik-eingabe" autocomplete="off"
        placeholder="32U NC 12345 67890  ·  50.9413, 6.9583">
    </label>
    <p class="klein" id="ik-status">MGRS, UTM, Dezimalgrad oder Grad/Minuten.
      ${soll ? `Der geplante Punkt ${nr} bleibt unverändert; aufgenommen wird, wo wirklich gebaut wurde.`
        : 'Der Punkt kommt als zusätzlicher Punkt hinzu.'}</p>
    <label class="feld ik-fern" hidden><input type="checkbox" id="ik-fern">
      <span class="feld-titel">Ja, so weit vom Plan entfernt gebaut</span></label>`;
  const status = box.querySelector('#ik-status');
  const fern = box.querySelector('.ik-fern');
  const eingabe = box.querySelector('#ik-eingabe');
  const haken = box.querySelector('#ik-fern');
  const standardStatus = status.innerHTML;
  /* Der Haken gilt für den Wert, bei dem er gesetzt wurde, und für keinen
     anderen. Er blieb stehen, wenn danach der Wert geändert wurde – ein
     zweiter, ebenso falscher Wert (16,80 km) ging ohne Rückfrage durch. Jede
     Änderung der Eingabe nimmt ihn zurück. */
  eingabe.addEventListener('input', () => {
    haken.checked = false;
    fern.hidden = true;
    status.innerHTML = standardStatus;
  });
  /* Gegen was gemessen wird: der geplante Punkt, dem die Lage gilt, sonst die
     nächste Stelle der geplanten Trasse. Ein Zusatzpunkt wurde nicht geprüft –
     „10.6180, 51.8050“ (Länge und Breite vertauscht) ergab „6.405,70 km neben
     der Trasse“ und wurde aufgenommen. Gibt es noch keine Trasse, gibt es
     nichts zu messen. */
  const abstandZurPlanung = k => soll ? distanz(soll, k)
    : (s.punkte.length ? abstandZurLinie(k, s.punkte) : 0);
  const uebernehmen = () => {
    const roh = eingabe.value;
    const k = parseKoordinate(roh);
    if (!k) {
      status.innerHTML = `<b class="fehlertext">${escapeHtml(koordinateFehlerText(roh))}</b>`;
      return false;
    }
    const weit = abstandZurPlanung(k);
    if (weit >= ABSEITS_SCHWELLE && !haken.checked) {
      fern.hidden = false;
      const wo = soll ? `Punkt ${nr}` : 'der Trasse';
      status.innerHTML = `<b class="fehlertext">${escapeHtml(formatLaenge(weit))} neben ${wo} ` +
        '– Zahlendreher?</b> Die Koordinate prüfen oder den Haken setzen.';
      /* Breite und Länge vertauscht? Liegt die getauschte Lage nahe an der
         Planung, ist das fast sicher der Fehler – und der Griff dazu steht
         gleich da, statt dass der Trupp zwei Zahlen von Hand umstellt. Nur für
         Gradangaben: eine MGRS-Angabe hat keine Reihenfolge, die man vertauscht. */
      const getauscht = { lat: k.lng, lng: k.lat };
      if (!/MGRS|UTM/i.test(k.format) && Math.abs(getauscht.lat) <= 90 &&
          abstandZurPlanung(getauscht) < ABSEITS_SCHWELLE) {
        const tausch = el('p', 'klein', '<b>Breite und Länge vertauscht?</b> ');
        tausch.appendChild(knopf('tauschen', () => {
          eingabe.value = `${getauscht.lat.toFixed(5)}, ${getauscht.lng.toFixed(5)}`;
          haken.checked = false;
          fern.hidden = true;
          status.innerHTML = 'Getauscht – jetzt „Übernehmen“.';
          eingabe.focus({ preventScroll: true });
        }, 'klein'));
        status.appendChild(tausch);
      }
      return false;
    }
    const a = aktiverBauabschnitt(s);
    store.aendern(() => {
      istPunktSetzen(s, k.lat, k.lng, soll
        ? { sollPunkt: soll.id, art: soll.art, name: soll.name, quelle: 'papier',
            bauweise: soll.art === 'querung' ? soll.bauweise : null, abschnitt: a ? a.id : null }
        : { quelle: 'papier', abschnitt: a ? a.id : null });
    }, 'bau');
    hinweis(soll ? `Punkt ${nr} aufgenommen (${k.format})` +
      (weit >= ABWEICHUNG_SCHWELLE ? ` – ${formatLaenge(weit)} vom geplanten Ort` : '')
      : `Zusätzlicher Punkt aufgenommen (${k.format})`);
    return true;
  };
  dialog({
    titel: soll ? `Punkt ${nr} – gebaut bei Koordinate` : 'Zusätzlicher Punkt nach Koordinate',
    inhalt: box,
    fuss: [{ text: 'Abbrechen' }, { text: 'Übernehmen', primaer: true, tun: uebernehmen }]
  });
}

/* Die Punktliste – das Stück, an dem am Bauort wirklich gearbeitet wird. Jeder
   geplante Punkt steht da, ob er bestätigt ist oder nicht; darunter, was
   zusätzlich aufgenommen wurde. */
function bauPunktBlock(s) {
  const box = el('div', 'feldgruppe bau-punkte');
  box.appendChild(el('h3', 'gruppen-titel', 'Trassenpunkte'));
  const aktiv = aktiverBauabschnitt(s);
  if (aktiv) {
    box.appendChild(el('p', 'klein bau-zuschlag',
      `Neue Punkte gehen an <b>${escapeHtml(aktiv.name)}</b>` +
      /* Der Trupp in Klammern nur, wenn er etwas hinzufügt: „2. FmTr (2. FmTr)“
         las sich wie zwei Namen. */
      (aktiv.trupp && aktiv.trupp !== aktiv.name ? ` (${escapeHtml(aktiv.trupp)})` : '') + '.'));
  }

  s.punkte.forEach((pt, i) => box.appendChild(bauPunktZeile(s, pt, i)));

  const zusaetzlich = istPunkte(s).filter(x => !x.sollPunkt);
  if (zusaetzlich.length) {
    box.appendChild(el('h4', 'bau-untertitel', 'Zusätzlich aufgenommen'));
    for (const pt of zusaetzlich) box.appendChild(bauZusatzZeile(s, pt));
  }

  const tasten = el('div', 'tastenreihe bau-tasten');
  tasten.appendChild(knopf('◉ Punkt hier', () => istPunktAusStandort(s.id, null),
    'bau-taste'));
  tasten.appendChild(knopf('✛ Punkt auf Karte', () => {
    ctx.sl.starteIstSetzen(s.id, { abschnitt: aktiv ? aktiv.id : null });
    ctx.modusAnzeigen?.();
    ctx.zurKarte?.();
    hinweis('Auf die Karte tippen, wo der Punkt wirklich liegt.');
  }, 'bau-taste'));
  if (nachtragTag()) {
    tasten.appendChild(knopf('⌖ Punkt nach Koordinate', () => istKoordinateDialog(s), 'bau-taste'));
  }
  box.appendChild(tasten);
  box.appendChild(el('p', 'klein',
    'Ein zusätzlicher Punkt ist einer, den der Plan nicht kennt – ein Mast, der ' +
    'gestellt werden musste, eine Muffe, die dazukam.'));
  /* Der Einstieg in den Nachtrag steht am Ende der Punkte und nicht oben: er
     wird einmal am Abend gebraucht und nicht an jedem Punkt, und oben kostete
     er am Telefon die Zeile, in der die erste Trassenpunktzeile steht. Der
     Baunachweis nennt ihn mit diesem Wortlaut. */
  if (!nachtragTag()) {
    const r = el('div', 'tastenreihe');
    r.appendChild(knopf('▤ Vom Baunachweis nachtragen …', () => nachtragBeginnen(s), 'klein bau-nachtrag-an'));
    box.appendChild(r);
  }
  return box;
}

/** Eine Zeile je geplantem Punkt: bestätigt oder mit den drei Griffen */
function bauPunktZeile(s, pt, i) {
  const ist = istZuSoll(s, pt.id);
  /* Eine bestätigte Zeile zeigt ihr Formular erst auf Tipp. Aufgeklappt maß
     sie 298 bis 427 px statt 116 – bei drei bestätigten Punkten wuchs der
     Reiter dadurch von 4.002 auf 4.473 px, und der Griff des nächsten Punktes
     rutschte nach jeder Bestätigung aus dem Bild. Was eingeklappt stehen
     bleibt, ist der Befund: Nummer, Art, Herkunft der Koordinate und die
     Abweichung – genau das, was der Trupp beim Überfliegen sucht. */
  const zu = !!ist && !bpOffen.has(ist.id);
  const zeile = el('div', 'bp-zeile' + (ist ? ' bestaetigt' : '') + (zu ? ' zu' : ''));
  zeile.style.setProperty('--farbe', s.farbe);
  zeile.dataset.pid = pt.id;
  const art = punktartById(pt.art);

  const kopf = el('div', 'bp-kopf');
  const titel =
    `<span class="bp-nr">${i + 1}</span>
     <span class="bp-art">${escapeHtml(art.name)}</span>` +
    (pt.name ? `<span class="bp-name">${escapeHtml(pt.name)}</span>` : '');
  if (ist) {
    const auf = el('button', 'bp-auf',
      titel + '<span class="bp-pfeil" aria-hidden="true">▾</span>');
    auf.type = 'button';
    auf.setAttribute('aria-expanded', String(!zu));
    auf.onclick = e => {
      if (schonBestaetigtWink(e, zeile, i + 1)) return;
      bpOffen.has(ist.id) ? bpOffen.delete(ist.id) : bpOffen.add(ist.id);
      const jetztZu = zeile.classList.toggle('zu');
      auf.setAttribute('aria-expanded', String(!jetztZu));
    };
    kopf.appendChild(auf);
  } else {
    kopf.innerHTML = titel;
  }
  const zeigen = el('button', 'mini-knopf bp-karte', '◎');
  zeigen.title = 'Auf der Karte zeigen';
  zeigen.onclick = () => { ctx.sl.waehle(s.id, pt.id); ctx.sl.zeigeStrecke(s.id); ctx.zurKarte?.(); };
  kopf.appendChild(zeigen);
  zeile.appendChild(kopf);

  if (ist) {
    /* Auch ein Tipp neben die Knöpfe der bestätigten Zeile antwortet. */
    zeile.addEventListener('click', e => {
      if (e.target.closest('button, input, select, a, textarea, label')) return;
      schonBestaetigtWink(e, zeile, i + 1);
    });
    const abw = distanz(pt, ist);
    const abschnitt = bauabschnittById(s, ist.abschnitt);
    const befund = el('div', 'bp-befund');
    /* Ein Punkt, der weiter als die Abseits-Schwelle vom geplanten liegt, ist
       nicht „gebaut“, sondern zu prüfen. Im Audit stand grünes „✓ gebaut“
       neben „82,49 km abweichend“ – die Farbe sagte das Gegenteil der Zahl. */
    const fraglich = abw >= ABSEITS_SCHWELLE;
    befund.innerHTML =
      (fraglich ? '<span class="bp-haken bp-pruefen">⚠ prüfen</span>'
        : '<span class="bp-haken">✓ gebaut</span>') +
      `
       <span class="bp-quelle">${escapeHtml(quelleText(ist))}</span>` +
      (uhrzeit(ist.zeit) ? `<span class="bp-zeit">${escapeHtml(uhrzeit(ist.zeit))}</span>` : '') +
      /* Wurde am Bauort etwas anderes gebaut als geplant – eine Muffe, wo ein
         Trassenpunkt stand –, steht es hier: die Art des Ist-Punktes ist die
         Aussage des Trupps, die Zeile darüber die des Plans. */
      /* Nicht bei offener Art: dort sagt „Art fehlt“ (`luecketext`) dasselbe,
         und die Zeile trug „gebaut als Art noch offen“ UND „Art fehlt“. */
      (ist.art !== 'offen' && punktartText(ist) !== punktartText(pt)
        ? `<span class="bp-istart">gebaut als ${escapeHtml(punktartText(ist))}</span>` : '') +
      (abschnitt ? `<span class="bp-trupp">${escapeHtml(abschnitt.trupp || abschnitt.name)}</span>` : '') +
      (abw >= ABWEICHUNG_SCHWELLE
        ? `<span class="bp-abweichung">${escapeHtml(formatLaenge(abw))} abweichend</span>`
        : '') +
      /* Was aufgenommen, aber nicht ausgesagt ist, steht im eingeklappten
         Befund und nicht erst im Formular darunter: sonst fiele es beim
         Überfliegen der Liste durch, und genau dort wird vor dem Absetzen
         gesucht, was noch fehlt. */
      luecketext(ist) + nachtragMarke(ist);
    zeile.appendChild(befund);

    /* Im Nachtrag steht die Uhrzeit IN der Zeile und nicht im eingeklappten
       Formular: sie ist das, was vom Blatt abgeschrieben wird, Punkt für
       Punkt, und hinter einem Tipp auf die Kopfzeile wäre sie bei jedem Punkt
       ein Griff mehr. */
    const zeitGriff = () => zeitWahl(ist.zeit, 'Gebaut um', iso =>
      store.aendern(() => { ist.zeit = iso; }, 'bau'), false, ohneUhrTag(s, ist));
    if (nachtragTag()) zeile.appendChild(zeitGriff());

    /* Alles, was über den Befund hinausgeht, steht im Formular – und das
       erscheint erst auf Tipp auf die Kopfzeile. */
    const mehr = el('div', 'bp-mehr');
    if (!nachtragTag()) mehr.appendChild(zeitGriff());
    mehr.appendChild(feld('Bemerkung', ist.bemerkung,
      w => schreib(() => { ist.bemerkung = w; }),
      { typ: 'textarea', zeilen: 2, klasse: 'bp-bemerkung',
        platzhalter: 'Was hier anders war' }));

    /* Der Trupp lässt sich am aufgenommenen Punkt nachtragen. Ohne diesen Griff
       wäre die Zuordnung nur im Augenblick der Aufnahme zu setzen – und der
       aktive Bauabschnitt ist eine Einstellung dieser Sitzung, die ein
       Neuladen am Bauort zurücksetzt. Die Hälfte derselben Arbeit stünde dann
       ohne Trupp da, und niemand käme mehr heran. */
    if (bauabschnitte(s).length) {
      mehr.appendChild(merkeFeld(feld('Gebaut von', ist.abschnitt || '', w => {
        store.aendern(() => { ist.abschnitt = w || null; }, 'bau');
      }, { typ: 'select', klasse: 'bp-trupp-wahl',
           /* Fremde Abschnitte stehen nur da, wenn der Punkt schon in einem
              liegt: wählbar ist, was diesem Gerät gehört (`waehlbareAbschnitte`). */
           werte: [['', 'ohne Bauabschnitt'],
                   ...bauabschnitte(s).filter(a => a.id === ist.abschnitt ||
                     waehlbareAbschnitte(s).includes(a)).map(a => [a.id, a.trupp || a.name])] }),
        'trupp-' + ist.id));
    }

    const tasten = el('div', 'tastenreihe');
    /* Beide Griffe ERSETZEN die Aufnahme, sie legen keine zweite an – und
       lassen, was der Trupp am Punkt eingetragen hat (`istPunktSetzen`). */
    tasten.appendChild(knopf('Standort neu holen', () =>
      istPunktAusStandort(s.id, pt.id, { ersetzt: ist.id }), 'klein'));
    tasten.appendChild(knopf('Auf Karte verschieben', () => {
      ctx.sl.starteIstSetzen(s.id, { sollPunkt: pt.id, ersetzt: ist.id,
        abschnitt: ist.abschnitt || (aktiverBauabschnitt(s) || {}).id || null });
      ctx.modusAnzeigen?.();
      ctx.zurKarte?.();
      hinweis('Auf die Karte tippen, wo der Punkt wirklich liegt.');
    }, 'klein'));
    const weg = knopf('Zurücknehmen', () => {
      store.aendern(() => {
        s.bau.punkte = s.bau.punkte.filter(x => x.id !== ist.id);
      }, 'bau');
      hinweis(`Punkt ${i + 1} wieder offen – „Rückgängig“ in der Kopfzeile holt ihn zurück`);
    }, 'klein gefahr');
    tasten.appendChild(weg);
    mehr.appendChild(tasten);
    zeile.appendChild(mehr);
    return zeile;
  }

  const tasten = el('div', 'tastenreihe bau-tasten');
  /* Die Bauweise der geplanten Querung geht mit: „wie geplant“ heißt auch
     „so gequert wie geplant“. An jeder anderen Art gibt es keine. */
  const bauweise = pt.art === 'querung' ? pt.bauweise : null;
  tasten.appendChild(knopf('✓ wie geplant', e => {
    if (aufnahmeTaub(e)) return;
    if (folgetippAmSelbenOrt(e, i + 1)) return;
    const a = aktiverBauabschnitt(s);
    /* Der nächste offene Punkt HINTER diesem: wer Punkt 3 vor Punkt 1
       bestätigt, soll nicht zu Punkt 1 zurückgerollt werden. */
    const folgender = s.punkte.slice(i + 1).find(x => !istZuSoll(s, x.id));
    ankerWunsch = folgender ? folgender.id : null;
    store.aendern(() => {
      istPunktSetzen(s, pt.lat, pt.lng,
        { sollPunkt: pt.id, art: pt.art, bauweise, name: pt.name, quelle: 'plan',
          abschnitt: a ? a.id : null });
    }, 'bau');
    ankerWunsch = null;   // der Neuaufbau lief eben; ein nicht gebauter Reiter lässt nichts stehen
    /* Die Standortaufnahme quittiert jede Aufnahme, die Bestätigung tat es
       nicht – obwohl sie denselben Eintrag erzeugt. Ohne Beleg und mit
       wanderndem Griff tippt der Trupp zweimal an dieselbe Stelle und trifft
       zwei verschiedene Punkte. */
    /* Der Rückweg steht in der Quittung: „Zurücknehmen“ selbst liegt im
       eingeklappten Befund, und im Audit fand ihn niemand, der sich eben
       vertippt hatte. Ein Knopf in der Pille wäre der falsche Ort – sie darf
       keinen Tipp abfangen (`geraete-pruefen.mjs`). */
    /* Kamen doch zwei Bestätigungen kurz hintereinander, nennt die Pille
       beide: sie sagte im Review „Punkt 2 bestätigt“, während auch Punkt 1
       eben erst bestätigt war – der Trupp nahm mit „↶“ den einen zurück und
       hielt den anderen für unberührt. */
    const jetzt = performance.now();
    bestaetigtEben = bestaetigtEben.filter(x => jetzt - x.zeit < 3200 && x.nr !== i + 1);
    bestaetigtEben.push({ nr: i + 1, zeit: jetzt });
    bestaetigtOrt = e && e.isTrusted && Number.isFinite(e.clientX)
      ? { x: e.clientX, y: e.clientY, zeit: jetzt, nr: i + 1 } : null;
    const nrn = bestaetigtEben.map(x => x.nr).sort((x, y) => x - y);
    const welche = nrn.length > 1
      ? `Punkte ${nrn.slice(0, -1).join(', ')} und ${nrn.at(-1)}` : `Punkt ${nrn[0]}`;
    if (nachtragTag()) {
      /* Im Nachtrag ist der nächste Griff die Uhrzeit dieses Punktes vom
         Blatt – sie steht jetzt in derselben Zeile. */
      /* Die Karte vorn (schmal): die Zeile ist hinter ihr, und der Verweis
         darauf führte ins Leere. */
      hinweis(document.body.classList.contains('seite-zu')
        ? `${welche} bestätigt – die Uhrzeit vom Blatt in der Liste eintragen`
        : `${welche} bestätigt – Uhrzeit vom Blatt in der Zeile eintragen`);
      setTimeout(() => document.querySelector(
        `#bau-liste .bp-zeile[data-pid="${CSS.escape(pt.id)}"] input.bm-zeit`)
        ?.focus({ preventScroll: true }), 30);
      return;
    }
    /* Oben und nicht unten: unten deckte die Pille die Zeile, die als
       Nächstes angetippt wird. */
    hinweis(`${welche} bestätigt – ${NUR_TOUCH ? '„↶“ oben' : '„↶“ oder Strg+Z'} nimmt es zurück`,
      'info oben ueber-reiter');
    naechsteOffeneZeigen(folgender ? folgender.id : null);
  }, 'bau-taste primaer'));
  tasten.appendChild(knopf('◉ hier', e => {
    if (!aufnahmeTaub(e)) istPunktAusStandort(s.id, pt.id);
  }, 'bau-taste'));
  /* „auf Karte“ wie in der Kurzanleitung, der Bauleiste und dem Blatt am
     Planpunkt: „✛ Karte“ las ein Erstnutzer im Review als einen weiteren Weg
     zum Kartenvorrat. */
  tasten.appendChild(knopf('✛ auf Karte', e => {
    if (aufnahmeTaub(e)) return;
    const a = aktiverBauabschnitt(s);
    ctx.sl.starteIstSetzen(s.id, { sollPunkt: pt.id, art: pt.art, bauweise,
      abschnitt: a ? a.id : null });
    ctx.modusAnzeigen?.();
    ctx.zurKarte?.();
    hinweis('Auf die Karte tippen, wo der Punkt wirklich liegt.');
  }, 'bau-taste'));
  /* Vom Baunachweis kommt die gebaute Lage als Koordinate – „abweichend:
     MGRS“. Nur im Nachtrag: am Bauort steht der Trupp an der Stelle und hat
     mit „◉ hier“ den genaueren Weg, und ein vierter Griff je Zeile machte die
     Liste zum Suchbild. */
  if (nachtragTag()) {
    tasten.appendChild(knopf('⌖ Koordinate', () => istKoordinateDialog(s, pt), 'bau-taste'));
  }
  zeile.appendChild(tasten);
  return zeile;
}

/* Nach „✓ wie geplant“ rollt die Liste den nächsten offenen Punkt unter den
   Finger (`naechsteOffeneZeigen`) – und der zweite Tipp eines Doppeltipps
   bestätigte im Review Punkt 1 UND Punkt 2. Die Aufnahmegriffe der Liste
   nehmen deshalb kurz danach keinen Fingertipp an; was das Programm auslöst
   (`isTrusted` falsch), meint den Griff. Dieselbe Frist wie am Blatt der
   Karte. */
const AUFNAHME_SPERRE_MS = 400;
/* Quer und niedrig (Telefon, 375–390 px hoch) bleibt die Sperre länger: dort
   rollt die Liste nach der Bestätigung weiter, und ein zweiter Tipp nach rund
   580 ms bestätigte im Review den nächsten Punkt blind (Punkte 2 und 3), weil
   er unter derselben Fingerstelle stand. Hochkant genügen die 400 ms; die
   längere Frist überall zu setzen, bremste das Weitertippen im Rhythmus. */
const AUFNAHME_SPERRE_QUER_MS = 700;
const FOLGETIPP_MS = 1500;
function aufnahmeSperreMs() {
  try {
    return matchMedia('(orientation: landscape) and (max-height: 500px)').matches
      ? AUFNAHME_SPERRE_QUER_MS : AUFNAHME_SPERRE_MS;
  } catch { return AUFNAHME_SPERRE_MS; }
}
/* Rhythmisches Weitertippen traf nach zwei Bestätigungen eine Zeile, die schon
   bestätigt war, und nichts zeigte es an (Stresstest). Ein Tipp auf eine
   bestätigte Zeile gleich nach einer Bestätigung blitzt deshalb auf und sagt,
   warum nichts geschah – und klappt sie nicht auf, denn das war nicht gemeint.
   Später gilt der Tipp wie immer. Gibt true zurück, wenn er verbraucht ist. */
function schonBestaetigtWink(e, zeile, nr) {
  const letzte = bestaetigtEben.length ? bestaetigtEben.at(-1).zeit : -Infinity;
  if (!e || !e.isTrusted || performance.now() - letzte > FOLGETIPP_MS) return false;
  tippWink(zeile);
  hinweis(`Punkt ${nr} ist schon bestätigt`, 'info oben ueber-reiter');
  return true;
}
/* Die Zeile, an der der nächste Neuaufbau der Bau-Liste den Rollstand festhält
   (`zeichneBauListe`); gesetzt wird sie vor der Bestätigung, gelesen und
   geleert beim Neuaufbau. */
let ankerWunsch = null;
let bestaetigtEben = [];   // { nr, zeit } – die Bestätigungen der letzten Sekunden
/* Wo der Finger bei der letzten Bestätigung lag. Hochkant gilt die kurze
   Tippsperre (400 ms, siehe oben); ein zweiter Tipp nach 450 bis 850 ms kam
   durch und bestätigte blind den Punkt, den die Liste inzwischen unter die
   Fingerstelle gerollt hatte (Stresstest: Punkte 5, 7, 9 bei Abständen von
   350 und 750 ms). Die Sperre zu verlängern bremste das rhythmische
   Weitertippen, das hochkant gewollt ist. Stattdessen zählt der Ort: derselbe
   Fleck binnen 1,2 s ist der Nachhall eines Doppeltipps, ein Tipp woanders
   oder später ist Absicht. */
let bestaetigtOrt = null;
const FOLGEORT_MS = 1200;
const FOLGEORT_PX = 24;
function folgetippAmSelbenOrt(e, nr) {
  const o = bestaetigtOrt;
  if (!o || !e || !e.isTrusted || !Number.isFinite(e.clientX) || o.nr === nr) return false;
  if (performance.now() - o.zeit >= FOLGEORT_MS) return false;
  if (Math.hypot(e.clientX - o.x, e.clientY - o.y) > FOLGEORT_PX) return false;
  tippWink(e.target);
  hinweis(`Punkt ${o.nr} ist schon bestätigt – für Punkt ${nr} noch einmal tippen`, 'info oben ueber-reiter');
  return true;
}
function aufnahmeTaub(e) {
  const letzte = bestaetigtEben.length ? bestaetigtEben.at(-1).zeit : -Infinity;
  const taub = !!e && e.isTrusted && performance.now() - letzte < aufnahmeSperreMs();
  if (taub) tippWink(e.target);
  return taub;
}

/* Nach jeder Bestätigung rückt der nächste offene Punkt ins Bild. Die Liste
   ist zu diesem Zeitpunkt schon neu gebaut – `store.aendern` benachrichtigt
   sofort –, gesucht wird deshalb im fertigen Baum. */
function naechsteOffeneZeigen(pid) {
  const offen = pid && document.querySelector(
    `#bau-liste .bp-zeile[data-pid="${CSS.escape(pid)}"]:not(.bestaetigt)`);
  if (!offen) return;
  /* Gerollt wird nur, wenn der Punkt nicht ohnehin im Bild steht: die
     Bestätigung hält den Rollstand (`ankerWunsch`), und ein Zentrieren hätte
     beim ersten Punkt die ganze Liste unter dem Finger bewegt (im Review von
     1100 auf 2500 und zurück). */
  const kasten = offen.closest('.reiter-inhalt');
  const k = kasten && kasten.getBoundingClientRect();
  const r = offen.getBoundingClientRect();
  if (k && r.top >= k.top && r.bottom <= k.bottom) return;
  /* Ragt nur der Fuß der Zeile über den Rand, bleibt der Rollstand stehen:
     Zentrieren schob quer die Liste um rund 110 px und damit den „✓ wie
     geplant“ des nächsten Punktes genau unter die Fingerstelle, die eben
     getippt hatte. Gerollt wird nur, wenn der Kopf der Zeile nicht im Bild ist,
     und dann so wenig wie möglich. */
  if (k && r.top >= k.top && r.top < k.bottom - 24) {
    /* … solange die Griffe der Zeile ganz im Bild stehen. Erschien das rote
       Band des Speicherfehlers, schrumpfte die Liste um 130 px, und der Kopf
       der nächsten Zeile stand noch im Bild, ihre Griffe aber halb unter der
       Liste-Karte-Leiste (Stresstest, 390×844): der Trupp musste erst rollen.
       Dann rollt die Liste gerade so weit, dass die Griffe mit etwas Luft über
       der Leiste stehen – nicht zentriert, das wäre wieder der Sprung unter
       die Fingerstelle. */
    const griffe = offen.querySelector('.bau-tasten');
    const g = griffe && griffe.getBoundingClientRect();
    if (!g || g.bottom <= k.bottom - 12) return;
    kasten.scrollBy({ top: Math.ceil(g.bottom - (k.bottom - 12)), behavior: 'smooth' });
    return;
  }
  offen.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/** Eine Zeile je zusätzlich aufgenommenem Punkt */
/* Tag und Uhrzeit eines Eintrags, nachträglich zu setzen – für alles, was
   vom Meldeblock oder vom Baunachweis abgeschrieben wird. Die Uhrzeit allein
   genügte nicht: wer nach Mitternacht oder am nächsten Morgen nachträgt, bekam
   das Datum des Eintippens, und ein Bau über zwei Tage stand mit falschen
   Zeiten in der Dokumentation. Zur Wahl stehen die letzten Tage und der Tag
   des Eintrags selbst – das ist der Regelfall, und ein Kalender wäre dafür am
   Handy ein Umweg. Für alles davor steht „anderer Tag …“ am Ende der Liste und
   öffnet ein Datumsfeld: im Audit lag ein Baunachweis eine Woche im Fahrzeug,
   bevor jemand nachtrug, und der früheste wählbare Tag war vorgestern.
   Geändert wird bei `change`, nicht bei jedem Anschlag: die Liste sortiert
   nach der Zeit und zöge die Zeile sonst unter dem Finger weg. */
function zeitWahl(iso, titel, setzen, knapp = false, tagVorgabe = '') {
  /* Im Nachtrag steht auch an der Meldung die volle Wahl: dort wird von einem
     Blatt abgeschrieben, das eine Woche im Fahrzeug lag, und die Regel der
     knappen Zeile („nie in der Zukunft, sonst gestern“) kennt nur zwei Tage.
     Dasselbe gilt für eine Zeile, die vom Papier stammt und ihre Uhrzeit noch
     nicht hat (`tagVorgabe`) – auch nachdem der Nachtrag beendet ist: die
     knappe Regel hätte „14:20“ auf heute oder gestern gelegt statt auf den
     Bautag. */
  if (knapp && !nachtragTag() && !tagVorgabe) return zeitWahlKnapp(iso, titel, setzen);
  const box = el('div', 'zeit-wahl');
  box.appendChild(el('span', 'feld-titel', escapeHtml(titel)));
  /* Ohne Zeit beginnt die Wahl beim Tag vom Blatt: der Eintrag hat dann noch
     keine Uhrzeit, und der Tag ist der, von dem abgeschrieben wird – am
     Eintrag selbst gemerkt (`tagVorgabe`), sonst der des laufenden Nachtrags.
     Nie heute: nach Neuladen oder Reiterwechsel stand sonst „heute“ in der
     Wahl, und „14:20“ landete einen Tag nach dem Bau. */
  const vorgabeTag = tagVorgabe || nachtragTag();
  const vorgabe = vorgabeTag ? new Date(`${vorgabeTag}T12:00`) : new Date();
  const basis = iso && !Number.isNaN(Date.parse(iso)) ? new Date(iso) : vorgabe;
  const tage = new Map();
  const heute = new Date();
  for (let i = 3; i >= 0; i--) {
    const d = new Date(heute); d.setDate(d.getDate() - i);
    tage.set(d.toDateString(), d);
  }
  if (!tage.has(basis.toDateString())) tage.set(basis.toDateString(), basis);
  const tag = document.createElement('select');
  tag.className = 'zw-tag';
  tag.setAttribute('aria-label', `${titel}: Tag`);
  const gestern = new Date(heute); gestern.setDate(gestern.getDate() - 1);
  [...tage.values()].sort((a, b) => a - b).forEach(d => {
    const op = document.createElement('option');
    op.value = d.toDateString();
    op.textContent = d.toDateString() === heute.toDateString() ? 'heute'
      : d.toDateString() === gestern.toDateString() ? 'gestern'
      : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
    op.selected = d.toDateString() === basis.toDateString();
    tag.appendChild(op);
  });
  const ANDERER = 'anderer';
  const anderer = document.createElement('option');
  anderer.value = ANDERER;
  anderer.textContent = 'anderer Tag …';
  tag.appendChild(anderer);

  /* Das Datumsfeld erscheint nur auf Wahl und verschwindet mit ihr: dauerhaft
     daneben stünde ein drittes Feld in jeder Punktkarte, für einen Fall von
     hundert. Nach vorn ist es begrenzt – ein Eintrag vom Bauort liegt nie in
     der Zukunft. */
  /* Leer und nicht mit dem bisherigen Tag vorbelegt: wer im Wähler genau
     diesen Tag antippte, löste kein `change` aus, und es wurde nichts
     geschrieben – ohne jede Rückmeldung. */
  const datum = document.createElement('input');
  datum.type = 'date';
  datum.className = 'zw-datum';
  datum.hidden = true;
  datum.max = isoTag(heute);
  datum.value = '';
  datum.setAttribute('aria-label', `${titel}: anderer Tag`);

  const zeit = document.createElement('input');
  zeit.type = 'time';
  zeit.className = 'bm-zeit';
  zeit.value = iso ? uhrzeit(iso) || '' : '';
  zeit.setAttribute('aria-label', `${titel}: Uhrzeit`);
  const uebernehmen = () => {
    const [h, min] = zeit.value.split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(min)) { zeit.value = iso ? uhrzeit(iso) || '' : ''; return; }
    /* Eine Uhrzeit, bevor ein anderer Tag gewählt ist, wurde still verworfen:
       das Feld zeigte sie, gespeichert war nichts. Sie gilt jetzt auf dem
       bisherigen Tag, und die Meldung sagt das – wer einen anderen meinte,
       wählt ihn danach, und die Uhrzeit wandert mit. */
    if (tag.value === ANDERER) {
      tag.value = basis.toDateString();
      datum.hidden = true;
      hinweis(`Uhrzeit auf ${tag.selectedOptions[0]?.textContent || 'dem bisherigen Tag'} ` +
        'übernommen – für einen anderen Tag erst das Datum wählen.', 'warnung');
    }
    const d = new Date(tag.value);
    d.setHours(h, min, 0, 0);
    setzen(d.toISOString());
  };
  tag.addEventListener('change', () => {
    if (tag.value === ANDERER) {
      datum.hidden = false;
      datum.focus({ preventScroll: true });
      return;
    }
    datum.hidden = true;
    if (zeit.value) uebernehmen();
  });
  const datumGewaehlt = () => {
    const [j, m, t] = datum.value.split('-').map(Number);
    if (!j || !m || !t) return;
    const d = new Date(j, m - 1, t);
    /* Ein Tag in der Zukunft wurde still auf heute gesetzt – und ein
       Tippfehler im Jahr stand dann als heutiger Eintrag da. Jetzt wird es
       gesagt, und das Feld bleibt zur Berichtigung offen. */
    if (d > heute) {
      hinweis(`${d.toLocaleDateString('de-DE')} liegt in der Zukunft – ein Eintrag vom ` +
        'Bauort liegt nie in der Zukunft.', 'warnung');
      datum.value = '';
      return;
    }
    /* Der gewählte Tag wird ein Eintrag der Liste wie die übrigen – so steht
       er dort, bis die Zeile neu gebaut wird, und „anderer Tag …“ bleibt frei
       für den nächsten Griff daneben. */
    let op = [...tag.options].find(o => o.value === d.toDateString());
    if (!op) {
      op = document.createElement('option');
      op.value = d.toDateString();
      op.textContent = d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
      const danach = [...tag.options].find(o => o.value !== ANDERER && new Date(o.value) > d) || anderer;
      tag.insertBefore(op, danach);
    }
    tag.value = op.value;
    datum.hidden = true;
    datum.value = '';
    if (zeit.value) uebernehmen();
  };
  /* `input` und `change`: je nach Browser kommt der fertige Tag aus dem
     Wähler als das eine oder das andere. Doppelt schreibt das nicht – nach
     dem ersten ist das Feld wieder leer. */
  datum.addEventListener('change', datumGewaehlt);
  datum.addEventListener('input', datumGewaehlt);
  /* Kein Zurückspringen beim Verlassen des Datumsfeldes: am Telefon nimmt der
     Datumswähler des Systems den Fokus, und ein Rücksprung auf „blur“ schlösse
     das Feld, bevor ein Tag gewählt ist. Solange „anderer Tag …“ steht, wird
     schlicht nichts geschrieben. */
  zeit.addEventListener('change', uebernehmen);
  box.append(tag, zeit, datum);
  return box;
}

/** „2026-10-04“ für ein Datumsfeld, in der Zeitzone des Geräts */
function isoTag(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* In der Meldungszeile ist kein Platz für ein Tagesfeld: gestapelt machte es
   jede Zeile doppelt so hoch, und der Bau-Reiter lief über seine Schwelle.
   Dort gilt eine Regel statt einer Wahl: eine Meldung liegt nie in der
   Zukunft. Wer um 8 Uhr morgens „14:20“ nachträgt, meint gestern – genau
   der Fall aus dem Audit, der Nachtrag nach Mitternacht oder am nächsten Tag.
   Liegt der Tag nicht heute, steht er klein unter der Uhrzeit. */
function zeitWahlKnapp(iso, titel, setzen) {
  const box = el('span', 'zeit-wahl knapp');
  const zeit = document.createElement('input');
  zeit.type = 'time';
  zeit.className = 'bm-zeit';
  zeit.value = iso ? uhrzeit(iso) || '' : '';
  zeit.setAttribute('aria-label', `${titel}: Uhrzeit`);
  zeit.addEventListener('change', () => {
    const [h, min] = zeit.value.split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(min)) { zeit.value = iso ? uhrzeit(iso) || '' : ''; return; }
    /* Gerechnet wird von heute aus, nicht vom bisherigen Tag der Meldung: wer
       sich um 07:15 zu 23:50 vertippte, landete auf gestern, und die
       Berichtigung auf 07:00 blieb dort stehen – zurück kam man nur über ↶. */
    const d = new Date();
    d.setHours(h, min, 0, 0);
    if (d.getTime() > Date.now() + 60000) d.setDate(d.getDate() - 1);
    setzen(d.toISOString());
  });
  box.appendChild(zeit);
  const d = iso ? new Date(iso) : null;
  if (d && !Number.isNaN(d.getTime()) && d.toDateString() !== new Date().toDateString()) {
    const gestern = new Date(); gestern.setDate(gestern.getDate() - 1);
    box.appendChild(el('span', 'zw-tagtext', d.toDateString() === gestern.toDateString() ? 'gestern'
      : escapeHtml(d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }))));
  }
  return box;
}

/** Die offene Angabe eines aufgenommenen Punktes als Marke für die Liste –
 *  leer, wenn nichts fehlt */
function luecketext(ist) {
  if (ist.art === 'offen') return '<span class="bp-luecke">Art fehlt</span>';
  if (ist.art === 'querung' && !ist.bauweise) {
    return '<span class="bp-luecke">Bauweise fehlt</span>';
  }
  return '';
}

/* Was vom Papier kam, sagt es in der Zeile – und ob die Uhrzeit vom Blatt
   schon übernommen ist. Ohne sie steht der Eintrag in der Dokumentation ohne
   Zeit da, und genau das ist beim Abschreiben die Lücke, die übersehen wird. */
function nachtragMarke(eintrag) {
  if (!eintrag.nachgetragen) return '';
  /* Ohne Uhrzeit steht der Eintrag im Mahnton nicht mehr da: sie ist freiwillig
     (der Bogen trägt nicht immer eine), und „Uhrzeit fehlt“ in Gelb las sich
     als Mangel, den es zu beheben gilt. Gesagt wird, was ist und was es für den
     Eintrag heißt. */
  return eintrag.zeit ? '<span class="bp-nachgetragen">nachgetragen</span>'
    : '<span class="bp-nachgetragen bp-ohne-uhr">Uhrzeit nicht eingetragen – kann leer bleiben</span>';
}

function bauZusatzZeile(s, pt) {
  const zeile = el('div', 'bp-zeile bestaetigt bp-zusatz');
  zeile.style.setProperty('--farbe', s.farbe);
  const kopf = el('div', 'bp-kopf');
  kopf.innerHTML =
    `<span class="bp-nr">+</span>
     <span class="bp-art">${escapeHtml(punktartText(pt))}</span>
     <span class="bp-quelle">${escapeHtml(quelleText(pt))}</span>` +
    (uhrzeit(pt.zeit) ? `<span class="bp-zeit">${escapeHtml(uhrzeit(pt.zeit))}</span>` : '') +
    luecketext(pt) + nachtragMarke(pt);
  const zeigen = el('button', 'mini-knopf bp-karte', '◎');
  zeigen.title = 'Auf der Karte zeigen';
  zeigen.onclick = () => { ctx.karte.setView([pt.lat, pt.lng], Math.max(ctx.karte.getZoom(), 16)); ctx.zurKarte?.(); };
  kopf.appendChild(zeigen);
  zeile.appendChild(kopf);

  const felder = el('div', 'bp-felder');
  /* Zuerst die Frage, ob der Punkt überhaupt ein zusätzlicher ist. Über die
     Bauleiste aufgenommen, landet jede Aufnahme hier – sie kann nicht wissen,
     welchen geplanten Punkt der Trupp meint. Wer den Bogen später durchgeht,
     räumt es hier auf: die offenen Punkte stehen mit ihrer Entfernung zu
     diesem, der nächstliegende zuerst. Gewählt bleibt „zusätzlicher Punkt“,
     bis jemand etwas anderes sagt. */
  const offeneSoll = offeneSollPunkte(s, pt);
  if (offeneSoll.length) {
    felder.appendChild(merkeFeld(feld('Gehört zu', '', w => {
      store.aendern(() => istSollZuordnen(s, pt, w || null), 'bau');
    }, { typ: 'select', klasse: 'bp-soll-wahl',
         werte: [['', 'zusätzlicher Punkt'],
                 ...offeneSoll.map(e => [e.punkt.id,
                   `Punkt ${e.nr}${e.punkt.name ? ' ' + e.punkt.name : ''} – ${formatLaenge(e.weg)}`])] }),
      'sollwahl-' + pt.id));
  }
  /* Hier steht „Art noch offen“ mit zur Wahl: der aufgenommene Punkt kommt mit
     ihr aus der Aufnahme, und sie muss im Feld lesbar dastehen – als Lücke, die
     jemand füllt, und nicht als Wert, der zufällig oben in der Liste steht. */
  felder.appendChild(merkeFeld(feld('Art', pt.art, w => {
    store.aendern(() => istArtSetzen(pt, w), 'bau');
  }, { typ: 'select', werte: PUNKTARTEN.map(a => [a.id, a.name]) }), 'art-' + pt.id));
  /* Die Bauweise nur an der Querung – dieselbe Regel wie am geplanten Punkt
     und auf der Punktkarte. „nicht angegeben“ ist eine eigene Wahl: der Trupp
     hat sie dann nicht eingetragen, und das steht so auf dem Bogen. */
  if (pt.art === 'querung') {
    felder.appendChild(merkeFeld(feld('Bauweise', pt.bauweise || '', w => {
      store.aendern(() => { pt.bauweise = w || null; }, 'bau');
    }, { typ: 'select', werte: [['', 'nicht angegeben'],
                                 ...QUERUNG_BAUWEISEN.map(b => [b.id, b.name])] }),
      'bauweise-' + pt.id));
  }
  felder.appendChild(feld('Bezeichnung', pt.name, w => schreib(() => { pt.name = w; }),
    { platzhalter: 'z. B. Mast an der Scheune' }));
  felder.appendChild(zeitWahl(pt.zeit, 'Aufgenommen um', iso =>
    store.aendern(() => { pt.zeit = iso; }, 'bau'), false, ohneUhrTag(s, pt)));
  zeile.appendChild(felder);
  zeile.appendChild(feld('Bemerkung', pt.bemerkung, w => schreib(() => { pt.bemerkung = w; }),
    { typ: 'textarea', zeilen: 2, klasse: 'bp-bemerkung' }));

  const tasten = el('div', 'tastenreihe');
  tasten.appendChild(knopf('Löschen', () => {
    store.aendern(() => { s.bau.punkte = s.bau.punkte.filter(x => x.id !== pt.id); }, 'bau');
    hinweis('Punkt gelöscht – „Rückgängig“ in der Kopfzeile holt ihn zurück');
  }, 'klein gefahr'));
  zeile.appendChild(tasten);
  return zeile;
}

/* Was der Truppführer dem S 6 meldet, steht am Ende der Liste: die Abweichung
   im Klartext. Sie ist keine Bemerkung zu einem Punkt, sondern die Aussage
   über den Auftrag – „zwingend nötige Abweichungen muß er umgehend dem S 6
   melden“ (Hdb Feldfernkabelbau, 1.3.2). */
function bauSchlussBlock(s, k) {
  const box = el('div', 'feldgruppe bau-schluss');
  box.appendChild(el('h3', 'gruppen-titel', 'Abweichungen vom Auftrag'));

  if (k.abweichungen.length || k.abseits.length) {
    const auf = el('ul', 'bau-abwliste');
    for (const a of k.abweichungen.slice(0, 8)) {
      const nr = s.punkte.indexOf(a.soll) + 1;
      auf.appendChild(el('li', '',
        `Punkt ${nr}: <b>${escapeHtml(formatLaenge(a.meter))}</b> vom geplanten Ort`));
    }
    for (const a of k.abseits.filter(x => !x.soll).slice(0, 8)) {
      const name = a.ist.name || `${punktartText(a.ist)} ${uhrzeit(a.ist.zeit)}`.trim();
      auf.appendChild(el('li', '',
        `Zusätzlich (${escapeHtml(name)}): <b>${escapeHtml(formatLaenge(a.meter))}</b> neben der Trasse`));
    }
    box.appendChild(auf);
  } else if (k.laengeFraglich) {
    box.appendChild(el('p', 'bau-warnung',
      `Die gebaute Trasse ist mit ${escapeHtml(formatLaenge(k.laenge))} weit länger als die geplante.`));
  } else if (k.istPunkte) {
    box.appendChild(el('p', 'klein',
      `Kein aufgenommener Punkt liegt mehr als ${ABWEICHUNG_SCHWELLE} m vom geplanten entfernt.`));
  }

  box.appendChild(feld('Meldung an den S 6 (Führungsstelle)', (s.bau && s.bau.abweichung) || '',
    w => schreib(() => { bauSichern(s).abweichung = w; }),
    { typ: 'textarea', zeilen: 3,
      platzhalter: 'Was vom Auftrag abweicht und warum' }));

  if (k.fehlend && k.stand.id !== 'offen') {
    box.appendChild(el('p', 'bau-warnung',
      `${k.fehlend} ${k.fehlend === 1 ? 'geplanter Punkt ist' : 'geplante Punkte sind'} ` +
      'noch nicht bestätigt.'));
  }
  return box;
}

/* Was an einer Strecke an Baudokumentation hängt, in einem Satzteil. Gebraucht
   beim Löschen: „0 aufgenommene Punkte“ stimmte zwar, verschwieg aber den
   gefüllten Materialbogen, die Meldungen und die Übergabe – und die sind am
   Bauort entstanden und nicht zu wiederholen. */
function bauUmfangText(s) {
  const teile = [];
  const zaehl = (n, ein, viele) => { if (n) teile.push(`${n} ${n === 1 ? ein : viele}`); };
  zaehl(istPunkte(s).length, 'aufgenommener Punkt', 'aufgenommene Punkte');
  zaehl(materialzeilen(s).length, 'Materialzeile', 'Materialzeilen');
  zaehl(baumeldungen(s).length, 'Baumeldung', 'Baumeldungen');
  zaehl(pruefzeilen(s).length, 'geprüfter Stamm', 'geprüfte Stämme');
  const u = s.bau && s.bau.pruefung;
  if (u && (u.uebergabeAn || u.uebergabeZeit)) teile.push('die Übergabe');
  if (s.bau && s.bau.abweichung) teile.push('die Meldung an den S 6');
  return teile.length ? teile.join(', ') : 'der begonnene Bogen';
}

// --------------------------------------------------- Materialnachweis

/* Der Bogen des Bautrupps: was wirklich verbaut wurde. Alle Katalogzeilen
   stehen da, auch die leeren – er ist eine Abhakliste und kein Formular, und
   wer am Bauort eine Zeile sucht, die nicht angezeigt wird, weil noch nichts
   drinsteht, sucht vergeblich. Gespeichert wird trotzdem nur, was ausgefüllt
   ist (`materialSetzen` in `baudoku.js`).

   Gebucht wird auf den Bauabschnitt, der oben aktiv ist. Das ist derselbe
   Schalter, der auch die aufgenommenen Punkte zuordnet – zwei getrennte
   Umschalter für dieselbe Frage („wer trägt hier ein?“) wären am Bauort einer
   zu viel. */
function bauMaterialBlock(s, k) {
  const box = el('div', 'feldgruppe bau-material');
  box.appendChild(el('h3', 'gruppen-titel', 'Materialnachweis'));

  const aktiv = aktiverBauabschnitt(s);
  const abschnitte = bauabschnitte(s);
  if (abschnitte.length) {
    box.appendChild(el('p', 'klein',
      aktiv
        ? `Eintragungen gehen auf <b>${escapeHtml(aktiv.name)}</b>. Unter „Bauabschnitte“ umschalten.`
        : 'Kein Bauabschnitt gewählt – Eintragungen gelten für die ganze Strecke. ' +
          'Unter „Bauabschnitte“ lässt sich einer wählen.'));
  }

  const abschnittId = aktiv ? aktiv.id : null;
  const summe = abschnitte.length ? materialSumme(s) : null;
  const soll = materialSoll(kennzahlen(s));

  for (const gruppe of MATERIALGRUPPEN) {
    const zeilen = MATERIALKATALOG.filter(m => m.gruppe === gruppe.id && !m.mehrfach);
    if (!zeilen.length) continue;
    box.appendChild(el('h4', 'bau-untertitel', escapeHtml(gruppe.name)));
    const raster = el('div', 'mat-raster');
    for (const eintrag of zeilen) {
      raster.appendChild(materialFeld(s, eintrag, abschnittId, soll, summe));
    }
    box.appendChild(raster);
  }

  /* Die freien Zeilen stehen am Ende und werden einzeln angelegt: „Sonstiges“
     ist keine Menge, sondern ein Gegenstand, der im Katalog fehlt – und davon
     können mehrere anfallen. */
  box.appendChild(el('h4', 'bau-untertitel', 'Sonstiges'));
  const frei = materialzeilen(s).filter(z => z.artikel === 'sonstiges' &&
    (z.abschnitt || null) === abschnittId);
  for (const z of frei) box.appendChild(freieMaterialZeile(s, z));

  /* Die freien Zeilen der ÜBRIGEN Bauabschnitte stehen nur als Hinweis da.
     Eine Katalogzeile verrät sich über die Fußnote „über alle Abschnitte“;
     eine freie hat keine Zeile, in der das stünde, und wäre sonst vom Bogen
     verschwunden, während sie in Datei und Link weiterreist. */
  const fremd = materialzeilen(s).filter(z => z.artikel === 'sonstiges' &&
    (z.abschnitt || null) !== abschnittId);
  if (fremd.length) {
    const wo = z => {
      const a = bauabschnittById(s, z.abschnitt);
      return a ? a.name : 'ohne Bauabschnitt';
    };
    box.appendChild(el('p', 'klein',
      `Anderswo eingetragen: ` + fremd.map(z =>
        `${escapeHtml(z.bemerkung || 'ohne Bezeichnung')} ` +
        `(${escapeHtml(wo(z))}${Number.isFinite(z.menge) ? ', ' + z.menge : ''})`
      ).join(', ') + '.'));
  }

  const tasten = el('div', 'tastenreihe');
  tasten.appendChild(knopf('+ Zeile', () => {
    store.aendern(() => materialFreiAnlegen(s, abschnittId), 'bau');
  }, 'klein'));
  box.appendChild(tasten);
  return box;
}

/* Ein Mengenfeld einer Katalogzeile. Nicht vorbelegt: eine vorausgefüllte
   Menge, die niemand ändert, ist keine Dokumentation, sondern eine Abschrift
   des Plans. Das Soll steht deshalb NEBEN dem Feld und nicht darin – und nur
   an der Kabelzeile, denn nur dort hat die Planung wirklich eine Zahl. */
function materialFeld(s, eintrag, abschnittId, soll, summe) {
  const zeile = materialzeile(s, eintrag.id, abschnittId);
  const wert = zeile && Number.isFinite(zeile.menge) ? zeile.menge : '';
  /* Die Fussnote steht NEBEN dem Feld und nicht in ihm: `.feld-einheit` hängt
     absolut am unteren Rand des Labels, und ein weiteres Kind darin schöbe die
     Einheit aus dem Eingabefeld heraus nach unten. */
  const rahmen = el('div', 'mat-zeile');
  rahmen.appendChild(feld(eintrag.name, wert, w => {
    schreib(() => materialSetzen(s, eintrag.id, abschnittId, w));
  }, { typ: 'number', min: 0, step: 1, einheit: eintrag.einheit, tausender: true }));

  const fuss = [];
  if (soll && soll.artikel === eintrag.id) {
    /* In der Einheit der Zeile und nicht über `formatLaenge()`: das Feld
       darüber nimmt Meter, und „542,37 km“ daneben verleitete dazu, 542 zu
       tippen. Gerundet wird auf ganze Meter – der Bedarf ist eine Schätzung
       mit Bauzuschlag, Nachkommastellen täuschten Genauigkeit vor. */
    fuss.push(`Bedarf laut Planung ${materialMengeText(Math.round(soll.menge), eintrag.einheit)}`);
  }
  /* Die Summe über alle Bauabschnitte steht nur dann daneben, wenn sie etwas
     anderes sagt als das Feld darüber – sonst wiederholte sie es. */
  if (summe && summe.has(eintrag.id) && summe.get(eintrag.id) !== wert) {
    fuss.push(`über alle Abschnitte ${materialMengeText(summe.get(eintrag.id), eintrag.einheit)}`);
  }
  if (fuss.length) rahmen.appendChild(el('span', 'mat-fuss', escapeHtml(fuss.join(' · '))));

  /* Ein Zahlendreher fällt neben dem Bedarf auf – wenn jemand hinsieht. Im
     Audit stand 31.200 m Feldkabel ohne Wimpernzucken neben „Bedarf 3.120 m“
     und wäre so in die Baudokumentation gegangen. Gewarnt wird ab dem
     Doppelten: darunter liegen Reserven und Umwege, darüber fast immer eine
     Null zu viel. Gesperrt wird nichts – der Trupp weiß, was verbraucht ist. */
  if (soll && soll.artikel === eintrag.id && soll.menge > 0) {
    const warn = el('span', 'mat-warnung');
    /* Auch nach unten: eine Null zu wenig („312“ statt „3.120“) blieb ohne
       jede Warnung. Solange gebaut wird, ist weniger als der Bedarf aber der
       Normalfall – gewarnt wird deshalb, wenn die Zehnfache Menge genau in den
       Bedarf fiele, oder wenn die Strecke als fertig gemeldet ist. */
    const fertig = ['gebaut', 'uebergeben'].includes(s.bau && s.bau.stand);
    const pruefen = text => {
      const gelesen = zahlLesen(text, true);
      const z = gelesen.zahl;
      const zuViel = Number.isFinite(z) && z > 2 * soll.menge + 100;
      const nullFehlt = Number.isFinite(z) && z > 0 && z * 10 >= soll.menge * 0.7 &&
        z * 10 <= soll.menge * 2;
      const zuWenig = Number.isFinite(z) && z > 0 && z < soll.menge / 2 && (nullFehlt || fertig);
      /* Bruchteile eines Meters. „1,450“ ist die Schreibweise, die die
         Anwendung selbst für 1.450 m benutzt – nur mit Komma statt Punkt, und
         gespeichert wurde still 1,45 m neben einem Bedarf von 8.653 m. Weder
         „zu viel“ noch „eine Null vergessen“ schlug an. Wer Kabel in Metern
         abliest, schreibt keine Nachkommastellen unter 10 m und keinen Wert
         unter einem Hundertstel des Bedarfs. Angeboten wird das Tausendfache
         nur, wo die Schreibweise es nahelegt – genau drei Stellen hinter dem
         Komma, wie hinter einem Tausenderpunkt –, und übernommen nur auf Tipp.
         An der Nähe zum Bedarf lässt es sich nicht festmachen: mit mehreren
         Bauabschnitten trägt jeder nur einen Teil davon. */
      const kommaStellen = /^\d+,(\d+)$/.exec(gelesen.text);
      const mitBruch = !!kommaStellen || /\.\d/.test(gelesen.text);
      const bruchteil = eintrag.einheit === 'm' && Number.isFinite(z) && z > 0 &&
        ((z < 10 && mitBruch) || z < soll.menge / 100);
      const gemeint = Math.round(z * 1000);
      const vorschlag = bruchteil && !!kommaStellen && kommaStellen[1].length === 3;
      if (bruchteil) {
        warn.hidden = false;
        warn.textContent = `⚠ ${z.toLocaleString('de-DE', { maximumFractionDigits: 3 })} m – ` +
          (vorschlag ? `gemeint ${materialMengeText(gemeint, 'm')}?`
            : z < 10 && mitBruch ? 'Bruchteile eines Meters, stimmt die Menge?'
              : 'unter 1 % des Bedarfs, stimmt die Menge?');
        if (vorschlag) {
          const griff = knopf(`${materialMengeText(gemeint, 'm')} übernehmen`, () => {
            ein.value = zahlText(gemeint);
            ein.dispatchEvent(new Event('input', { bubbles: true }));
          }, 'klein');
          griff.classList.add('mat-uebernehmen');
          warn.appendChild(griff);
        }
        return;
      }
      warn.hidden = !zuViel && !zuWenig;
      warn.textContent = zuViel
        ? `⚠ ${String(Math.round(z / soll.menge * 10) / 10).replace('.', ',')}-fach des Bedarfs – Zahlendreher?`
        : zuWenig
          ? `⚠ nur ${Math.round(z / soll.menge * 100)} % des Bedarfs – ${nullFehlt ? 'eine Null vergessen?' : 'stimmt die Menge?'}`
          : '';
    };
    const ein = rahmen.querySelector('input');
    if (ein) ein.addEventListener('input', () => pruefen(ein.value));
    /* Nach einer abgewiesenen Eingabe setzt das Feld beim Verlassen den alten
       Wert zurück – ohne `input`-Ereignis. Die Warnung, die an diesem Wert
       hing, war dann weg, obwohl der Zahlendreher noch dastand. */
    if (ein) ein.addEventListener('blur', () => setTimeout(() => pruefen(ein.value), 0));
    pruefen(String(wert));
    rahmen.appendChild(warn);
  }
  return rahmen;
}

/* Eine freie Zeile: Bezeichnung, Menge, und der Griff zum Löschen. Sie trägt
   ihre Bezeichnung in der Bemerkung – der Katalog kennt sie ja nicht. */
function freieMaterialZeile(s, z) {
  const rahmen = el('div', 'mat-freizeile');
  rahmen.appendChild(feld('Bezeichnung', z.bemerkung,
    w => schreib(() => { z.bemerkung = w; }),
    { platzhalter: 'was im Katalog fehlt' }));
  /* Dieselbe Prüfung wie bei einer Katalogzeile, nur an der Zeile statt am
     Artikel: eine negative Menge schriebe sich hier sonst ungeprüft in die
     Planung und fiele beim nächsten Laden still wieder heraus. */
  rahmen.appendChild(feld('Menge', Number.isFinite(z.menge) ? z.menge : '',
    w => schreib(() => { z.menge = mengeOderNichts(w); }),
    { typ: 'number', min: 0, tausender: true }));
  const weg = el('button', 'mini-knopf gefahr', '✕');
  weg.title = 'Zeile löschen';
  /* Das Kreuz steht 8 px neben dem Mengenfeld und wirkt sofort. Die Meldung
     nennt deshalb den Rückweg – dieselbe Zusage wie beim Löschen eines
     Bauabschnitts. Eine Rückfrage steht hier nicht: sie käme bei jeder
     Freizeile, und am Bauort ist ein Dialog teurer als ein Satz. */
  weg.onclick = () => {
    store.aendern(() => materialZeileLoeschen(s, z.id), 'bau');
    hinweis('Zeile gelöscht – „Rückgängig“ in der Kopfzeile holt sie zurück');
  };
  rahmen.appendChild(weg);
  return rahmen;
}

/* Menge mit Einheit, geschütztes Leerzeichen dazwischen. Nicht mit
   `mengenText()` weiter oben zu verwechseln – das rechnet Bytes in kB und MB
   um und hat mit dem Materialnachweis nichts zu tun. */
function materialMengeText(zahl, einheit) {
  const n = Number(zahl).toLocaleString('de-DE', { maximumFractionDigits: 1 });
  return einheit ? `${n} ${einheit}` : n;
}

// ------------------------------------------------------ Baumeldungen

/* „Nach einer abgesprochenen Anzahl Kabellängen oder nach befohlener Zeit ist
   eine Baumeldung an die Anfangsstelle durchzugeben“ (Hdb Feldfernkabelbau,
   3.5). Der Knopf trägt die Uhrzeit von selbst ein: am Bauort wird gemeldet
   und weitergebaut, und eine Zeit, die jemand nachträglich schätzt, ist keine
   Bauzeit. Der Text kommt danach – oder gar nicht. */
function bauMeldungBlock(s) {
  const box = el('div', 'feldgruppe bau-meldungen');
  box.appendChild(el('h3', 'gruppen-titel', 'Baumeldungen'));

  const meldungen = meldungenNachZeit(s);
  if (!meldungen.length) {
    box.appendChild(el('p', 'klein',
      'Nach jeder Kabellänge oder nach befohlener Zeit ist eine Baumeldung an ' +
      'die Anfangsstelle durchzugeben (Hdb Feldfernkabelbau, 3.5). Wer sie hier ' +
      'mitschreibt, hat am Ende die Bauzeiten. Vermerkt wird nur auf diesem Gerät – ' +
      'die Meldung selbst geht per Funk.'));
  }

  const aktiv = aktiverBauabschnitt(s);
  for (const m of meldungen) {
    const zeile = el('div', 'bm-zeile');
    zeile.dataset.mid = m.id;
    const a = bauabschnittById(s, m.abschnitt);
    if (a) zeile.style.setProperty('--farbe', a.farbe);
    /* Die Uhrzeit ist vorbelegt, aber nicht fest. Wer am Bauort ohne Gerät
       gebaut und auf dem Meldeblock mitgeschrieben hat, trägt abends nach –
       und bekam bisher die Uhrzeit des Eintippens statt der Bauzeit, alle
       Meldungen mit derselben Abendzeit. Geändert wird beim Verlassen des
       Feldes (`change`), nicht bei jedem Tastendruck: die Liste sortiert nach
       der Zeit und zöge die Zeile sonst unter dem Finger weg. */
    if (nachtragTag()) zeile.classList.add('bm-nachtrag');
    zeile.appendChild(zeitWahl(m.zeit, 'Meldung', iso =>
      store.aendern(() => { m.zeit = iso; }, 'bau'), true, ohneUhrTag(s, m)));
    const textFeld = merkeFeld(feld('', m.text, w => schreib(() => { m.text = w; }),
      { platzhalter: 'Was gemeldet wurde' }), 'meldung-' + m.id);
    /* Eine Meldung, deren Text beim Verlassen leer ist, geht – aus demselben
       Grund wie beim Entwurf. Das ✕ einer leeren Zeile fragt ohnehin nicht
       nach; hier fällt nur der Tipp weg, an den niemand denkt. */
    textFeld.querySelector('input').addEventListener('change', e => {
      if (String(e.target.value).trim()) return;
      formularSchreiben();
      store.aendern(() => baumeldungLoeschen(s, m.id), 'bau');
      hinweis(`Leere Meldung entfernt – ${RUECKGAENGIG_TEXT}`);
    });
    zeile.appendChild(textFeld);
    const weg = el('button', 'mini-knopf gefahr', '✕');
    weg.title = 'Meldung löschen';
    const loeschen = () => {
      store.aendern(() => baumeldungLoeschen(s, m.id), 'bau');
      hinweis(`Meldung gelöscht – ${RUECKGAENGIG_TEXT}`);
    };
    /* Eine leere Zeile geht ohne Frage – sie ist meist ein Doppeltipp. Eine
       mit Text ist mitgeschriebene Bauzeit und wird nachgefragt: im Audit war
       genau die gefüllte Zeile mit einem Tipp fort, weil das ✕ der leeren
       daneben stand. */
    weg.onclick = () => {
      if (!String(m.text || '').trim()) { loeschen(); return; }
      dialog({
        titel: 'Meldung löschen?',
        inhalt: `<p>${escapeHtml(uhrzeit(m.zeit) || '')} – „${escapeHtml(m.text)}“</p>`,
        fuss: [{ text: 'Abbrechen' }, { text: 'Löschen', gefahr: true, tun: loeschen }]
      });
    };
    zeile.appendChild(weg);
    if (a) zeile.appendChild(el('span', 'bm-abschnitt', escapeHtml(a.name)));
    box.appendChild(zeile);
  }
  if (meldungEntwurf && meldungEntwurf.sid === s.id) box.appendChild(meldungEntwurfZeile(s));

  const tasten = el('div', 'tastenreihe bau-tasten');
  /* „Meldung jetzt“ las sich wie ein Funkspruch, der hinausgeht – im Audit
     glaubte der Trupp, die Anfangsstelle habe die Meldung. Der Knopf schreibt
     aber nur die Uhrzeit auf diesem Gerät mit. Das sagen Knopf und Pille. */
  /* Der Knopf legt noch keine Meldung an, sondern eine Zeile zum Schreiben:
     die Uhrzeit des Tipps steht darin fest, in die Planung kommt sie mit dem
     ersten Zeichen. Vorher stand die Meldung sofort leer da – wer unterbrochen
     wurde, fand sie danach als „1 leere Meldung“ im Rückmeldeblock und beim
     Planer als Baumeldung ohne Inhalt. Eine Zeit ohne Wortlaut sagt nicht, was
     gemeldet wurde, und ist deshalb keine.

     Ein zweiter Tipp legt keine zweite Zeile an, sondern setzt das
     Schreibzeichen in die erste – im Audit ergab ein Doppeltipp zwei leere
     Meldungen, 160 ms auseinander. Die Uhrzeit bleibt die des ersten Tipps.

     Kein Hinweis in der Pille: sie lag im Audit über dem Feld „Meldung an den
     S 6“. Was der Knopf tut, steht im Einführungstext des Blocks. */
  tasten.appendChild(knopf('Meldung mitschreiben', () => {
    if (!meldungEntwurf || meldungEntwurf.sid !== s.id) {
      /* Im Nachtrag ohne Uhrzeit: die steht auf dem Blatt, und die des Tipps
         wäre die des Abschreibens. */
      meldungEntwurf = { sid: s.id, zeit: nachtragTag() ? '' : new Date().toISOString(),
        abschnitt: aktiv ? aktiv.id : null, nachtragTag: nachtragTag() || '' };
      zeichneBauListe();
    }
    setTimeout(() => document.querySelector('.bm-entwurf .feld input')?.focus(), 60);
  }, 'klein primaer bau-taste'));
  box.appendChild(tasten);
  return box;
}

/* Die Zeile, die „Meldung mitschreiben“ aufschlägt. Sie lebt in der Sitzung
   und nicht in der Planung: ein Neuaufbau der Liste – ein Punkt kommt an, der
   Stand wechselt – zeichnet sie wieder hin, ein Neuladen nimmt sie mit, und
   zurück bleibt nichts Leeres. */
let meldungEntwurf = null;
function meldungEntwurfZeile(s) {
  const e = meldungEntwurf;
  const zeile = el('div', 'bm-zeile bm-entwurf' + (nachtragTag() ? ' bm-nachtrag' : ''));
  const a = bauabschnittById(s, e.abschnitt);
  if (a) zeile.style.setProperty('--farbe', a.farbe);
  let m = null;
  zeile.appendChild(zeitWahl(e.zeit, 'Meldung', iso => {
    if (m) store.aendern(() => { m.zeit = iso; }, 'bau');
    else e.zeit = iso;
  }, true, e.zeit ? '' : (e.nachtragTag || '')));
  const textFeld = merkeFeld(feld('', '', w => {
    /* Wird der Text wieder ganz gelöscht, ist es wieder ein Entwurf – mit der
       Uhrzeit des ersten Tipps. Sonst blieb eine leere Meldung stehen, die es
       nach der Festlegung „angelegt wird mit dem ersten Zeichen“ nicht geben
       soll, und sie ging so mit der Rückmeldung zum Planer. */
    if (m && !String(w).trim()) {
      const leer = m;
      m = null;
      formularSchreiben();
      meldungEntwurf = { sid: s.id, zeit: leer.zeit, abschnitt: leer.abschnitt,
        nachtragTag: leer.nachtragTag || '' };
      store.aendern(() => baumeldungLoeschen(s, leer.id), 'formular');
      ein.dataset.bauFeld = 'meldung-entwurf';
      delete zeile.dataset.mid;
      return;
    }
    if (m) { schreib(() => { m.text = w; }); return; }
    if (!String(w).trim()) return;
    /* Mit dem ersten Zeichen wird es eine Meldung. Geschrieben wird als
       Formulareingabe: die Liste bleibt stehen, und das Feld, in dem gerade
       getippt wird, mit ihr – ein Neuaufbau risse am Telefon die laufende
       Wortergänzung ab. Nur wenn der Stand dabei von „noch nicht begonnen“ auf
       „im Bau“ springt, zeichnet die Liste neu, sonst stünde oben der alte. */
    const standWechsel = !s.bau || s.bau.stand === 'offen';
    meldungEntwurf = null;
    store.aendern(() => {
      m = baumeldungAnlegen(s, w, e.abschnitt);
      m.zeit = e.zeit;
      /* Der Entwurf wurde im Nachtrag aufgeschlagen, der inzwischen endete:
         die Meldung bleibt, was sie war – abgeschrieben, ohne Uhrzeit, mit dem
         Tag vom Blatt. */
      if (!e.zeit && e.nachtragTag && !m.nachgetragen) {
        m.nachgetragen = new Date().toISOString();
        m.nachtragTag = e.nachtragTag;
      }
      /* Die Marke, unter der ein Neuaufbau das Feld wiederfindet, ist ab
         jetzt die der Meldung. */
      ein.dataset.bauFeld = 'meldung-' + m.id;
    }, standWechsel ? 'bau' : 'formular');
    zeile.dataset.mid = m.id;
    if (standWechsel) {
      setTimeout(() => {
        const f = document.querySelector(`.bm-zeile[data-mid="${CSS.escape(m.id)}"] .feld input`);
        if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
      }, 0);
    }
  }, { platzhalter: 'Was gemeldet wurde' }), 'meldung-entwurf');
  const ein = textFeld.querySelector('input');
  zeile.appendChild(textFeld);
  const weg = el('button', 'mini-knopf gefahr', '✕');
  weg.title = 'Meldung verwerfen';
  weg.onclick = () => {
    if (m) store.aendern(() => baumeldungLoeschen(s, m.id), 'bau');
    else { meldungEntwurf = null; zeichneBauListe(); }
  };
  zeile.appendChild(weg);
  if (a) zeile.appendChild(el('span', 'bm-abschnitt', escapeHtml(a.name)));
  return zeile;
}

// -------------------------------------------------- Prüfen und Übergeben

/* Der Nachweis, ohne den die Baudokumentation eine Notiz bleibt. Nach 3.5 sind
   bei fertiggestellter Kabelleitung auf allen Leitungsstämmen des
   Feldfernkabels Messungen vorzunehmen, bei Verbindungs- und Anschlusskabel
   alle Stämme durch Sprechproben zu prüfen; erst wenn die befohlenen
   Übernahmemessungen abgeschlossen sind, ist die Übergabe beendet.

   Deshalb stehen Prüfung und Übergabe in EINEM Block: zwei getrennte ließen
   offen, worauf sich das „abgeschlossen“ bezieht. */
function bauUebergabeBlock(s, k) {
  const box = el('div', 'feldgruppe bau-uebergabe');
  box.appendChild(el('h3', 'gruppen-titel', 'Prüfung und Übergabe'));

  const zeilen = pruefzeilen(s).filter(zaehltZurUebergabe);
  if (!zeilen.length) {
    box.appendChild(el('p', 'klein',
      'Auf allen Leitungsstämmen sind Messungen vorzunehmen, bei Verbindungs- ' +
      'und Anschlusskabel alle Stämme durch Sprechproben zu prüfen ' +
      '(Hdb Feldfernkabelbau, 3.5).'));
  }

  for (const z of zeilen) {
    box.appendChild(pruefZeile(s, z));
  }

  const tasten = el('div', 'tastenreihe');
  tasten.appendChild(knopf('+ Stamm', () => {
    store.aendern(() => pruefzeileAnlegen(s), 'bau');
  }, 'klein'));
  box.appendChild(tasten);

  const u = k.uebergabe;
  const felder = el('div', 'bu-felder');
  /* Empfänger und Zeitpunkt zeichnen die Liste neu: an ihnen hängt die
     Warnung darunter. Über `schreib()` geschrieben (Grund „formular“) bliebe
     sie stehen, bis etwas anderes einen Neuaufbau auslöst – der Truppführer
     trüge die Übergabe ein und sähe nicht, dass ein Stamm noch offen ist.
     Der Fokus wird über die Marke gerettet, sonst wäre kein Feld in einem Zug
     zu tippen. */
  /* Wer übergibt, ist aus „Wer baut?“ schon bekannt. Im Audit blieb
     „Übergeben durch“ leer, und die Baudokumentation ging ohne
     Verantwortlichen hinaus. Eingetragen wird der Truppführer mit dem
     Empfänger, solange das Feld leer ist – änderbar bleibt es. */
  const geraet = truppAmGeraet();
  felder.appendChild(merkeFeld(feld('Übergeben an', u.an,
    w => store.aendern(() => {
      const pr = pruefungSichern(s);
      pr.uebergabeAn = w;
      if (w && !pr.uebergabeName && geraet.fuehrer) pr.uebergabeName = geraet.fuehrer;
    }, 'bau'),
    { platzhalter: 'Einheit, für die gebaut wurde' }), 'uebergabe-an'));
  felder.appendChild(zeitfeld('Zeitpunkt', u.zeit,
    w => store.aendern(() => { pruefungSichern(s).uebergabeZeit = w; }, 'bau'),
    'uebergabe-zeit'));
  felder.appendChild(feld('Übergeben durch', u.durch,
    w => schreib(() => { pruefungSichern(s).uebergabeName = w; }),
    { platzhalter: geraet.fuehrer || 'Truppführer' }));
  box.appendChild(felder);

  /* Die Warnung nennt den Grund und nicht nur den Zustand: „noch nicht
     übergeben“ sagt dem Truppführer nicht, was ihm fehlt. */
  if (u.durchgefallen) {
    box.appendChild(el('p', 'bau-warnung',
      `${u.durchgefallen} ${u.durchgefallen === 1 ? 'Stamm ist' : 'Stämme sind'} ` +
      'nicht bestanden – die Leitung wird nicht übergeben, bevor das behoben ist.'));
  } else if (u.uebergeben && u.offen) {
    box.appendChild(el('p', 'bau-warnung',
      `${u.offen} ${u.offen === 1 ? 'Stamm ist' : 'Stämme sind'} noch nicht geprüft. ` +
      'Übergeben ist die Leitung erst, wenn die befohlenen Übernahmemessungen ' +
      'abgeschlossen sind (3.5).'));
  } else if (u.uebergeben && !u.zeilen) {
    box.appendChild(el('p', 'bau-warnung',
      'Übergeben ohne eine einzige Prüfzeile. Nach 3.5 gehört die Messung oder ' +
      'die Sprechprobe vor die Übergabe.'));
  }
  /* Der Weg zurück zum Stand. Nach „Übergabe erfassen“ springt der Reiter
     hierher, und der Stand blieb „im Bau“ – der Trupp musste nach oben und
     „übergeben“ neu wählen, und eine vollständig erfasste Übergabe kam beim
     Planer als Bau ohne Abschluss an. Steht Empfänger und Zeitpunkt da, wird
     der Stand hier angeboten; fehlt die Prüfung, fragt die bekannte Rückfrage
     oben (sie hängt am Auswahlfeld und nennt, was fehlt). */
  if (u.uebergeben && k.stand.id !== 'uebergeben') {
    const r = el('div', 'tastenreihe');
    r.appendChild(knopf('Stand auf „übergeben“ setzen', () => {
      const wahl = document.querySelector('.bau-stand select');
      if (wahl) {
        wahl.value = 'uebergeben';
        wahl.dispatchEvent(new Event('change', { bubbles: true }));
        wahl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 'klein primaer'));
    box.appendChild(r);
  }

  /* Die Entstörung steht hinter der Übergabe und nicht zwischen den Stämmen:
     dort läse sich eine durchgefallene Nachmessung als fehlende Übernahme. */
  const nachmessungen = pruefzeilen(s).filter(z => z.entstoerung);
  if (nachmessungen.length) {
    box.appendChild(el('h4', 'pz-entstoerung', 'Entstörung'));
    const offen = offeneStoerungen(s);
    if (offen.length) {
      box.appendChild(el('p', 'bau-warnung',
        `Störung nicht behoben: ${escapeHtml(offen.map(z => stammText(s, z) || 'ein Stamm').join('; '))}. ` +
        'Nach der Reparatur noch einmal nachmessen.'));
    }
    for (const z of nachmessungen) box.appendChild(pruefZeile(s, z));
  }
  return box;
}

/* Eine Prüfzeile. `bestanden` ist dreiwertig, und das Auswahlfeld zeigt das
   auch so: „noch offen“ ist ein Zustand und nicht die Abwesenheit einer
   Entscheidung. Zwei Werte zwängen eine ungeprüfte Leitung in eines der beiden
   Lager, und am Bauort ist genau dieser Unterschied der Punkt. */
function pruefZeile(s, z) {
  const zeile = el('div', 'pz-zeile' + (z.bestanden === false ? ' gefallen' : ''));
  zeile.dataset.pz = z.id;
  const felder = el('div', 'pz-felder');
  felder.appendChild(feld('Stamm', z.stamm, w => schreib(() => { z.stamm = w; }),
    { platzhalter: 'z. B. Stamm 1' }));
  felder.appendChild(merkeFeld(feld('Art', z.art,
    w => store.aendern(() => { z.art = w; }, 'bau'),
    { typ: 'select', werte: PRUEFARTEN.map(a => [a.id, a.name]) }), 'pruefart-' + z.id));
  felder.appendChild(merkeFeld(feld('Ergebnis',
    z.bestanden === true ? 'ja' : (z.bestanden === false ? 'nein' : 'offen'),
    w => store.aendern(() => {
      const neu = w === 'ja' ? true : (w === 'nein' ? false : null);
      /* Ein neues Ergebnis ist eine neue Messung und trägt ihre Zeit. Die Zeile
         behielt die Zeit der ersten: wer eine durchgefallene Leitung repariert
         und dieselbe Zeile auf „bestanden“ stellt, meldete damit eine Messung
         von VOR der Reparatur – beim Planer gewinnt die spätere Zeit
         (`pruefungZusammenfuehren`), und „durchgefallen“ blieb stehen. Eine vom
         Papier abgeschriebene Zeile trägt die Uhrzeit vom Blatt und behält sie. */
      if (neu !== null && neu !== z.bestanden && !z.nachgetragen) z.zeit = new Date().toISOString();
      z.bestanden = neu;
    }, 'bau'),
    { typ: 'select', werte: [['offen', 'noch offen'], ['ja', 'bestanden'], ['nein', 'nicht bestanden']] }),
    'bestanden-' + z.id));
  felder.appendChild(feld('Prüfer', z.pruefer, w => schreib(() => { z.pruefer = w; }), {}));
  /* Teilstrecke aus den geplanten Punkten, gespeichert als Kennung – wie beim
     Bauabschnitt. Ein inzwischen gelöschter Punkt steht mit seiner alten Nummer
     in der Auswahl, sonst zeigte das Feld „Anfang“ für ein Stück, das dort
     nicht beginnt. */
  const grenze = (titel, f, leer) => {
    const werte = [['', leer], ...planpunktWahl(s)];
    if (z[f] && !werte.some(([w]) => w === z[f])) {
      werte.push([z[f], teilstreckeText(s, { vonPunkt: z[f] }).replace('ab ', '')]);
    }
    return merkeFeld(feld(titel, z[f] || '',
      w => store.aendern(() => { z[f] = w || null; }, 'bau'),
      { typ: 'select', werte }), `pz-${f}-${z.id}`);
  };
  felder.appendChild(grenze('von Punkt', 'vonPunkt', 'Anfang'));
  felder.appendChild(grenze('bis Punkt', 'bisPunkt', 'Ende'));
  /* Bei der Sprechprobe gibt es nichts abzulesen – die drei Felder stünden dort
     leer und sähen vergessen aus. Was schon drinsteht, bleibt sichtbar. */
  for (const m of MESSGROESSEN) {
    if (z.art === 'sprechprobe' && !Number.isFinite(z[m.feld])) continue;
    felder.appendChild(feld(`${m.name} (${m.einheit})`, z[m.feld],
      w => schreib(() => { z[m.feld] = w === '' ? null : w; }), { typ: 'number', min: 0 }));
  }
  felder.appendChild(feld('Bemerkung', z.ergebnis,
    w => schreib(() => { z.ergebnis = w; }), {}));
  zeile.appendChild(felder);

  if (z.entstoerung) {
    const u = uebergabewertZu(s, z);
    const wert = u && messwertText(u);
    zeile.appendChild(el('p', 'klein pz-vergleich', wert
      ? `Bei der Übergabe (${escapeHtml(teilstreckeText(s, u) || 'ganze Leitung')}): <b>${escapeHtml(wert)}</b>`
      : 'Kein Übergabewert zu diesem Stamm eingetragen.'));
  }

  /* Die Uhrzeit der Prüfung ist ein Feld wie an Punkt und Meldung. Sie stand
     hier nur als Text und war die Zeit, zu der „+ Stamm“ getippt wurde – beim
     Nachtragen vom Bogen also der Abend, und die Übernahmemessung lag in der
     Dokumentation nach der Übergabe. */
  zeile.appendChild(zeitWahl(z.zeit, 'Geprüft um', iso =>
    store.aendern(() => { z.zeit = iso; }, 'bau'), false, ohneUhrTag(s, z)));
  const fuss = el('div', 'pz-abschluss');
  fuss.appendChild(el('span', 'klein', z.nachgetragen ? 'vom Papier nachgetragen' : ''));
  /* Erst nach der Übergabe: davor ist eine zweite Messung keine Entstörung,
     sondern dieselbe Zeile mit neuem Ergebnis. */
  const stand = uebergabestand(s);
  if (!z.entstoerung && (stand.uebergeben || (s.bau && s.bau.stand === 'uebergeben'))) {
    fuss.appendChild(knopf('Störung: nachmessen', () => {
      let neu;
      store.aendern(() => { neu = entstoerungAnlegen(s, z); }, 'bau');
      requestAnimationFrame(() => {
        const ziel = document.querySelector(`#bau-liste [data-pz="${CSS.escape(neu.id)}"]`);
        if (ziel) ziel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }, 'klein'));
  }
  const weg = el('button', 'mini-knopf gefahr', '✕');
  weg.title = 'Stamm löschen';
  const loeschen = () => {
    store.aendern(() => pruefzeileLoeschen(s, z.id), 'bau');
    hinweis('Stamm gelöscht – „Rückgängig“ in der Kopfzeile holt ihn zurück');
  };
  /* Ein Stamm mit Ergebnis, Messwert oder Prüfer ist die Übernahmemessung
     selbst – und ging mit einem Tipp. Dieselbe Regel wie bei der Meldung: leer
     ohne Frage, gefüllt mit Rückfrage, die nennt, was verloren ginge. */
  weg.onclick = () => {
    const inhalt = [
      z.bestanden === true ? 'bestanden' : z.bestanden === false ? 'nicht bestanden' : '',
      messwertText(z),
      String(z.pruefer || '').trim() && `Prüfer ${String(z.pruefer).trim()}`
    ].filter(Boolean);
    if (!inhalt.length) { loeschen(); return; }
    dialog({
      titel: `${String(z.stamm || '').trim() || 'Stamm'} löschen?`,
      inhalt: `<p>${escapeHtml(inhalt.join(' · '))}</p>`,
      fuss: [{ text: 'Abbrechen' }, { text: 'Löschen', gefahr: true, tun: loeschen }]
    });
  };
  fuss.appendChild(weg);
  zeile.appendChild(fuss);
  return zeile;
}

// ---------------------------------------------------- Baumeldung schicken

/* Der Block liest Material, Meldungstexte und alles, was in den Kurzcode
   eingeht – und genau das schreibt sich über Formularfelder, die die Liste
   nicht neu aufbauen (`schreib`, Grund „formular“). Im Audit stand deshalb
   „Noch offen: Material, 1 leere Meldung“ unter einem ausgefüllten Bogen, bis
   jemand neu lud. Nachgeführt wird nur dieser Block, und nur, wenn er sich
   ändert; tippt jemand gerade in seinen Feldern (Trupp, Truppführer), bleibt
   er stehen, sonst risse der Neuaufbau das Feld unter dem Finger weg. */
export function rueckwegNachfuehren() {
  const alt = document.querySelector('#bau-liste .bau-rueckweg');
  if (!alt || alt.contains(document.activeElement)) return;
  const s = baustrecke();
  if (!s) return;
  const neu = bauRueckwegBlock(s);
  if (neu.innerHTML !== alt.innerHTML) alt.replaceWith(neu);
}

/* Der Rückweg. Er steht im Baumodus ganz unten, weil er ans Ende des Bauens
   gehört – und er steht dort auch dann, wenn an dieser Strecke noch gar nichts
   aufgenommen ist: die Meldung geht über ALLE Strecken, an denen der Trupp
   gearbeitet hat, nicht nur über die gerade gewählte. Ein Trupp, der drei
   Strecken gebaut hat, soll nicht drei Meldungen schicken müssen. */
function bauRueckwegBlock(s) {
  const box = el('div', 'feldgruppe bau-rueckweg');
  box.appendChild(el('h3', 'gruppen-titel', 'Baumeldung an den Planer'));

  const alle = (store.projekt.strecken || []).filter(bauBegonnen);
  if (!alle.length) {
    box.appendChild(el('p', 'klein',
      'Sobald etwas aufgenommen ist, lässt sich von hier zurückmelden, was gebaut wurde.'));
    return box;
  }

  /* Der Kurzcode der Meldung, wie sie JETZT hinausginge. Er ändert sich mit
     jeder Eintragung; nennt der Planer über Funk denselben, ist genau dieser
     Stand angekommen – die Frage, die der Vermerk weiter unten offen lassen
     muss. Er steht im ersten Satz und nicht in einer eigenen Zeile: der Reiter
     ist am Telefon ohnehin acht Schirme lang. */
  /* „Meldung WQ64“ stand hier im Audit neben drei anderen Dingen, die auch
     „Meldung“ heißen – Baumeldung, Meldung an den S 6, Zwischenmeldung –, und
     niemand wusste, was mit den vier Zeichen zu tun ist. Der Name sagt jetzt,
     wozu er da ist, und der Halbsatz, wohin er geht. */
  /* Was wirklich hinausginge. Kennt das Gerät seinen Trupp, bleibt Eintragung
     ohne Abschnitt zurück (`bauVerschlanken` in teilen.js); trägt eine Strecke
     danach nichts mehr, ist sie keine Meldung. Vorher rechnete der Code über
     die leere Meldung, und der Block bot das Absetzen an, als wäre etwas da. */
  const tragend = alle.filter(x => meldungTraegt(x, eigeneAbschnitte(x)));
  const code = meldungsCodeVon(tragend, eigeneAbschnitte);
  /* Der Code steht hier NICHT mehr, obwohl er sich ausrechnen ließe. Er ändert
     sich mit jeder Aufnahme; ein Trupp, der ihn vor dem Absenden dem Planer
     nannte, nannte einen Stand, der beim Versand schon überholt sein konnte.
     Maßgeblich ist der Code des Versands – er erscheint im Dialog nach „Als
     Link“ und „Als Datei“ und danach im Vermerk. */
  const einleitung = tragend.length ? el('p', 'klein',
    `Zurück geht die Baudokumentation von ` +
    `<b>${escapeHtml(tragend.map(x => x.name).join(', '))}</b>, nicht die Planung – ` +
    '<span class="bau-code">der Rückgabe-Code wird beim Absenden festgelegt</span> ' +
    'und von euch dem Planer über Funk genannt.')
    : el('p', 'klein bau-nichts', '<b>Nichts zu melden</b> – von diesem Gerät geht ' +
      'für diese Strecken keine Eintragung hinaus.');
  box.appendChild(einleitung);
  /* Was ohne Abschnitt dasteht, geht nicht mit – und das wird gesagt, mit der
     Zahl und einem Griff. Im Review gingen so zwei Punkte und eine Meldung
     still verloren, obwohl das Gerät sie zählte. Zugeordnet wird nur auf
     Tipp: der Bestand ohne Abschnitt kann der des Planers sein. */
  for (const x of alle) {
    if (!eigeneAbschnitte(x)) continue;
    const text = ohneAbschnittText(x);
    if (!text) continue;
    const einzahl = ohneAbschnitt(x).summe === 1;
    const p = el('div', 'bau-warnung bau-ohne-abschnitt',
      `${alle.length > 1 ? `<b>${escapeHtml(x.name)}</b>: ` : ''}${escapeHtml(text)} ` +
      `ohne Abschnitt ${einzahl ? 'geht' : 'gehen'} nicht mit – zuordnen?`);
    const meine = waehlbareAbschnitte(x);
    const ich = truppAmGeraet().trupp.trim();
    const zuordnen = (id, anlegen) => {
      store.aendern(() => {
        const a = anlegen ? eigenenAbschnittSichern(x, ich, truppAmGeraet().fuehrer)
          : bauabschnittById(x, id);
        ohneAbschnittZuordnen(x, a.id);
      }, 'bau');
      zeichneBauListe();
    };
    const reihe = el('div', 'tastenreihe');
    if (meine.length) {
      for (const a of meine) {
        reihe.appendChild(knopf(meine.length === 1 ? `Zu „${a.trupp || a.name}“ zuordnen`
          : `Zu ${a.trupp || a.name}`, () => zuordnen(a.id, false), 'klein'));
      }
    } else if (ich) {
      reihe.appendChild(knopf(`Abschnitt „${ich}“ anlegen und zuordnen`,
        () => zuordnen(null, true), 'klein'));
    }
    if (reihe.childElementCount) p.appendChild(reihe);
    box.appendChild(p);
  }
  /* Was an Abschnitten anderer Trupps hier steht, geht nicht mit: es kam mit
     dem Auftrag herein und ist beim Planer der Stand des anderen Trupps
     (`eigeneAbschnitte` in baudoku.js). Gesagt wird es, weil es im Reiter
     sichtbar bleibt. */
  const fremde = alle.flatMap(x => bauabschnitte(x).filter(a => fremderAbschnitt(x, a)));
  /* Zweierlei steht hier „nicht dabei“: der Abschnitt eines anderen Trupps –
     der meldet selbst – und der Abschnitt, unter dem DIESES Gerät vor einem
     „Trupp wechseln“ baute. Letzterer bleibt stehen, und „das meldet der
     andere Trupp selbst“ war dann falsch: es gibt keinen anderen. */
  const eigeneFrueher = fremde.filter(a => warTruppDieses(a.trupp || a.name));
  const andereFremde = fremde.filter(a => !warTruppDieses(a.trupp || a.name));
  const namen = liste => escapeHtml([...new Set(liste.map(a => a.trupp || a.name))].join(', '));
  if (andereFremde.length) {
    box.appendChild(el('p', 'klein bau-fremd-hinweis',
      `Nicht dabei: ${namen(andereFremde)} – das meldet der andere Trupp selbst.`));
  }
  if (eigeneFrueher.length) {
    box.appendChild(el('p', 'klein bau-fremd-hinweis',
      `Nicht dabei: ${namen(eigeneFrueher)} – so hieß dieses Gerät vor dem Wechsel. ` +
      'Die Einträge bleiben stehen, gehen aber nicht mehr mit.'));
  }

  /* Was noch fehlt, bevor die Meldung eine Abschlussmeldung ist. Im Audit ging
     „Als Link“ ohne Material, Messung und Übergabe durch, und der Dialog nannte
     nur die Länge des Links – Zwischen- und Abschlussmeldung sahen gleich aus.
     Gesperrt wird nichts: eine Zwischenmeldung ist ausdrücklich erwünscht. */
  for (const x of tragend) {
    const ue = uebergabestand(x);
    const fehlt = [
      !(x.bau.material || []).some(z => Number.isFinite(z.menge)) && 'Material',
      !ue.zeilen && 'Prüfung',
      ue.zeilen && ue.offen && `${ue.offen} ${ue.offen === 1 ? 'Stamm' : 'Stämme'} ungeprüft`,
      !ue.uebergeben && 'Übergabe',
      /* Leere Meldungszeilen gingen bisher unbemerkt mit hinaus – beim Planer
         zählten sie als Baumeldungen. */
      (() => {
        const leer = (x.bau.meldungen || []).filter(m => !String(m.text || '').trim()).length;
        return leer && `${leer} leere ${leer === 1 ? 'Meldung' : 'Meldungen'}`;
      })()
    ].filter(Boolean);
    if (fehlt.length) {
      const satz = `${tragend.length > 1 ? `<b>${escapeHtml(x.name)}</b>: ` : ''}Noch offen: ` +
        `${escapeHtml(fehlt.join(', '))}.`;
      if (tragend.length === 1) einleitung.insertAdjacentHTML('beforeend', ` <span class="bau-fehlt">${satz}</span>`);
      else box.appendChild(el('p', 'klein bau-fehlt', satz));
    }
  }

  /* Unter welchem Namen die Meldung hinausgeht – die Frage, die der Planer als
     erste stellt und die vorher niemand beantwortete. Steht kein Name da,
     spiegelt der Block, was der Planer dann liest, und sagt, was das für den
     anderen Trupp bedeutet. */
  const absender = tragend.length ? absenderText(tragend) : '';
  if (!tragend.length) {
    /* nichts zu melden – dann auch kein Absender */
  } else if (absender) {
    box.appendChild(el('p', 'klein bau-absender',
      `Die Meldung nennt als Absender <b>${escapeHtml(absender)}</b>.`));
  } else {
    box.appendChild(el('p', 'klein',
      'Diese Meldung nennt bisher keinen Trupp – meldet ein zweiter an ' +
      'derselben Strecke, tritt seine Aufnahme an die Stelle dieser hier.'));
  }
  /* Die Felder stehen auch dann da, wenn schon ein Name gefunden wurde: der
     Truppführer wechselt, das Gerät bleibt. Aus Bauabschnitten gelesene Namen
     überschreiben sie nicht – dort steht, wer welchen Teil gebaut hat. */
  if (!bauabschnitte(s).some(a => a.trupp)) box.appendChild(truppAmGeraetFelder());
  else box.appendChild(truppWechselnGriff(s));

  /* Was aufgenommen, aber nicht ausgesagt wurde. Am Bauort lässt sich das noch
     beantworten, beim Planer nicht mehr – deshalb steht es VOR den beiden
     Absetzgriffen und nicht hinter ihnen. */
  const luecken = alle.map(x => ({ name: x.name, k: baukennzahlen(x) })).filter(x => x.k.luecken);
  if (luecken.length) {
    const ul = el('ul', 'bau-vorschau');
    for (const x of luecken) {
      const teile = [];
      if (x.k.ohneArt.length) {
        teile.push(`${x.k.ohneArt.length} ${x.k.ohneArt.length === 1
          ? 'Punkt ohne Art' : 'Punkte ohne Art'}`);
      }
      if (x.k.querungOhneBauweise.length) {
        teile.push(`${x.k.querungOhneBauweise.length} ` +
          `${x.k.querungOhneBauweise.length === 1 ? 'Querung' : 'Querungen'} ohne Bauweise`);
      }
      ul.appendChild(el('li', 'bau-vorschau-luecke',
        `<b>${escapeHtml(x.name)}</b>: ${escapeHtml(teile.join(', '))}.`));
    }
    box.appendChild(ul);
  }

  /* Was der Planer wissen muss, sind nicht die Stückzahlen, sondern die
     Abweichungen: der Unterschied zwischen Plan und Bauort ist der Grund, aus
     dem überhaupt zurückgemeldet wird. Vor dem Absetzen steht deshalb hier,
     was er lesen wird – und wenn nichts abweicht, steht auch das da. */
  const abweichend = alle
    .map(x => ({ name: x.name, k: baukennzahlen(x) }))
    .filter(x => !x.k.stimmig);
  const vorschau = el('ul', 'bau-vorschau');
  if (!abweichend.length) {
    vorschau.appendChild(el('li', 'bau-vorschau-gleich',
      'Kein Punkt weicht mehr als ' + escapeHtml(formatLaenge(ABWEICHUNG_SCHWELLE)) +
      ' vom Plan ab.'));
  } else {
    for (const x of abweichend) {
      const teile = [];
      if (x.k.abweichungen.length) {
        teile.push(`${x.k.abweichungen.length} ` +
          `${x.k.abweichungen.length === 1 ? 'Punkt weicht' : 'Punkte weichen'} ab, ` +
          `am weitesten ${formatLaenge(x.k.abweichungen[0].meter)}`);
      }
      const fern = x.k.abseits.filter(a => !a.soll);
      if (fern.length) {
        teile.push(`${fern.length} ${fern.length === 1 ? 'zusätzlicher Punkt liegt'
          : 'zusätzliche Punkte liegen'} bis ${formatLaenge(fern[0].meter)} neben der Trasse`);
      }
      if (x.k.laengeFraglich && !x.k.abseits.length) {
        teile.push(`gebaute Trasse ${formatLaenge(x.k.laenge)} statt ${formatLaenge(x.k.sollLaenge)}`);
      }
      vorschau.appendChild(el('li', x.k.abseits.length || x.k.laengeFraglich ? 'bau-warnung' : '',
        `<b>${escapeHtml(x.name)}</b>: ${escapeHtml(teile.join('; '))}.`));
    }
  }
  box.appendChild(vorschau);

  /* Was zuletzt hinausging. Vorher sah der Block vor und nach dem Absetzen
     gleich aus, und der Bau-Block war zeichengleich – nach einer Unterbrechung
     war am Gerät nicht zu entscheiden, ob gemeldet ist. Dann wird entweder
     doppelt gemeldet, und beim Planer ersetzt die zweite Meldung Eintragungen,
     oder gar nicht. „Veraltet“ ist dabei kein Zustand des Absetzens, sondern
     einer der Aufnahme: seit der Meldung ist etwas dazugekommen. */
  /* „Abgesetzt“ stand hier nach dem bloßen Kopieren – auch im Funkloch, in
     dem der Link noch in der Zwischenablage lag. Das Wort ist Funksprache und
     heißt „beim Empfänger“; das Gerät weiß davon nichts. Gesagt wird deshalb,
     was das Gerät weiß: wann der Link kopiert oder die Datei gesichert wurde,
     und dass der Versand beim Trupp liegt. */
  const ab = tragend.length ? absetzstandGesamt(tragend) : { stand: 'nie' };
  if (ab.stand !== 'nie') {
    const was = ab.weg === 'datei' ? 'Als Datei gesichert' : 'Link erzeugt';
    const wann = zeitpunkt(ab.zeit);
    /* Der verschickte Code bleibt lesbar, auch wenn seither etwas dazukam:
       nennt der Planer über Funk „5QVV“, muss am Gerät zu sehen sein, dass das
       der von 20:41 ist und nicht der von jetzt. */
    const codes = ab.code
      ? (ab.stand === 'veraltet' && ab.code !== code
        ? ` Zuletzt verschickt: <b class="meldungscode">${escapeHtml(ab.code)}</b> ` +
          `(${escapeHtml(uhrzeit(ab.zeit))}) · jetzt: <b class="meldungscode">${escapeHtml(code)}</b>.`
        : ` Verschickt mit Rückgabe-Code <b class="meldungscode">${escapeHtml(ab.code)}</b>.`)
      : '';
    box.appendChild(ab.stand === 'veraltet'
      ? el('p', 'bau-warnung',
          `${was} ${escapeHtml(wann)} – seither ist etwas dazugekommen. ` +
          'Noch einmal zurückmelden, sonst fehlt es beim Planer.' + codes)
      : el('p', 'klein bau-abgesetzt',
          `${was} ${escapeHtml(wann)}, seither unverändert. Ob die Meldung beim Planer ` +
          'angekommen ist, weiß dieses Gerät nicht – verschicken und im Zweifel nachfragen.' + codes));
  }

  /* Was der Trupp beim Absetzen tut, wird festgehalten: Zeit, Weg und ein
     Fingerabdruck der Aufnahme. Der Vermerk hängt an jeder Strecke, die in der
     Meldung steckt – sonst stünde er an einer, die gar nicht mitging. */
  /* Ohne Undo-Schritt: „↶“ nahm im Audit als Nächstes den Vermerk zurück –
     ein Tipp, der dem letzten Punkt galt, machte aus „Link erzeugt“ wieder
     „noch nicht gemeldet“, während der Link längst im Messenger lag. Der
     Vermerk ist eine Tatsache über das Gerät und keine Eintragung, die man
     zurücknimmt. */
  const vermerken = weg => store.aendern(() => {
    for (const s of tragend) absetzenVermerken(s, weg, code);
  }, 'bau', { undo: false });

  if (tragend.length) {
    const tasten = el('div', 'tastenreihe bau-tasten');
    tasten.appendChild(knopf('Als Link', () => meldungAlsLinkZeigen(tragend, absender, vermerken),
      'klein primaer bau-taste'));
    tasten.appendChild(knopf('Als Datei', () => {
      if (io.baumeldungExportieren(tragend, absender, eigeneAbschnitte)) {
        vermerken('datei');
        hinweis(`Datei gesichert – jetzt dem Planer schicken (Rückgabe-Code ${code})` +
          (absender ? '' : '. Achtung: ohne Trupp als Absender'), absender ? 'info' : 'warnung');
      }
    }, 'klein bau-taste'));
    box.appendChild(tasten);
  }

  /* Das gedruckte Blatt steht hier und nicht bei den Ausgabewegen der
     Streckenliste: es ist das Erzeugnis des TRUPPS – es ersetzt die Technische
     Fernmeldeskizze und verbleibt bei ihm –, und gegriffen wird danach am
     Bauort, wo der Baumodus läuft. Es gilt der gewählten Strecke und nicht
     allen: ein Blatt je Trasse, so wie der Bauauftrag. */
  const druck = el('div', 'tastenreihe');
  const druckKnopf = knopf('▤ Baudokumentation (PDF)', () => oeffneBaudoku(s.id), 'breit');
  druck.appendChild(druckKnopf);
  if (!bauBegonnen(s)) {
    druckKnopf.disabled = true;
    druck.appendChild(el('p', 'ausgabe-grund',
      `An „${escapeHtml(s.name)}“ ist noch nichts aufgenommen.`));
  }
  box.appendChild(druck);
  return box;
}

/* Trupp und Truppführer eintragen, bevor die Baumeldung als Link hinausgeht –
   dieselben Gerätewerte wie die Felder im Rückmeldeblock. Danach entsteht der
   Linkdialog neu, mit dem Absender. */
function truppEintragenDialog(strecken, vermerken) {
  const v = truppAmGeraet();
  const box = el('div', 'trupp-wechseln');
  /* Wie bei „Trupp wechseln“: die Trupps, die der Planer aufgetragen hat,
     stehen als Chips da, und die Schreibweise des Planers gewinnt. Getippt
     ging „1.fmtr“ hinaus, und beim Planer wurde daraus ein fremder Absender. */
  const trupps = [];
  for (const x of strecken) {
    for (const t of auftragsTrupps(x)) {
      if (!trupps.some(y => truppSchluessel(y) === truppSchluessel(t))) trupps.push(t);
    }
  }
  box.innerHTML = '<p>Wer meldet? Der Planer liest es über der Meldung.</p>' +
    (trupps.length ? '<p class="klein">Aufgetragene Trupps – antippen übernimmt den Namen ins Feld:</p>' +
      '<div class="trupp-chips" role="group" aria-label="Trupp">' +
      trupps.map(x => `<button type="button" class="trupp-chip" aria-pressed="false" ` +
        `data-trupp="${escapeHtml(x)}">${escapeHtml(x)}</button>`).join('') + '</div>' : '') +
    '<label class="feld"><span class="feld-titel">Trupp</span>' +
    '<input type="text" id="te-trupp" placeholder="z. B. 1. FmTr" autocomplete="off" ' +
    `value="${escapeHtml(v.trupp || '')}"></label>` +
    '<label class="feld"><span class="feld-titel">Truppführer <span class="klein">(kann ' +
    'entfallen)</span></span><input type="text" id="te-fuehrer" autocomplete="off" ' +
    `placeholder="Name" value="${escapeHtml(v.fuehrer || '')}"></label>`;
  dialog({
    titel: 'Trupp eintragen', inhalt: box,
    fuss: [
      { text: 'Abbrechen', tun: () => { setTimeout(() => meldungAlsLinkZeigen(strecken,
        absenderText(strecken), vermerken), 0); } },
      { text: 'Eintragen', primaer: true, tun: () => {
        const eingabe = box.querySelector('#te-trupp').value.trim();
        const trupp = trupps.map(x => aufgetragenerTrupp({ trupp: x }, eingabe)).find(Boolean) || eingabe;
        if (!trupp) { hinweis('Erst den Trupp eintragen – oder „Abbrechen“.', 'warnung'); return false; }
        truppAmGeraetSetzen({ ...truppAmGeraet(), trupp,
          fuehrer: box.querySelector('#te-fuehrer').value.trim() });
        setTimeout(() => meldungAlsLinkZeigen(strecken, absenderText(strecken), vermerken), 0);
      } }
    ]
  });
  const feldTrupp = box.querySelector('#te-trupp');
  const chipsNachziehen = () => {
    for (const c of box.querySelectorAll('.trupp-chip')) {
      c.setAttribute('aria-pressed',
        String(truppSchluessel(feldTrupp.value) === truppSchluessel(c.dataset.trupp)));
    }
  };
  for (const chip of box.querySelectorAll('.trupp-chip')) {
    chip.onclick = () => { feldTrupp.value = chip.dataset.trupp; chipsNachziehen(); };
  }
  feldTrupp.addEventListener('input', chipsNachziehen);
  chipsNachziehen();
}

/* Der Link steht in einem Feld und wird nicht stillschweigend in die
   Zwischenablage gelegt: am Bauort ist oft kein Mailprogramm zur Hand, und der
   Truppführer diktiert ihn dann über Funk ab – dafür muss er ihn sehen. */
function meldungAlsLinkZeigen(strecken, absender = '', vermerken = null) {
  const box = el('div', 'meldung-link');
  const feldLink = document.createElement('textarea');
  feldLink.readOnly = true;
  feldLink.rows = 3;
  feldLink.value = 'wird erzeugt …';
  box.appendChild(feldLink);
  const ampel = el('p', 'teilen-ampel', '');
  box.appendChild(ampel);
  /* Zwischen- oder Abschlussmeldung – im Audit sah beides im Dialog gleich
     aus, und der Planer las es erst am Stand ab. Abschluss heißt: gebaut oder
     übergeben, mit Übergabe. */
  const offen = strecken.filter(x => {
    const ue = uebergabestand(x);
    return !['gebaut', 'uebergeben'].includes(x.bau && x.bau.stand) || !ue.uebergeben;
  });
  /* Baut der Trupp nur seinen Abschnitt, ist sein Fertig keine Abschlussmeldung
     der Strecke: im Audit stand „Abschlussmeldung – gebaut und übergeben“ über
     dem Teil von 2. FmTr, während beim Planer die Punkte von 1. FmTr noch offen
     waren – und dort blieb die Strecke ohne ein Wort „im Bau“. */
  const nurAbschnitt = strecken.filter(x =>
    eigeneAbschnitte(x) && x.punkte.some(pt => !istZuSoll(x, pt.id)));
  box.appendChild(el('p', offen.length ? 'klein' : 'klein bau-abschluss',
    offen.length
      ? `<b>Zwischenmeldung</b> – ${offen.length === strecken.length ? 'noch nicht abgeschlossen' :
        `offen: ${escapeHtml(offen.map(x => x.name).join(', '))}`}. Später noch einmal zurückmelden.`
      : nurAbschnitt.length
        ? '<b>Abschnitt fertig</b> – der eigene Abschnitt ist gebaut und übergeben. Die ' +
          'Strecke bleibt beim Planer im Bau, bis die übrigen Trupps gemeldet haben.'
        : '<b>Abschlussmeldung</b> – gebaut und übergeben.'));
  /* Der Kurzcode zum Gegenlesen: der Planer sieht denselben im Empfangsdialog
     und in der Meldung nach dem Einspielen (`meldungsCode` in teilen.js). */
  const code = meldungsCodeVon(strecken, eigeneAbschnitte);
  /* Die Richtung ist eine: der Trupp NENNT den Code dem Planer. Hier stand sie
     als Fließtext, der auch als „der Planer nennt ihn“ zu lesen war, und im
     Rückmeldeblock hieß es wieder anders. Der Code steht als eigene Zeile, weil
     er das ist, was über Funk durchgegeben wird. */
  box.appendChild(el('p', 'bau-code-zeile',
    `Rückgabe-Code <b class="meldungscode">${escapeHtml(code)}</b> – dem Planer über Funk nennen`));
  box.appendChild(el('p', 'klein',
    'Der Planer öffnet den Link und sieht eine Vorschau, bevor etwas eingespielt wird – ' +
    'mit demselben Code. Stimmt er überein, ist genau diese Meldung angekommen.'));
  /* Eine Meldung ohne Trupp geht nicht still hinaus: „Weiter“ im Fragedialog
     ließ die Felder leer, und beim Planer trat die zweite Meldung an die
     Stelle der ersten, ohne dass ein Name es verriet. */
  if (!absender) {
    const w = el('div', 'bau-warnung',
      '<b>Kein Trupp genannt.</b> Der Planer sieht nicht, von wem die Meldung kommt – ' +
      'meldet ein zweiter Trupp an derselben Strecke, tritt seine Aufnahme an die Stelle ' +
      'dieser.');
    /* Der Weg zum Feld gehörte zur Warnung: sie sagte „zuerst eintragen“, und
       der Dialog bot nur „Schließen“ und „Kopieren“ – wer kopierte, schickte
       „unbekannter Absender“. Der Link trägt den Absender, also entsteht er
       nach dem Eintragen neu. „Kopieren“ ohne Trupp bleibt die bewusste Wahl. */
    w.appendChild(knopf('Trupp eintragen …', () => {
      schliesseDialog();
      setTimeout(() => truppEintragenDialog(strecken, vermerken), 0);
    }, 'klein primaer'));
    box.appendChild(w);
  }
  /* Ohne Netz geht der Link trotzdem in den Messenger, und der zeigt ihn als
     verschickt an. Hinaus geht er erst mit Netz – das sagt der Messenger
     nicht deutlich, und der Trupp hielt die Meldung für zugestellt. Der Dialog
     bleibt offen, während der Trupp das Funkloch verlässt (oder hineinfährt):
     der Hinweis folgt dem Netz und wird nicht nur beim Öffnen gelesen. */
  const keinNetz = el('p', 'bau-warnung',
    '<b>Kein Netz</b> – der Messenger schickt erst, wenn Netz da ist. Danach beim ' +
    'Planer nachfragen, ob der Rückgabe-Code angekommen ist. Ohne Netz geht „Als Datei“: ' +
    'per Bluetooth, Teilen oder Stick weitergeben.');
  box.appendChild(keinNetz);
  netzHinweisFuehren(keinNetz, box);
  /* Schlägt das Kopieren fehl – ältere Browser, verweigerte Berechtigung –,
     gibt der Trupp den Link oft von Hand weiter: markiert und über das Menü
     des Geräts geteilt, oder abgeschrieben. Der Vermerk fehlte dann, und der
     Block sagte weiter „noch nicht gemeldet“. Dieser Griff holt ihn nach; er
     erscheint erst nach dem Fehlschlag. */
  const vonHand = el('div', 'tastenreihe');
  vonHand.hidden = true;
  vonHand.appendChild(knopf('Ich habe den Link von Hand weitergegeben', () => {
    abgesetzt();
    vonHand.hidden = true;
    hinweis(`Vermerkt (Rückgabe-Code ${code})`);
  }, 'klein'));

  /* Abgesetzt ist die Meldung, wenn sie das Gerät verlassen hat – kopiert oder
     weitergegeben. Beides vermerkt es, und der Vermerk läuft nur einmal: ein
     zweiter Griff im selben Dialog änderte sonst nichts als die Uhrzeit. */
  let vermerkt = false;
  const abgesetzt = () => {
    if (vermerkt || !vermerken) return;
    vermerkt = true;
    vermerken('link');
  };

  /* „Teilen“ übergibt den Link an das Gerät – Messenger, Mail, was der Trupp
     ohnehin benutzt. Vorher endete der Weg beim Kopieren: die richtige App
     suchen und einfügen sind zwei weitere Griffe, und zwar in dem Augenblick,
     in dem die Meldung unter Zeitdruck hinausgeht. Wo der Browser das nicht
     kennt (Firefox auf dem Rechner), steht der Griff gar nicht erst da –
     „Kopieren“ bleibt in jedem Fall. */
  const kannTeilen = typeof navigator.share === 'function';
  /* Der Hauptknopf ist der Weg hinaus und nicht „Schließen“. Drei Prüfungen
     fanden im Audit „Schließen“ blau und „Kopieren“ grau daneben – unter
     Zeitdruck wird der blaue getippt, und die Meldung blieb im Gerät.
     „Schließen“ steht vorn links, wo der Daumen nicht zuerst hinfällt. */
  /* Die Pille sagt, was jetzt zu tun ist, und nicht „abgesetzt“: das Wort ist
     Funksprache für „beim Empfänger“, und das weiß das Gerät nicht – dieselbe
     Regel, nach der der Vermerk „Link erzeugt“ heißt. */
  const fuss = [{ text: 'Schließen' }];
  fuss.push({ text: 'Kopieren', primaer: !kannTeilen, tun: () => {
    const wert = feldLink.value;
    if (!wert || wert.startsWith('wird erzeugt')) return false;
    feldLink.select();
    const misslungen = () => {
      hinweis('Kopieren nicht möglich – der Link ist markiert, Strg+C genügt.', 'fehler');
      vonHand.hidden = vermerkt;
    };
    const lauf = navigator.clipboard?.writeText(wert);
    if (!lauf) { misslungen(); return false; }
    lauf.then(() => { abgesetzt(); hinweis(`Link kopiert – jetzt verschicken (Rückgabe-Code ${code})`); })
      .catch(misslungen);
    return false;
  } });
  if (kannTeilen) {
    fuss.push({ text: 'Teilen', primaer: true, tun: () => {
      const wert = feldLink.value;
      if (!wert || wert.startsWith('wird erzeugt')) return false;
      navigator.share({ title: 'Baumeldung', text: `Baumeldung ${code} vom Bauort`, url: wert })
        .then(() => { abgesetzt(); hinweis(`Link weitergegeben (Rückgabe-Code ${code})`); })
        /* Ein Abbruch im Teilen-Blatt des Geräts ist kein Fehler und wird
           deshalb auch nicht gemeldet – der Trupp hat sich anders entschieden. */
        .catch(() => {});
      return false;
    } });
  }

  box.appendChild(vonHand);
  dialog({ titel: 'Baumeldung als Link', inhalt: box, breit: true, fuss });

  meldungAlsLink(store.projekt, strecken, absender, eigeneAbschnitte).then(link => {
    if (!box.isConnected) return;
    feldLink.value = link;
    /* Dieselbe Ampel wie beim Planungslink, aus derselben Quelle: nicht der
       Browser ist die Grenze, sondern die Mailprogramme – sie brechen lange
       Zeilen um, und ein umgebrochener Link kommt beim Planer kaputt an. */
    const u = laengenUrteil(link.length);
    ampel.className = 'teilen-ampel ' + u.klasse;
    ampel.textContent = u.text;
  }).catch(e => {
    if (!box.isConnected) return;
    feldLink.value = '';
    hinweis(e.message, 'fehler');
  });
}

// ---------------------------------------------------- Baumeldung empfangen

/**
 * Was der Trupp zurückschickt – vor dem Einspielen zur Ansicht.
 *
 * Eine Baumeldung ist die einzige Datei und der einzige Link, die etwas
 * ÜBERSCHREIBEN: eine Planung wird danebengelegt, eine Baumeldung tritt an die
 * Stelle dessen, was beim Planer an diesen Bauabschnitten hängt. Deshalb sieht
 * er zuerst, was ankommt, wem es zugeordnet wird und was dabei weicht – und
 * kann die Zuordnung ändern, bevor irgendetwas geschrieben wird.
 */
/**
 * @param {Function} [entschieden] wird gerufen, sobald die Entscheidung
 *   gefallen ist – gleich wie sie ausfällt. Der Empfangsweg räumt daran das
 *   Fragment der Adresse: vorher geräumt war die Meldung nach einem Fehlgriff
 *   spurlos weg, und der Link kam über Funk und nicht noch einmal.
 */
export function baumeldungDialog(meldung, herkunft, entschieden = null) {
  const p = store.projekt;
  /* Ein frischer Aufruf (aus der Adresse oder der Datei) kennt keinen Wechsel. */
  if (!entschieden) planungWechselVon = null;
  const gewechselt = planungWechselVon;
  /* Die Pille „Baumeldung verworfen“ der vorigen Meldung stand sonst über den
     Fußknöpfen dieses Dialogs – im Audit genau über „Einspielen“. */
  hinweisAus();
  const zuordnung = (meldung.strecken || []).map(m => {
    const v = vorschlag(p, m.name);
    return v ? v.id : null;
  });
  const code = meldungsCodeAus(meldung);
  const truppDerMeldung = String(meldung.von || '').split(',')[0].split(' · ')[0].trim();
  /* Je Strecke, ob die Meldung als eigener Bauabschnitt ihres Absenders
     eingespielt wird (`alsEigenerAbschnitt` in baumeldung.js), ob die erste
     Meldung ohne Abschnitt dabei ebenfalls zum Abschnitt ihres Absenders wird
     und welche Messungen eines anderen Trupps der Planer übernimmt.

     Die Vorgabe gilt, bis der Planer selbst wählt, und sie wird bei jeder
     Änderung neu bestimmt: wechselt die Zielstrecke, wechselt auch, ob es dort
     einen Abschnitt dieses Absenders gibt. Vorbelegt ist „als eigener
     Abschnitt“, wenn es ihn hier schon gibt oder wenn hier die Aufnahme eines
     ANDEREN Trupps ohne Abschnitt steht (`eigenerVorgabe`) – im Audit stand das
     Häkchen dann aus, der Hauptknopf hieß „Verwerfen“, und die Folgemeldung des
     ersten Trupps löschte den zweiten. */
  zuordnung.eigenerAbschnitt = [];
  zuordnung.ersteAlsAbschnitt = [];
  zuordnung.ersetzeAlt = (meldung.strecken || []).map(() => []);
  zuordnung.messung = (meldung.strecken || []).map(() => ({}));
  const gewaehlt = [];
  const ersteGewaehlt = [];
  const vorgabenSetzen = () => (meldung.strecken || []).forEach((m, i) => {
    if (!gewaehlt[i]) zuordnung.eigenerAbschnitt[i] = eigenerVorgabe(p, meldung, i, zuordnung[i]);
    if (!ersteGewaehlt[i]) zuordnung.ersteAlsAbschnitt[i] = true;
  });
  vorgabenSetzen();

  /* Findet keine gemeldete Strecke eine Entsprechung, liegt die Planung
     vermutlich nicht hier offen. Im Audit öffnete der Planer den Link im
     Browser seines Telefons, die Planung lag am Rechner – der Dialog nannte
     „Keine Strecke dieses Namens“ je Zeile, und „Einspielen“ stand blau
     darunter. Liegt eine andere Planung im Browser, die alle Namen kennt, wird
     sie angeboten; sonst wird es ausdrücklich gesagt. */
  /* Kommen mehrere in Frage, stehen alle zur Wahl. Vorher öffnete der Griff
     die zuletzt geänderte – im Audit die Probekopie, die beim Öffnen eines
     Bauauftrags entstanden war, und die Meldung landete dort statt im
     Original. Eine übernommene Planung (mit `herkunft`) steht deshalb hinten:
     beim Planer ist sie die Ausnahme. */
  const nirgends = zuordnung.length > 0 && zuordnung.every(z => !z);
  const kennenAlle = pr => (meldung.strecken || []).every(m =>
    (pr.strecken || []).filter(x => x.name === m.name).length === 1);
  /* Und umgekehrt: ist die OFFENE Planung die Kopie aus einem Bauauftrag
     („Übung – S1“) und liegt das Original („Übung“) im Browser, gehört die
     Meldung dorthin, auch wenn die Kopie dieselbe Strecke kennt. Im Audit
     fragte der Dialog nichts, „Einspielen“ war der Hauptknopf, und die Meldung
     landete in der Probekopie. Dasselbe passiert dem Planer, der seinen eigenen
     Link im selben Browser prüft. */
  const kopieOffen = !!p.herkunft;
  const passt = nirgends || kopieOffen;
  const kandidaten = passt ? Object.values(ladeAlle()).filter(pr => pr.id !== p.id &&
    kennenAlle(pr) && (nirgends || !pr.herkunft))
    .sort((a, b) => (!!a.herkunft - !!b.herkunft) ||
      ((b.name === (p.herkunft && p.herkunft.projekt)) - (a.name === (p.herkunft && p.herkunft.projekt))) ||
      (b.geaendert || '').localeCompare(a.geaendert || '')) : [];
  const andere = kandidaten[0] || null;

  const box = el('div', 'meldung-vorschau');
  /* Bei vielen Abschnitten nannte der Kopf jeden Truppnamen (im Review zwölf in
     einer Zeile, bei 36 Strecken) – der Kopf soll sagen, wer meldet, nicht
     das Verzeichnis ersetzen. Die Namen stehen in den Zeilen. */
  const truppNamen = truppText(meldung);
  const truppListe = truppNamen ? truppNamen.split(', ') : [];
  const trupp = truppListe.length > 3 ? `${truppListe.length} Trupps` : truppNamen;
  const zeit = meldung.gemeldet ? zeitpunkt(meldung.gemeldet) : '';
  const kopf = el('div', '');
  kopf.innerHTML =
    `<p>Über ${escapeHtml(herkunft === 'Datei' ? 'die Datei' : 'den Link')} kommt eine
        <b>Baumeldung</b> herein${trupp ? ` von <b>${escapeHtml(trupp)}</b>` : ''}${
        zeit ? `, gemeldet ${escapeHtml(zeit)}` : ''}.</p>` +
    /* Der Kurzcode steht beim Trupp im Rückmeldeblock und im Linkdialog. Über
       Funk gegengelesen ist er die Quittung, die das Gerät des Trupps nicht
       haben kann: genau diese Meldung ist angekommen.

       Und wohin eingespielt wird, steht immer da. Nach „Planung wählen“ öffnete
       sich derselbe Dialog noch einmal, und nichts sagte, in welcher Planung
       er jetzt stand. Beides in einer Zeile: auf dem Telefon bestand der Kopf
       aus fünf Absätzen, und die Wahl der Strecke lag unter dem Falz. */
    `<p class="klein mv-ziel">Rückgabe-Code <b class="meldungscode">${escapeHtml(code)}</b>
        · Eingespielt wird in die Planung
        <b>„${escapeHtml(p.name || '(ohne Namen)')}“</b>${p.herkunft
          ? ' – eine aus einem Bauauftrag übernommene Kopie' : ''}.</p>` +
    (gewechselt
      ? `<p class="klein mv-wechsel">Dafür wurde die Planung gewechselt (vorher
           „${escapeHtml(gewechselt)}“) und der Rückgängig-Verlauf geleert. „Verwerfen“
           bringt nicht zurück – die vorige steht unter „Gespeicherte Planungen“.</p>` : '') +
    /* Der Name der Planung reist als Text mit, nicht als Kennung – die gibt es
       auf beiden Seiten nicht gemeinsam (siehe `baumeldung.js`). Stimmt er
       nicht, ist das ein Hinweis und keine Sperre: der Planer kann die Planung
       zwischenzeitlich umbenannt haben. */
    /* Der Trupp arbeitet in „Planung – Strecke“: so benennt die Anwendung
       selbst eine über den Link übernommene Strecke. Das ist dieselbe Planung
       und kein Grund zur Warnung – im Audit kam sie bei jeder gewöhnlichen
       Rückmeldung und wurde so zu einer, die man wegklickt. */
    (meldung.planung && meldung.planung !== p.name &&
     !String(meldung.planung).startsWith(p.name + ' – ')
      ? `<p class="bau-warnung">Die Meldung nennt die Planung
           „${escapeHtml(meldung.planung)}“ – offen ist „${escapeHtml(p.name)}“.
           Zuordnung unten prüfen.</p>`
      : '') +
    (kopieOffen && !nirgends && kandidaten.length
      ? `<p class="bau-warnung">Offen ist „${escapeHtml(p.name)}“, eine aus einem Bauauftrag
           übernommene Kopie – die Strecken der Meldung kennt sie, aber ${kandidaten.length > 1
             ? `in diesem Browser liegen <b>${kandidaten.length} Planungen</b>, die nicht aus einem
                Bauauftrag stammen`
             : `in diesem Browser liegt die Planung <b>„${escapeHtml(andere.name)}“</b>, die nicht aus
                einem Bauauftrag stammt`}. Eine Baumeldung gehört in die Planung des Planers: diese
           ${kandidaten.length > 1 ? 'zuerst wählen' : 'zuerst öffnen'}, dann einspielen.</p>`
      : '') +
    (nirgends ? (kandidaten.length > 1
      ? `<p class="bau-warnung">Keine Strecke der offenen Planung „${escapeHtml(p.name)}“
           heißt so. In Frage kommen <b>${kandidaten.length} Planungen</b> in diesem Browser –
           die richtige wählen, dann einspielen.</p>`
      : andere
      ? `<p class="bau-warnung">Keine Strecke der offenen Planung „${escapeHtml(p.name)}“
           heißt so. Die Meldung gehört vermutlich zu <b>„${escapeHtml(andere.name)}“</b> –
           erst diese Planung öffnen, dann einspielen.</p>`
      : `<p class="bau-warnung"><b>Die Planung, zu der diese Meldung gehört, liegt nicht in
           diesem Browser.</b> Keine Strecke heißt so. ${herkunft === 'Datei' ? 'Die Datei'
           : 'Den Link'} dort öffnen, wo die Planung liegt – oder unten von Hand zuordnen,
           wenn sie hier nur anders heißt.</p>`) : '');
  box.appendChild(kopf);

  const liste = el('div', 'meldung-liste');
  box.appendChild(liste);
  /* Der Erklärtext steht unter der Liste: die Entscheidung liegt in den Zeilen
     darüber, und vorn nahm er dem Telefon den Platz dafür. „Verschmolzen“ und
     nicht „zusammengeführt“ – die Prüfung WIRD je Stamm zusammengeführt
     (`pruefungZusammenfuehren`), und ein Satz „Zusammengeführt wird nichts“
     widersprach den Hinweisen darunter. */
  box.appendChild(el('p', 'klein mv-erklaerung',
    `<b>Verschmolzen wird nichts.</b> Eine Baumeldung ersetzt genau die Bauabschnitte,
     die sie nennt; die geplante Trasse bleibt unangetastet. Nennt der Trupp über Funk
     denselben Rückgabe-Code, ist es sein letzter Stand.`));

  /* Zwei Strecken dürfen im Auswahlfeld denselben Namen tragen – dann ist
     genau das die Frage, die der Planer beantworten muss, und zwei gleich
     beschriftete Zeilen helfen ihm nicht. Unterschieden wird über die Zahl der
     geplanten Punkte; sie steht ohnehin vor ihm auf der Karte. */
  const wahlText = st => {
    const gleichnamig = (p.strecken || []).filter(x => x.name === st.name).length > 1;
    return gleichnamig
      ? `${st.name} (${(st.punkte || []).length} Punkte)` : st.name;
  };

  /* Die Fußknöpfe, nach dem Aufbau des Dialogs von unten gefüllt. Ihr Zustand
     folgt dem BEFUND und wird bei jeder Änderung der Zuordnung neu bestimmt
     (`knoepfeStand`): bisher wurde „riskant“ nur beim Öffnen gerechnet, und
     eine Zuordnung, die „Einspielen“ riskant machte, ließ den blauen Knopf
     blau. */
  const knoepfe = { verwerfen: null, sichern: null, einspielen: null };
  /* Das Speichern ist gescheitert (`aendernGesichert`): die Meldung ist NICHT
     übernommen, der Dialog bleibt offen, und das Sichern als Datei ist der
     Ausweg. */
  let speicherVoll = false;
  /* Die Aufnahme eines ANDEREN Absenders (oder ein Verlust) an einem Abschnitt,
     den die Meldung ersetzt: die gelbe Warnung in der Zeile. Sie zählte weder
     in die Summe noch in „riskant“ – im Review stand über acht gelben Zeilen
     „keine mit Warnung“, und „Einspielen“ blieb der Hauptknopf. Dieselbe
     Bedingung wie beim Zeichnen der Zeile (`gewohnt`): meldet derselbe Trupp
     nach, ohne dass etwas verloren geht, ist es der Fortgang und keine
     Warnung. */
  const kollisionWarnt = b => {
    if (!b.kollision.length) return false;
    const absender = String(meldung.von || '');
    const gewohnt = !!b.bisherVon && !!absender && gleicherTrupp(b.bisherVon, absender) &&
      !(b.verloren.punkte || b.verloren.meldungen || b.verloren.material);
    return !gewohnt;
  };
  const befundRiskant = b => !!b.ziel && !b.schonDa && (b.aelter ||
    b.verloren.punkte || b.verloren.meldungen || b.verloren.material ||
    (b.daneben && b.daneben.alle) || b.verdopplung.verdacht || kollisionWarnt(b));
  const knoepfeStand = befunde => {
    if (!knoepfe.einspielen) return;
    const nichtsNeues = befunde.every(b => b.ziel && (b.schonDa || b.nichtsGeaendert));
    const riskant = speicherVoll || befunde.some(befundRiskant);
    /* Nach einem Speicherfehler ist „Verwerfen“ nie der Hauptknopf: die Meldung
       ist nicht übernommen, aber auch nicht schlecht – vorn steht der Ausweg
       (das Sichern als Datei), und „Verwerfen“ räumte die Adresse. */
    const verwerfenVorn = !speicherVoll && (nichtsNeues || riskant || nirgends) && !andere;
    /* Die Hervorhebung wechselt, die Stelle nie: „Verwerfen“ steht links und
       „Einspielen“ rechts, gleich in welchem Befund (`meldung-fuss` in
       app.css). Der Daumen lernt die Stelle, nicht die Farbe. */
    knoepfe.verwerfen.classList.toggle('primaer', verwerfenVorn);
    knoepfe.sichern.classList.toggle('primaer', speicherVoll);
    knoepfe.einspielen.classList.toggle('primaer', !verwerfenVorn && !andere && !speicherVoll);
    knoepfe.einspielen.textContent = speicherVoll ? 'Noch einmal einspielen'
      : befunde.some(b => b.ziel && b.alsEigener) ? 'Als eigenen Abschnitt einspielen' : 'Einspielen';
    knoepfe.einspielen.disabled = zuordnung.every(z => !z);
    knoepfe.sichern.style.display = riskant ? '' : 'none';
  };

  const zeichne = () => {
    vorgabenSetzen();
    /* Die Liste wird bei jeder Änderung neu gebaut, und ein Auswahlfeld, das
       dabei den Fokus verliert, ist mit der Tastatur nicht zu bedienen: jede
       Zuordnung verlangte neu zuzugreifen. Gerettet wird über die Stelle und
       nicht über das Element – nach dem Neuaufbau gibt es das alte nicht mehr. */
    const warFokus = document.activeElement;
    const marke = warFokus && liste.contains(warFokus) ? warFokus.dataset.mvStelle : null;
    const befunde = befund(p, meldung, zuordnung);
    knoepfeStand(befunde);
    liste.innerHTML = '';
    /* Bei vielen Strecken liegt die Entscheidung in Zeilen, die zusammen
       tausende Pixel hoch sind – ob eine davon riskant ist, sah man nur, wenn
       man alles durchrollte. Eine Summe oben sagt es vorweg. */
    if (befunde.length > 5) {
      const mitWarnung = befunde.filter(befundRiskant).length;
      const ohneZiel = befunde.filter(b => !b.ziel).length;
      const schon = befunde.filter(b => b.ziel && b.schonDa).length;
      const summe = el('p', 'mv-summe' + (mitWarnung || ohneZiel ? ' bau-warnung' : ' klein'),
        `<b>${befunde.length} Strecken:</b> ` + (mitWarnung
          ? `<b>${mitWarnung} mit Warnung</b>`
          : 'keine mit Warnung') +
        (ohneZiel ? `, <b>${ohneZiel} ohne Zuordnung</b>` : '') +
        (schon ? `, ${schon} schon eingespielt` : '') + '.');
      /* Bei 36 Strecken lag die erste Warnung tausende Pixel unter der Summe,
         und die Summe sagte nur, DASS es sie gibt. Der Sprung steht an der
         Summe und nur, wo es etwas anzuspringen gibt. */
      if (mitWarnung) {
        summe.append(' ', knopf('Zur ersten Warnung', () => {
          const z = liste.querySelector('[data-warnung]');
          if (z) z.scrollIntoView({ block: 'center' });
        }, 'klein mv-sprung'));
      }
      liste.appendChild(summe);
    }
    befunde.forEach((b, i) => {
      const zeile = el('div', 'mv-zeile' + (b.kollision.length ? ' kollision' : ''));
      if (befundRiskant(b)) zeile.dataset.warnung = '1';
      /* Was vom Papier kommt, steht dabei: der Planer liest „3 Punkte“ und hält
         sie für Aufnahmen vom Bauort – eine Abschrift ohne Uhrzeit sagt über
         die Reihenfolge nichts. */
      const papier = papierText(b.papierGemeldet);
      const bringt = [
        b.istPunkte && `${b.istPunkte} ${b.istPunkte === 1 ? 'Punkt' : 'Punkte'}`,
        b.materialzeilen && `${b.materialzeilen} ${b.materialzeilen === 1 ? 'Materialzeile' : 'Materialzeilen'}`,
        b.meldungen && `${b.meldungen} ${b.meldungen === 1 ? 'Baumeldung' : 'Baumeldungen'}`,
        /* Prüfzeilen und Übergabe gehören dazu: eine Meldung, die nur die
           Übernahmemessung nachreicht, stünde sonst mit „nichts“ da. */
        b.pruefzeilen && `${b.pruefzeilen} ${b.pruefzeilen === 1 ? 'Prüfzeile' : 'Prüfzeilen'}`,
        b.uebergabe && 'Übergabe'
      ].filter(Boolean).join(' · ') + (papier ? ` – ${papier}` : '');
      zeile.innerHTML =
        `<div class="mv-kopf"><b>${escapeHtml(b.name)}</b>
           <span class="klein">${escapeHtml(bringt || 'nichts')}</span></div>` +
        `<p class="klein">${b.ganzeStrecke
          ? 'Ohne Bauabschnitt – die Meldung gilt für die ganze Strecke.'
          : 'Bauabschnitte: ' + escapeHtml(b.abschnitte.join(', '))}</p>`;

      const wahl = feld('Einspielen in', b.ziel ? b.ziel.id : '', wert => {
        zuordnung[i] = wert || null;
        gewaehlt[i] = false; ersteGewaehlt[i] = false;
        zuordnung.ersetzeAlt[i] = [];
        zeichne();
      }, { typ: 'select', werte: [['', '– nicht einspielen –']]
        .concat((p.strecken || []).map(st => [st.id, wahlText(st)])) });
      const auswahl = wahl.querySelector('select');
      if (auswahl) auswahl.dataset.mvStelle = String(i);
      zeile.appendChild(wahl);

      /* Zwei Trupps ohne Bauabschnitt – in der einfachen Ansicht der Regelfall,
         dort steht „Auftrag an“ nicht zur Verfügung. Bisher blieb nur, die
         Aufnahme des einen durch die des anderen zu ersetzen oder die Meldung
         zu verwerfen. Als eigener Abschnitt steht sie neben dem Bestand. */
      if (b.eigenerAbschnittMoeglich) {
        const trupp = truppDerMeldung || 'Absender';
        const schalter = el('label', 'mv-eigener');
        /* Die Folge steht am Häkchen, in einem Satz: mit Haken steht die
           Aufnahme neben dem Bestand, ohne ersetzt sie ihn. Beim Gerät ohne
           Abschnitt heißt der Bestand auch „Abschrift“, wenn er vom Papier
           kommt. */
        const bestand = b.hierPapier ? 'die Abschrift vom Papier' : 'was hier ohne Bauabschnitt steht';
        const bestandDat = b.hierPapier ? 'der Abschrift vom Papier' : 'dem, was hier ohne Bauabschnitt steht';
        schalter.innerHTML = `<input type="checkbox"${b.alsEigener ? ' checked' : ''}
            data-mv-stelle="e${i}"> <span>Als eigenen Bauabschnitt „${escapeHtml(trupp)}“
          einspielen <span class="klein">– ${b.alsEigener
            ? `steht neben ${escapeHtml(bestandDat)}, nichts wird ersetzt`
            : `ohne Haken ersetzt die Meldung ${escapeHtml(bestand)}`}.</span></span>`;
        schalter.querySelector('input').onchange = e => {
          zuordnung.eigenerAbschnitt[i] = e.target.checked;
          gewaehlt[i] = true;
          zeichne();
        };
        zeile.appendChild(schalter);
        /* Die erste Meldung ohne Abschnitt rückwirkend zum Abschnitt ihres
           Absenders machen: sonst bliebe sie ohne Abschnitt stehen, und eine
           Folgemeldung dieses Trupps verdoppelte seine Punkte oder löschte den
           zweiten Trupp. */
        if (b.alsEigener && b.ersteName) {
          const erste = el('label', 'mv-eigener');
          erste.innerHTML = `<input type="checkbox"${b.ersteAls ? ' checked' : ''}
              data-mv-stelle="r${i}"> <span>Aufnahme von „${escapeHtml(b.ersteName)}“ ebenfalls als
            Bauabschnitt führen <span class="klein">– ${b.ersteAls
              ? 'seine Folgemeldung findet ihn wieder'
              : 'ohne Haken bliebe sie ohne Bauabschnitt stehen, und seine Folgemeldung verdoppelte sie'}.</span></span>`;
          erste.querySelector('input').onchange = e => {
            zuordnung.ersteAlsAbschnitt[i] = e.target.checked;
            ersteGewaehlt[i] = true;
            zeichne();
          };
          zeile.appendChild(erste);
        }
      }

      /* Dieselben geplanten Punkte stehen hier schon in einem anderen Abschnitt:
         derselbe Trupp unter anderem Namen (Umbenennen, „Trupp wechseln“,
         geänderte Bezeichnung). Die Meldung ersetzt dann nicht ihn, sondern
         legt einen zweiten daneben, und die Trasse stünde doppelt da. Ein
         Abschnitt mit Abgeschriebenem wird nicht angeboten (`ersetzbareAbschnitte`). */
      for (const alt of b.ersetzbar) {
        const ersetzen = el('label', 'mv-eigener');
        /* „Kann derselbe Trupp sein“: dieselben geplanten Punkte stehen in
           beiden Abschnitten, mehr weiß der Dialog nicht – es kann auch ein
           anderer Trupp sein, der am Grenzpunkt mitgebaut hat. Und was das
           Ersetzen kostet, steht schon VOR dem Haken. */
        const kostet = alt.kostet && (alt.kostet.punkte || alt.kostet.meldungen || alt.kostet.material)
          ? ` Dabei ${alt.kostet.punkte + alt.kostet.meldungen + alt.kostet.material === 1
            ? 'geht' : 'gehen'} verloren: ${zaehlText(alt.kostet)}.` : '';
        ersetzen.innerHTML = `<input type="checkbox"${alt.gewaehlt ? ' checked' : ''}
            data-mv-stelle="a${i}-${escapeHtml(alt.id)}"> <span>Bauabschnitt „${escapeHtml(alt.name)}“${
          alt.trupp ? ` (${escapeHtml(alt.trupp)})` : ''} kann derselbe Trupp unter anderem Namen sein
          <span class="klein">– seine Aufnahme hier durch diese Meldung ersetzen${
            alt.gewaehlt ? '' : ', sonst stünden die Punkte doppelt'}.${escapeHtml(kostet)}
            Nur ankreuzen, wenn es wirklich derselbe Trupp ist.</span></span>`;
        ersetzen.querySelector('input').onchange = e => {
          const liste = new Set(zuordnung.ersetzeAlt[i]);
          if (e.target.checked) liste.add(alt.id); else liste.delete(alt.id);
          zuordnung.ersetzeAlt[i] = [...liste];
          zeichne();
        };
        zeile.appendChild(ersetzen);
      }

      /* Die Meldung an den S 6 steht vorn: sie ist der eine Satz, den der
         Trupp ausdrücklich an die Führungsstelle richtet. Im Audit war sie im
         Dialog nicht zu lesen und erschien erst nach dem Einspielen in der
         Liste – entschieden wurde also ohne sie. */
      if (b.s6) {
        zeile.appendChild(el('p', 'mv-s6',
          `<span class="klein">Meldung an den S 6</span><br>${escapeHtml(b.s6)}`));
      }
      /* Vor allem anderen, was die Zeile sagt: liegt die Aufnahme ganz neben
         der Trasse, ist alles Weitere eine Rechnung über die falsche Strecke. */
      if (b.ziel && b.daneben && b.daneben.zahl) {
        zeile.appendChild(el('p', b.daneben.alle ? 'bau-warnung' : 'klein mv-rueckfrage', b.daneben.alle
          ? `Die gemeldete Aufnahme liegt <b>${escapeHtml(formatLaenge(b.daneben.naechster))}
              neben der Strecke</b> „${escapeHtml(b.ziel.name)}“ – gehört sie überhaupt
              hierher? Gleichnamige Strecken gibt es in jeder Planung, die den Vorgabenamen
              behält.`
          : `${b.daneben.zahl} gemeldete ${b.daneben.zahl === 1 ? 'Punkt liegt' : 'Punkte liegen'}
              bis ${escapeHtml(formatLaenge(b.daneben.weitester))} neben der Trasse – beim
              Trupp nachfragen, ob die Ortung stimmt.`));
      }
      /* Bisher und danach in einer Zeile: Stand, bestätigte Punkte und was an
         Abweichungen dazukommt. „3 Punkte · 2 Baumeldungen“ sagte nicht, ob
         die Meldung den Bau voranbringt oder nur wiederholt, was hier steht. */
      if (b.ziel && !b.schonDa && b.bisher && b.danach) {
        const satz = k => `${escapeHtml(baustandById(k.stand).name)}, ` +
          `${k.bestaetigt}/${k.soll} bestätigt` +
          (k.ist > k.bestaetigt ? `, ${k.ist} aufgenommen` : '');
        const mehr = b.danach.abweichungen - b.bisher.abweichungen;
        zeile.appendChild(el('p', 'klein mv-verlauf',
          `Bisher ${satz(b.bisher)} → <b>danach ${satz(b.danach)}</b>` +
          (mehr > 0 ? ` · <b>${mehr} ${mehr === 1 ? 'neue Abweichung' : 'neue Abweichungen'}</b>`
            : '')));
      }
      /* Die neuen Baumeldungen im Wortlaut – sie sind, was der Trupp
         unterwegs durchgegeben hat. Drei reichen für die Entscheidung; der
         Rest steht nach dem Einspielen im Bau-Reiter. */
      if (b.ziel && !b.schonDa && b.neueMeldungen.length) {
        const zeigen = b.neueMeldungen.slice(-3);
        const rest = b.neueMeldungen.length - zeigen.length;
        const ul = el('ul', 'mv-meldungen');
        for (const x of zeigen) {
          ul.appendChild(el('li', '',
            `<span class="klein">${escapeHtml(uhrzeit(x.zeit) || '')}</span> ` +
            `„${escapeHtml(kuerzen(x.text, 140))}“`));
        }
        if (rest) ul.appendChild(el('li', 'klein', `und ${rest} weitere`));
        zeile.appendChild(el('p', 'klein mv-meldungen-titel',
          b.neueMeldungen.length === 1 ? 'Neue Baumeldung:' : 'Neue Baumeldungen:'));
        zeile.appendChild(ul);
      }
      if (b.uebergabeFraglich) {
        /* Mit durchgefallener Prüfung ist es dieselbe Tatsache wie die
           aufgehobene Übergabe darunter – gleich gezeichnet (rot, „✖“). */
        zeile.appendChild(el('p', 'bau-warnung' +
          (/durchgefallen/.test(b.uebergabeFraglich) ? ' fehler' : ''),
          `Als <b>übergeben</b> gemeldet, aber ${escapeHtml(b.uebergabeFraglich)}. ` +
          'Nach 3.5 gehört die Messung oder Sprechprobe vor die Übergabe.'));
      }
      /* Was beim Zusammenführen der Prüfung geschieht, je Stamm in einem Satz –
         mit und ohne Bauabschnitt. Vorher verschwand ein gemeldetes
         „durchgefallen“ still, wenn hier schon eine Prüfung stand
         (`pruefungZusammenfuehren` in baumeldung.js). */
      if (b.ziel && !b.schonDa && b.nichtsGeaendert) {
        /* Der Grund steht vorn: die Meldung bringt sonst nichts Neues, und
           ihre Prüfung oder Übergabe wird nicht übernommen – das ist nicht
           „schon eingespielt“, und der Trupp muss es erfahren. */
        zeile.appendChild(el('p', 'bau-warnung',
          '<b>Einspielen ändert nichts:</b> die Prüfung oder Übergabe dieser Meldung wird ' +
          'nicht übernommen (unten). Dem Trupp durchgeben, was fehlt, statt „angekommen“.'));
      }
      if (b.ziel && !b.schonDa && b.pruefhinweise.length) {
        const trupp = truppDerMeldung || 'dem Absender';
        for (const h of b.pruefhinweise) {
          if (h.stamm) {
            /* Ein durchgefallener Stamm, der durchgefallen bleibt, ist die
               Tatsache, die auf der Karte die stärkste Marke ist (rotes „✖“,
               `bz-fehl`). Im Dialog stand er als amberfarbener Kasten neben
               „schon eingespielt“; jetzt in der Sprache der Karte: Rotfläche
               und „✖“ (`.bau-warnung.fehler` in css/app.css). */
            zeile.appendChild(el('p', 'bau-warnung' +
              (h.hier === 'durchgefallen' && !h.uebernommen ? ' fehler' : ''),
              `<b>${escapeHtml(h.stamm)}:</b> hier ${escapeHtml(h.hier)}, gemeldet ` +
              `${escapeHtml(h.gemeldet)} – ${h.nachmessung
                ? 'übernommen (spätere Messung desselben Trupps)'
                : h.uebernommen ? 'übernommen'
                : h.hier === 'durchgefallen'
                  ? 'NICHT übernommen, „durchgefallen“ bleibt stehen. Beim Trupp nachfragen, ob neu gemessen wurde'
                  : 'nicht übernommen, hier steht die neuere Messung'}.`));
            /* Ein „bestanden“ eines anderen Trupps gegen ein „durchgefallen“
               hier: ob repariert und neu gemessen wurde, weiß nur der Trupp.
               Der Planer kann es ausdrücklich übernehmen, vorbelegt ist es nie. */
            if (h.fraglich) {
              const wahlfeld = el('label', 'mv-eigener');
              wahlfeld.innerHTML = `<input type="checkbox"${h.uebernommen ? ' checked' : ''}
                  data-mv-stelle="m${i}-${escapeHtml(h.schluessel)}"> Messung von
                „${escapeHtml(trupp)}“ übernehmen – „${escapeHtml(h.stamm)}“ gilt dann als bestanden`;
              wahlfeld.querySelector('input').onchange = e => {
                zuordnung.messung[i][h.schluessel] = e.target.checked;
                zeichne();
              };
              zeile.appendChild(wahlfeld);
            }
          } else if (h.standUebergeben) {
            zeile.appendChild(el('p', 'klein',
              'Die Übergabe steht hier schon – der Stand bleibt <b>übergeben</b>, ' +
              'auch wenn die Meldung „im Bau“ nennt.'));
          } else if (h.uebergabeAufgehoben) {
            zeile.appendChild(el('p', 'bau-warnung fehler',
              `<b>Übergabe aufgehoben:</b> ${escapeHtml(h.staemme.join(', '))} ` +
              `${h.staemme.length === 1 ? 'ist' : 'sind'} durchgefallen. Übergeben wird nur ` +
              'eine Leitung mit bestandener Prüfung – der Stand geht auf „gebaut“ zurück' +
              (h.war ? `; die eingetragene Übergabe (${escapeHtml(uebergabeWarText(h.war))}) ` +
                'gilt nicht mehr und wird als Vermerk an der Strecke festgehalten' : '') + '.'));
          } else if (h.uebergabeVeraltet) {
            zeile.appendChild(el('p', 'bau-warnung fehler',
              '<b>Übergabe nicht übernommen:</b> die hier aufgehobene Übergabe' +
              (h.war ? ` (${escapeHtml(uebergabeWarText(h.war))})` : '') +
              ' kehrt nicht durch eine ältere Meldung zurück – sie gilt nur durch eine neuere ' +
              'Übergabe.'));
          } else if (h.uebergabeNichtUebernommen) {
            zeile.appendChild(el('p', 'bau-warnung fehler',
              `<b>Übergabe nicht übernommen:</b> ${escapeHtml(h.staemme.join(', '))} ` +
              `${h.staemme.length === 1 ? 'ist' : 'sind'} durchgefallen. Übergeben wird nur ` +
              'eine Leitung mit bestandener Prüfung.'));
          }
        }
      }
      /* Abgeschriebenes vom Papier bleibt stehen (`papierBehalten`). Ohne den
         Satz stünde hier „Dabei gehen verloren …“ nicht – und niemand wüsste,
         warum die Abschrift neben der Gerätemeldung weiterlebt. */
      if (b.ziel && !b.schonDa && b.papierBehalten) {
        const pb = b.papierBehalten;
        const was = [pb.punkte && `${pb.punkte} ${pb.punkte === 1 ? 'Punkt' : 'Punkte'}`,
          pb.meldungen && `${pb.meldungen} ${pb.meldungen === 1 ? 'Baumeldung' : 'Baumeldungen'}`,
          pb.material && `${pb.material} ${pb.material === 1 ? 'Materialzeile' : 'Materialzeilen'}`]
          .filter(Boolean).join(', ');
        zeile.appendChild(el('p', 'klein mv-papier',
          `<b>Enthält abgeschriebene Einträge vom Papier</b> (${escapeHtml(was)}) – sie bleiben ` +
          'stehen und werden mit der Meldung zusammengeführt; das Gerät gewinnt nur bei ' +
          'demselben Punkt mit späterer Zeit.'));
      }
      /* Wo Abschrift und Gerät denselben Punkt tragen, gilt eine – und die
         andere Zeile ist danach weg. Das stand nirgends; bei leerer Uhrzeit der
         Abschrift gewann das Gerät still. */
      if (b.ziel && !b.schonDa && b.papierVerdraengt.length) {
        const satz = b.papierVerdraengt.map(v => (v.nr ? `Punkt ${v.nr}` : 'ein Punkt') + ': ' +
          (v.gewinnt === 'geraet'
            ? `die Aufnahme des Geräts gilt${v.ohneZeit ? ' (die Abschrift hat keine Uhrzeit)' : ''}, die Abschrift fällt weg`
            : 'die Abschrift gilt, die Aufnahme des Geräts fällt weg')).join('; ');
        zeile.appendChild(el('p', 'klein mv-papier',
          `<b>Dieselbe Stelle zweimal:</b> ${escapeHtml(satz)}.`));
      }
      if (b.ziel && !b.schonDa && b.fuehrerWechsel) {
        zeile.appendChild(el('p', 'klein',
          `Truppführer gewechselt: <b>${escapeHtml(b.fuehrerWechsel.alt)} → ` +
          `${escapeHtml(b.fuehrerWechsel.neu)}</b> – derselbe Trupp, seine Aufnahme wird fortgeschrieben.`));
      }
      /* Dieselbe Aufnahme zweimal: einmal im Abschnitt, einmal ohne. Exakt
         Gleiches wird beim Einspielen nicht doppelt geführt; was nur ähnlich
         ist, bleibt und wird genannt. */
      if (b.ziel && !b.schonDa && b.verdopplung.entfernt.punkte + b.verdopplung.entfernt.meldungen) {
        const e = b.verdopplung.entfernt;
        zeile.appendChild(el('p', 'klein',
          `${e.punkte + e.meldungen} ${e.punkte + e.meldungen === 1 ? 'Eintragung stand' : 'Eintragungen standen'} ` +
          'hier schon ohne Bauabschnitt, gleich aufgenommen – sie werden nicht doppelt geführt.'));
      }
      if (b.ziel && !b.schonDa && b.verdopplung.verdacht) {
        zeile.appendChild(el('p', 'bau-warnung',
          `<b>${b.verdopplung.verdacht} ${b.verdopplung.verdacht === 1 ? 'geplanter Punkt wäre' : 'geplante Punkte wären'} ` +
          'doppelt bestätigt:</b> ' + (b.verdopplung.orte.length
            ? `in ${escapeHtml(b.verdopplung.orte.join(' und in '))}`
            : 'einmal in diesem Abschnitt, einmal in der Aufnahme ohne Bauabschnitt') +
          `${b.bisherVon ? ` (gemeldet von ${escapeHtml(b.bisherVon)})` : ''}. ` +
          (b.ersetzbar.length ? 'Ist es derselbe Trupp unter anderem Namen, oben ersetzen. '
            : 'Beim Trupp nachfragen, ob es dieselbe Aufnahme ist.')));
      }
      /* Eine Meldung ohne Trupp an einer Strecke, an der ein benannter Trupp
         gemeldet hat: sie lässt sich weder als Abschnitt noch als Folgemeldung
         zuordnen. Der Trupp soll sich benennen und neu melden. */
      if (b.ziel && !b.schonDa && b.ohneTruppKonflikt) {
        zeile.appendChild(el('p', 'bau-warnung',
          `<b>Die Meldung nennt keinen Trupp.</b> Hier steht die Aufnahme von ` +
          `${escapeHtml(b.bisherVon)}; einspielen ersetzt sie. Dem Trupp durchgeben: Trupp und ` +
          'Truppführer eintragen und neu melden.'));
      }
      /* Eine Teilmeldung hebt die Strecke höchstens auf „im Bau“. Gesagt wird
         das, wenn der Trupp mehr gemeldet hat – sonst sucht der Planer, wo
         „übergeben“ geblieben ist. */
      if (b.ziel && !b.schonDa && b.gedeckelt) {
        zeile.appendChild(el('p', 'klein mv-gedeckelt',
          `Gemeldet: <b>${escapeHtml(baustandById(b.standNeu).name)}</b> – die Strecke bleibt ` +
          `${escapeHtml(baustandById(b.danach.stand).name)}` +
          (b.offeneAbschnitte.length
            ? `, weil ${escapeHtml(b.offeneAbschnitte.join(', '))} noch offen ` +
              `${b.offeneAbschnitte.length === 1 ? 'ist' : 'sind'}.`
            : ', weil die Meldung nur einen Bauabschnitt betrifft.') +
          ' Fertig meldet die Strecke, wer alle Abschnitte vor sich hat.'));
      }
      /* Verlust und „älter“ stehen oben, gleich unter dem Kopf: das sind die
         beiden Befunde, die über „Einspielen“ entscheiden, und im Audit sahen
         alle Warnkästen gleich aus und lagen unter dem Falz. */
      const oben = [];
      const v = b.verloren;
      if (!b.ziel) {
        /* Der Name passt, wenn die Planung genau eine Strecke so nennt – dann
           hat der Planer sie bewusst abgewählt, und der Satz „Keine Strecke
           dieses Namens“ stimmte nicht. */
        const gleichnamig = (p.strecken || []).filter(x => x.name === b.name).length;
        zeile.appendChild(el('p', 'klein', gleichnamig === 1
          ? `Nicht einspielen: die Strecke „${escapeHtml(b.name)}“ gibt es hier, ` +
            'sie wird aber ausgelassen. Oben wieder wählen, wenn doch.'
          : gleichnamig > 1
          ? 'Mehrere Strecken dieses Namens. Von Hand zuordnen oder auslassen.'
          : 'Keine Strecke dieses Namens. Von Hand zuordnen oder auslassen.'));
      } else {
        if (b.schonDa) {
          /* Gesagt wird das nur noch, wenn es stimmt: ausprobiert an einer
             Abschrift (`befund()` in `baumeldung.js`). Steht hier ein jüngerer
             Stand, ist es nicht „genau dieser“. */
          zeile.appendChild(el('p', 'bau-warnung', b.ueberholt
            ? 'Älter als der Stand hier. Einspielen ändert nichts – verwerfen genügt.'
            : 'Genau dieser Stand ist hier schon eingespielt. Einspielen ändert nichts – ' +
              'verwerfen genügt.'));
        } else if (b.aelter) {
          /* Der Abstand steht als Spanne da: zwei Zeitpunkte in derselben
             Minute lasen sich im Audit als „07:10 ist älter als 07:10“. */
          const sek = Math.round((Date.parse(b.standHier) - Date.parse(b.standMeldung)) / 1000);
          const spanne = sek < 60 ? `${sek} s` : sek < 3600 ? `${Math.round(sek / 60)} min`
            : `${Math.floor(sek / 3600)} h ${Math.round((sek % 3600) / 60)} min`;
          /* Liegen beide in derselben Minute, stehen die Sekunden dabei: „4 s
             älter“ neben „05.10.26, 22:37“ für beide Seiten las sich im Audit
             als Widerspruch. */
          const minute = iso => String(iso).slice(0, 16);
          const mitSek = iso => new Date(iso).toLocaleTimeString('de-DE');
          const zeitHier = minute(b.standHier) === minute(b.standMeldung)
            ? `${zeitpunkt(b.standHier)}:${mitSek(b.standHier).slice(-2)} – Meldung ${mitSek(b.standMeldung)} Uhr`
            : zeitpunkt(b.standHier);
          oben.push(el('p', 'bau-warnung',
            `<b>⚠ Älter:</b> diese Meldung ist <b>${escapeHtml(spanne)} älter</b> als der Stand hier ` +
            `(${escapeHtml(zeitHier)}). Einspielen ersetzt den neueren Stand.`));
        }
        if (!b.schonDa && b.geaendert.length) {
          const mengeText = (w, e) => w === null || w === undefined ? '–'
            : `${Number(w).toLocaleString('de-DE')}${e ? ' ' + e : ''}`;
          zeile.appendChild(el('p', 'mv-geaendert', 'Geändert: ' + b.geaendert.map(g =>
            `${escapeHtml(g.name)} <b>${escapeHtml(mengeText(g.alt, g.einheit))} → ` +
            `${escapeHtml(mengeText(g.neu, g.einheit))}</b>`).join(', ')));
        }
        if (!b.schonDa && (v.punkte || v.meldungen || v.material)) {
          /* Gezählt wird, was danach WIRKLICH fehlt, und gesagt, von wem es
             stammt. Im Audit spielte der Planer die Meldung von Trupp 2 ein,
             las „3 Punkte weichen“ – und die Aufnahme von Trupp 1 samt seiner
             Baumeldung war fort. Stammt der Bestand von einem anderen Absender,
             ist das kein Hinweis mehr, sondern eine Warnung. */
          const zahlen = akk => [
            v.punkte && (v.punkte === 1 ? (akk ? '1 aufgenommenen Punkt' : '1 aufgenommener Punkt')
              : `${v.punkte} aufgenommene Punkte`),
            v.meldungen && (v.meldungen === 1 ? '1 Baumeldung' : `${v.meldungen} Baumeldungen`),
            v.material && (v.material === 1 ? '1 Materialzeile' : `${v.material} Materialzeilen`)
          ].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' und $1');
          const was = zahlen(false), wasAkk = zahlen(true);
          const absender = String(meldung.von || '');
          const fremd = b.bisherVon && absender && !gleicherTrupp(b.bisherVon, absender);
          const eins = v.punkte + v.meldungen + v.material === 1;
          /* Die eigene Abschrift vom Papier ist KEIN Fund des Trupps: „beim
             Trupp nachfragen“ half nicht, er hat sie nie gesehen. */
          const nurPapier = v.papier > 0 && v.papier === v.punkte + v.meldungen && !v.material;
          const kopfWort = '<b>⚠ Verlust:</b> ';
          /* Auch vom selben Absender ist das eine Warnung: meldet der Trupp
             weniger, als hier steht, hat er gelöscht oder auf einem zweiten
             Gerät gemeldet – beides weiß nur er. Im Audit ging so ein Teil
             einer Aufnahme verloren, unter einem blauen „Einspielen“. */
          oben.unshift(el('p', 'bau-warnung mv-verlust', nurPapier
            ? `${kopfWort}Dabei ${eins ? 'geht' : 'gehen'} hier verloren: ${escapeHtml(was)} – ` +
              '<b>eure Abschrift vom Papier</b>, nicht die Aufnahme des Trupps. ' +
              (b.eigenerAbschnittMoeglich && !b.alsEigener
                ? 'Darunter „Als eigenen Bauabschnitt“ ankreuzen, dann bleibt sie stehen.'
                : 'Vorher als Datei sichern, wenn sie gebraucht wird.')
            : fremd
            ? `${kopfWort}Dabei ${eins ? 'geht' : 'gehen'} hier verloren: ${escapeHtml(was)} – ` +
              `gemeldet von <b>${escapeHtml(b.bisherVon)}</b>. Das ist ein anderer Absender: ` +
              'seine Aufnahme wird ersetzt, nicht ergänzt. ' +
              (v.papier ? `Davon ${v.papier === 1 ? 'ist 1 Eintrag' : `sind ${v.papier} Einträge`} ` +
                'vom Papier abgeschrieben. ' : '') +
              (b.eigenerAbschnittMoeglich && !b.alsEigener
                ? 'Darunter „Als eigenen Bauabschnitt“ ankreuzen, wenn beide gebraucht werden – ' +
                  'dann stehen sie nebeneinander.'
                : 'Vorher als Datei sichern, wenn beide gebraucht werden.')
            : `${kopfWort}Diese Meldung kennt <b>${escapeHtml(wasAkk)}</b> nicht, ${eins ? 'der' : 'die'} ` +
              `hier schon ${eins ? 'steht' : 'stehen'}` +
              `${b.bisherVon ? ` (gemeldet von ${escapeHtml(b.bisherVon)})` : ''} – beim ` +
              'Trupp nachfragen. Einspielen löscht sie hier.'));
        }
      }
      for (const w of oben) zeile.insertBefore(w, wahl);
      if (b.ziel) {
        /* Ist alles schon da, schweigen die Warnungen darunter: sie beschrieben,
           was das Einspielen ersetzt, und das ist hier nichts. Im Audit stand
           „ändert nichts“ über „Dabei gehen verloren …“. */
        if (b.schonDa) { liste.appendChild(zeile); return; }
        if (b.kollision.length) {
          /* Meldet derselbe Trupp seinen Abschnitt ein zweites Mal und geht
             dabei nichts verloren, ist das der gewöhnliche Fortgang und keine
             Warnung: im Audit stand jede Folgemeldung gelb da, und gelb, das
             immer kommt, liest niemand mehr. Gelb bleibt es bei einem anderen
             Absender oder einem Verlust – dann steht darüber schon, was weicht. */
          const gewohnt = !kollisionWarnt(b);
          const namen = escapeHtml(b.kollision.map(a => a.name).join(', '));
          zeile.appendChild(gewohnt
            ? el('p', 'klein mv-folge',
              `Folgemeldung von ${escapeHtml(b.bisherVon)}: ${b.kollision.length === 1
                ? 'der Bauabschnitt' : 'die Bauabschnitte'} ${namen} ${b.kollision.length === 1
                ? 'wird' : 'werden'} auf den gemeldeten Stand gebracht.`)
            : el('p', 'bau-warnung',
              `An ${b.kollision.length === 1 ? 'dem Bauabschnitt' : 'den Bauabschnitten'} ` +
              `${namen} hängt hier schon eine ` +
              'Aufnahme. Sie wird ersetzt und nicht verschmolzen – wenn zwei Trupps ' +
              'denselben Abschnitt gemeldet haben, vorher die ältere Meldung sichern.'));
        }
        /* Der Satz über „an die Stelle treten“ gilt nur, wo hier etwas ohne
           Bauabschnitt steht; sonst sprach er von einem Bestand, den es nicht
           gibt, und der Planer suchte ihn. */
        if (b.unzugeordnet) {
          zeile.appendChild(el('p', 'klein',
            `Davon ${b.unzugeordnet} ${b.unzugeordnet === 1 ? 'Eintragung' : 'Eintragungen'} ` +
            'ohne Bauabschnitt' + (b.hierOhneAbschnitt
              ? '. Sie treten an die Stelle dessen, was hier ohne Bauabschnitt steht.'
              : ' – hier steht nichts ohne Bauabschnitt, sie kommen neu hinzu.')));
        }
        if (b.verdraengt) {
          const weg = [
            b.verdraengt.abschnitte && `${b.verdraengt.abschnitte} ` +
              `${b.verdraengt.abschnitte === 1 ? 'Bauabschnitt' : 'Bauabschnitte'}`,
            b.verdraengt.pruefzeilen && `${b.verdraengt.pruefzeilen} ` +
              `${b.verdraengt.pruefzeilen === 1 ? 'Prüfzeile' : 'Prüfzeilen'}`,
            b.verdraengt.uebergabe && 'die Übergabe',
            b.verdraengt.abweichung && 'die Meldung an den S 6'
          ].filter(Boolean);
          if (weg.length) {
            zeile.appendChild(el('p', 'bau-warnung mv-verlust',
              '<b>⚠ Verlust:</b> diese Meldung nennt keinen Bauabschnitt und tritt deshalb an die ' +
              `Stelle des ganzen Bogens. Dabei gehen verloren: ${escapeHtml(weg.join(', '))}.`));
          }
        }
        if (b.planAbweicht) {
          zeile.appendChild(el('p', 'klein mv-rueckfrage',
            'Die geplante Trasse hat seit der Übergabe an den Trupp eine andere Zahl ' +
            'von Punkten. Der Bezug zum Plan wird deshalb bei ALLEN aufgenommenen ' +
            'Punkten gelöst statt geraten – sie bleiben stehen, bestätigen aber ' +
            'keinen geplanten Punkt mehr.'));
        }
      }
      liste.appendChild(zeile);
    });
    if (marke) {
      const wieder = liste.querySelector(`[data-mv-stelle="${CSS.escape(marke)}"]`);
      if (wieder) wieder.focus();
    }
  };
  zeichne();

  /* Was der Planer dem Trupp über Funk sagt, wenn er verwirft. Der Code
     quittierte bisher nur den Empfang: der Trupp hörte „7KQ2 angekommen“ und
     hielt die Meldung für übernommen, auch wenn sie verworfen war. Der Grund
     steht dabei, damit der Trupp weiß, was er anders schicken soll.
     „Schon eingespielt“ las sich doppeldeutig – als sei etwas eingespielt
     worden –, deshalb „bereits übernommen“. */
  const verwerfGrund = () => {
    const b = befund(p, meldung, zuordnung);
    /* Vorn, vor allen Befunden der Meldung: sie war in Ordnung, der Speicher
       war es nicht – und der Trupp soll nicht ändern, was er schickt. */
    /* Der Merker gilt nur, solange der Speicher es tut: wer inzwischen Platz
       geschaffen hat, sollte nicht hören „Speicher voll“. Probiert wird mit
       dem Speichern selbst – das schreibt den Stand, der ohnehin gilt. */
    if (speicherVoll && store.speichern({ still: true })) {
      speicherVoll = false;
      box.querySelector('.mv-speicherfehler')?.remove();
    }
    if (speicherVoll) {
      return 'Speicher beim Planer voll – die Meldung war in Ordnung, der Planer meldet sich, ' +
        'sobald er Platz geschaffen hat';
    }
    if (nirgends) return 'Planung liegt hier nicht vor';
    /* Nur wenn es genau der Stand ist; steht hier inzwischen ein jüngerer
       (die neuere Meldung C war zuerst da), heißt es „älter als der Stand hier“. */
    if (b.every(x => x.ziel && x.schonDa)) {
      return b.some(x => x.ueberholt) ? 'älter als der Stand hier – ändert nichts' : GRUND_SCHON_DA;
    }
    /* Ändert nichts, weil die Prüfung oder Übergabe nicht übernommen wird: das
       ist NICHT „bereits übernommen“, und der Trupp muss neu messen. */
    const abgelehnt = b.find(x => x.ziel && x.nichtsGeaendert);
    if (abgelehnt && b.every(x => x.ziel && (x.schonDa || x.nichtsGeaendert))) {
      const wasNicht = nichtUebernommen({ pruefhinweise: b.flatMap(x => x.pruefAbgelehnt) });
      return `ändert nichts – ${wasNicht.join(', ')} nicht übernommen; ` +
        ablehnungsHinweis(b.flatMap(x => x.pruefAbgelehnt));
    }
    /* Die Gründe nach Gewicht, schwerster zuerst, und alle, die zutreffen: der
       Trupp soll hören, dass seine Aufnahme eine andere ersetzt hätte, nicht nur,
       dass sie „älter“ war. */
    const gruende = [];
    if (b.some(x => x.ziel && x.daneben && x.daneben.alle)) gruende.push('Aufnahme liegt neben der Trasse');
    /* Die Aufnahme eines anderen Trupps stand im Weg – das ist kein Mangel der
       Meldung, sondern der Zuordnung, und der Trupp soll es wissen. */
    const anderer = b.find(x => x.ziel && x.eigenerAbschnittMoeglich && !x.alsEigener &&
      x.bisherVon && (x.verloren.punkte || x.verloren.meldungen || x.verloren.material));
    if (anderer) {
      gruende.push(`würde die Aufnahme von ${anderer.bisherVon} ersetzen – als eigenen Bauabschnitt melden`);
    } else if (b.some(x => x.ziel && (x.verloren.punkte || x.verloren.meldungen || x.verloren.material))) {
      gruende.push('Meldung kennt Einträge nicht, die hier schon stehen');
    }
    if (b.some(x => x.ziel && x.ohneTruppKonflikt)) {
      gruende.push('Trupp ohne Namen – bitte Trupp und Truppführer eintragen und neu melden');
    }
    if (b.some(x => x.ziel && x.aelter)) gruende.push('älter als der Stand hier');
    return gruende.length ? gruende.join('; ') : 'vom Planer verworfen';
  };

  dialog({
    titel: 'Baumeldung eingegangen',
    inhalt: box,
    breit: true,
    /* Getrennt und geschützt: die beiden Knöpfe tun das Gegenteil voneinander,
       und was hier hereinkommt, gibt es nur einmal. */
    geteilt: true,
    schutz: 'Bitte entscheiden: verwerfen oder einspielen.',
    fuss: [
      { text: 'Verwerfen', primaer: false, tun: () => {
        const grund = verwerfGrund();
        if (entschieden) entschieden();
        /* „Sie ist damit weg“ stimmte nicht: derselbe Link lässt sich wieder
           öffnen, und wer das glaubte, rief den Trupp an. Bei einer Datei gilt
           das so nicht – sie liegt auf dem Gerät und lässt sich neu laden. */
        const wieder = herkunft === 'Datei'
          ? 'dieselbe Datei lässt sich noch einmal laden.' : 'derselbe Link öffnet sie wieder.';
        hinweis(grund === GRUND_SCHON_DA
          ? 'Baumeldung verworfen – dieser Stand war schon eingespielt'
          : `Baumeldung verworfen – ${wieder}` + (gewechselt
            ? ` Geöffnet bleibt „${p.name || '(ohne Namen)'}“, nicht „${gewechselt}“.` : ''), 'warnung');
        /* Die Funkformel steht in einem eigenen Dialog und nicht in der Pille:
           sie wird abgelesen, während der Funkspruch läuft, und drei Sekunden
           reichen dafür nicht. Erst nach dem Schließen dieses Dialogs. */
        const f = verwerfFormel(grund, code, herkunft);
        funkformelMerken(zuordnung.filter(Boolean), code, f.satz, f.hilfe, false);
        zeichneStreckenListe();
        /* Rot mit ✖ nur, wenn wirklich etwas NICHT übernommen wurde; „schon
           eingespielt“ ist keine Warnung. */
        setTimeout(() => funkDialog(f.satz, f.hilfe, grund !== GRUND_SCHON_DA), 0);
      } },
      /* Die andere Planung öffnen und denselben Dialog dort wieder vorlegen.
         Die Adresse bleibt dabei stehen – entschieden ist noch nichts. */
      ...(kandidaten.length > 1 ? [{ text: 'Planung wählen …', primaer: true, tun: () => {
        setTimeout(() => planungWaehlen(kandidaten, meldung, herkunft, entschieden), 0);
        return true;
      } }] : andere ? [{ text: `„${kuerzen(andere.name, 28)}“ öffnen`, primaer: true, tun: () => {
        const vorherName = store.projekt.name;
        if (!store.laden(andere.id)) return false;
        planungGewechselt(vorherName);
        setTimeout(() => baumeldungDialog(meldung, herkunft, entschieden), 0);
        return true;
      } }] : []),
      /* Die Warnung „vorher als Datei sichern“ hatte keinen Griff im Dialog:
         wer beide Stände behalten wollte, musste verwerfen, sichern und den
         Link neu öffnen. Der Dialog bleibt beim Sichern offen. Der Knopf ist
         immer da und erscheint, solange der Befund riskant ist (`knoepfeStand`). */
      { text: 'Erst als Datei sichern', tun: () => {
        io.projektExportieren()
          .then(ok => { if (ok) hinweis('Planung als Datei gesichert – jetzt entscheiden'); })
          .catch(e => hinweis('Sichern fehlgeschlagen: ' + e.message, 'fehler'));
        return false;
      } },
      { text: 'Einspielen', primaer: false, tun: () => {
        let bericht;
        /* Vor dem Einspielen gemerkt: die Liste baut sich mit der Änderung neu
           auf und soll die Marke dabei schon tragen. */
        const neuVorher = neuListeRoh();
        meldungenNeuMerken(zuordnung);
        /* Quittiert wird erst nach dem Speichern. `aendern` speichert 400 ms
           später; war der Speicher voll, stand der Code längst da, der Planer
           funkte „angekommen“, und nach dem Neuladen war alles weg. Bei einem
           Fehlschlag ist nichts übernommen, die Adresse bleibt, und der
           Dialog bleibt offen – mit dem Sichern als Datei als Ausweg. */
        const gespeichert = store.aendernGesichert(
          pr => { bericht = einspielen(pr, meldung, zuordnung); }, 'meldung',
          { leerOhneSchritt: () => !!bericht && (!bericht.strecken || bericht.geaendert === false ||
            bericht.unveraendert === bericht.strecken) });
        if (!gespeichert) {
          /* Auch die Marke „neu“ nimmt der Rollback zurück: nichts wurde
             übernommen, und eine Strecke, die „neu eingegangen“ trüge, wäre
             eine Aussage über eine Meldung, die es hier nicht gibt. */
          neuListeSetzen(neuVorher);
          speicherVoll = true;
          if (!box.querySelector('.mv-speicherfehler')) {
            kopf.prepend(el('p', 'bau-warnung mv-verlust mv-speicherfehler',
              '<b>⚠ NICHT übernommen:</b> der Speicher ist voll, die Meldung konnte nicht ' +
              'gespeichert werden. Die Planung jetzt als Datei sichern (unten), Platz schaffen ' +
              'und noch einmal einspielen – nach einem Neuladen wäre sie sonst weg.'));
          }
          zeichne();
          /* Keine Pille: sie deckte drei bis sechs Sekunden den Fuß des Dialogs
             – genau die Knöpfe, die jetzt gebraucht werden. Der Block im Kopf
             sagt dasselbe und wird ins Bild geholt. */
          const block = box.querySelector('.mv-speicherfehler');
          if (block) block.scrollIntoView({ block: 'nearest' });
          return false;
        }
        /* „Neu“ trägt nur, woran die Meldung etwas bewirkt hat: eine abgewiesene
           oder wirkungslose markierte die Strecke sonst als eingegangen, und das
           Summenband zählte sie mit – es wirkte wie angekommen und verbucht. */
        neuListeSetzen(neuVorher);
        meldungenNeuMerken(bericht.wirksam);
        speicherVoll = false;
        if (entschieden) entschieden();
        /* Für „↶“ (`rueckgaengig` in app.js): der Schritt oben ist am Funk
           quittiert, und wer ihn zurücknimmt, soll es erfahren – mit Code und
           Absender, denn nach zwei Trupps nacheinander nahm der zweite Schritt
           zurück die Meldung des ersten, und niemand sagte, wessen. Hat die
           Einspielung nichts geändert, gibt es keinen Schritt (`wirkungslos`),
           also auch nichts zu merken: „↶“ träfe sonst die Aufnahme davor und
           nennte diese Meldung dazu. */
        if (!store.wirkungslos) {
          store.quittungen.push({ code, von: String(meldung.von || ''),
            sids: zuordnung.filter(Boolean), tiefe: store.undoStapel.length,
            vor: store.undoStapel[store.undoStapel.length - 1], nach: null });
          if (store.quittungen.length > 60) store.quittungen.shift();
        }
        ctx.sl.zeichne();
        zeichneStreckenListe();
        zeichneBauListe();
        /* Der Kurzcode steht in der Meldung danach, damit der Planer ihn
           zurückfunken kann, ohne ihn aus dem Dialog im Kopf zu behalten. Eine
           Teilübernahme steht in derselben Zeile (`berichtText`) und färbt sie
           gelb. */
        const nicht = nichtUebernommen(bericht);
        hinweis(berichtText(bericht) + ` · Rückgabe-Code ${code}`, nicht.length ? 'warnung' : 'info');
        /* Die Pille ist nach drei Sekunden weg, und was NICHT übernommen wurde,
           stand nur an ihrem Ende. Der Planer funkte „angekommen“, der Trupp
           hielt die Übergabe für verbucht. Wie nach „Verwerfen“ steht die
           Funkformel deshalb in einem eigenen Dialog und bleibt, bis sie
           gelesen ist. Nach Gewicht: was beim Planer entfällt, dann Prüfung und
           Übergabe, dann abgewählte Strecken, zuletzt die Rückfragen
           (`durchgabe`). */
        const f = funkformel(bericht, code);
        funkformelMerken(zuordnung.filter(Boolean), code, f.satz, f.hilfe, !!f.laut);
        zeichneStreckenListe();
        setTimeout(() => funkDialog(f.satz, f.hilfe, f.laut), 0);
      } }
    ]
  });
  const fussKnoepfe = [...document.querySelectorAll('#dialog-fuss .knopf')];
  knoepfe.verwerfen = fussKnoepfe[0];
  knoepfe.sichern = fussKnoepfe[fussKnoepfe.length - 2];
  knoepfe.einspielen = fussKnoepfe[fussKnoepfe.length - 1];
  /* Feste Seiten: „Verwerfen“ links, „Einspielen“ rechts, alles andere in
     einer Zeile darunter (`meldung-fuss`). Vorher sprang der Hauptknopf je
     nach Befund zwischen den Enden, und auf 390 px lagen vier Knöpfe
     gestapelt, bei jedem Befund anders. */
  document.getElementById('dialog-fuss').classList.add('meldung-fuss');
  knoepfe.verwerfen.classList.add('fuss-verwerfen');
  knoepfe.einspielen.classList.add('fuss-einspielen');
  for (const k of fussKnoepfe.slice(1, -1)) k.classList.add('fuss-weiter');
  /* Ohne eine einzige Zuordnung gibt es nichts einzuspielen; der Knopf bleibt
     gesperrt, bis von Hand eine Strecke gewählt ist. `knoepfeStand` ruft
     `zeichne` bei jeder Änderung der Zuordnung. */
  knoepfeStand(befund(p, meldung, zuordnung));
}

/* Die Funkformel nach „Einspielen“ und „Verwerfen“. Sie wird abgelesen, während
   der Funkspruch läuft, und geht deshalb nicht beiläufig zu: ein zweiter Tipp
   auf „Einspielen“ traf den Schleier des kleineren Folgedialogs und nahm die
   Formel ungelesen weg – im Review bei 30, 200 und 600 ms. Wie der Empfangs-
   dialog (`schutz`) schließt er weder auf Esc noch auf einen Tipp daneben,
   sondern erst mit dem Knopf, und der wirkt nicht im ersten Augenblick
   (`DIALOG_SPERRE_MS`). Statt der Pille blitzt der Knopf auf: eine Pille läge
   über genau dem Fuß, den der Finger sucht. */
export function funkDialog(satzHtml, hilfeHtml, warnung = false, { vom = '' } = {}) {
  /* Die Pille davor nennt dasselbe und deckte den Fuß. „Warnung“ heißt hier:
     etwas wurde NICHT übernommen – dieselbe Tatsache steht im Empfangsdialog
     rot mit „✖“, im amberfarbenen Kasten (2,0:1 gegen den Grund) las sie sich
     als Hinweis statt als Verlust. */
  hinweisAus();
  /* Die Erklärung zum Dialog steht kleiner und abgesetzt unter dem Funkspruch:
     gleichrangig daneben las sie sich im Review wie ein zweiter Satz, der
     durchzugeben wäre. */
  dialog({
    titel: vom ? 'Letzte Funkformel' : 'Dem Trupp durchgeben',
    inhalt: `<p class="klein">${vom ? 'Die Formel von damals:' : 'Das so durchgeben:'}</p>
      <p class="mv-funkformel${warnung ? ' bau-warnung fehler' : ''}">${satzHtml}</p>
      ${hilfeHtml ? `<p class="klein">${hilfeHtml}</p>` : ''}
      ${vom ? `<p class="klein mv-funk-meta">Gemerkt am Gerät, Stand ${escapeHtml(zeitpunkt(vom))}.
        Später kann sich daran etwas geändert haben.</p>` : ''}
      <p class="klein mv-funk-meta">Schließt erst mit „Schließen“ – ein Tipp daneben tut nichts.</p>`,
    /* Die wieder aufgerufene Formel ist eine Nachschau, kein Funkspruch, der
       sonst verloren wäre: sie darf sich beiläufig schließen. */
    schutz: vom ? '' : 'Bitte durchgeben und mit „Schließen“ bestätigen.',
    schutzStill: !vom,
    fuss: [{ text: 'Schließen', primaer: true }]
  });
}

/* Die Formel wird nur einmal gezeigt, und nach „Schließen“ blieb der
   Rückgabe-Code allein: fragte der Trupp noch einmal nach, oder verpasste der
   Planer den Satz im Lärm, war die Auskunft weg. Die letzte Formel je Strecke
   liegt deshalb im Gerät (`fbp.funkformel.v1`, in datenschutz.html genannt) und
   lässt sich an der Strecke wieder aufrufen. Nichts davon geht hinaus. Sie
   ersetzt die vorige: gebraucht wird die letzte Aussage, kein Protokoll. */
const KEY_FUNK = 'fbp.funkformel.v1';
function funkformeln() {
  try { return JSON.parse(localStorage.getItem(KEY_FUNK) || '{}') || {}; } catch (e) { return {}; }
}
function funkformelFuer(sid) {
  return funkformeln()[`${store.projekt.id}:${sid}`] || null;
}
export function funkformelMerken(sids, code, satz, hilfe, laut) {
  if (!sids.length) return;
  const alle = funkformeln();
  const zeit = new Date().toISOString();
  for (const sid of sids) alle[`${store.projekt.id}:${sid}`] = { code, satz, hilfe, laut: !!laut, zeit };
  /* Begrenzt: ältere Einträge weichen, damit die Liste nicht mit den Planungen
     wächst. */
  const schluessel = Object.keys(alle).sort((a, b) => alle[b].zeit.localeCompare(alle[a].zeit));
  for (const k of schluessel.slice(40)) delete alle[k];
  try { localStorage.setItem(KEY_FUNK, JSON.stringify(alle)); } catch (e) { /* gilt dann nur jetzt */ }
}

/* Mehrere Planungen kennen die Strecken der Meldung. Je Eintrag steht, woran
   man die richtige erkennt: Name, Plan-Nr., Baustand – und ob sie aus einem
   Bauauftrag übernommen ist, also beim Planer eine Kopie. Der Dialog ist
   geschützt wie der Empfangsdialog: entschieden ist hier noch nichts, und die
   Meldung steht weiter in der Adresse. */
/* „Planung wählen“ und „… öffnen“ wechseln die Planung sofort und leeren
   dabei den Rückgängig-Verlauf (`store.laden`). Wer danach „Verwerfen“ drückt,
   blieb in der anderen Planung zurück, ohne dass es ein Wort gab. Der Dialog
   nennt es jetzt selbst (`planungWechselVon`) und nicht in einer Pille: die
   räumt `dialog()` beim Aufschlagen ab, und das Verwerfen sagt es noch einmal. */
let planungWechselVon = null;
function planungGewechselt(vorherName) { planungWechselVon = vorherName || '(ohne Namen)'; }

function planungWaehlen(kandidaten, meldung, herkunft, entschieden) {
  const box = el('div', 'projektliste');
  box.appendChild(el('p', 'klein',
    'Diese Planungen kennen alle Strecken der Meldung. Eine aus einem Bauauftrag ' +
    'übernommene ist meist die Kopie eines Trupps und nicht die des Planers.'));
  for (const pr of kandidaten) {
    const zeile = el('div', 'pl-zeile');
    const st = { strecken: (pr.strecken || []).length, ...baustandDerPlanung(pr) };
    zeile.innerHTML = `<div class="pl-text"><b>${escapeHtml(pr.name || '(ohne Namen)')}</b>
        <span class="klein">${pr.herkunft ? '<b>aus Bauauftrag übernommen</b> · ' : ''}${
          escapeHtml(zeitpunkt(pr.geaendert || ''))}</span>
        <span class="klein pl-bau">${planlistenBau(st)}</span></div>`;
    const t = el('div', 'pl-tasten');
    t.appendChild(knopf('Öffnen', () => {
      const vorherName = store.projekt.name;
      if (!store.laden(pr.id)) return;
      planungGewechselt(vorherName);
      setTimeout(() => baumeldungDialog(meldung, herkunft, entschieden), 0);
    }, pr.herkunft ? '' : 'primaer'));
    zeile.appendChild(t);
    box.appendChild(zeile);
  }
  dialog({
    titel: 'Welche Planung?', inhalt: box, breit: true, geteilt: true,
    schutz: 'Bitte eine Planung wählen oder zurück zur Meldung.',
    fuss: [{ text: 'Zurück zur Meldung', tun: () => {
      setTimeout(() => baumeldungDialog(meldung, herkunft, entschieden), 0);
    } }]
  });
}

// ---------------------------------------------------------------- Projekt

export function zeichneProjektReiter() {
  const p = store.projekt;
  const kopf = document.getElementById('projekt-kopf');
  kopf.innerHTML = '';
  kopf.appendChild(el('h3', 'gruppen-titel', 'Kopfdaten für den Bauauftrag'));

  const felder = [
    ['Einsatz / Übung', 'einsatz', 'z. B. Übung Fernmeldeausbildung'],
    ['Ort / Abschnitt', 'ort', 'z. B. Musterstadt, Abschnitt West'],
    ['Einheit / Ortsverband', 'einheit', 'z. B. THW OV Musterstadt'],
    ['Auftrag-Nr.', 'auftragNr', 'z. B. FM-2026-014'],
    ['Erstellt von', 'ersteller', 'Name, Funktion']
  ];
  for (const [titel, schluessel, ph] of felder) {
    kopf.appendChild(feld(titel, p.kopf[schluessel], v => schreib(() => { p.kopf[schluessel] = v; }),
      { platzhalter: ph }));
  }
  kopf.appendChild(feld('Datum', p.kopf.datum, v => schreib(() => { p.kopf.datum = v; }), { typ: 'date' }));

  /* Stand, „Für die Richtigkeit“ und Einstufung stehen im Kopf der technischen
     Fernmeldeskizze beieinander und werden auch zusammen ausgefüllt. */
  kopf.appendChild(el('h3', 'gruppen-titel', 'Angaben der Fernmeldeskizze (KatS-Dv 861, Anlage 7)'));

  const standReihe = el('div', 'kopf-stand');
  const standFeld = feld('Stand (Datum-Zeit-Gruppe)', p.kopf.stand,
    v => schreib(() => { p.kopf.stand = v; }), { platzhalter: 'z. B. 301430AUG26' });
  const standEingabe = standFeld.querySelector('input');
  standReihe.append(standFeld, knopf('Jetzt', () => {
    const jetzt = dtg();
    schreib(() => { p.kopf.stand = jetzt; });
    standEingabe.value = jetzt;
  }, 'klein'));
  kopf.appendChild(standReihe);

  kopf.appendChild(feld('Für die Richtigkeit (F.d.R.)', p.kopf.fdr,
    v => schreib(() => { p.kopf.fdr = v; }), { platzhalter: 'Name, Funktion' }));
  kopf.appendChild(feld('Einstufung', p.kopf.vsgrad,
    v => schreib(() => { p.kopf.vsgrad = v; }), { typ: 'select', werte: VS_GRADE }));
  kopf.appendChild(el('p', 'klein',
    `Diese Angaben stehen im Kopf des Bauauftrags; die Einstufung wird zusätzlich
     auf jedem Blatt oben ausgegeben.`));

  kopf.appendChild(feld('Allgemeine Bemerkung', p.kopf.bemerkung,
    v => schreib(() => { p.kopf.bemerkung = v; }), { typ: 'textarea', zeilen: 3 }));

  const sp = document.getElementById('projekt-speicher');
  sp.innerHTML = '';
  sp.appendChild(el('h3', 'gruppen-titel', 'Speicher'));

  const belegt = speicherBelegung();
  const anteil = belegt / SPEICHER_KONTINGENT * 100;
  const anteilText = anteil < 1 ? 'unter 1 %' : `rund ${Math.round(anteil)} %`;
  sp.appendChild(el('p', 'klein',
    `Alle Planungen liegen im <b>Speicher dieses Browsers</b> (localStorage) und werden
     automatisch gespeichert. Belegt sind <b>${Math.round(belegt / 1024)} kB</b> von den
     rund <b>5 MB</b>, die ein Browser je Website bereitstellt – ${anteilText}.`));

  /* Die Bilddaten zählen nicht in dieses Kontingent: sie liegen im Bildspeicher
     des Browsers, der weit mehr fasst. Genannt werden sie trotzdem – es ist
     der Posten, der eine Planung schwer macht. */
  const bilder = (p.bilder || []).length;
  if (bilder) {
    sp.appendChild(el('p', 'klein',
      `Dazu kommen <b>${bilder} ${bilder === 1 ? 'Bild' : 'Bilder'}</b> mit
       <b>${Math.round(bilderBelegung(p) / 1024)} kB</b> im Bildspeicher des Browsers
       (IndexedDB). Sie gehen in die Sicherungsdatei ein und machen sie entsprechend groß.`));
  }

  const gesichert = dateisicherung(store.projekt.id);
  sp.appendChild(el('p', 'klein',
    gesichert
      ? `Zuletzt als Datei gesichert: <b>${new Date(gesichert).toLocaleString('de-DE',
          { dateStyle: 'short', timeStyle: 'short' })}</b>.`
      : `Diese Planung wurde <b>noch nie als Datei gesichert</b>. Wird der Browserspeicher
         geleert – beim Beenden, im privaten Fenster oder auf einem geteilten Rechner –,
         ist sie verloren.`));

  const tasten = el('div', 'tastenreihe');
  tasten.append(
    knopf('Als Datei sichern', () => {
      sicherungMelden(io.projektExportieren(), 'Planung als Datei gesichert');
    }, 'primaer'),
    knopf('Jetzt im Browser speichern', () => { store.speichern(); hinweis('Planung gespeichert'); }),
    knopf('Gespeicherte Planungen', () => projektDialog())
  );
  sp.appendChild(tasten);

  // Version im Blick behalten: Auf dem gedruckten Bauauftrag steht sie ohnehin
  // im Blattfuß – wer eine Rückfrage stellt oder einen Fehler meldet, soll sie
  // auch in der Oberfläche finden, ohne ein Blatt drucken zu müssen.
  const ueber = document.getElementById('projekt-ueber');
  ueber.innerHTML = '';
  ueber.appendChild(el('h3', 'gruppen-titel', 'Über FMBauplaner'));
  ueber.appendChild(el('p', 'klein',
    `Version <b>${escapeHtml(VERSION)}</b>. Der Quelltext steht unter der
     <b>EUPL-1.2</b> auf
     <a href="https://github.com/wattnpapa/fernmeldebauplaner" target="_blank"
        rel="noopener noreferrer">GitHub</a>.`));
  // In neuem Tab: die Planung liegt zwar im Browserspeicher und ginge auch beim
  // Wegnavigieren nicht verloren, aber ein halb gezeichneter Streckenzug schon.
  ueber.appendChild(el('p', 'klein',
    `Wer dahintersteht und woher die Bauregeln stammen:
     <a href="autor/" target="_blank" rel="noopener">Über den Autor</a>.`));
}

/* Die Liste hier ist der Browserspeicher dieses Geräts, nicht der angebundene
   Speicher – der lädt nur hinauf und legt nichts still an (siehe den Kopf von
   abgleich.js). Nach einem geleerten Browser sieht das wie Datenverlust aus,
   obwohl alles noch in der Dropbox liegt. Deshalb meldet cloud-ui.js hier
   einen Öffner für seine Liste an; ui.js selbst weiß weiter nichts von der
   Anbindung und lädt sie auch nicht mit. */
let speicherlisteOeffner = null;
export function speicherlisteAnmelden(fn) { speicherlisteOeffner = fn; }

/* Die zweite Zeile eines Eintrags: Plan-Kennung, Baustand und Aufnahme
   (`baustandDerPlanung` in state.js). Die Kennung steht immer da – sie ist
   dieselbe wie im Kopf des Bauauftrags und im Bau-Reiter, und an ihr erkennt
   man zwei gleichnamige Planungen als denselben Plan oder als zwei. */
function planlistenBau(pr) {
  const teile = [];
  if (pr.kennung && pr.strecken) teile.push(`Plan-Nr. <b class="plan-nr">${escapeHtml(pr.kennung)}</b>`);
  const staende = BAUSTAENDE.filter(b => pr.staende && pr.staende[b.id]);
  if (staende.length) {
    teile.push(staende.map(b => pr.strecken === 1 && pr.staende[b.id] === 1
      ? escapeHtml(b.name) : `${pr.staende[b.id]} ${escapeHtml(b.kurz)}`).join(', '));
    teile.push(`${pr.istPunkte} ${pr.istPunkte === 1 ? 'Punkt' : 'Punkte'} aufgenommen` +
      (pr.zuletzt ? `, zuletzt ${escapeHtml(zeitpunkt(pr.zuletzt))}` : ''));
  }
  return teile.join(' · ');
}

export function projektDialog() {
  const liste = projektListe();
  const amSpeicher = speicherlisteOeffner && speicherlisteOeffner();
  const box = el('div', 'projektliste');
  if (!liste.length) {
    box.appendChild(el('p', 'klein', amSpeicher
      ? `In diesem Browser liegt noch keine Planung. Was am angebundenen Speicher
         liegt, steht unter „Planungen am Speicher“ und lässt sich von dort holen.`
      : 'Noch keine gespeicherten Planungen.'));
  }

  for (const pr of liste) {
    /* Die schon offene Planung lässt sich nicht noch einmal öffnen. Ihr Knopf
       wird dafür wirklich gesperrt und nicht nur blass gestellt: mit
       `pointer-events: none` hielt es allein die Maus auf – über die Tastatur
       ließ er sich weiter auslösen und warf dabei Undo- und Redo-Stapel weg,
       und die Sprachausgabe meldete einen gewöhnlichen, benutzbaren Knopf.
       Der Grund steht im Klartext in der Zeile daneben und nicht im title:
       den zeigt kein Touchgerät. */
    const offen = pr.id === store.projekt.id;
    const zeile = el('div', 'pl-zeile' + (offen ? ' aktiv' : ''));
    zeile.innerHTML =
      `<div class="pl-text"><b>${escapeHtml(pr.name)}</b>
        <span class="klein">${pr.strecken} Strecken · ${pr.zeichen} Zeichen${
          pr.bilder ? ` · ${pr.bilder} Bilder` : ''} ·
        ${new Date(pr.geaendert).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}${
          offen ? ' · <b class="pl-offen">gerade geöffnet</b>' : ''}</span>
        <span class="klein pl-bau">${planlistenBau(pr)}</span></div>`;
    const t = el('div', 'pl-tasten');
    const oeffnen = knopf('Öffnen', () => {
      if (store.laden(pr.id)) { schliesseDialog(); hinweis(`„${pr.name}“ geöffnet`); }
    }, offen ? '' : 'primaer');
    oeffnen.disabled = offen;
    t.append(oeffnen, knopf('Löschen', () => loeschDialog(pr), 'gefahr'));
    zeile.appendChild(t);
    box.appendChild(zeile);
  }

  dialog({
    titel: 'Gespeicherte Planungen', inhalt: box, breit: true,
    fuss: [
      { text: 'Aus Datei laden', tun: () => { document.getElementById('datei-import').click(); } },
      ...(amSpeicher
        ? [{ text: 'Planungen am Speicher …', tun: () => { amSpeicher(); return false; } }]
        : []),
      { text: 'Schließen', primaer: true }
    ]
  });
}

/* Was an der Planung hängt, das es nur einmal gibt: die Bauaufnahme. Der
   Dialog nannte Strecken, Zeichen und Bilder, aber keinen aufgenommenen Punkt –
   und ein zweimal geöffneter Bauauftrag steht als Zwilling gleichen Namens in
   der Liste, von denen nur einer die Aufnahme trägt. Plan-Nr., Baustand und
   Zahl der Punkte unterscheiden die beiden; trägt die zu löschende eine
   Aufnahme, wird gewarnt: ein Auftrag lässt sich neu schicken, eine Aufnahme
   vom Bauort nicht. */
function loeschBauHTML(pr) {
  const zwillinge = projektListe().filter(x => x.id !== pr.id && x.name === pr.name).length;
  const zeile = `<p class="klein">${planlistenBau(pr) || 'Ohne Baudokumentation'}</p>`;
  const zwilling = zwillinge
    ? `<p class="klein">Es gibt ${zwillinge === 1 ? 'eine weitere Planung' : `${zwillinge} weitere Planungen`}
        mit diesem Namen – diese hier ist an Plan-Nr. und Aufnahme oben zu erkennen.</p>` : '';
  const warnung = pr.istPunkte
    ? `<p class="bau-warnung"><b>Darin steht eine Bauaufnahme:</b> ${pr.istPunkte}
        ${pr.istPunkte === 1 ? 'aufgenommener Punkt' : 'aufgenommene Punkte'}. Sie gibt es nur
        hier – ein Bauauftrag lässt sich neu schicken, eine Aufnahme vom Bauort nicht. Ist sie
        noch nicht zurückgemeldet, ist sie danach verloren.</p>` : '';
  return zeile + zwilling + warnung;
}

/* Eine gespeicherte Planung zu löschen ist die einzige Handlung im Programm,
   die sich nicht rückgängig machen lässt – der Undo-Stapel wird dabei geleert.
   Deshalb der Name zur Bestätigung und die Dateisicherung als Ausweg. */
function loeschDialog(pr) {
  const zielwort = (pr.name || '').trim() || 'löschen';   // notfalls ein Ersatzwort
  const box = el('div');
  box.innerHTML =
    `<p>Die Planung <b>${escapeHtml(pr.name || '(ohne Namen)')}</b> mit ${pr.strecken}
        ${pr.strecken === 1 ? 'Strecke' : 'Strecken'}, ${pr.zeichen}
        taktischen Zeichen${pr.bilder ? ` und ${pr.bilder} ${pr.bilder === 1 ? 'Bild' : 'Bildern'}` : ''}
        wird endgültig aus dem Browserspeicher entfernt.</p>
     ${loeschBauHTML(pr)}
     ${pr.id === store.projekt.id ? `<p class="bau-warnung"><b>Das ist die geöffnete Planung.</b>
        Danach öffnet sich ${projektListe().some(x => x.id !== pr.id)
          ? 'die zuletzt geänderte andere Planung'
          : 'eine leere „Neue Planung“ – im Baumodus bleibt die Seite leer'}.</p>` : ''}
     <p class="klein"><b>Rückgängig machen ist danach nicht mehr möglich</b> –
        auch nicht mit <b>↶</b>. Liegt keine Datei vor,
        ist die Planung weg.</p>
     <label class="feld"><span class="feld-titel">Zur Bestätigung
         <b>${escapeHtml(zielwort)}</b> eingeben</span>
       <input type="text" id="ld-name" autocomplete="off" spellcheck="false"
              placeholder="${escapeHtml(zielwort)}"></label>`;

  dialog({
    titel: 'Planung endgültig löschen',
    inhalt: box,
    fuss: [
      { text: 'Vorher als Datei sichern', tun: () => {
          sicherungMelden(io.projektExportieren(pr.id), 'Planung als Datei gesichert');
          return false;                       // Dialog bleibt offen
        } },
      { text: 'Abbrechen', tun: () => { projektDialog(); return false; } },
      { text: 'Endgültig löschen', gefahr: true, tun: () => {
          store.loeschen(pr.id);
          hinweis(`„${pr.name}“ gelöscht`);
          projektDialog();                    // zurück in die Liste
          return false;
        } }
    ]
  });

  // Der Löschknopf bleibt gesperrt, bis der Name genau dasteht
  const loeschKnopf = document.querySelector('#dialog-fuss .knopf.gefahr');
  const eingabe = box.querySelector('#ld-name');
  const pruefen = () =>
    loeschKnopf.disabled = eingabe.value.trim().toLowerCase() !== zielwort.toLowerCase();
  eingabe.addEventListener('input', pruefen);
  pruefen();
}

// ---------------------------------------------------------------- Ortssuche

/* Die Trefferliste ist an zwei Stellen dieselbe: im Koordinatendialog und am
   Aufbauplatz. Jeder Treffer ist ein Knopf auf Handschuhmaß; die Quelle steht
   darunter, weil die Lizenz von OpenStreetMap die Nennung verlangt. */
function trefferListe(ziel, treffer, aufWahl) {
  ziel.innerHTML = '';
  if (!treffer.length) {
    ziel.innerHTML = '<p class="klein"><b class="fehlertext">Nichts gefunden.</b> Ortsname und Straße anders schreiben oder den Ort auf der Karte antippen.</p>';
    return;
  }
  const liste = el('div', 'ort-treffer');
  treffer.forEach(tr => {
    const b = el('button', 'ort-treffer-zeile');
    b.type = 'button';
    b.innerHTML = `<b>${escapeHtml(trefferKurz(tr))}</b><span>${escapeHtml(tr.name)}</span>`;
    b.onclick = () => aufWahl(tr);
    liste.appendChild(b);
  });
  ziel.appendChild(liste);
  ziel.appendChild(el('p', 'klein', escapeHtml(ORTSSUCHE_QUELLE)));
}

/* Suche anstoßen und die Treffer in `ziel` schreiben; Fehler landen dort
   ebenfalls, nicht nur in der Pille – der Dialog steht offen, die Pille geht. */
function ortsSucheIn(ziel, text, aufWahl) {
  ziel.innerHTML = '<p class="klein">Wird bei Nominatim gesucht …</p>';
  return ortSuchen(text)
    .then(tr => trefferListe(ziel, tr, aufWahl))
    .catch(() => {
      /* Ohne Netz bleibt mehr als der Tipp auf die Karte: die Koordinate im
         selben Feld geht ohne jede Verbindung – und bei leerem Kartenvorrat ist
         sie der einzige Weg, der etwas trifft. */
      ziel.innerHTML = '<p class="klein"><b class="fehlertext">Die Ortssuche war nicht zu erreichen.</b> Ohne Netz: eine Koordinate eingeben (MGRS oder Grad) oder auf die Karte tippen.</p>';
    });
}

/** Dialog mit Trefferliste zu einem Suchtext; `aufWahl(treffer)` schließt ihn. */
function ortsDialog(text, aufWahl) {
  const box = el('div');
  box.innerHTML = `<p class="klein">Gesucht: <b>${escapeHtml(text)}</b> – der Suchtext geht dafür an Nominatim (OpenStreetMap).</p><div id="od-treffer"></div>`;
  dialog({ titel: 'Ort suchen', inhalt: box, fuss: [{ text: 'Abbrechen' }] });
  ortsSucheIn(box.querySelector('#od-treffer'), text, tr => {
    schliesseDialog();
    aufWahl(tr);
  });
}

// ---------------------------------------------------------------- Koordinatensuche

/* Was an einer nicht erkannten Eingabe falsch ist, so genau wie möglich. Über
   Funk kommt die Koordinate diktiert, und die häufigsten Fehler sind eine
   vergessene Ziffer und ein Buchstabe zu viel – „Koordinate nicht erkannt“
   ließ den Helfer raten, welcher Teil nicht passt. */
function koordinateFehlerText(roh) {
  const text = String(roh || '').trim().toUpperCase().replace(/\s+/g, ' ');
  const mgrs = text.match(/^(\d{1,2}[C-X])\s?([A-Z]{2})\s?(\d+)\s?(\d*)$/);
  if (mgrs) {
    const [, zone, feld, a, b] = mgrs;
    if (b && a.length !== b.length) {
      return `Ostwert und Nordwert brauchen gleich viele Ziffern – hier ${a.length} und ` +
        `${b.length}. Beispiel: ${zone} ${feld} 56560 45282.`;
    }
    if (!b && a.length % 2) {
      return `Ostwert und Nordwert brauchen gleich viele Ziffern – ${a.length} Ziffern ` +
        'lassen sich nicht teilen.';
    }
    if (a.length + (b || '').length > 10) return 'Höchstens fünf Ziffern je Wert (auf den Meter genau).';
  }
  if (/[A-ZÄÖÜ]{3,}/.test(text) && !/^[NSOEW]\s?\d/.test(text)) {
    return 'Keine Koordinate erkannt. Ist es ein Ort oder eine Adresse, dann „Ort suchen“.';
  }
  return 'Koordinate nicht erkannt. Beispiel MGRS: 32U LB 56560 45282, Grad: 50.9413, 6.9583.';
}

/* `punktAnfuegen` kommt aus app.js, solange eine Strecke gezeichnet wird: die
   Koordinate wird dann Trassenpunkt statt Sprungziel. Das ist der einzige Weg,
   eine Strecke ganz ohne Zeigegerät zu erfassen – und der genaueste für eine
   über Funk durchgegebene MGRS-Angabe. Der Dialog bleibt dabei offen, weil am
   Funk selten nur eine Koordinate kommt. */
export function koordinatenSuche(punktAnfuegen = null) {
  const box = el('div');
  box.innerHTML = `
    <label class="feld"><span class="feld-titel">Ort oder Koordinate</span>
      <input type="text" id="ks-eingabe" placeholder="Hildesheim Bahnhof  ·  32U LB 56560 45282  ·  50.9413, 6.9583">
    </label>
    <p class="klein" id="ks-status">Ein Ort oder eine Adresse: „Ort suchen“. Eine Koordinate – MGRS, Dezimalgrad,
      Grad/Dezimalminuten oder Grad/Min./Sek.: „Anspringen“.</p>
    <div id="ks-treffer"></div>
    <label class="feld ks-haken nur-erweitert"><input type="checkbox" id="ks-marke"><span class="feld-titel">Zusätzlich ein taktisches Zeichen dort setzen</span></label>`;

  const ortSuchen = () => {
    const eingabe = box.querySelector('#ks-eingabe');
    const text = eingabe.value.trim();
    if (!text) { box.querySelector('#ks-status').innerHTML = '<b class="fehlertext">Erst einen Ort oder eine Adresse eingeben.</b>'; return; }
    ortsSucheIn(box.querySelector('#ks-treffer'), text, tr => {
      eingabe.value = `${tr.lat.toFixed(6)}, ${tr.lng.toFixed(6)}`;
      box.querySelector('#ks-treffer').innerHTML = '';
      box.querySelector('#ks-status').innerHTML =
        `<b>${escapeHtml(trefferKurz(tr))}</b> – ${toMGRS(tr.lat, tr.lng, 5)}. Jetzt anspringen${punktAnfuegen ? ' oder als Trassenpunkt anfügen' : ''}.`;
    });
  };
  const lesen = () => {
    const roh = box.querySelector('#ks-eingabe').value;
    const k = parseKoordinate(roh);
    if (!k) {
      const status = box.querySelector('#ks-status');
      status.innerHTML = `<b class="fehlertext">${escapeHtml(koordinateFehlerText(roh))}</b>`;
      /* Sieht die Eingabe nach einem Ort aus, steht der Griff zur Suche gleich
         in der Meldung – ein Tipp statt eines Fehlers. Im Audit gab
         „Hildesheim“ mit Enter nur die Fehlermeldung. Von selbst gesucht wird
         weiter nicht: der Suchtext geht nach außen, und das geschieht nur auf
         ausdrücklichen Griff (`datenschutz.html`). */
      if (/[A-Za-zÄÖÜäöüß]{3,}/.test(roh) && !/^[NSOEW]\s?\d/i.test(roh.trim())) {
        /* Als Frage und nicht als Fehler, und der Griff steht als Hauptknopf
           da: im Audit las sich das rote „Keine Koordinate“ wie ein Irrtum,
           und blau blieb „Anspringen“ – also genau der Weg, der eben
           gescheitert war. */
        status.innerHTML = '<b>Keine Koordinate – ist es ein Ort?</b> ';
        const suchen = knopf(`„${roh.trim().slice(0, 40)}“ als Ort suchen`, ortSuchen, 'klein primaer');
        status.appendChild(suchen);
        setTimeout(() => suchen.focus(), 0);
      }
    }
    return k;
  };
  let angefuegt = 0;

  const fuss = [
    { text: punktAnfuegen ? 'Schließen' : 'Abbrechen' },
    /* Der Suchtext geht nach außen – deshalb ein eigener Knopf und keine
       stille Suche, sobald die Eingabe keine Koordinate ist. Der Treffer wird
       als Dezimalkoordinate ins Feld geschrieben: danach gilt derselbe Weg
       wie für eine getippte Koordinate, Anspringen oder Anfügen. */
    { text: 'Ort suchen', tun: () => { ortSuchen(); return false; } },
    { text: 'Anspringen', primaer: !punktAnfuegen, tun: () => {
        const k = lesen();
        if (!k) return false;
        ctx.karte.setView([k.lat, k.lng], Math.max(ctx.karte.getZoom(), 16));
        if (box.querySelector('#ks-marke').checked) {
          store.aendern(p => p.zeichen.push(neuesZeichen(k.lat, k.lng, 'fm-messstelle')), 'zeichen');
        }
        hinweis(`Angesprungen (${k.format}) – ${toMGRS(k.lat, k.lng, 5)}`);
      } }
  ];
  if (punktAnfuegen) fuss.push({ text: 'Als Trassenpunkt anfügen', primaer: true, tun: () => {
    const k = lesen();
    if (!k) return false;
    if (punktAnfuegen(k) === false) return true;   // Zeichnen wurde beendet – Dialog zu
    angefuegt += 1;
    box.querySelector('#ks-status').innerHTML =
      `<b>${angefuegt === 1 ? 'Punkt angefügt' : angefuegt + ' Punkte angefügt'}</b> –
       ${toMGRS(k.lat, k.lng, 5)}. Nächste Koordinate eingeben oder schließen.`;
    const eingabe = box.querySelector('#ks-eingabe');
    eingabe.value = ''; eingabe.focus();
    return false;   // offen bleiben: die nächste Angabe kommt gleich
  } });

  dialog({
    titel: punktAnfuegen ? 'Koordinate als Trassenpunkt' : 'Ort oder Koordinate anspringen',
    inhalt: box, fuss
  });
}

// ---------------------------------------------------------------- Hilfe

/* Ein Strich in demselben Muster wie auf der Karte (`_zeichneStrecke` und
   `_zeichneIst` in strecken.js). Nachts sind Lücke und geplante Punktreihe
   in derselben Streckenfarbe nur am Muster zu trennen, und die Arbeitskarte
   hat keine Zeichenerklärung – eine eigene Legende auf der Karte nähme der
   Trasse Platz, den sie am Bauort braucht. */
const hilfeMuster = (strich, breite) =>
  `<svg class="hilfe-muster" width="44" height="10" viewBox="0 0 44 10" aria-hidden="true">` +
  `<line x1="2" y1="5" x2="40" y2="5" stroke="currentColor" stroke-width="${breite}"` +
  (strich ? ` stroke-dasharray="${strich}" stroke-linecap="butt"` : ' stroke-linecap="round"') +
  '/></svg>';

export function hilfeDialog() {
  /* Die Anleitung spricht die Sprache des Geräts, wie die Modusleiste: am
     Telefon gibt es keine Enter-, Rück- oder K-Taste und keinen Doppelklick,
     und im Review suchte ein Helfer genau diese Tasten. Geprüft wird beim
     Öffnen und nicht beim Laden – ein Tablet bekommt mitunter erst später
     eine Tastatur. */
  const finger = matchMedia('(pointer: coarse)').matches &&
    !matchMedia('(any-pointer: fine)').matches;
  const inhalt = dialog({
    titel: 'Kurzanleitung', breit: true,
    inhalt: `
      <div class="hilfe">
        <h3>Einfache und erweiterte Ansicht</h3>
        <p>Die <b>einfache Ansicht</b> zeigt, was ein Trupp braucht: Strecken zeichnen,
           Leitungsart wählen, Bauauftrag mitnehmen, Baumodus. Die <b>erweiterte Ansicht</b>
           bringt das Lagebild dazu – taktische Zeichen, Flächen, Relaisstellen, Bilder – und
           alle Bauansatzwerte, die Lagekarte, den Sammeldruck und den eigenen Speicher.
           Umgeschaltet wird über den Reitern „Strecken“ und „Auftrag“; die Planung bleibt in
           beiden Ansichten dieselbe.</p>
        <h3>Strecke planen</h3>
        <ol>
          <li><b>Neue Strecke zeichnen</b> wählen und die Trasse auf der Karte
              ${finger ? 'antippen' : 'anklicken'} – vom Anfangs- zum Endpunkt. Aus der
              Übersicht holt der erste ${finger ? 'Tipp' : 'Klick'} nur heran; schneller zur
              Baustelle führen <b>Ort suchen</b> und <b>Mein Standort</b> in der Leiste.</li>
          ${finger
            ? `<li><b>Fertig</b> in der Leiste unten schließt ab, <b>Letzten Punkt zurück</b>
              nimmt den letzten Punkt zurück.</li>`
            : `<li>Mit <kbd>Enter</kbd> oder Doppelklick abschließen, <kbd>Rücktaste</kbd>
              nimmt den letzten Punkt zurück.</li>`}
          <li>Beim Zeichnen fügt <b>Ort suchen</b>${finger ? '' : ' (<kbd>K</kbd>)'} einen
              Punkt exakt an – etwa eine über Funk durchgegebene MGRS-Angabe, ganz ohne
              ${finger ? 'Tipp auf die Karte' : 'Kartenklick'}.</li>
          ${finger
            ? `<li>Punkte lassen sich später verschieben: den Finger auf dem Punkt halten,
              bis sich ein Ring um ihn schließt, dann ziehen – ein bloßes Wischen verschiebt
              nur die Karte. Ebenso fügen die kleinen Griffe zwischen zwei Punkten einen
              Zwischenpunkt ein. Ohne Ziehen geht beides über die Punkttabelle: die
              Koordinate antippen, dann <b>Auf der Karte neu setzen</b> oder <b>Danach
              einen Punkt einfügen</b>.</li>`
            : `<li>Punkte lassen sich später verschieben; die kleinen Griffe zwischen zwei
              Punkten fügen beim Ziehen einen Zwischenpunkt ein.</li>`}
          <li>Punktarten (Muffe, Querung, Mast …) in der Punkttabelle setzen – sie erscheinen
              in Karte und Bauauftrag.</li>
          <li>Die Punktmarke trägt Nummer und Kürzel der Art: <b>1A</b> ist Punkt 1, der
              Anfangspunkt, <b>3E</b> Punkt 3, der Endpunkt. Die übrigen Kürzel:
              ${PLANPUNKTARTEN.filter(a => !['start', 'ziel'].includes(a.id) && a.kurz !== '·')
                .map(a => `${escapeHtml(a.kurz)} ${escapeHtml(a.name)}`).join(', ')};
              ein gewöhnlicher Trassenpunkt trägt nur die Nummer.</li>
          <li>An einer <b>Querung</b> die Bauweise am Hindernis wählen: Überbau (Ü, Stangen
              über die Straße), Unterbau (U, Graben oder Durchlass) oder an einem Bauwerk
              entlang. Jede Querung bringt einen Zeitansatz in Minuten mit, der in die
              Bauzeit einfließt und sich je Punkt anpassen lässt.</li>
          <li><b>Trasse auf Querungen prüfen</b> sucht bei OpenStreetMap nach
              Freileitungen, Bahnstrecken und Umspannwerken entlang der Trasse. Jede
              Kreuzung lässt sich als Querungspunkt übernehmen, die Art ist dann schon
              gesetzt. Der Befund ist ein Vorschlag: Hochspannungsleitungen sind dort
              weitgehend vollständig verzeichnet, Ortsnetz-Freileitungen nicht, und wie
              hoch eine Leitung über Grund hängt, sagt keine Quelle – das bleibt Sache
              der Erkundung.</li>
        </ol>
        <h3>Längen</h3>
        <p>Teillängen stehen an jedem Abschnitt, Name und Summe an der Strecke. Gerechnet wird
           die geodätische Direktstrecke zwischen den Punkten; der <b>Bauzuschlag</b> deckt
           Geländeverlauf und Umwege ab. Ein Punkt der Art <b>Kabelreserve</b> bringt
           zusätzlich eine feste Länge mit – vorgegeben sind 10 m, am Punkt lässt sie sich
           ändern; die Vorschrift verlangt an Anfangs- und Endstelle 20 bis 30 m
           (KatS-Dv 861, 6.5.1). Zuschlag und Reserven zusammen ergeben den
           <b>Kabelbedarf</b>, aus dem die Trommelzahl folgt.</p>
        <h3>Stromleitungen</h3>
        <p>Bei der Leitungsart <b>Stromleitung</b> erscheint die Gruppe
           <b>Stromversorgung</b>. Aus Last, Netzform, zulässigem Spannungsfall und der
           Leitungslänge einschließlich Bauzuschlag und Kabelreserve ergibt sich der nötige
           Leiterquerschnitt; er steht auch auf dem Bauauftrag. Der Wert ist ein
           Planungsrichtwert für Kupferleitung – die verbindliche Auslegung trifft eine
           Elektrofachkraft.</p>
        <h3>Einsatzabschnitte</h3>
        <p>Große Planungen lassen sich in Einsatzabschnitte gliedern – sie sind freiwillig,
           ohne sie bleibt alles wie bisher. Über <b>+ Einsatzabschnitt</b> im Reiter
           „Strecken“ einen anlegen; die Zuteilung steht dann in jeder geöffneten Strecke,
           in jedem geöffneten taktischen Zeichen und gesammelt im Abschnitt selbst
           (Knopf <b>⋯</b> an der Abschnittszeile).</p>
        <ul class="tasten-liste">
          <li><b>Bis zu vier Ebenen:</b> im geöffneten Abschnitt legt <b>+ Unterabschnitt</b>
              einen Abschnitt darunter an, <b>Gehört zu</b> hängt ihn um. Vier Ebenen sind
              die Führungsorganisation eines Einsatzes – tiefer geht es nicht. In der Liste
              hängen die Unterabschnitte als Klammer in der Klammer; der Kopf zählt den
              ganzen Ast, und Sammelauftrag, Lagekarte und Datei eines Abschnitts nehmen
              seine Unterabschnitte mit.</li>
          <li><b>Zeichen gelten nach unten und nach oben:</b> ein Zeichen des Abschnitts
              Nord erscheint auf jedem Blatt seiner Unterabschnitte, und deren Zeichen auf
              dem Blatt von Nord. Nur der Nachbarabschnitt sieht sie nicht.</li>
          <li><b>Nicht zugeteilte Zeichen gehören allen:</b> sie erscheinen in jedem
              Abschnitt, auf dessen Karten und in dessen Datei. Ein zugeteiltes Zeichen
              nur in seinem eigenen. So bleibt das gemeinsame Lagebild – Führungsstelle,
              Bereitstellungsraum – überall stehen.</li>
          <li>Das <b>Auge</b> an der Abschnittszeile blendet alle seine Strecken und
              Zeichen zusammen aus der Karte aus, die Unterabschnitte mit – der eigene
              Schalter jedes Elements bleibt dabei erhalten.</li>
          <li><b>Als Datei sichern (.json)</b> gibt nur diesen Abschnitt heraus. Wer sie
              erhält, lädt sie über <b>Datei → Planung oder KML laden</b> und arbeitet an
              seinem Ausschnitt weiter, ohne die übrige Planung zu sehen.</li>
          <li><b>Abschnitt auflösen</b> entfernt nur die Gliederung; Strecken und Zeichen
              bleiben und gehören danach dem Abschnitt darüber – auf der obersten Ebene
              keinem mehr. Unterabschnitte rücken eine Ebene hinauf.</li>
        </ul>
        <h3>Zeichengruppen</h3>
        <p>Zeichengruppen fassen taktische Zeichen zu einem Lagebild zusammen –
           „Gefahrenstellen“, „Kräfte“, „Fernmeldemittel“ – und blenden sie gemeinsam
           ein und aus. Über <b>+ Zeichengruppe</b> im Reiter „Taktische Zeichen“ eine
           anlegen; die Zuteilung steht dann in jedem geöffneten Zeichen und gesammelt
           in der Gruppe selbst (Knopf <b>⋯</b> an der Gruppenzeile).</p>
        <ul class="tasten-liste">
          <li>Sie liegen <b>quer zum Einsatzabschnitt</b>: der sagt, wer zuständig ist,
              die Gruppe, was zusammengehört. Ein Zeichen kann beides tragen.</li>
          <li>Das <b>Auge</b> an der Gruppenzeile nimmt alle ihre Zeichen von der Karte –
              auch aus dem Bauauftrag. Der eigene Schalter jedes Zeichens bleibt dabei
              erhalten. Ein Zeichen, das nur die Gruppe verbirgt, steht blass in der
              Liste, sein Auge aber offen.</li>
          <li>Bestehen Gruppen <b>und</b> Einsatzabschnitte, wählt <b>Gliedern nach</b>
              über der Liste, welche der beiden sie zeigt.</li>
          <li><b>Gruppe auflösen</b> entfernt nur die Gliederung; die Zeichen bleiben und
              sind danach ungruppiert.</li>
        </ul>
        <h3>Bauauftrag</h3>
        <p>In der geöffneten Strecke <b>Bauauftrag (PDF)</b> wählen. Dort A4/A3, Hoch/Quer und
           Farbe/Schwarz-Weiß einstellen und über den Druckdialog des Browsers
           <b>„Als PDF speichern“</b> wählen.</p>
        <p>Für mehrere Strecken in einem Dokument gibt es den <b>Sammel-Bauauftrag</b>:
           für einen Einsatzabschnitt über dessen <b>⋯</b>, für die ganze Planung über
           <b>Sammel-PDF (alle Strecken)</b> im Reiter „Strecken“ – auf dem Telefon
           über <b>Datei → Sammel-Bauauftrag aller Strecken</b>, dort steht der Weg
           auch dann, wenn der Knopf der schmalen Ansicht weicht. Er beginnt mit einem
           Deckblatt samt Übersichtskarte und Summen, danach folgen das
           Streckenverzeichnis mit dem Materialbedarf nach Leitungsarten und je Strecke
           das gewohnte Kartenblatt. Welche dieser Blätter entstehen, ist oben in der
           Gruppe <b>Blätter</b> zu wählen.</p>
        <p>Die <b>Strichstärke</b> der Karteninhalte stellt ein Schieberegler von
           30 bis 200 % ein; sie gilt für Strecken, Flächenumrisse und
           Koordinatengitter. Nach unten hilft er, wenn zwei Trassen dieselbe Straße
           entlanglaufen und sonst zu einem Balken zusammenwachsen, nach oben für den
           Ausdruck, der bei Regen und im Halbdunkel gelesen wird, und für das Blatt an
           der Wand der Führungsstelle. Die Vorschau baut sich beim Loslassen des
           Reglers neu auf. Die Einstellung merkt sich das Gerät getrennt für
           Bauauftrag und Lagekarte.</p>
        <p>Im Druckdialog dasselbe Papierformat einstellen, das oben gewählt wurde, und
           die Ränder auf „Keine“ stellen – das Blatt bringt seine Ränder selbst mit.
           Der Hinweis am Druckknopf nennt die drei Angaben. Der vorgeschlagene Dateiname
           enthält Auftragsnummer, Strecke und Datum.</p>
        <h3>Lagekarte</h3>
        <p>Für die Führungsstelle gibt es ein einzelnes großes Blatt, auf dem die Karte
           alles ist: <b>Lagekarte (PDF)</b> im Reiter „Strecken“ oder im Menü „Datei“,
           für einen Einsatzabschnitt über dessen <b>⋯</b>. Sie zeigt alle Strecken mit
           Namen und Länge, die taktischen Zeichen und das Koordinatengitter; am Rand
           stehen Titelzeile, Kopfdaten, Zeichenerklärung, Kennzahlen und Fußzeile –
           jeder dieser Streifen einzeln abschaltbar. Alle fünf aus ergibt das nackte
           Kartenblatt; auch die Streckenbeschriftung lässt sich von der Karte nehmen,
           wenn nur die Lage zählt. Auch die <b>Strecken</b> selbst lassen sich
           ganz von der Karte nehmen – für das Blatt eines Aufbauplatzes mit
           Zeichen und Flächen allein. Der Ausschnitt bleibt dabei unverändert:
           er umfasst immer die ganze Auswahl, gleich was gerade abgeschaltet
           ist, damit die Blätter einer Lage deckungsgleich übereinander liegen.
           Gibt es Einsatzabschnitte, steht in der Gruppe <b>Einsatzabschnitte</b>
           je Abschnitt ein Haken, dazu <b>Ohne Abschnitt</b> für alles, was
           keinem zugeteilt ist – Führungsstelle, Bereitstellungsraum, das
           gemeinsame Lagebild. Abgehakt heißt: steht auf dem Blatt. So lässt
           sich jede Zusammenstellung drucken, ein Abschnitt allein ebenso wie
           zwei benachbarte. Bleibt genau einer übrig, wird das Blatt seine
           Lagekarte: Titel, Kopfdaten, Zeichenerklärung und Kennzahlen gehen
           mit. Die Augen der Abschnitte auf der Arbeitskarte reden dabei nicht
           mehr mit – gedruckt wird, was hier angehakt ist.
           <b>Eingemittet auf</b> engt zusätzlich Blattmitte und Maßstab auf
           einen der gewählten Abschnitte ein, ohne etwas von der Karte zu
           nehmen: die Nachbarschaft bleibt ringsum zu sehen. Einmal je
           Abschnitt gedruckt, ergibt das den Satz Blätter für die
           Abschnittsleitungen; welcher gemeint ist, steht in den Kopfdaten.
           Stehen bleiben nur zwei Angaben: die Einstufung,
           die auf jedes Blatt gehört, und die Nennung der Kartengrundlage – sie
           rückt ohne Fußzeile in die Kartenecke, weil die Lizenz sie verlangt.</p>
        <p>Formate sind <b>A4 bis A0</b> und ein <b>freies Maß</b> in Millimetern – für
           Plotterrollen. Schrift, Beschriftung und Strichstärken wachsen mit dem Blatt,
           damit eine A0-Karte auch aus zwei Metern zu lesen ist. Große Blätter kennt
           kein Druckdialog von sich aus: dort ein eigenes Papierformat mit den
           Kantenlängen anlegen, die der Hinweis am Druckknopf nennt. In der Regel wird
           die Lagekarte als PDF gespeichert und beim Plotter ausgegeben.</p>
        <h3>Flächen und Aufbauplatz</h3>
        <p>Im Reiter <b>Flächen</b>${finger ? '' : ' (<kbd>F</kbd>)'} lassen sich Grundrisse maßstäblich
           einzeichnen: der <b>FüKomKW</b> und der <b>Anhänger FüLa</b> jeweils
           aufgebaut, das <b>Zelt SG 300</b>, der <b>Aufbauplatz</b> der Führungsstelle
           von etwa 25 × 15 m, <b>Container</b> mit 10, 20 und 40 Fuß,
           <b>Toilettenkabinen</b>, <b>Bauzaun</b> umlaufend oder als gerade Reihe mit
           Feldern zu 3,50 m
           oder eine <b>freie Fläche</b> mit eigenen Maßen. Dort stehen auch die
           <b>Anschlüsse</b>: Abholpunkte für Strom und Wasser, Einleitpunkte für
           Abwasser und <b>Baustromverteiler</b>, jeweils mit Anschlussart und
           Kapazität. Wer beim Zeichnen einer Strecke einen Anschluss antippt, setzt
           den Trassenpunkt genau darauf – so wird die Stromleitung vom Abholpunkt
           zum Verteiler gezogen, „von“ und „nach“ trägt sie sich selbst ein. Die</p>
        <p>Die
           beiden Aufstellungen des Erkundungsblatts – Fahrzeug, ein oder zwei
           Anhänger und Zelt – kommen mit einem Klick Kante an Kante auf die Karte.</p>
        <ul class="tasten-liste">
          <li>Der Klick auf die Karte setzt die <b>Mitte</b>; der Ring über der Fläche
              <b>dreht</b> sie, im Eintrag stehen Drehung und Maße auch als Zahl.</li>
          <li>Eine Aufstellung bleibt beim Verschieben und Drehen zusammen. <b>Aus der
              Aufstellung lösen</b> gibt ein Teil frei, wenn der Platz es verlangt.</li>
          <li>Herausgezoomt schrumpft die Fläche bis zu einer kleinen eckigen Marke –
              sie bleibt findbar, wird aber nie größer gezeichnet, als sie ist.</li>
          <li>Flächen erscheinen im Bauauftrag, auf der Lagekarte und in GeoJSON und
              KML als Grundriss; wie Zeichen lassen sie sich Einsatzabschnitten zuteilen.</li>
        </ul>
        <h3>Relaisstellen des Sprechfunks</h3>
        <p>Im Reiter <b>Relais</b>${finger ? '' : ' (<kbd>R</kbd>)'} wird geplant, wohin eine Relaisstelle
           über das Gelände trägt – im <b>4-m-</b> und <b>2-m-Band</b> analog und in
           <b>TETRA DMO</b>. Standort auf der Karte setzen, Band und Antennenhöhe über
           Grund eintragen, dann zeigt <b>Ausbreitung zeigen</b> die Fläche in drei
           Zonen: <b>freie Sicht</b>, <b>Randbereich</b> – dort steht eine Kante im Weg,
           die Beugung trägt aber noch – und der ungefärbte <b>Funkschatten</b>.</p>
        <ul class="tasten-liste">
          <li>Die <b>Gegenstelle</b> entscheidet mit: eine Fläche für die Fahrzeugantenne
              gilt für das <b>Handfunkgerät am Mann</b> nicht mehr. Sie steht deshalb als
              eigene Wahl im Formular und nicht als stille Annahme.</li>
          <li><b>Masthöhe bis zu einem Ort …</b> und dann auf die Karte klicken: das sagt,
              ab welcher Antennenhöhe dieser Ort frei liegt und welcher Mast das trägt –
              oder dass auch der höchste nicht reicht und der Standort zu wechseln ist.</li>
          <li><b>Überdeckung aller</b> legt die Flächen aller Relaisstellen zusammen und
              weist die versorgte Fläche in Quadratkilometern aus.</li>
          <li>Die Länge des <b>λ/4-Rundstrahlers</b> steht im Eintrag, dazu die Spanne
              über das Band – ohne zugeteilten Kanal gilt die Bandmitte. Der Strahler
              braucht eine <b>Gegengewichtsfläche</b>: auf dem Fahrzeug das Dach, am Mast
              drei bis vier Radiale derselben Länge.</li>
          <li><b>Bewuchs und Bebauung</b> verdecken standardmäßig mit – im 2-m- und
              4-m-Band ist der Wald kein Nebenumstand. Abschalten zeigt, was das Gelände
              allein hergibt; der Unterschied zwischen beiden Flächen ist das, was der
              Wald kostet.</li>
          <li>Die Fläche ist die <b>günstigste Annahme</b> und kein Empfangsnachweis.
              Sie wird deshalb auch <b>nicht gespeichert</b> – wer die Masthöhe ändert,
              rechnet neu.</li>
        </ul>
        <h3>Bilder vom Bauort</h3>
        <p>Lichtbilder, die ein Telefon aufgenommen hat, tragen ihren Aufnahmeort in sich.
           Im Reiter <b>Bilder</b> über <b>Bilder vom Gerät hinzufügen</b> auswählen – am
           Telefon öffnet das unmittelbar die Fotoauswahl – oder Bilddateien aus einem
           Ordner auf die Karte ziehen. Jedes Bild setzt sich an seinen Aufnahmeort; dort
           steht ein kleiner Punkt, der beim Überfahren die Aufnahme aufgehen lässt. Ein
           Klick darauf zeigt sie groß.</p>
        <ul class="tasten-liste">
          <li>Bilder <b>ohne Ortsangabe</b> der Kamera gehen nicht verloren: sie stehen in
              der Liste und warten auf <b>Ort auf Karte setzen</b>.</li>
          <li>Was die Kamera aufgezeichnet hat, ist eine <b>Messung</b> und wird auf der
              Karte <b>nicht verschoben</b> – ein Rutscher mit der Maus darf daraus keine
              Behauptung machen. Weicht der Ort ab, setzt ihn <b>Ort von Hand setzen</b>
              im geöffneten Bild ausdrücklich neu. Von Hand gesetzte Orte hängen danach
              am Griff und lassen sich auf der Karte nachjustieren.</li>
          <li>Beschriftung und Bemerkung erklären, was zu sehen ist; Aufnahmezeit,
              Blickrichtung und Gitterangabe stehen darunter, soweit die Kamera sie
              aufgezeichnet hat.</li>
          <li><b>HEIC</b> vom iPhone wird gelesen – auch die Rohdatei aus einem Ordner,
              die sonst kein Browser außer Safari öffnet. Beim ersten HEIC-Bild lädt
              die Anwendung dafür einmalig einen Entschlüsseler nach; das dauert einen
              Augenblick und geschieht nur, wenn wirklich eine solche Datei kommt.</li>
          <li>Die Bilder werden auf handliche Größe gebracht und liegen im
              <b>Bildspeicher dieses Browsers</b>, nicht im Netz. In die
              <b>Sicherungsdatei</b> gehen sie mit ein – sie wird dadurch entsprechend groß.</li>
          <li>Sie erscheinen <b>nicht</b> im Bauauftrag, nicht auf der Lagekarte und nicht
              in GeoJSON, GPX oder KML.</li>
        </ul>
        <h3>Baumodus</h3>
        <p>Der Schalter links oben nennt den Modus, in dem man gerade ist – in der
           Planung steht <b>Planung</b> darauf und klein darunter „⇄ zum Bau“: ein Tipp
           darauf führt in den <b>Baumodus</b>. Dort zeigt die Anwendung, was am Bauort gebraucht wird, und
           hält fest, was gebaut wurde – die Planung bleibt unangetastet. Am Bauort geht
           es über die Karte:</p>
        <ul>
          <li>Unten <b>Punkt hier</b>: der Standort des Geräts wird als gebauter Punkt
              aufgenommen. <b>Auf Karte</b>: der nächste Tipp auf die Karte ist der Punkt.</li>
          <li>Eine <b>geplante Marke antippen</b>: <b>Wie geplant</b> bestätigt sie,
              <b>Hier</b> nimmt den Standort, <b>Auf Karte</b> die angetippte Stelle.
              Geplante Punkte lassen sich im Baumodus nicht verschieben.</li>
          <li>Nach jeder Aufnahme fragt die <b>Punktkarte</b> „Was ist hier?“ – ein Tipp auf
              Trassenpunkt, Muffe, Reserve, Mast, Querung, Verteiler oder Sonstiges genügt;
              an der Querung noch einer auf Überbau, Unterbau oder an Brücke. Dazu die
              Bemerkung. Ohne Tipp bleibt die Art offen: der Punkt steht dann mit einem
              Fragezeichen auf der Karte und als Lücke in der Liste – so ist am Ende zu
              sehen, wo noch etwas fehlt. Ein Tipp auf eine gebaute Marke öffnet sie wieder.</li>
          <li>Auf der Karte unterscheidet das <b>Strichmuster</b>, nicht die Farbe – alle drei
              tragen die Farbe der Strecke:
              <span class="hilfe-linien">
                <span>${hilfeMuster('', 6)} <b>gebaut</b></span>
                <span>${hilfeMuster('3 6', 3)} <b>geplant</b>, neben einer gebauten Trasse</span>
                <span>${hilfeMuster('12 7', 2.5)} <b>Lücke (offen)</b> – dazwischen noch nichts aufgenommen</span>
              </span></li>
          <li>Im Reiter <b>Bau</b> steht dasselbe als Liste, dazu Bauabschnitte,
              Baumeldungen, Materialnachweis, Meldung an den S 6, Übergabe und ganz unten
              die Karte zum Mitnehmen. Der Sprungstreifen oben führt hin.</li>
          <li>Unter <b>Zurückmelden</b> entsteht die Baumeldung an den Planer – als Link,
              zum Teilen oder als Datei. Verschicken muss sie der Trupp selbst: das Gerät
              weiß nicht, ob sie ankommt. Dort stehen auch <b>Trupp</b> und
              <b>Truppführer</b>: ohne sie nennt die Meldung niemanden. Danach steht dort,
              wann der Link erzeugt wurde und ob seither etwas dazugekommen ist.</li>
        </ul>
        <h3>Koordinaten</h3>
        <p>Unten steht die Koordinate der Stelle, über der die Maus steht oder die zuletzt
           angetippt wurde – in MGRS und als GPS-Angabe. Ein Klick auf die Angabe legt sie in
           die Zwischenablage. In der Punkttabelle öffnet ein Klick auf die Koordinate alle
           Formate zum Kopieren und erlaubt die Eingabe einer neuen Position.</p>
        <h3>Google Earth</h3>
        <p><b>Herein:</b> Die Vorplanung dort als <b>.kml</b> oder <b>.kmz</b> sichern und über
           <b>Datei → Planung oder KML laden</b> öffnen. Pfade werden zu Strecken,
           Ortsmarken zu taktischen Zeichen; beides tritt zur geöffneten Planung hinzu und
           lässt sich mit <b>↶</b> oben wieder zurücknehmen.</p>
        <p><b>Hinaus:</b> <b>Datei → Alles als KML</b>, für eine einzelne Trasse der Knopf
           <b>KML</b> in der geöffneten Strecke. Jede Strecke wird ein Pfad in ihrer Farbe,
           dazu Ortsmarken für Anfang, Ende und jede bauliche Besonderheit; die
           Einsatzabschnitte werden Ordner. Kabelart, Trassenlänge und Bedarf stehen in der
           Sprechblase des Pfades.</p>
        <h3>Speichern</h3>
        <p>Alles wird laufend im Browserspeicher gespeichert. Für Sicherung und Weitergabe
           <b>Datei → Planung als Datei sichern</b> verwenden – die Bilder gehen mit ein.</p>
        ${finger ? '' : `<h3>Tastatur</h3>
        <ul class="tasten-liste">
          <li><kbd>S</kbd> neue Strecke · <kbd>T</kbd> taktisches Zeichen · <kbd>F</kbd> Fläche ·
              <kbd>R</kbd> Relaisstelle · <kbd>K</kbd> Ort suchen</li>
          <li><kbd>Strg</kbd>+<kbd>Z</kbd> rückgängig · <kbd>Strg</kbd>+<kbd>Umschalt</kbd>+<kbd>Z</kbd> wiederholen</li>
          <li><kbd>Enter</kbd> Zeichnen beenden · <kbd>Esc</kbd> abbrechen</li>
          <li><kbd>Strg</kbd>+<kbd>P</kbd> Bauauftrag der gewählten Strecke öffnen</li>
        </ul>`}
      </div>`,
    fuss: [
      /* Der Rückweg zur Sprungliste, ohne dass sie Höhe kostet: quer bleiben
         dem Inhalt rund 240 px, und eine festgehaltene Leiste nähme davon ein
         Drittel. Im Fuß steht sie ohnehin – der bleibt stehen. */
      { text: '↑ Zur Übersicht', tun: () => { inhalt.scrollTop = 0; return false; } },
      { text: 'Schließen', primaer: true }
    ]
  });

  /* 6.662 px Text – „Baumodus“ lag zwölf Schirme tief, und wer ihn suchte,
     rollte an vierzehn Abschnitten vorbei. Die Sprungliste wird aus den
     Überschriften gebaut und nicht daneben gepflegt: sonst nennt sie nach der
     nächsten Ergänzung einen Abschnitt zu wenig. */
  const kopfe = [...inhalt.querySelectorAll('.hilfe h3')];
  const streifen = el('nav', 'hilfe-sprung');
  streifen.setAttribute('aria-label', 'In der Kurzanleitung springen');
  const springe = ziel => () => ziel.scrollIntoView({ behavior: 'smooth', block: 'start' });

  /* Zwei Einstiege vorweg, einer je Modus: die Anwendung hat genau diese zwei
     Zustände, und am Bauort wird der zweite gesucht. Sie stehen über der
     Liste und nicht in ihr – in der Reihe der fünfzehn Abschnitte wären sie
     zwei Chips unter fünfzehn. */
  /* Die Einstiege sprechen die Lage des Lesers an und nicht den Modus: wer
     einen Link vom Planer bekommen hat, weiß nicht, dass das, was er sucht,
     „Baumodus“ heißt. */
  const einstieg = el('div', 'hs-einstieg');
  const EINSTIEGE = [['▸ Ich plane eine Strecke', 'Strecke planen'],
                     ['▸ Ich habe einen Link vom Planer', 'Baumodus']];
  for (const [text, titel] of EINSTIEGE) {
    const ziel = kopfe.find(h => h.textContent.trim() === titel);
    if (ziel) einstieg.appendChild(knopf(text, springe(ziel), 'klein hs-modus'));
  }
  if (einstieg.children.length) streifen.appendChild(einstieg);

  /* Was nur die erweiterte Ansicht zeigt, steht in der einfachen nicht als
     Sprungziel da – im Audit fand ein Erstnutzer dort „Relais“ und „Tastatur“
     und suchte sie danach vergeblich auf dem Schirm. Der Text bleibt, nur die
     Einstiege dazu treten zurück. */
  const NUR_ERWEITERT = new Set(['Einsatzabschnitte', 'Zeichengruppen', 'Lagekarte',
    'Flächen und Aufbauplatz', 'Relaisstellen des Sprechfunks', 'Bilder vom Bauort', 'Tastatur']);

  /* Vier Überschriften tragen im Text ihren vollen Namen und im Chip das
     Wort, das am Reiter steht. Ohne diese Abkürzung stand der Streifen bei
     390 px 406 px hoch – die Übersicht wäre selbst ein Schirm zum Durchrollen
     gewesen. Was hier nicht steht, behält seinen vollen Titel. */
  const KURZ = {
    'Strecke planen': 'Strecke', 'Flächen und Aufbauplatz': 'Flächen',
    'Relaisstellen des Sprechfunks': 'Relais', 'Bilder vom Bauort': 'Bilder'
  };
  for (const h of kopfe) {
    const titel = h.textContent.trim();
    streifen.appendChild(knopf(KURZ[titel] || titel, springe(h),
      'klein' + (NUR_ERWEITERT.has(titel) ? ' nur-erweitert' : '')));
  }
  inhalt.querySelector('.hilfe').prepend(streifen);

  /* Im Baumodus schlägt die Anleitung beim Baumodus auf. Sie begann mit
     „Einfache und erweiterte Ansicht“, und wer am Bauort „?“ tippte, las
     zuerst von Planerdingen und musste den Abschnitt erst im Streifen
     finden. Gerollt wird nur der Inhalt, nicht die Seite dahinter. Der Dialog
     wächst beim Öffnen aus einer Verkleinerung heran, und gemessen wird
     mittendrin: der Abstand am Schirm wird deshalb durch dieselbe Skala
     geteilt – roh stand die Überschrift 98 px unter dem Rand. */
  if (document.body.classList.contains('baumodus')) {
    const ziel = kopfe.find(h => h.textContent.trim() === 'Baumodus');
    const rahmen = inhalt.getBoundingClientRect();
    if (ziel && rahmen.height) {
      const skala = rahmen.height / inhalt.offsetHeight;
      inhalt.scrollTop += (ziel.getBoundingClientRect().top - rahmen.top) / skala;
    }
  }
}

// ---------------------------------------------------------------- Hilfsknopf

function knopf(text, tun, klasse = '') {
  const b = el('button', 'knopf ' + klasse, escapeHtml(text));
  b.onclick = tun;
  return b;
}
