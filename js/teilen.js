// teilen.js – Planungen als Link weitergeben, ohne Server

/* Die Planung reist im Fragment der Adresse, hinter dem `#`. Das ist der
   einzige Platz, der ohne Server auskommt und die Zusage aus `datenschutz.html`
   hält: ein Fragment steht in keinem HTTP-Request, in keinem Zugriffsprotokoll
   bei GitHub und in keinem `Referer`, wenn die Seite danach Kartenkacheln holt.

   Der Rückweg ist nicht neu geschrieben. Was hier wegfällt, füllt `migrieren()`
   in `state.js` wieder auf – dieselbe Funktion, die jede geladene Datei
   durchläuft. Deshalb gibt es kein zweites Datenformat, das bei einer
   Schemaänderung nachzupflegen wäre. Wer hier einen Schlüssel weglässt, muss
   nur sicher sein, dass `migrieren()` ihn aus den Vorgaben wiederherstellt.

   Warum es so und nicht anders gebaut ist – samt der gemessenen Längen und der
   verworfenen Wege – steht in `TEILEN.md`. */

import {
  alterPunkt, istAlterPunkt,
  SCHEMA, neuesProjekt, neueStrecke, neuerPunkt, neuesZeichen, neueFlaeche, neuesBild,
  neueRelaisstelle, neuerBau, neuerBauabschnitt, neuerIstPunkt, neueMaterialzeile,
  neueBaumeldung, neuePruefzeile, neuePruefung, bauBegonnen, pruefungGehaltvoll,
  id as neueKennung
} from './state.js';

/* Kennung der Linkfassung, nicht des Datenschemas: sie sagt, wie das Fragment
   zu lesen ist, das Schema steht darin. Eine spätere Fassung bekommt `p2.`
   und wird an dieser Stelle unterschieden, statt alte Links zu brechen. */
export const KENNUNG_PLANUNG = 'p1.';
export const KENNUNG_AUSSCHNITT = 'k1.';
/* Der Rückweg. Eine Baumeldung ist keine Planung – sie trägt nur, was am
   Bauort entstanden ist –, und der Empfänger muss das VOR dem Öffnen wissen:
   eine Planung wird übernommen oder danebengelegt, eine Baumeldung wird in eine
   vorhandene Planung eingespielt. Dieselbe Kennung für beides zwänge ihn, das
   am Inhalt zu raten. */
export const KENNUNG_MELDUNG = 'm1.';

/* Ab wann ein Link unhandlich wird. Nicht der Browser ist die Grenze – der
   trägt weit mehr –, sondern die Mailprogramme: sie brechen lange Zeilen um,
   und ein umgebrochener Link kommt beim Empfänger kaputt an. */
export const LAENGE_UNBEDENKLICH = 2000;
export const LAENGE_GRENZE = 8000;

// ---------------------------------------------------------------- Entrümpeln

/* Sechs Nachkommastellen sind 11 cm – weit unterhalb dessen, was ein
   Handempfänger hergibt, und ein Viertel der Länge gegenüber den 15 Stellen,
   die JSON sonst ausschreibt. */
const rund = n => Number.isFinite(n) ? Math.round(n * 1e6) / 1e6 : n;

/* Tiefer Vergleich gegen den Vorgabewert. Im Datenmodell kommen nur Zahlen,
   Zeichenketten, Wahrheitswerte, null sowie flache Felder und Objekte vor –
   mehr muss das hier nicht können. */
function gleich(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const schluessel = Object.keys(a);
  if (schluessel.length !== Object.keys(b).length) return false;
  return schluessel.every(s => gleich(a[s], b[s]));
}

/** Was der Vorgabe entspricht, fällt weg; was in `behalten` steht, bleibt. */
function entruempeln(objekt, vorgabe, behalten = []) {
  const raus = {};
  for (const [schluessel, wert] of Object.entries(objekt || {})) {
    if (behalten.includes(schluessel)) { raus[schluessel] = wert; continue; }
    if (gleich(wert, vorgabe[schluessel])) continue;
    raus[schluessel] = wert;
  }
  return raus;
}

/* Name und Farbe hängen an der Nummer des Eintrags: `neueStrecke` vergibt
   „Strecke 1“ und die erste Farbe, `migrieren()` füllt aber jede Strecke aus
   ein und derselben Vorgabe auf. Ließe man sie weg, hieße die dritte Strecke
   beim Empfänger wieder „Strecke 1“ und trüge deren Farbe. Sie reisen mit. */
const IMMER = ['name', 'farbe'];

/* Quer verwiesen wird nur auf Einsatzabschnitte, Zeichengruppen und den
   Verbund zusammengehöriger Flächen – diese drei behalten eine Kennung, kurz
   durchnumeriert. Alle übrigen (Punkte, Strecken, Zeichen, Flächen, Bilder)
   vergibt `migrieren()` beim Empfänger neu; sie mitzuschleppen kostete rund
   ein Achtel der Länge, ohne dass sie jemand liest. */
function kennungen(liste, praefix) {
  const karte = new Map();
  (liste || []).forEach((x, i) => { if (x && x.id) karte.set(x.id, praefix + (i + 1)); });
  return karte;
}

const verweis = (karte, wert) => (wert && karte.get(wert)) || undefined;

// ------------------------------------------------------ Baudokumentation

/* Die Baudokumentation verweist auf Trassenpunkte – `sollPunkt` sagt, welchen
   geplanten Punkt ein Ist-Punkt bestätigt. Genau diese Kennungen reisen aber
   nicht mit: `verschlanken` wirft sie weg, weil sie ein Achtel der Länge
   kosten, und der Empfänger vergibt neue.

   Aufgelöst wird deshalb über die STELLE in der Punktliste. Sie ist im Link
   sicher, weil Absender und Empfänger dieselbe Liste in derselben Reihenfolge
   haben – anders als im laufenden Betrieb, wo Umkehren, Löschen und Einfügen
   die Nummern verschieben und deshalb die Kennung gilt. Die Umrechnung ist
   mechanisch und lebt hier im Codec, nicht im Datenmodell. */

const stelleVon = (liste, kennung) => {
  const i = (liste || []).findIndex(x => x && x.id === kennung);
  return i >= 0 ? i : undefined;
};

/* Die Grenzen einer Teilstrecke reisen als Stelle wie jeder Punktverweis. Was
   sich nicht auflösen lässt, bleibt als alte Nummer stehen (`alterPunkt` in
   `state.js`) und wird nie leer – leer hieße „ganze Leitung“. */
const teilstelle = (punkte, kennung) =>
  istAlterPunkt(kennung) ? kennung : stelleVon(punkte, kennung) ?? alterPunkt();
export const teilkennung = (wert, punktKennung) =>
  Number.isInteger(wert) ? punktKennung(wert) || alterPunkt(wert + 1)
    : istAlterPunkt(wert) ? wert : null;

/**
 * Trägt diese Strecke bei dieser Auswahl überhaupt etwas, das hinausginge?
 *
 * `bauBegonnen` fragt nach dem Bau-Block im Ganzen. Mit einer Auswahl der
 * Abschnitte kann davon nichts übrig sein: zwei Punkte und eine Meldung ohne
 * Abschnitt am Gerät, null in der Baumeldung – und trotzdem rechnete der
 * Rückgabe-Code über die leere Meldung und quittierte sie. Eine Meldung, die
 * nichts trägt, ist keinen Code wert. Der Stand „im Bau“ zählt nicht als
 * Inhalt, denn er entsteht mit jeder Aufnahme von selbst; „gebaut“ und
 * „übergeben“ hat dagegen jemand gesetzt.
 */
export function meldungTraegt(s, nur = null) {
  if (!bauBegonnen(s)) return false;
  if (!nur) return true;
  const bau = s.bau;
  /* Ein leerer Abschnitt ist nur der Name eines Trupps und keine Aussage über
     den Bau; erst Zeiten, Ausfall oder eine Stelle machen ihn zu einer. */
  return bau.abschnitte.some(a => nur.has(a.id) &&
      (a.beginn || a.ende || a.ausfallZeit || a.vonPunkt || a.bisPunkt)) ||
    bau.punkte.some(pt => nur.has(pt.abschnitt)) ||
    bau.material.some(z => nur.has(z.abschnitt)) ||
    bau.meldungen.some(m => nur.has(m.abschnitt)) ||
    pruefungGehaltvoll(bau.pruefung) || ['gebaut', 'uebergeben'].includes(bau.stand) ||
    !!bau.abweichung || !!bau.ausfallZeit;
}

/* `nur` ist die Menge der Bauabschnitte, die mitgehen sollen – oder `null` für
   alle. Gebraucht wird sie auf dem Rückweg: ein neu verschickter Auftrag trägt
   den ganzen Bau-Block der Strecke, also auch den Abschnitt des ANDEREN Trupps,
   wie ihn der Planer zuletzt eingespielt hat. Ging der unbesehen mit der
   nächsten Meldung zurück, überschrieb beim Planer der alte Stand von Trupp 1
   den neuen – gemeldet von Trupp 2. Weggelassen wird dann auch, was keinem
   Abschnitt angehört: es ist der Bestand des Planers und nicht der Bau dieses
   Trupps. Welche Abschnitte eigene sind, weiß das Gerät (`eigeneAbschnitte`
   in baudoku.js), nicht der Codec. */
function bauVerschlanken(s, nur = null) {
  if (!bauBegonnen(s)) return undefined;
  const bau = nur ? {
    ...s.bau,
    abschnitte: s.bau.abschnitte.filter(a => nur.has(a.id)),
    punkte: s.bau.punkte.filter(pt => nur.has(pt.abschnitt)),
    material: s.bau.material.filter(z => nur.has(z.abschnitt)),
    meldungen: s.bau.meldungen.filter(m => nur.has(m.abschnitt))
  } : s.bau;
  const vorgabeBau = neuerBau();
  const raus = entruempeln(bau, vorgabeBau);
  delete raus.abschnitte;
  delete raus.punkte;
  delete raus.material;
  delete raus.meldungen;
  delete raus.pruefung;
  /* Der Absetz-Vermerk bleibt am Gerät des Trupps. Er sagt „diese Aufnahme ist
     hinausgegangen“ – eine Auskunft über das eigene Melden, nicht über den Bau.
     Beim Planer wäre er bestenfalls verwirrend (dessen Stand ist ja gerade der
     empfangene) und schlimmstenfalls falsch, sobald der Planer die Strecke
     weiterreicht. Wann gemeldet wurde, steht als `gemeldet` in der Meldung
     selbst. */
  delete raus.abgesetzt;
  /* Ebenso der Absender der zuletzt eingespielten Meldung: er ist eine Notiz
     des Planers, und im Fingerabdruck ließe er eine unveränderte Meldung als
     geändert erscheinen. */
  delete raus.gemeldetVon;
  /* Der Punkt, nach dem das Gerät ausfiel, ist eine Punktkennung wie
     `vonPunkt` und reist deshalb ebenso als Stelle. */
  if ('ausfallNach' in raus) {
    raus.ausfallNach = stelleVon(s.punkte, bau.ausfallNach);
    if (raus.ausfallNach === undefined) delete raus.ausfallNach;
  }
  /* Und der Rückgabe-Code der zuletzt eingespielten Meldung, aus demselben
     Grund: er ist eine Notiz des Planers über den Empfang. */
  delete raus.gemeldetCode;
  delete raus.gemeldetCodes;
  /* Und der Vermerk, dass eine Meldung die Übergabe aufgehoben hat. */
  delete raus.uebergabeZurueckZeit;
  delete raus.uebergabeZurueckStaemme;
  delete raus.uebergabeZurueckWar;
  /* Ebenso der Vermerk „Meldung nicht übernommen“ – eine Notiz des Planers. */
  delete raus.letzteMeldungNichtUebernommen;

  if (bau.abschnitte.length) {
    raus.abschnitte = bau.abschnitte.map((a, i) => {
      /* Verglichen wird gegen die Vorgabe AN DIESER STELLE: die Farbe des
         Bauabschnitts hängt an seiner Nummer, und `bauNormalisieren()` in
         `state.js` stellt sie aus derselben Nummer wieder her.

         DER NAME REIST IN JEDEM FALL MIT, auch wenn er der Vorgabe entspricht.
         Beim Hinweg wäre er entbehrlich – dort baut der Empfänger denselben
         Namen aus derselben Nummer wieder auf. Beim Rückweg nicht: eine
         Baumeldung wird über den Namen des Bauabschnitts eingeordnet
         (`baumeldung.js`), und zwar bevor `bauNormalisieren()` darüberläuft.
         Fehlte er, suchte das Einspielen mit einem leeren Namen, fände nichts,
         legte die Aufnahme an eine frische Kennung – und der Namensvergleich
         eine Zeile später träfe dann doch den vorhandenen Abschnitt und löschte
         dessen Eintragungen. Beide Trupps verlören ihre Aufnahme, lautlos.
         Achtzehn Zeichen je Abschnitt sind der Preis dafür. */
      const weg = entruempeln(a, neuerBauabschnitt({ abschnitte: new Array(i) }), ['name']);
      delete weg.id;
      weg.vonPunkt = stelleVon(s.punkte, a.vonPunkt);
      weg.bisPunkt = stelleVon(s.punkte, a.bisPunkt);
      if (weg.vonPunkt === undefined) delete weg.vonPunkt;
      if (weg.bisPunkt === undefined) delete weg.bisPunkt;
      if ('ausfallNach' in weg) {
        weg.ausfallNach = stelleVon(s.punkte, a.ausfallNach);
        if (weg.ausfallNach === undefined) delete weg.ausfallNach;
      }
      return weg;
    });
  }
  if (bau.punkte.length) {
    raus.punkte = bau.punkte.map(pt => {
      /* Verglichen wird gegen einen LEEREN Ist-Punkt an derselben Stelle, nicht
         gegen diesen: eine Vorgabe, die aus dem Eintrag selbst gebaut wird, ist
         ihm in jedem Feld gleich – Herkunft, Genauigkeit, Punktart und
         Bezeichnung fielen dann sämtlich als „Vorgabewert“ heraus, und beim
         Empfänger stünde jede Peilung als auf der Karte getippt da. Derselbe
         Fallstrick wie bei den Lichtbildern weiter unten.

         `zeit` bleibt in jedem Fall stehen: `neuerIstPunkt` setzt sie aus der
         Uhr, sie wäre also nie gleich – und ohne sie fiele die Uhrzeit weg, die
         am Bauort mitgeschrieben wurde. */
      const weg = entruempeln(pt, neuerIstPunkt(pt.lat, pt.lng), ['zeit']);
      delete weg.id;
      weg.sollPunkt = stelleVon(s.punkte, pt.sollPunkt);
      weg.abschnitt = stelleVon(bau.abschnitte, pt.abschnitt);
      if (weg.sollPunkt === undefined) delete weg.sollPunkt;
      if (weg.abschnitt === undefined) delete weg.abschnitt;
      return { ...weg, lat: rund(pt.lat), lng: rund(pt.lng) };
    });
  }
  if (bau.material.length) {
    /* `artikel` bleibt in jedem Fall stehen: er IST die Zeile. Verglichen wird
       gegen eine Zeile desselben Artikels, sonst fiele er als Vorgabewert
       heraus und der Empfaenger bekaeme lauter „Sonstiges“. */
    raus.material = bau.material.map(z => {
      const weg = entruempeln(z, neueMaterialzeile(z.artikel), ['artikel']);
      delete weg.id;
      weg.abschnitt = stelleVon(bau.abschnitte, z.abschnitt);
      if (weg.abschnitt === undefined) delete weg.abschnitt;
      return weg;
    });
  }
  if (bau.meldungen.length) {
    raus.meldungen = bau.meldungen.map(m => {
      /* `zeit` bleibt stehen wie beim Ist-Punkt: `neueBaumeldung` setzt sie aus
         der Uhr, sie waere also nie gleich – und ohne sie faellt die Zeitschiene
         weg, die den ganzen Zweck der Baumeldung ausmacht. */
      const weg = entruempeln(m, neueBaumeldung(), ['zeit']);
      delete weg.id;
      weg.abschnitt = stelleVon(bau.abschnitte, m.abschnitt);
      if (weg.abschnitt === undefined) delete weg.abschnitt;
      return weg;
    });
  }
  if (pruefungGehaltvoll(bau.pruefung)) {
    const pr = bau.pruefung;
    const weg = entruempeln(pr, neuePruefung());
    delete weg.staemme;
    if (pr.staemme.length) {
      /* Verglichen wird gegen eine LEERE Pruefzeile und nicht gegen diese: eine
         Vorgabe aus dem Eintrag selbst waere ihm in jedem Feld gleich, und die
         Pruefart fiele als Vorgabewert heraus – beim Empfaenger staende dann
         jede Sprechprobe als Messung da. Derselbe Fallstrick wie beim
         Ist-Punkt weiter oben. */
      weg.staemme = pr.staemme.map(z => {
        const w = entruempeln(z, neuePruefzeile(), ['zeit']);
        delete w.id;
        /* Wessen Messung eine Zeile ist, weiß der Planer beim Einspielen – wie
           `gemeldetVon` eine Notiz über den Empfang, die nicht mit hinausgeht. */
        delete w.von;
        if (z.vonPunkt) w.vonPunkt = teilstelle(s.punkte, z.vonPunkt);
        if (z.bisPunkt) w.bisPunkt = teilstelle(s.punkte, z.bisPunkt);
        return w;
      });
    }
    raus.pruefung = weg;
  }
  return raus;
}

/**
 * Der Fingerabdruck dessen, was von einer Strecke zurückginge.
 *
 * Gebildet wird er über genau das, was `bauVerschlanken()` hinausschickt – also
 * über den Inhalt der Meldung und nicht über den Bau-Block im Ganzen. Sonst
 * meldete jeder Griff, der nur das Gerät angeht, die Meldung als „veraltet“.
 *
 * Es ist eine Prüfsumme (djb2) und keine kryptographische Sicherung: sie soll
 * eine Änderung am Bauort bemerken und nicht einer Fälschung standhalten. Acht
 * Zeichen reichen dafür – und der Vermerk bleibt ohnehin auf dem Gerät.
 */
export function bauAbdruck(strecke, nur = null) {
  const schlank = bauVerschlanken(strecke, nur);
  if (!schlank) return '';
  const text = JSON.stringify(schlank);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (((h << 5) + h) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/* Ein Kurzcode der Meldung, zum Gegenlesen über Funk: „Meldung 7KQ2
   eingespielt“. Ob eine Baumeldung beim Planer angekommen ist, weiß das Gerät
   des Trupps nicht – im Audit blieb dafür nur der Anruf, und der fragte nach
   Uhrzeit und Punktzahl, zwei Angaben, die zwei Meldungen gemeinsam haben
   können. Vier Zeichen aus einer Prüfsumme über genau das, was hinausgeht,
   ändern sich mit jeder neuen Aufnahme und lassen sich beim Planer aus der
   Meldung selbst nachrechnen – der Link braucht dafür kein neues Feld.

   Ohne 0/O und 1/I: der Code wird gesprochen und mitgeschrieben, und dort sind
   genau diese vier verwechselbar. */
const CODE_ZEICHEN = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export function meldungsCode(bloecke) {
  const text = JSON.stringify((bloecke || []).map(b => b || null));
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (((h << 5) + h) ^ text.charCodeAt(i)) >>> 0;
  let code = '';
  for (let i = 0; i < 4; i++) { code += CODE_ZEICHEN[h % 32]; h = Math.floor(h / 32); }
  return code;
}

/** Der Kurzcode beim Trupp – über dieselben Strecken und dieselbe Auswahl der
 *  Bauabschnitte, die `alsBaumeldung` nimmt. Ein Code über mehr, als
 *  hinausgeht, stimmte beim Planer nie. */
export const meldungsCodeVon = (strecken, auswahl = null) =>
  meldungsCode((strecken || []).filter(s => meldungTraegt(s, auswahl ? auswahl(s) : null))
    .map(s => bauVerschlanken(s, auswahl ? auswahl(s) : null)));

/** Und beim Planer, aus der angekommenen Meldung nachgerechnet. Die Bögen
 *  sind dort genau das, was `bauVerschlanken` geliefert hat, durch JSON
 *  gegangen – und das ändert an ihrer Schreibung nichts. */
export const meldungsCodeAus = meldung =>
  meldungsCode(((meldung && meldung.strecken) || []).map(m => m && m.bau));

/* Die Gegenrichtung, vor `migrieren()`: die Stellen werden wieder Kennungen.
   Dafür bekommen Trassenpunkte und Bauabschnitte hier schon ihre Kennung –
   `migrieren()` übernimmt sie dann (`id: pt.id || id()`), statt eine zweite zu
   vergeben, auf die niemand mehr verweist. */
function bauAuffuellen(objekt) {
  for (const s of objekt.strecken || []) {
    if (!s || !s.bau || typeof s.bau !== 'object') continue;
    const punkte = Array.isArray(s.punkte) ? s.punkte : [];
    punkte.forEach(pt => { if (pt && !pt.id) pt.id = neueKennung(); });
    const abschnitte = Array.isArray(s.bau.abschnitte) ? s.bau.abschnitte : [];
    abschnitte.forEach(a => { if (a && !a.id) a.id = neueKennung(); });
    const punktKennung = i => (Number.isInteger(i) && punkte[i] ? punkte[i].id : null);
    const abschnittKennung = i => (Number.isInteger(i) && abschnitte[i] ? abschnitte[i].id : null);
    abschnitte.forEach(a => {
      a.vonPunkt = punktKennung(a.vonPunkt);
      a.bisPunkt = punktKennung(a.bisPunkt);
      a.ausfallNach = punktKennung(a.ausfallNach);
    });
    s.bau.ausfallNach = punktKennung(s.bau.ausfallNach);
    for (const pt of (Array.isArray(s.bau.punkte) ? s.bau.punkte : [])) {
      if (!pt) continue;
      pt.sollPunkt = punktKennung(pt.sollPunkt);
      pt.abschnitt = abschnittKennung(pt.abschnitt);
    }
    for (const z of (Array.isArray(s.bau.material) ? s.bau.material : [])) {
      if (z) z.abschnitt = abschnittKennung(z.abschnitt);
    }
    for (const m of (Array.isArray(s.bau.meldungen) ? s.bau.meldungen : [])) {
      if (m) m.abschnitt = abschnittKennung(m.abschnitt);
    }
    const staemme = s.bau.pruefung && s.bau.pruefung.staemme;
    for (const z of (Array.isArray(staemme) ? staemme : [])) {
      if (!z) continue;
      z.vonPunkt = teilkennung(z.vonPunkt, punktKennung);
      z.bisPunkt = teilkennung(z.bisPunkt, punktKennung);
    }
  }
  return objekt;
}

/**
 * Eine Planung auf das eindampfen, was der Empfänger nicht selbst herstellen
 * kann. Das Ergebnis trägt dieselben Schlüsselnamen wie das Projekt, nur
 * lückenhaft – es ist kein eigenes Format, sondern eine sparsame Fassung.
 */
export function verschlanken(projekt) {
  const p = projekt;
  const vorgabe = neuesProjekt(p.name || '');
  const abschnitte = kennungen(p.einsatzabschnitte, 'a');
  const gruppen = kennungen(p.zeichengruppen, 'g');

  /* Der Verbund ist kein eigenes Objekt, sondern eine Kennung, die mehrere
     Flächen teilen – gesammelt wird sie deshalb aus den Flächen selbst. */
  const verbuende = new Map();
  for (const f of p.flaechen || []) {
    if (f.verbund && !verbuende.has(f.verbund)) verbuende.set(f.verbund, 'v' + (verbuende.size + 1));
  }

  const vorgabeStrecke = neueStrecke({ strecken: [] });

  const schlank = {
    version: SCHEMA,
    name: p.name,
    geaendert: p.geaendert,
    /* `datum` reist immer mit: seine Vorgabe ist der heutige Tag. Fiele es als
       „Vorgabewert“ weg, füllte `migrieren()` es beim Empfänger mit DESSEN Tag
       wieder auf – der gedruckte Bauauftrag trüge dann ein anderes Datum als
       das Original. Dasselbe gilt für jedes Feld, dessen Vorgabe aus der Uhr
       kommt; zur Zeit ist `datum` das einzige. */
    kopf: entruempeln(p.kopf, vorgabe.kopf, ['datum']),
    /* Woher der Zuschnitt stammt. Steht nur an einem: die ganze Planung hat
       keine Herkunft, ein Abschnitt und eine einzelne Strecke schon – und der
       Empfänger soll vor dem Übernehmen lesen, was er da bekommt. Die
       Projektkennung des Absenders bleibt zurück: sie sagt ihm nichts, seine
       Planung bekommt beim Übernehmen ohnehin eine eigene, und was nicht
       gebraucht wird, hat im Link nichts verloren. */
    herkunft: entruempeln({
      projekt: p.herkunft?.projekt || undefined,
      einsatzabschnitt: p.herkunft?.einsatzabschnitt || undefined,
      strecke: p.herkunft?.strecke || undefined,
      erzeugt: p.herkunft?.erzeugt || undefined
    }, {}),
    ansicht: { ...entruempeln(p.ansicht, vorgabe.ansicht),
               lat: rund(p.ansicht.lat), lng: rund(p.ansicht.lng) },
    optionen: entruempeln(p.optionen, vorgabe.optionen),

    einsatzabschnitte: (p.einsatzabschnitte || []).map((a, i) => ({
      ...entruempeln(a,
        { id: null, name: '', leiter: '', farbe: '', bemerkung: '', sichtbar: true,
          uebergeordnet: null }, IMMER),
      id: abschnitte.get(a.id) || 'a' + (i + 1),
      /* Der Elternverweis reist als dieselbe kurze Kennung, unter der der
         Abschnitt darüber im Link steht – `migrieren()` löst ihn beim
         Empfänger auf und legt einen Verweis ins Leere auf die oberste Ebene. */
      ...(a.uebergeordnet ? { uebergeordnet: verweis(abschnitte, a.uebergeordnet) } : {})
    })),
    zeichengruppen: (p.zeichengruppen || []).map((g, i) => ({
      ...entruempeln(g, { id: null, name: '', farbe: '', bemerkung: '', sichtbar: true }, IMMER),
      id: gruppen.get(g.id) || 'g' + (i + 1)
    })),

    strecken: (p.strecken || []).map(s => {
      const raus = entruempeln(s, vorgabeStrecke, IMMER);
      delete raus.id;
      delete raus.punkte;
      if (s.abschnitt) raus.abschnitt = verweis(abschnitte, s.abschnitt);
      else delete raus.abschnitt;
      /* Die Angaben zur Funkstrecke gehören nur an eine Funkstrecke. Bei einem
         Kabel bleiben sie zwar im Datensatz stehen (ein Wechsel der Art soll
         die einmal getroffene Wahl nicht verlieren), im Link haben sie aber
         nichts zu suchen – dort füllt sie das leere Formular wieder auf. */
      if (!s.kabeltyp || s.kabeltyp !== 'richtfunk') delete raus.richtfunk;
      /* Die Baudokumentation reist mit – sie ist der Rückweg des Trupps zum
         Planer und der einzige Inhalt, den es nur einmal gibt: die Planung
         lässt sich nachzeichnen, eine Aufnahme vom Bauort nicht. */
      const bau = bauVerschlanken(s);
      if (bau) raus.bau = bau; else delete raus.bau;
      raus.punkte = (s.punkte || []).map(pt => {
        const p1 = entruempeln(pt, neuerPunkt(pt.lat, pt.lng));
        delete p1.id;
        return { ...p1, lat: rund(pt.lat), lng: rund(pt.lng) };
      });
      return raus;
    }),

    zeichen: (p.zeichen || []).map(z => {
      const raus = entruempeln(z, neuesZeichen(z.lat, z.lng));
      delete raus.id;
      if (z.abschnitt) raus.abschnitt = verweis(abschnitte, z.abschnitt); else delete raus.abschnitt;
      if (z.gruppe) raus.gruppe = verweis(gruppen, z.gruppe); else delete raus.gruppe;
      return { ...raus, lat: rund(z.lat), lng: rund(z.lng) };
    }),

    flaechen: (p.flaechen || []).map(f => {
      /* Die Maße kommen aus der Vorlage der Flächenart – deshalb wird gegen
         eine Fläche derselben Art verglichen, sonst reiste jedes Zelt mit
         seinen Standardmaßen mit. */
      const raus = entruempeln(f, neueFlaeche(f.lat, f.lng, f.art), ['art']);
      delete raus.id;
      if (f.abschnitt) raus.abschnitt = verweis(abschnitte, f.abschnitt); else delete raus.abschnitt;
      if (f.verbund) raus.verbund = verbuende.get(f.verbund); else delete raus.verbund;
      return { ...raus, lat: rund(f.lat), lng: rund(f.lng) };
    }),

    /* Wie bei den Flächen wird gegen eine Relaisstelle DESSELBEN Bandes
       verglichen: der Umkreis ist eine Vorgabe des Bandes, und gegen das
       2-m-Band gemessen reiste der Umkreis jeder 4-m-Stelle mit. Das Band
       selbst bleibt immer stehen – ohne es liefe der Empfänger auf die
       Vorgabe und rechnete die Fläche mit der falschen Frequenz. */
    relaisstellen: (p.relaisstellen || []).map(r => {
      const raus = entruempeln(
        r, neueRelaisstelle({ relaisstellen: [] }, r.lat, r.lng, r.band), [...IMMER, 'band']);
      delete raus.id;
      if (r.abschnitt) raus.abschnitt = verweis(abschnitte, r.abschnitt);
      else delete raus.abschnitt;
      /* Die Geländehöhe reist nicht mit: sie ist beim Empfänger in einem
         Wimpernschlag aus derselben Quelle geholt, und eine Zahl, die aussieht
         wie eine Messung, soll nicht ungeprüft über einen Link wandern. */
      delete raus.grundhoehe;
      return { ...raus, lat: rund(r.lat), lng: rund(r.lng) };
    }),

    /* Die Bilddaten liegen im Bildspeicher des Geräts und sind für einen Link
       zu schwer: ein einziges verkleinertes Lichtbild wiegt kodiert mehr als
       eine ganze Planung. Was das Bild zeigt und wo es aufgenommen wurde,
       reist trotzdem mit – der Empfänger sieht die Marke auf der Karte und
       weiß, dass es dazu ein Bild gibt. */
    bilder: (p.bilder || []).map(b => {
      /* Verglichen wird gegen ein LEERES Bild, nicht gegen dieses: eine Vorgabe,
         die aus dem Eintrag selbst gebaut wird, ist ihm in jedem Feld gleich –
         Beschriftung, Aufnahmezeitpunkt, Blickrichtung und Maße fielen dann
         sämtlich als „Vorgabewert“ heraus, und der Empfänger bekäme eine
         namenlose Marke. `ortAusKamera` bleibt darüber hinaus in jedem Fall
         stehen: `neuesBild` schließt aus vorhandenen Koordinaten auf eine
         Kameramessung und sichert die Marke dann gegen Verschieben – ein von
         Hand gesetzter Ort käme sonst als gemessener an und wäre festgenagelt. */
      const raus = entruempeln(b, neuesBild({}), ['ortAusKamera']);
      delete raus.id; delete raus.daten; delete raus.mini;
      return { ...raus, lat: rund(b.lat), lng: rund(b.lng) };
    })
  };

  // Leere Listen und leere Blöcke haben im Link nichts verloren.
  for (const [schluessel, wert] of Object.entries(schlank)) {
    const leer = wert === undefined || wert === '' ||
      (Array.isArray(wert) && !wert.length) ||
      (wert && typeof wert === 'object' && !Array.isArray(wert) && !Object.keys(wert).length);
    if (leer) delete schlank[schluessel];
  }
  return schlank;
}

// ---------------------------------------------------------------- Packen

/* Dieselbe Schnittstelle, mit der `kml.js` ein KMZ auspackt, nur in der
   Gegenrichtung. Kein Fremdcode, keine Abhängigkeit – der Browser kann es. */
export const kannPacken = () =>
  typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function packen(text) {
  const strom = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const roh = new Uint8Array(await new Response(strom).arrayBuffer());
  /* In Blöcken über `String.fromCharCode`: der Aufruf mit einem Feld aus
     zwanzigtausend Zahlen sprengt bei manchen Browsern den Aufrufstapel. */
  let binaer = '';
  for (let i = 0; i < roh.length; i += 8192) {
    binaer += String.fromCharCode.apply(null, roh.subarray(i, i + 8192));
  }
  return btoa(binaer).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/* Die größte je gemessene Planung wiegt als JSON rund 325 kB. Vier Megabyte
   sind also reichlich Luft – und zugleich die Grenze, an der ein absichtlich
   aufgeblähtes Fragment abbricht, statt den Arbeitsspeicher zu füllen. Deshalb
   stückweise gelesen und nicht in einem Zug: bei `Response.text()` wäre der
   Schaden schon angerichtet, bevor man die Größe kennt. */
const HOECHSTENS = 4 * 1024 * 1024;

async function entpacken(kurz) {
  const binaer = atob(kurz.replace(/-/g, '+').replace(/_/g, '/'));
  const roh = Uint8Array.from(binaer, z => z.charCodeAt(0));
  const strom = new Blob([roh]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const leser = strom.getReader();
  const stuecke = [];
  let summe = 0;
  for (;;) {
    const { value, done } = await leser.read();
    if (done) break;
    summe += value.length;
    if (summe > HOECHSTENS) {
      await leser.cancel();
      const zuGross = new Error('Der Link ist unglaubwürdig groß und wurde nicht geöffnet.');
      zuGross.zuGross = true;
      throw zuGross;
    }
    stuecke.push(value);
  }
  return new TextDecoder().decode(await new Blob(stuecke).arrayBuffer());
}

// ---------------------------------------------------------------- Link bauen

/** Die eigene Adresse ohne Fragment und ohne Abfrageteil – die Grundlage jedes
 *  Links. Absolut, denn sie wird verschickt; aus `origin` und `pathname`
 *  zusammengesetzt, damit sie auch aus einem Unterverzeichnis stimmt. */
export function eigeneAdresse() {
  return location.origin + location.pathname;
}

/** Eine Planung als vollständigen Link. Wirft, wenn der Browser nicht packen kann. */
export async function alsLink(projekt) {
  if (!kannPacken()) throw new Error('Dieser Browser kann keine Links erzeugen – Planung als Datei sichern.');
  return eigeneAdresse() + '#' + KENNUNG_PLANUNG + await packen(JSON.stringify(verschlanken(projekt)));
}

/** Nur der Kartenausschnitt: Lage, Maßstab, Basiskarte. Rund fünfzig Zeichen
 *  und ohne jede Planungsangabe – „schau dir mal die Stelle an“. */
export function ausschnittAlsLink(ansicht) {
  const teile = [rund(ansicht.lat), rund(ansicht.lng), ansicht.zoom, ansicht.basemap];
  return eigeneAdresse() + '#' + KENNUNG_AUSSCHNITT + teile.join(',');
}

/**
 * Wie es um die Länge eines Links steht – für die Ampel neben dem Feld.
 *
 * Steht hier und nicht in der Oberfläche, weil die Grenzen hier stehen und weil
 * zwei Stellen sie brauchen: der Planungslink und die Baumeldung. Zwei Kopien
 * derselben Schwelle liefen früher oder später auseinander.
 */
export function laengenUrteil(laenge) {
  const z = `Der Link ist ${laenge.toLocaleString('de-DE')} Zeichen lang`;
  if (laenge <= LAENGE_UNBEDENKLICH)
    return { klasse: 'gut', text: `${z} – unbedenklich, den trägt jeder Weg.` };
  if (laenge <= LAENGE_GRENZE)
    return { klasse: 'knapp',
      text: `${z} – über einen Messenger sicher; in E-Mails brechen ihn manche Programme um.` };
  return { klasse: 'zuviel',
    text: `${z} – zu lang für einen verlässlichen Versand. Lieber einen einzelnen ` +
      `Einsatzabschnitt teilen oder die Planung als Datei schicken.` };
}

// ---------------------------------------------------------------- Link lesen

/** Was steckt im Fragment? `null`, wenn nichts für uns dabei ist. */
export function artDesFragments(fragment = location.hash) {
  const roh = String(fragment || '').replace(/^#/, '');
  if (roh.startsWith(KENNUNG_PLANUNG)) return 'planung';
  if (roh.startsWith(KENNUNG_MELDUNG)) return 'meldung';
  if (roh.startsWith(KENNUNG_AUSSCHNITT)) return 'ausschnitt';
  return null;
}

/**
 * Die Planung aus dem Fragment holen – roh, noch nicht durch `migrieren()`.
 * Der Aufrufer entscheidet, was damit geschieht; hier wird nichts übernommen.
 */
export async function planungAusFragment(fragment = location.hash) {
  const roh = String(fragment || '').replace(/^#/, '');
  if (!roh.startsWith(KENNUNG_PLANUNG)) return null;
  if (!kannPacken())
    throw new Error('Dieser Browser kann geteilte Links nicht lesen – ' +
      'bitte die Planung als Datei anfordern.');
  let objekt;
  try {
    objekt = JSON.parse(await entpacken(roh.slice(KENNUNG_PLANUNG.length)));
  } catch (e) {
    /* Die Größengrenze nennt ihren eigenen Grund: ein aufgeblähtes Fragment ist
       kein Bruchstück, sondern ein Link, dem nicht zu trauen ist. */
    if (e.zuGross) throw e;
    throw new Error('Der Link ist unvollständig oder beschädigt – oft hat ihn ein Mailprogramm umgebrochen.');
  }
  if (!objekt || typeof objekt !== 'object' || !Array.isArray(objekt.strecken || []))
    throw new Error('Der Link enthält keine Planung.');
  /* Eine mitgeschickte Projektkennung wird verworfen. `verschlanken` schreibt
     keine hinein, ein von Hand gebauter Link aber könnte – und `migrieren()`
     übernähme sie, worauf die empfangene Planung eine gleichnamige im
     Browserspeicher überschriebe. Der Dateiweg vergibt aus demselben Grund
     eine neue Kennung (`jsonUebernehmen` in `io.js`). */
  delete objekt.id;
  /* Die Verweise der Baudokumentation stehen im Link als Stelle in der
     Punktliste und müssen wieder Kennungen werden, bevor `migrieren()`
     darüberläuft – danach wären die Stellen nicht mehr aufzulösen. */
  return bauAuffuellen(objekt);
}

// ------------------------------------------------------- Baumeldung

/* Der Rückweg vom Bauort. Hin geht die Planung, zurück geht eine Baumeldung:
   nur die `bau`-Blöcke der Strecken, an denen dieser Trupp gearbeitet hat.
   Das hält sie klein – Ist-Punkte, Materialzeilen und Meldungen wiegen
   weniger als die Planung, die hingeschickt wurde.

   ZUGEORDNET WIRD ÜBER DEN NAMEN DER STRECKE, nicht über eine Kennung. Das ist
   keine Bequemlichkeit, sondern die einzige Möglichkeit: `verschlanken()` wirft
   die Streckenkennungen weg, weil sie ein Achtel der Länge kosten, und
   `planungAusFragment()` löscht sogar die Projektkennung, damit eine empfangene
   Planung keine gleichnamige im Browserspeicher überschreibt. Die Planung beim
   Trupp trägt also andere Kennungen als die beim Planer, und zwar von Anfang an.
   Was beide Seiten teilen, ist der Name – der reist mit (`IMMER` weiter oben).
   Der Empfänger bekommt die Zuordnung deshalb zur Ansicht vorgelegt und kann
   sie ändern; geraten wird nur der Vorschlag.

   Mitgeschickt wird außerdem die ZAHL DER GEPLANTEN PUNKTE. Die Verweise der
   Baudokumentation stehen als Stelle in der Punktliste (siehe oben), und die
   stimmen nur, solange der Plan derselbe ist. Hat der Planer inzwischen einen
   Punkt eingefügt, sagt die Zahl das – und der Empfänger sieht in der Vorschau,
   dass Bestätigungen ins Leere zeigen könnten, statt sie stillschweigend auf
   den falschen Punkt zu legen. */

/* `von` ist der Absender: Trupp und Truppführer, wie sie am Gerät stehen. Ohne
   ihn ging eine Meldung ohne Bauabschnitt anonym hinaus – der Planer las „Ohne
   Bauabschnitt“ und wusste nicht, wer gemeldet hat, während die Meldung beim
   Einspielen die Eintragungen eines anderen Trupps ersetzte. Er kostet ein paar
   Zeichen im Link und beantwortet die erste Frage, die der Planer stellt. */
/* `auswahl` liefert je Strecke die Menge der Bauabschnitte, die mitgehen –
   oder `null` für den ganzen Bogen (siehe `bauVerschlanken`). */
export function alsBaumeldung(projekt, strecken, von = '', auswahl = null) {
  const gemeldet = (strecken || []).filter(s => meldungTraegt(s, auswahl ? auswahl(s) : null));
  const zeilen = gemeldet.map(s => ({
    name: s.name,
    sollPunkte: (s.punkte || []).length,
    bau: bauVerschlanken(s, auswahl ? auswahl(s) : null)
  }));
  return {
    fassung: zeilen.some(brauchtFassung2) ? 2 : 1,
    planung: projekt.name || '',
    von: String(von || ''),
    gemeldet: new Date().toISOString(),
    strecken: zeilen
  };
}

/* Fassung 2 nur, wo sie gebraucht wird. Eine ältere Seite kennt Teilstrecke
   und Entstörung nicht: sie führte „Stamm 1“ zweier Teilstrecken zu einer
   Zeile zusammen und höbe mit einer durchgefallenen Nachmessung die Übergabe
   auf – still. Mit der höheren Fassung sagt sie, dass sie neu zu laden ist.
   Alles andere geht weiter als 1 hinaus und bleibt dort lesbar. */
const MELDUNG_FASSUNG = 2;
const FELDER_FASSUNG_2 = ['vonPunkt', 'bisPunkt', 'schleife', 'isolation', 'daempfung', 'entstoerung'];
const brauchtFassung2 = m => ((m.bau && m.bau.pruefung && m.bau.pruefung.staemme) || [])
  .some(z => FELDER_FASSUNG_2.some(f => z[f] !== undefined));

/** Eine Baumeldung als Link. Wirft, wenn der Browser nicht packen kann. */
export async function meldungAlsLink(projekt, strecken, von = '', auswahl = null) {
  if (!kannPacken())
    throw new Error('Dieser Browser kann keine Links erzeugen – Baumeldung als Datei sichern.');
  return eigeneAdresse() + '#' + KENNUNG_MELDUNG +
    await packen(JSON.stringify(alsBaumeldung(projekt, strecken, von, auswahl)));
}

/**
 * Eine Baumeldung in einer Fassung, die diese Seite nicht kennt?
 *
 * Gesagt werden muss es als solche: der Link meldete „enthält keine
 * Baumeldung“, und als Datei geladen öffnete sie sich als Planung „meldung2“
 * mit leerer Strecke und ersetzte die offene Ansicht, ohne ein Wort. Erkannt
 * wird sie an derselben Bauart wie die bekannte – Fassung, Streckenliste, kein
 * Planungskopf –, nur mit einer höheren Fassung. Die Zahl nennt die Meldung.
 * @returns {number} die fremde Fassung, sonst 0
 */
export function neuereMeldungsFassung(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return 0;
  if (!Number.isInteger(o.fassung) || o.fassung <= MELDUNG_FASSUNG || !Array.isArray(o.strecken)) return 0;
  if (o.kopf || o.ansicht || o.zeichen || o.flaechen) return 0;
  return o.fassung;
}

export const neuereMeldungFehler = fassung => Object.assign(
  new Error(neuereMeldungText(fassung)), { neuereFassung: fassung });

const neuereMeldungText = fassung =>
  `Diese Baumeldung stammt von einer neueren Version des FMBauplaners (Fassung ${fassung}, ` +
  `diese Seite kennt ${MELDUNG_FASSUNG}). Sie wird nicht gelesen und nichts davon eingespielt – alle Fenster ` +
  'dieser Seite schließen und neu öffnen (erst dann gilt die neue Version), dann den Link ' +
  'bzw. die Datei noch einmal öffnen, oder den Trupp bitten, mit ' +
  'derselben Version zu melden.';

/**
 * Ist dieses Objekt eine Baumeldung? Gilt für den Datei- wie den Linkweg.
 *
 * Geprüft wird bis in den `bau`-Block hinein und nicht nur an der Oberfläche.
 * Was hier durchkommt, geht anschließend durch `befund()` und `einspielen()` in
 * `baumeldung.js`, und die lesen `bau.abschnitte`, `bau.punkte`, `bau.material`
 * und `bau.meldungen` als Listen. Wäre dort eine Zeichenkette oder eine Zahl,
 * bräche das Einspielen MITTEN im Schreiben ab – mit einem halb ersetzten Bogen
 * in der Planung, den niemand mehr auseinandersortiert. Die Weißliste in
 * `state.js` fängt das erst danach ab, hier geht es um die Frage davor: soll
 * das überhaupt als Baumeldung behandelt werden?
 */
export function istBaumeldung(o) {
  if (!o || typeof o !== 'object') return false;
  if (!(o.fassung >= 1 && o.fassung <= MELDUNG_FASSUNG) || !Array.isArray(o.strecken)) return false;
  if (o.kopf || o.ansicht) return false;
  const listeOderNichts = w => w === undefined || w === null || Array.isArray(w);
  return o.strecken.every(m => {
    if (!m || typeof m !== 'object' || typeof m.name !== 'string') return false;
    const bau = m.bau;
    if (!bau || typeof bau !== 'object' || Array.isArray(bau)) return false;
    if (!listeOderNichts(bau.abschnitte) || !listeOderNichts(bau.punkte) ||
        !listeOderNichts(bau.material) || !listeOderNichts(bau.meldungen)) return false;
    if (bau.pruefung !== undefined && bau.pruefung !== null &&
        (typeof bau.pruefung !== 'object' || Array.isArray(bau.pruefung) ||
         !listeOderNichts(bau.pruefung.staemme))) return false;
    return true;
  });
}

/**
 * Die Baumeldung aus dem Fragment holen – roh, noch nicht zugeordnet.
 *
 * Die Verweise bleiben absichtlich Stellen und werden NICHT wie bei der
 * Planung gleich zu Kennungen: aufzulösen sind sie erst an der Strecke, der
 * der Empfänger die Meldung zuordnet, und die steht hier noch nicht fest.
 */
export async function baumeldungAusFragment(fragment = location.hash) {
  const roh = String(fragment || '').replace(/^#/, '');
  if (!roh.startsWith(KENNUNG_MELDUNG)) return null;
  if (!kannPacken())
    throw new Error('Dieser Browser kann geteilte Links nicht lesen – ' +
      'bitte die Baumeldung als Datei anfordern.');
  let objekt;
  try {
    objekt = JSON.parse(await entpacken(roh.slice(KENNUNG_MELDUNG.length)));
  } catch (e) {
    if (e.zuGross) throw e;
    throw new Error('Der Link ist unvollständig oder beschädigt – ' +
      'oft hat ihn ein Mailprogramm umgebrochen.');
  }
  const neuer = neuereMeldungsFassung(objekt);
  if (neuer) throw neuereMeldungFehler(neuer);
  if (!istBaumeldung(objekt)) throw new Error('Der Link enthält keine Baumeldung.');
  return objekt;
}

/** Den Kartenausschnitt aus dem Fragment holen, oder `null`. */
export function ausschnittAusFragment(fragment = location.hash) {
  const roh = String(fragment || '').replace(/^#/, '');
  if (!roh.startsWith(KENNUNG_AUSSCHNITT)) return null;
  const [lat, lng, zoom, basemap] = roh.slice(KENNUNG_AUSSCHNITT.length).split(',');
  if (!Number.isFinite(+lat) || !Number.isFinite(+lng)) return null;
  return { lat: +lat, lng: +lng, zoom: Number.isFinite(+zoom) ? +zoom : 14, basemap: basemap || undefined };
}

/* Das Fragment gehört nach dem Lesen aus der Adresszeile geräumt. Das ist
   nicht Kosmetik: eine Adresse mit der Planung darin stünde sonst im
   Verlauf des Browsers – und ein Browser mit Verlaufssynchronisierung trüge
   sie zu seinem Hersteller. Ein Neuladen soll den Dialog außerdem nicht
   ein zweites Mal bringen. */
export function fragmentRaeumen() {
  try { history.replaceState(null, '', eigeneAdresse()); } catch (e) { location.hash = ''; }
}
