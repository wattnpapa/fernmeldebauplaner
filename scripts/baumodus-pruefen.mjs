// baumodus-pruefen.mjs – Den Baumodus im echten Browser durchspielen
//
// Der Bauauftrag wird gedruckt und am Blatt geprüft; die Baudokumentation
// entsteht am Bauort, auf einem Gerät, das hier niemand in der Hand hat. Was
// dort schiefgeht, merkt sonst erst der Trupp – und der hat die Aufnahme dann
// schon verloren. Deshalb für diesen Teil eine Prüfung, die die Anwendung
// wirklich bedient: klickt, tippt, ortet, lädt neu.
//
// Der Prüfstand steht in scripts/pruefstand.mjs und kommt ohne Fremdcode aus.
//
//     node scripts/baumodus-pruefen.mjs
//     CHROMIUM=/usr/bin/chromium node scripts/baumodus-pruefen.mjs

import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { starteServer, starteBrowser, neuerBefund } from './pruefstand.mjs';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..');

/* Zwei Punkte im Harz, gut 300 m auseinander – weit genug über der
   Abweichungsschwelle von 25 m, dass die Meldung anschlagen muss, und nah
   genug, dass beide auf einen Kartenausschnitt passen. */
const STANDORT = { lat: 51.8020, lng: 10.6180 };

const server = await starteServer(WURZEL);
const browser = await starteBrowser();
const seite = await browser.seite();
const b = neuerBefund();
const adresse = `http://127.0.0.1:${server.port}/index.html`;

/** Knopf mit dieser Beschriftung im angegebenen Bereich drücken */
async function taste(bereich, beschriftung) {
  const getroffen = await seite.auswerten(`
    const raum = document.querySelector(${JSON.stringify(bereich)});
    if (!raum) return 'kein Bereich';
    const k = [...raum.querySelectorAll('button')]
      .find(x => x.textContent.includes(${JSON.stringify(beschriftung)}));
    if (!k) return 'kein Knopf';
    k.click(); return 'ok';`);
  if (getroffen !== 'ok') throw new Error(`„${beschriftung}“ in ${bereich}: ${getroffen}`);
  await seite.ruhe();
}

/** In das Mengenfeld einer Katalogzeile schreiben. Gesucht wird ueber die
 *  Beschriftung und nicht ueber die Stelle im Raster: die Reihenfolge des
 *  Katalogs ist Sache von `vorschrift.js` und nicht dieser Pruefung. */
async function materialFeld(bezeichnung, wert) {
  const ok = await seite.auswerten(`
    const f = [...document.querySelectorAll('.bau-material .mat-zeile')]
      .find(x => x.querySelector('.feld-titel').textContent === ${JSON.stringify(bezeichnung)});
    if (!f) return 'keine Zeile';
    const e = f.querySelector('input');
    const setzer = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setzer.call(e, ${JSON.stringify(String(wert))});
    e.dispatchEvent(new Event('input', { bubbles: true }));
    return 'ok';`);
  if (ok !== 'ok') throw new Error(`Materialzeile „${bezeichnung}“: ${ok}`);
  await seite.ruhe();
}

/** Etwas aus dem Bau-Block der ersten Strecke ablesen – `null`, wenn es ihn
 *  noch nicht gibt. Im Ausdruck steht `bau` für den Block, `s` für die Strecke. */
const bau = async ausdruck => seite.auswerten(`
  const s = window.fbp.store.projekt.strecken[0];
  const bau = s && s.bau;
  if (!bau) return null;
  return (${ausdruck});`);

/** Alle aufgenommenen Punkte zehn Sekunden älter machen. Die Anwendung nimmt
 *  an derselben Stelle binnen sechs Sekunden keinen zweiten Punkt auf (ein
 *  Doppeltipp, `DOPPELTIPP_MS` in js/baukarte.js); der Prüfstand setzt den
 *  Standort fest und nimmt mehrfach dort auf, schneller als ein Trupp geht. */
const altern = () => seite.auswerten(`
  for (const st of window.fbp.store.projekt.strecken)
    for (const pt of (st.bau && st.bau.punkte) || [])
      if (pt.zeit) pt.zeit = new Date(Date.parse(pt.zeit) - 10000).toISOString();
  return true;`);

try {
  // ------------------------------------------------------------ Grundlast

  b.abschnitt('Die Anwendung startet unverändert');
  await seite.breit(1440, 900);
  await seite.oeffne(adresse);
  await seite.warteAuf('!!window.fbp');
  b.pruefe(await seite.sichtbar('#karte'), 'Karte steht');
  b.pruefe(await seite.auswerten('window.fbp.store.projekt.version') === 22, 'Schema 22');
  b.gleich(await seite.text('#btn-modus.modus-schalter > .modus-name'), 'Planung',
    'Der Umschalter nennt den Modus, in dem man ist');
  /* Und klein darunter, wohin er führt: das ⇄ allein las ein Erstnutzer als
     „Planung tauschen“. Der Modusname bleibt das erste Wort. */
  b.gleich(await seite.text('#btn-modus .modus-wohin'), 'zum Bau', 'Darunter steht, wohin er führt');
  b.pruefe(await seite.auswerten('document.querySelector("#reiter-bau").hidden'),
    'Der Bau-Reiter steht im Planungsmodus nicht da');

  // ------------------------------------------------------------ Planung anlegen

  b.abschnitt('Eine Strecke planen');
  /* Im Übersichtsmaßstab holt ein Tipp beim Zeichnen nur heran (`strecken.js`,
     ZEICHNEN_AB_ZOOM). Gezeichnet wird deshalb auf der kleinsten Stufe, die
     Punkte setzt. */
  await seite.auswerten('window.fbp.karte.setZoom(12, { animate: false }); return true;');
  await seite.ruhe();
  b.gleich(await seite.auswerten('return window.fbp.karte.getZoom()'), 12,
    'Die Karte steht auf Zoom 12');
  await seite.klick('#btn-neue-strecke');
  await seite.klickeKarte(760, 380);
  await seite.klickeKarte(900, 460);
  await seite.klickeKarte(1040, 400);
  await seite.taste('Enter');
  b.gleich(await seite.auswerten('window.fbp.store.projekt.strecken[0].punkte.length'), 3,
    'Drei Trassenpunkte gesetzt');
  /* Nach „Fertig“ zeigte nichts den Weg zum Bauauftrag (Review 5). */
  const fertigPille = await seite.text('#hinweisbox') || '';
  b.pruefe(/^Strecke fertig – den Bauauftrag gibt es links in der Streckenkarte/.test(fertigPille),
    `„Fertig“ zeigt den Weg zum Bauauftrag („${fertigPille}“)`);
  b.gleich(await bau('1'), null, 'Ohne Baumodus entsteht kein Bau-Block');

  b.abschnitt('Die offene Streckenkarte folgt den Punkten');
  /* Die Karte entsteht beim ersten Punkt und führt danach nur nach, was sich
     ändert. Ausgabezeile und Kennung blieben dabei stehen: nach drei Punkten
     war der Bauauftrag noch gesperrt („mindestens zwei Trassenpunkte“), und
     nach dem Verschieben eines Punktes stand die alte Plan-Kennung da. */
  const offeneKarte = () => seite.auswerten(`
    const karte = document.querySelector('article.eintrag[data-sid]');
    const knopf = [...karte.querySelectorAll('button')].find(x => x.textContent.includes('Bauauftrag (PDF)'));
    const st = await import('./js/state.js');
    return { gesperrt: knopf.disabled, grund: !karte.querySelector('.ausgabe-grund').hidden,
             kennung: karte.querySelector('.plan-kennung b').textContent,
             soll: st.planKennung([window.fbp.store.projekt.strecken[0]]) };`);
  const nachZeichnen = await offeneKarte();
  b.pruefe(!nachZeichnen.gesperrt && !nachZeichnen.grund,
    'Nach „Fertig“ ist der Bauauftrag sofort zu haben, ohne Sperrgrund');
  b.gleich(nachZeichnen.kennung, nachZeichnen.soll, 'Die Kennung ist die der drei Punkte');
  /* Gezogen mit der Maus: am Rechner greift die Marke sofort, wie bisher
     (`js/ziehen.js`). */
  await seite.auswerten('window.fbp.sl.waehle(window.fbp.store.projekt.strecken[0].id); return true;');
  await seite.ruhe();
  const marke1 = await seite.auswerten(`
    const r = document.querySelector('.fbp-punkt.art-start').getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2),
             lat: window.fbp.store.projekt.strecken[0].punkte[0].lat };`);
  await seite.zieheMaus(marke1.x, marke1.y, marke1.x + 40, marke1.y + 30);
  b.pruefe(await seite.auswerten('window.fbp.store.projekt.strecken[0].punkte[0].lat') !== marke1.lat,
    'Die Maus zieht den Punkt sofort');
  b.pruefe(/^Punkt 1 von .* verschoben/.test(await seite.text('#hinweisbox')),
    'Danach nennt eine Meldung Punkt und Weg');
  const nachZiehen = await offeneKarte();
  b.pruefe(nachZiehen.kennung !== nachZeichnen.kennung && nachZiehen.kennung === nachZiehen.soll,
    `Die Kennung folgt dem verschobenen Punkt (${nachZeichnen.kennung} → ${nachZiehen.kennung})`);
  await seite.klick('#btn-undo');
  b.gleich(await seite.auswerten('window.fbp.store.projekt.strecken[0].punkte[0].lat'), marke1.lat,
    'Rückgängig holt den Punkt zurück');
  b.gleich((await offeneKarte()).kennung, nachZeichnen.kennung, 'Und mit ihm die Kennung');
  /* Wird an der Strecke schon gebaut, kamen zwei Meldungen, und die zweite
     ersetzte die erste: übrig blieb die Warnung über den neuen Link, ohne
     Punkt, Weg und Rückweg. Jetzt steht beides in einer. Der Bau wird über
     eine Baumeldung angedeutet, die danach wieder geht. */
  await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    window.fbp.store.aendern(p => { bd.baumeldungAnlegen(p.strecken[0], 'Trommel 1 liegt'); }, 'bau');
    return true;`);
  await seite.ruhe();
  const marke1b = await seite.auswerten(`
    const r = document.querySelector('.fbp-punkt.art-start').getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };`);
  await seite.zieheMaus(marke1b.x, marke1b.y, marke1b.x + 40, marke1b.y + 30);
  const gebautPille = await seite.text('#hinweisbox');
  b.pruefe(/^Punkt 1 von .* um .* verschoben – „↶“.* · .*neuen Link/.test(gebautPille),
    `Ist der Bau begonnen, nennt EINE Meldung Punkt, Weg, Rückweg und den neuen Link („${gebautPille}“)`);
  await seite.klick('#btn-undo');
  await seite.klick('#btn-undo');
  b.gleich(await seite.auswerten(`const s = window.fbp.store.projekt.strecken[0];
    return s.punkte[0].lat === ${marke1.lat} && !(s.bau && s.bau.meldungen.length);`), true,
    'Zweimal „↶“ holt Punkt und Planung zurück');

  /* Der Link an den Bautrupp hatte „Schließen“ als Hauptknopf und kein
     Teilen, und er hieß „Planung als Link teilen“. */
  b.abschnitt('Der Link an den Bautrupp heißt so und schickt hinaus');
  await taste('article.eintrag[data-sid]', 'Link an den Bautrupp');
  await seite.warteAuf(`!document.querySelector('#tl-link').value.startsWith('wird')`, 5000);
  b.gleich(await seite.text('#dialog-titel'), 'Link an den Bautrupp',
    'Aus der Streckenkarte heißt der Dialog „Link an den Bautrupp“');
  const teilenFuss = await seite.auswerten(`return [...document.querySelectorAll('#dialog-fuss .knopf')]
    .map(k => (k.classList.contains('primaer') ? '*' : '') + k.textContent).join('|') +
    (document.querySelector('#tl-kopieren').classList.contains('primaer') ? ' + *Kopieren' : '')`);
  b.pruefe(!/\*Schließen/.test(teilenFuss) && /\*(Teilen|Kopieren)/.test(teilenFuss),
    `Hauptknopf ist Teilen oder Kopieren, nicht Schließen (${teilenFuss})`);
  await taste('#dialog-fuss', 'Schließen');

  // ------------------------------------------------------------ Umschalten

  b.abschnitt('In den Baumodus wechseln');
  await seite.klick('#btn-modus');
  b.pruefe(await seite.auswerten('document.body.classList.contains("baumodus")'),
    'body trägt die Modusklasse');
  b.gleich(await seite.text('#btn-modus.modus-schalter > .modus-name'), 'Baumodus',
    'Der Umschalter nennt jetzt den Baumodus');
  b.gleich(await seite.text('#btn-modus .modus-wohin'), 'zur Planung', 'Und als Ziel die Planung');
  b.gleich(await seite.auswerten(
    '[...document.querySelectorAll(".reiter button")].filter(x => !x.hidden)' +
    '.map(x => x.dataset.reiter).join(",")'),
    'strecken,projekt,bau', 'Drei Reiter, die Planungsreiter sind weg');
  b.pruefe(await seite.auswerten('!document.querySelector("#wz-strecke").offsetParent'),
    'Das Streckenwerkzeug ist weg');
  b.pruefe(await seite.sichtbar('#wz-standort'), 'Das Standortwerkzeug bleibt');
  b.gleich(await seite.anzahl('.bp-zeile'), 3, 'Für jeden geplanten Punkt eine Zeile');
  /* Ohne Bauabschnitt gibt es dort nichts zu tun – der Block stand trotzdem
     offen über den Trassenpunkten und schob sie bei 390×844 an den Bildrand. */
  b.pruefe(await seite.auswerten('document.querySelector(".bau-abschnitte").classList.contains("zu")'),
    'Ohne Bauabschnitt steht der Block zugeklappt');
  b.pruefe(/keiner/.test(await seite.text('.bau-abschnitte .gruppen-titel') || ''),
    'Und seine Überschrift sagt, dass keiner da ist');
  b.pruefe(/Plan-Nr\. .+ steht auch auf dem Bauauftrag/.test(await seite.text('.bau-kennung .plan-kennung') || ''),
    'Die Plan-Nr. im Reiter sagt, was sie ist');
  b.pruefe(!(await seite.auswerten('!!document.querySelector(".bau-stand-titel .plan-kennung")')),
    'Und steht unter dem Stand, nicht in seiner Beschriftung');
  /* Plan-Nr. und Rückgabe-Code sind beide vier Zeichen lang und wurden im
     Audit verwechselt. Sie heißen verschieden und stehen verschieden da; die
     Null ist in beiden durchgestrichen, weil die Plan-Nr. 0 und O kennt. */
  const zweiCodes = await seite.auswerten(`
    const nr = document.querySelector('.bau-kennung .plan-nr');
    const st = nr && getComputedStyle(nr);
    return { null: st && st.fontVariantNumeric, rahmen: st && st.borderTopStyle };`);
  b.pruefe(/slashed-zero/.test(zweiCodes.null || ''), 'Die Plan-Nr. setzt die Null durchgestrichen');
  b.gleich(zweiCodes.rahmen, 'none', 'Und steht schlicht da, ohne den Rahmen des Rückgabe-Codes');

  b.abschnitt('Vor dem Ausrücken: Karte und Baunachweis');
  /* Wer nur über den Link arbeitet, erfuhr vom Baunachweis auf Papier nichts:
     das Wort kam im Bau-Reiter nicht vor, und der Bauauftrag war im Baumodus
     nur über den Strecken-Reiter zu erreichen. */
  b.gleich(await seite.auswerten(
    'document.querySelector(".bau-vorrat .gruppen-titel").textContent.trim()'),
    '▾Vor dem Ausrücken', 'Der Block heißt nach dem Zeitpunkt, nicht nach dem Kachelspeicher');
  /* Der Chip, der dorthin springt, heißt wie die Unterzeile, die er findet. */
  const chipName = await seite.text('.vorrat-chip');
  b.pruefe(/^Karte (mitnehmen|dabei|unvollständig)/.test(chipName),
    `Der Chip im Sprungstreifen heißt „Karte …“ („${chipName}“)`);
  /* Eine Überschrift und nicht zwei: „Vor dem Ausrücken“ mit einer Unterzeile
     „Karte mitnehmen“ las sich im Review wie zwei Blöcke. Das Wort steht jetzt
     als Anfang des Satzes darunter. */
  b.pruefe(await seite.auswerten(`![...document.querySelectorAll('.bau-vorrat .bau-untertitel')]
      .some(h => h.textContent === 'Karte mitnehmen')
    && /^Karte mitnehmen:/.test(document.querySelector('.bau-vorrat .vorrat-nutzen').textContent)`),
    'Und findet dort „Karte mitnehmen:“ als Satzanfang statt einer zweiten Überschrift');
  const sprungTitel = await seite.auswerten(`return [...document.querySelectorAll('.bau-sprung .knopf')]
    .filter(k => !k.classList.contains('vorrat-chip')).map(k => !!k.title).join()`);
  b.pruefe(!/false/.test(sprungTitel), 'Jeder Sprungchip trägt eine Erklärung als Titel');
  /* Solange an der Strecke nichts aufgenommen ist, steht der Block oben und
     offen: am Ende und zugeklappt fand ihn ein Erstnutzer im Review nicht. */
  const vorAb = await seite.auswerten(`
    const v = document.querySelector('.bau-vorrat'), z = document.querySelector('#bau-liste .bp-zeile');
    return JSON.stringify({ vorn: !!(v && z && (v.compareDocumentPosition(z) & Node.DOCUMENT_POSITION_FOLLOWING)),
      offen: !v.classList.contains('zu') });`);
  b.gleich(vorAb, JSON.stringify({ vorn: true, offen: true }),
    'Vor dem ersten Punkt steht „Vor dem Ausrücken“ offen vor den Punkten');
  b.pruefe(/Baunachweis/.test(chipName), `Und der Chip nennt Karte und Baunachweis („${chipName}“)`);
  const dokuChip = await seite.auswerten(`const k = document.querySelector('.bau-sprung-doku');
    return JSON.stringify({ text: k.textContent, gesperrt: k.disabled });`);
  b.gleich(dokuChip, JSON.stringify({ text: '▤ Baudoku', gesperrt: false }),
    'Der Chip zur Baudokumentation heißt „Baudoku“ und ist nicht ausgegraut');
  /* „Karte holen“ war an einer Strecke ohne Punkte blau und sagte erst nach
     dem Tipp, dass es nichts zu holen gibt. */
  const ohnePunkte = await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const zu = await import('./js/state.js');
    const ui = await import('./js/ui.js');
    const store = window.fbp.store;
    const vorher = bd.baustrecke().id;
    let sid = null;
    store.aendern(p => { const s = zu.neueStrecke(p); sid = s.id; s.name = 'Leerprobe'; p.strecken.push(s); }, 'strecke');
    bd.baustreckeSetzen(sid);
    ui.zeichneBauListe();
    const holen = [...document.querySelectorAll('.bau-vorrat .bau-tasten button')]
      .find(k => k.textContent.includes('Karte holen'));
    const r = { gesperrt: !!holen && holen.disabled,
      grund: document.querySelector('.bau-vorrat .vorrat-umfang').textContent };
    store.aendern(p => { p.strecken = p.strecken.filter(x => x.id !== sid); }, 'strecke');
    bd.baustreckeSetzen(vorher);
    ui.zeichneBauListe();
    return JSON.stringify(r);`);
  const op = JSON.parse(ohnePunkte);
  b.pruefe(op.gesperrt && /Ohne Trassenpunkte/.test(op.grund),
    `Ohne Trassenpunkte ist „Karte holen“ gesperrt, mit Grund („${op.grund}“)`);
  b.pruefe(await seite.auswerten(`[...document.querySelectorAll('.bau-vorrat .bau-untertitel')]
    .some(h => /^Baunachweis ausdrucken/.test(h.textContent))`),
    'Daneben steht „Baunachweis ausdrucken“');
  b.pruefe(await seite.auswerten(`!!document.querySelector('.bau-vorrat details.vorrat-mehr')
    && /schmalen Band/.test(document.querySelector('.bau-vorrat details.vorrat-mehr').textContent)`),
    'Der Datenschutzhinweis ist eingeklappt, aber da');
  await taste('.bau-vorrat', 'Bauauftrag mit Baunachweis');
  await seite.warteAuf('!!document.querySelector("#druck")', 20000);
  await seite.warteAuf('!!document.querySelector("#druck .bl-baunachweis")', 20000);
  b.pruefe(/Baunachweis zum Ausfüllen/.test(await seite.text('#druck')),
    'Der Griff schlägt den Bauauftrag mit dem Blatt „Baunachweis zum Ausfüllen“ auf');
  await seite.auswerten(
    `const m = await import('./js/bauauftrag.js'); m.schliesseBauauftrag(); return true;`);
  await seite.ruhe();

  // ------------------------------------------------------------ Bestätigen

  b.abschnitt('Punkt 1 wie geplant bestätigen');
  /* Mit dem ersten Punkt wandert „Vor dem Ausrücken“ ans Ende der Liste. Die
     Zeile, die der Trupp eben antippte, rutschte dabei um die Höhe des Blocks
     (im Review von y 443 nach y −327), und die Liste sprang unter dem Finger
     weg. Der Rollkasten wird flach gemacht, damit überhaupt gerollt werden
     kann, und die erste Zeile an eine feste Stelle gerollt.

     Gehalten wird die Zeile des NÄCHSTEN offenen Punktes und nicht die
     bestätigte: sie ändert beim Bestätigen ihre Höhe (aus drei Griffen werden
     Chips), und alles darunter rutschte – im Stresstest stand der Knopf von
     Punkt 2 danach 60 px weiter unten, und das Weitertippen traf daneben. */
  const zeilenLage = () => seite.auswerten(`
    const sc = document.querySelector('.reiter-inhalt.aktiv');
    const z = document.querySelectorAll('#bau-liste .bp-zeile')[1];
    return Math.round(z.getBoundingClientRect().top - sc.getBoundingClientRect().top);`);
  await seite.auswerten(`
    const sc = document.querySelector('.reiter-inhalt.aktiv');
    sc.style.height = '420px'; sc.style.flex = 'none';
    const z = document.querySelector('#bau-liste .bp-zeile');
    sc.scrollTop += z.getBoundingClientRect().top - sc.getBoundingClientRect().top - 40;
    return true;`);
  const zeileVor = await zeilenLage();
  await taste('.bp-zeile', 'wie geplant');
  const zeileNach = await zeilenLage();
  b.pruefe(Math.abs(zeileNach - zeileVor) <= 4,
    `Die Liste springt beim ersten Punkt nicht: Zeile des nächsten offenen Punktes bei ${zeileVor} px, danach bei ${zeileNach} px`);
  await seite.auswerten(`
    const sc = document.querySelector('.reiter-inhalt.aktiv');
    sc.style.height = ''; sc.style.flex = ''; sc.scrollTop = 0;
    return true;`);
  b.gleich(await bau('bau.punkte.length'), 1, 'Ein Ist-Punkt');
  b.gleich(await bau('bau.punkte[0].quelle'), 'plan', 'Quelle: aus dem Plan bestätigt');
  b.gleich(await bau('bau.stand'), 'laeuft', 'Der Baustand springt von selbst auf „im Bau“');
  b.pruefe(await bau('!!bau.punkte[0].sollPunkt'), 'Der Ist-Punkt kennt seinen geplanten Punkt');
  b.gleich(await seite.anzahl('.bp-zeile.bestaetigt'), 1, 'Eine Zeile ist als gebaut gezeichnet');

  /* Der Bau-Block wird vor den beiden Fällen gesichert und danach wiederhergestellt:
     die Fälle weiter unten rechnen mit Zeiten und Zählern, die eine zusätzliche
     Bestätigung verschöbe. */
  const bauSicherung = await seite.auswerten(`return JSON.stringify(window.fbp.store.projekt.strecken[0].bau)`);
  b.abschnitt('Wer Punkt 3 vor Punkt 2 bestätigt, wird nicht zu Punkt 2 zurückgerollt');
  /* Nach jeder Bestätigung rollte die Liste den ersten offenen Punkt der
     ganzen Liste unter den Finger – bei Punkt 3 vor Punkt 1 also zurück nach
     oben. Gerollt wird jetzt nur zu einem offenen Punkt HINTER dem
     bestätigten, und nur, wenn er nicht ohnehin im Bild steht. Die Meldung
     steht oben: unten deckte sie die Zeile, die als Nächstes angetippt wird. */
  b.pruefe(await seite.anzahl('#bau-liste .bp-zeile') >= 3, 'Mindestens drei geplante Punkte in der Liste');
  await seite.auswerten(`
    const sc = document.querySelector('.reiter-inhalt.aktiv');
    sc.style.height = '420px'; sc.style.flex = 'none';
    const z = document.querySelectorAll('#bau-liste .bp-zeile')[2];
    sc.scrollTop += z.getBoundingClientRect().top - sc.getBoundingClientRect().top - 40;
    return true;`);
  await seite.ruhe();
  const rollVor = await seite.auswerten(`return Math.round(document.querySelector('.reiter-inhalt.aktiv').scrollTop)`);
  await seite.auswerten(`
    const z = document.querySelectorAll('#bau-liste .bp-zeile')[2];
    [...z.querySelectorAll('button')].find(x => x.textContent.includes('wie geplant')).click();
    return true;`);
  await seite.ruhe();
  await new Promise(r => setTimeout(r, 1000));   // ein Gleiten wäre jetzt längst im Gang
  const rollNach = await seite.auswerten(`return Math.round(document.querySelector('.reiter-inhalt.aktiv').scrollTop)`);
  b.pruefe(Math.abs(rollNach - rollVor) <= 80,
    `Die Liste rollt nicht zu Punkt 2 zurück: Rollstand ${rollVor} → ${rollNach} px`);
  const pilleOben = await seite.auswerten(`
    const p = document.getElementById('hinweisbox');
    return { oben: p.classList.contains('oben'), text: p.textContent };`);
  b.pruefe(pilleOben.oben && /3 bestätigt/.test(pilleOben.text),
    `Die Bestätigung steht oben und nennt Punkt 3 („${pilleOben.text}“)`);
  /* Zurückgenommen wird am Speicher und nicht über „↶“: der Rückgängig-Stapel
     gehört den Fällen danach. */
  await seite.auswerten(`
    const s = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { s.bau = JSON.parse(${JSON.stringify(bauSicherung)}); }, 'bau', { undo: false });
    return true;`);
  await seite.ruhe();
  await seite.auswerten(`
    const sc = document.querySelector('.reiter-inhalt.aktiv');
    sc.style.height = ''; sc.style.flex = ''; sc.scrollTop = 0;
    return true;`);
  b.gleich(await seite.anzahl('.bp-zeile.bestaetigt'), 1, 'Rückgängig lässt nur Punkt 1 bestätigt stehen');

  b.abschnitt('Eine eingeklappte Bestätigung hält die Zeile des nächsten Punktes unter dem Finger');
  /* Die Zeile wächst oder schrumpft beim Bestätigen – gehalten wird die des
     nächsten offenen Punktes, also bleibt dort der Knopf, den das Weitertippen
     trifft. Gemessen am Knopf „✓ wie geplant“ der nächsten Zeile. */
  const knopfLage = () => seite.auswerten(`
    const z = document.querySelector('#bau-liste .bp-zeile:not(.bestaetigt)');
    const k = [...z.querySelectorAll('button')].find(x => x.textContent.includes('wie geplant'));
    return Math.round(k.getBoundingClientRect().top);`);
  await seite.auswerten(`
    const sc = document.querySelector('.reiter-inhalt.aktiv');
    sc.style.height = '420px'; sc.style.flex = 'none';
    const z = document.querySelector('#bau-liste .bp-zeile:not(.bestaetigt)');
    sc.scrollTop += z.getBoundingClientRect().top - sc.getBoundingClientRect().top - 30;
    return true;`);
  await seite.ruhe();
  const naechsterVorher = await seite.auswerten(`
    const z = document.querySelectorAll('#bau-liste .bp-zeile:not(.bestaetigt)')[1];
    const k = [...z.querySelectorAll('button')].find(x => x.textContent.includes('wie geplant'));
    return Math.round(k.getBoundingClientRect().top);`);
  await taste('#bau-liste .bp-zeile:not(.bestaetigt)', 'wie geplant');
  const naechsterNachher = await knopfLage();
  b.pruefe(Math.abs(naechsterNachher - naechsterVorher) <= 4,
    `Der Knopf des nächsten Punktes bleibt stehen: y ${naechsterVorher} → ${naechsterNachher}`);
  /* Zurückgenommen wird am Speicher und nicht über „↶“: der Rückgängig-Stapel
     gehört den Fällen danach. */
  await seite.auswerten(`
    const s = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { s.bau = JSON.parse(${JSON.stringify(bauSicherung)}); }, 'bau', { undo: false });
    return true;`);
  await seite.ruhe();
  await seite.auswerten(`
    const sc = document.querySelector('.reiter-inhalt.aktiv');
    sc.style.height = ''; sc.style.flex = ''; sc.scrollTop = 0;
    return true;`);
  b.gleich(await seite.anzahl('.bp-zeile.bestaetigt'), 1, 'Rückgängig lässt nur Punkt 1 bestätigt stehen (zweiter Lauf)');

  b.abschnitt('Eine zweite Bestätigung ersetzt die erste');
  /* Sonst stünde derselbe Punkt zweimal in der gebauten Trasse und die Länge
     wäre um die Strecke dorthin und zurück zu lang. */
  await seite.auswerten(`
    const st = await import('./js/baudoku.js');
    const s = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => {
      st.istPunktSetzen(s, s.punkte[0].lat + 0.001, s.punkte[0].lng,
        { sollPunkt: s.punkte[0].id, quelle: 'karte' });
    }, 'bau');
    return true;`);
  b.gleich(await bau('bau.punkte.length'), 1, 'Weiterhin ein einziger Ist-Punkt');
  b.gleich(await bau('bau.punkte[0].quelle'), 'karte', 'Die neue Aufnahme gilt');
  await seite.ruhe();
  b.pruefe(await seite.auswerten(`
    const v = document.querySelector('.bau-vorrat');
    return v.classList.contains('zu') && v === document.querySelector('#bau-liste').lastElementChild;`),
    'Mit dem ersten Punkt rückt „Vor dem Ausrücken“ zugeklappt ans Ende');

  // ------------------------------------------------------------ Standort

  b.abschnitt('Punkt 2 aus dem Standort des Geräts');
  /* Der Standort liegt rund 45 m neben dem geplanten Punkt 2: weit genug für
     eine gemeldete Abweichung (25 m), nah genug, dass die Ortung dem Punkt
     gutgeschrieben wird – eine, die weiter weg liegt, als eine Umgehung reicht
     (ABSEITS_SCHWELLE, 300 m), wird bewusst als zusätzlicher Punkt aufgenommen. */
  const p2 = await seite.auswerten('const pt = window.fbp.store.projekt.strecken[0].punkte[1]; ' +
    'return { lat: pt.lat, lng: pt.lng };');
  STANDORT.lat = p2.lat + 0.0004;
  STANDORT.lng = p2.lng;
  await altern();
  await seite.standort(STANDORT.lat, STANDORT.lng, 7);
  await seite.auswerten(`
    const z = document.querySelectorAll('.bp-zeile')[1];
    const k = [...z.querySelectorAll('button')].find(x => x.textContent.includes('hier'));
    k.click(); return true;`);
  await seite.warteAuf('window.fbp.store.projekt.strecken[0].bau.punkte.length === 2', 10000);
  b.gleich(await bau('bau.punkte[1].quelle'), 'standort', 'Quelle: Standort des Geräts');
  b.gleich(await bau('bau.punkte[1].genauigkeit'), 7, 'Die Genauigkeit ist festgehalten');
  b.pruefe(await bau('Math.abs(bau.punkte[1].lat - ' + STANDORT.lat + ') < 1e-6'),
    'Der Punkt liegt auf der gemeldeten Koordinate');
  b.pruefe(await seite.anzahl('.bp-abweichung') >= 1,
    'Die Abweichung vom Plan wird gemeldet');

  /* Paket Z, Z8: „◉ hier“ in der Zeile der Liste legte bei 20 km Abstand still
     einen Zusatzpunkt an, die Karte fragte zurück. Ab einem Kilometer fragen
     beide Wege, bevor etwas aufgenommen wird. */
  b.abschnitt('Ein Standort 20 km neben dem Punkt fragt nach, statt aufzunehmen');
  const vorFern = await bau('bau.punkte.length');
  await altern();
  await seite.standort(STANDORT.lat + 0.18, STANDORT.lng, 7);
  const fernHier = () => seite.auswerten(`
    const z = document.querySelector('#bau-liste .bp-zeile:not(.bestaetigt)');
    [...z.querySelectorAll('button')].find(x => x.textContent.includes('hier')).click(); return true;`);
  await fernHier();
  await seite.warteAuf('!document.getElementById("dialog").hidden', 10000);
  b.pruefe(/weit vom geplanten Punkt/.test(await seite.text('#dialog-titel') || '') &&
    /km/.test(await seite.text('#dialog-inhalt') || ''),
    'Der Dialog nennt die Entfernung');
  b.gleich(await bau('bau.punkte.length'), vorFern, 'Aufgenommen ist noch nichts');
  await taste('#dialog-fuss', 'Nicht aufnehmen');
  b.gleich(await bau('bau.punkte.length'), vorFern, '„Nicht aufnehmen“ lässt es dabei');
  await fernHier();
  await seite.warteAuf('!document.getElementById("dialog").hidden', 10000);
  await taste('#dialog-fuss', 'Als zusätzlichen Punkt aufnehmen');
  await seite.warteAuf(`window.fbp.store.projekt.strecken[0].bau.punkte.length === ${vorFern + 1}`, 5000);
  b.pruefe(await bau('!bau.punkte.at(-1).sollPunkt || bau.punkte.some(p => !p.sollPunkt)'),
    'Nach der Bestätigung steht er als zusätzlicher Punkt da');
  await seite.auswerten('window.fbp.store.undo(); return true;');
  await seite.ruhe();
  b.gleich(await bau('bau.punkte.length'), vorFern, 'Rückgängig nimmt ihn wieder weg');
  await altern();
  await seite.standort(STANDORT.lat, STANDORT.lng, 7);

  // ------------------------------------------------------------ Karte

  b.abschnitt('Punkt 3 auf der Karte antippen');
  await seite.auswerten(`
    const z = document.querySelectorAll('.bp-zeile')[2];
    const k = [...z.querySelectorAll('button')].find(x => x.textContent.includes('Karte'));
    k.click(); return true;`);
  b.pruefe(await seite.auswerten('!document.querySelector("#zeichen-hinweis").hidden'),
    'Die Modusleiste steht – schmal das einzige Bedienelement');
  await seite.klickeKarte(1030, 420);
  await seite.warteAuf('window.fbp.store.projekt.strecken[0].bau.punkte.length === 3');
  b.gleich(await bau('bau.punkte[2].quelle'), 'karte', 'Quelle: auf der Karte gesetzt');
  b.pruefe(await seite.auswerten('document.querySelector("#zeichen-hinweis").hidden'),
    'Die Modusleiste verschwindet nach dem Setzen');

  b.abschnitt('Die Reihenfolge folgt der Planung, nicht der Uhr');
  b.gleich(await seite.auswerten(`
    const s = window.fbp.store.projekt.strecken[0];
    return s.bau.punkte.map(pt => s.punkte.findIndex(q => q.id === pt.sollPunkt)).join(',');`),
    '0,1,2', 'Die Ist-Punkte stehen in der Ordnung der Trasse');

  // ------------------------------------------------------------ Karte zeichnet

  b.abschnitt('Die gebaute Trasse steht auf der Karte');
  b.gleich(await seite.anzahl('.fbp-istpunkt'), 3, 'Drei Ist-Marken');
  b.pruefe(await seite.anzahl('path.fbp-ist-linie') >= 1, 'Die Ist-Linie ist gezeichnet');

  // ------------------------------------------------------------ Bauabschnitte

  b.abschnitt('Bauabschnitte für zwei Trupps');
  await taste('.bau-abschnitte', '+ Bauabschnitt');
  b.gleich(await bau('bau.abschnitte.length'), 1, 'Ein Bauabschnitt');
  b.pruefe(await seite.anzahl('.ba-marke.aktiv') === 1,
    'Der neue Abschnitt nimmt die folgenden Punkte auf');
  await seite.schreibe('.ba-eintrag .ba-felder input', 'Nordabschnitt');
  /* Formulareingaben werden 100 ms gesammelt, bevor sie in die Planung gehen
     (`schreib` in ui.js) – sonst liefe je Tastendruck ein Undo-Schritt auf.
     Wer hier sofort abliest, prüft den Stand von vorher. */
  await seite.warteAuf(
    'window.fbp.store.projekt.strecken[0].bau.abschnitte[0].name === "Nordabschnitt"', 3000);
  b.pruefe(true, 'Die Bezeichnung des Bauabschnitts wird geschrieben');
  await altern();
  await taste('.bau-punkte', 'Punkt hier');
  await seite.warteAuf('window.fbp.store.projekt.strecken[0].bau.punkte.length === 4', 10000);
  /* Gesucht wird über den fehlenden Bezug zur Planung und nicht über die
     Stelle in der Liste: ein zusätzlicher Punkt hängt sich neben seinen
     nächsten Nachbarn und nicht ans Ende – sonst liefe die gebaute Trasse über
     die ganze Strecke und wieder zurück. */
  const zusatz = 'bau.punkte.filter(pt => !pt.sollPunkt)';
  b.gleich(await bau(`${zusatz}.length`), 1, 'Genau ein zusätzlicher Punkt');
  b.pruefe(await bau(`!!${zusatz}[0].abschnitt`),
    'Der zusätzliche Punkt hängt am aktiven Bauabschnitt');
  // ------------------------------------------------------------ Undo und Speicher

  b.abschnitt('Rückgängig nimmt die Aufnahme zurück');
  await seite.auswerten('window.fbp.store.undo(); return true;');
  await seite.ruhe();
  b.gleich(await bau('bau.punkte.length'), 3, 'Der letzte Punkt ist zurückgenommen');
  await seite.auswerten('window.fbp.store.redo(); return true;');
  await seite.ruhe();
  b.gleich(await bau('bau.punkte.length'), 4, 'Wiederholen bringt ihn zurück');

  b.abschnitt('Die Aufnahme überlebt das Neuladen');
  await seite.warteAuf('!document.querySelector("#speicherstatus").classList.contains("offen")', 5000);
  /* Getippt und im selben Augenblick neu geladen: die Formulare sammeln
     100 ms, bevor sie schreiben, und beim Verlassen läuft kein Zeitgeber mehr
     ab. Ohne das Nachschreiben in `pagehide` fehlte das letzte Wort. Getippt
     und geladen wird in EINEM Schritt, sonst entschiede die Laufzeit des
     Prüfstands, ob die 100 ms schon um sind. */
  await seite.auswerten(`
    const e = document.querySelectorAll('.ba-eintrag .ba-felder input')[1];
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, '1. FmTr Eile');
    e.dispatchEvent(new Event('input', { bubbles: true }));
    setTimeout(() => location.reload(), 0);
    return true;`);
  await new Promise(r => setTimeout(r, 300));
  await seite.warteAufLaden();
  await seite.warteAuf('!!window.fbp');
  b.gleich(await bau('bau.abschnitte[0].trupp'), '1. FmTr Eile',
    'Was unmittelbar vor dem Neuladen getippt wurde, ist noch da');
  b.gleich(await bau('bau.punkte.length'), 4, 'Vier Ist-Punkte sind noch da');
  b.gleich(await bau('bau.abschnitte.length'), 1, 'Der Bauabschnitt ist noch da');
  b.pruefe(await seite.auswerten('document.body.classList.contains("baumodus")'),
    'Der Baumodus überlebt das Neuladen');
  b.pruefe(await bau('bau.punkte.every(pt => pt.sollPunkt === null || ' +
    'window.fbp.store.projekt.strecken[0].punkte.some(q => q.id === pt.sollPunkt))'),
    'Kein Verweis zeigt ins Leere');

  b.abschnitt('Ein gefüllter Bauabschnitt geht nicht mit einem Tipp');
  /* Das ✕ steht mit 44 px direkt neben der großen Marke. Ein Fehlgriff nahm
     Trupp und Zeiten mit und den Punkten ihre Zuordnung. Ein leerer Abschnitt
     geht weiter ohne Frage – er ist meist ein Doppeltipp auf „+“. */
  const dialogTitel = () => seite.auswerten(
    'return document.getElementById("dialog").hidden ? "" : document.getElementById("dialog-titel").textContent');
  const abschnittKreuz = nr => seite.auswerten(`
    const k = document.querySelectorAll('.ba-eintrag .ba-kopf .mini-knopf.gefahr')[${nr}];
    if (!k) return false; k.click(); return true;`);
  b.pruefe(await abschnittKreuz(0), 'Das ✕ des Abschnitts steht da');
  b.pruefe(/löschen\?/.test(await dialogTitel()), `Es fragt nach (${await dialogTitel()})`);
  const nennt = await seite.auswerten('document.getElementById("dialog-inhalt").textContent');
  b.pruefe(/1 Punkt/.test(nennt), `Die Rückfrage nennt, was die Zuordnung verliert (${nennt.trim().slice(0, 80)})`);
  await seite.auswerten(`[...document.querySelectorAll('#dialog-fuss button')]
    .find(e => e.textContent.trim() === 'Abbrechen').click(); return true;`);
  await seite.ruhe();
  b.gleich(await bau('bau.abschnitte.length'), 1, '„Abbrechen“ lässt den Abschnitt stehen');
  await taste('.bau-abschnitte', '+ Bauabschnitt');
  b.gleich(await bau('bau.abschnitte.length'), 2, 'Ein zweiter, leerer Abschnitt');
  await abschnittKreuz(1);
  await seite.ruhe();
  b.gleich(await dialogTitel(), '', 'Der leere geht ohne Rückfrage');
  b.gleich(await bau('bau.abschnitte.length'), 1, 'Und ist weg');
  /* Der Merker „nimmt auf“ fiel mit dem gelöschten Abschnitt; der erste nimmt
     nach dem Neuladen ohnehin nicht auf – so erwartet es der Bogen unten. */
  await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    bd.bauabschnittAktivSetzen(null);
    const ui = await import('./js/ui.js'); ui.zeichneBauListe(); return true;`);

  // ------------------------------------------------------------ Materialnachweis

  b.abschnitt('Der Materialnachweis nimmt Mengen auf');
  b.pruefe(await seite.sichtbar('.bau-material'), 'Der Bogen steht da');
  /* Welcher Bauabschnitt neue Eintragungen aufnimmt, ist Sitzungszustand und
     ueberlebt das Neuladen bewusst nicht – nach dem Neustart gilt wieder die
     ganze Strecke. Fuer den Bogen wird er hier wieder angetippt, denn gebucht
     wird auf denselben Schalter, der auch die Punkte zuordnet. */
  b.pruefe(await seite.anzahl('.ba-marke.aktiv') === 0,
    'Nach dem Neuladen nimmt kein Abschnitt mehr auf');
  b.pruefe(/ganze Strecke/.test(await seite.text('.bau-material') || ''),
    'Der Bogen sagt, dass Eintragungen dann fuer die ganze Strecke gelten');
  await seite.klick('.ba-marke');
  b.pruefe(await seite.anzahl('.ba-marke.aktiv') === 1, 'Der Abschnitt nimmt wieder auf');
  /* Alle Katalogzeilen sind zu sehen, auch die leeren: der Bogen ist eine
     Abhakliste. Wer am Bauort eine Zeile sucht, die erst erscheint, wenn etwas
     drinsteht, sucht vergeblich. */
  b.pruefe(await seite.anzahl('.bau-material .mat-zeile') >= 20,
    `Alle Katalogzeilen stehen da (${await seite.anzahl('.bau-material .mat-zeile')})`);
  b.gleich(await bau('bau.material.length'), 0, 'Gespeichert ist davon noch nichts');

  await materialFeld('Feldkabel FKb', 1450);
  await seite.warteAuf('window.fbp.store.projekt.strecken[0].bau.material.length === 1', 3000);
  b.gleich(await bau('bau.material[0].artikel'), 'fkb', 'Die Zeile trägt ihren Artikel');
  b.gleich(await bau('bau.material[0].menge'), 1450, 'Und die eingetragene Menge');
  b.pruefe(await bau('!!bau.material[0].abschnitt'),
    'Gebucht wird auf den aktiven Bauabschnitt');

  b.abschnitt('Das Soll steht neben dem Ist, aber nicht darin');
  const fuss = await seite.auswerten(`
    const f = [...document.querySelectorAll('.bau-material .mat-zeile')]
      .find(x => x.querySelector('.feld-titel').textContent === 'Feldkabel FKb');
    return f ? (f.querySelector('.mat-fuss')?.textContent || '') : null;`);
  b.pruefe(/Bedarf laut Planung/.test(fuss || ''),
    `Die Kabelzeile nennt den Bedarf aus der Planung (${fuss})`);
  const ohneSoll = await seite.auswerten(`
    const f = [...document.querySelectorAll('.bau-material .mat-zeile')]
      .find(x => x.querySelector('.feld-titel').textContent === 'Ankerpfahl');
    return f ? (f.querySelector('.mat-fuss')?.textContent || '') : null;`);
  b.gleich(ohneSoll, '', 'Wo die Planung nichts rechnet, steht auch kein Soll');

  b.abschnitt('Die Null ist etwas anderes als das leere Feld');
  await materialFeld('Ankerpfahl', 0);
  await seite.warteAuf('window.fbp.store.projekt.strecken[0].bau.material.length === 2', 3000);
  b.gleich(await bau("bau.material.find(z => z.artikel === 'ankerpfahl').menge"), 0,
    'Null wird festgehalten – „nachweislich nichts verbraucht“ ist eine Aussage');
  await materialFeld('Ankerpfahl', '');
  await seite.warteAuf('window.fbp.store.projekt.strecken[0].bau.material.length === 1', 3000);
  b.pruefe(true, 'Das leere Feld nimmt die Zeile wieder heraus');

  b.abschnitt('Eine ungültige Menge wird abgewiesen und nicht still verworfen');
  /* Vorher wurde jede Eingabe, die keine Zahl ergibt, zu `null` – und `null`
     nimmt die Zeile aus der Planung. Wer sich am Bauort um ein Minus vertat,
     sah seine eingetragene Menge verschwinden, ohne zu erfahren warum. */
  await materialFeld('Feldkabel FKb', -5);
  await seite.ruhe();
  b.gleich(await bau("bau.material.find(z => z.artikel === 'fkb').menge"), 1450,
    'Die eingetragene Menge bleibt stehen');
  b.pruefe(await seite.auswerten(`
    const f = [...document.querySelectorAll('.bau-material .mat-zeile')]
      .find(x => x.querySelector('.feld-titel').textContent === 'Feldkabel FKb');
    return !!f && !!f.querySelector('.feld-abgewiesen');`),
    'Das Feld zeigt sichtbar, dass die Eingabe nicht angenommen wurde');
  b.pruefe(/keine Menge unter|keine zahl/i.test(
    await seite.auswerten('document.getElementById("hinweisbox").textContent') || ''),
    'Und die Meldung sagt, warum');
  /* Zurück auf einen gültigen Wert: die Abweisung darf das Feld nicht sperren. */
  await materialFeld('Feldkabel FKb', 1450);
  await seite.ruhe();
  b.gleich(await bau("bau.material.find(z => z.artikel === 'fkb').menge"), 1450,
    'Nach der Abweisung nimmt das Feld wieder an');

  /* Eine halbe Eingabe – „1 45“, „12,“ – färbt beim Tippen nichts, weil sie
     der Weg zu einer Zahl ist. Wer das Feld so verließ, hatte aber still den
     letzten gültigen Anschlag gespeichert: aus „1 45“ wurde 1 m. */
  const halbeEingabe = async text => seite.auswerten(`
    const f = [...document.querySelectorAll('.bau-material .mat-zeile')]
      .find(x => x.querySelector('.feld-titel').textContent === 'Feldkabel FKb');
    const e = f.querySelector('input');
    const setzer = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    e.focus(); e.dispatchEvent(new Event('focus'));
    let bisher = '';
    for (const z of ${JSON.stringify(text)}) {
      bisher += z; setzer.call(e, bisher);
      e.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await new Promise(r => setTimeout(r, 200));
    e.blur(); e.dispatchEvent(new Event('blur'));
    await new Promise(r => setTimeout(r, 250));
    return { feld: e.value, pille: document.getElementById('hinweisbox').textContent };`);
  for (const text of ['1 45', '12,']) {
    const r = await halbeEingabe(text);
    b.gleich(await bau("bau.material.find(z => z.artikel === 'fkb').menge"), 1450,
      `„${text}“ und dann das Feld verlassen: die Menge von vorher bleibt`);
    b.pruefe(r.feld === '1450' && /keine vollständige Zahl/.test(r.pille),
      `Das Feld zeigt sie wieder, und die Meldung sagt warum (${r.feld} · ${r.pille.trim()})`);
  }

  b.abschnitt('Bruchteile eines Meters Kabel werden hinterfragt');
  /* „1,450“ ist die Schreibweise der Anwendung für 1.450 m – nur mit Komma.
     Gespeichert wurde still 1,45 m, und keine Warnung schlug an. */
  const kabelWarnung = () => seite.auswerten(`
    const f = [...document.querySelectorAll('.bau-material .mat-zeile')]
      .find(x => x.querySelector('.feld-titel').textContent === 'Feldkabel FKb');
    const w = f && f.querySelector('.mat-warnung');
    return { text: w && !w.hidden ? w.textContent : '',
             griff: !!(w && !w.hidden && w.querySelector('.mat-uebernehmen')) };`);
  await materialFeld('Feldkabel FKb', '1,450');
  await seite.warteAuf(
    "window.fbp.store.projekt.strecken[0].bau.material.find(z => z.artikel === 'fkb').menge === 1.45", 3000);
  const bruch = await kabelWarnung();
  b.pruefe(/1,45 m – gemeint 1\.450 m\?/.test(bruch.text),
    `Die Zeile fragt „1,45 m – gemeint 1.450 m?“ (${bruch.text || 'keine Warnung'})`);
  b.pruefe(bruch.griff, 'Und trägt den Griff zum Übernehmen');
  await seite.auswerten(`document.querySelector('.mat-warnung .mat-uebernehmen').click(); return true;`);
  await seite.warteAuf(
    "window.fbp.store.projekt.strecken[0].bau.material.find(z => z.artikel === 'fkb').menge === 1450", 3000);
  b.pruefe(true, 'Ein Tipp auf den Griff schreibt 1.450 m');
  /* Was danach steht, ist die Prüfung gegen den Bedarf wie bei jeder Menge –
     die Frage nach dem Bruchteil ist beantwortet und weg. */
  b.pruefe(!/gemeint|Bruchteil/.test((await kabelWarnung()).text),
    'Danach fragt die Zeile nicht mehr nach dem Bruchteil');
  /* „2,5“ ist kein Tausender, aber auch kein Kabelmaß – gewarnt wird, ein
     Vorschlag wäre geraten. */
  await materialFeld('Feldkabel FKb', '2,5');
  const halb = await kabelWarnung();
  b.pruefe(/Bruchteile/.test(halb.text) && !halb.griff,
    `„2,5“ wird hinterfragt, aber nichts vorgeschlagen (${halb.text || 'keine Warnung'})`);
  await materialFeld('Feldkabel FKb', 1450);
  await seite.warteAuf(
    "window.fbp.store.projekt.strecken[0].bau.material.find(z => z.artikel === 'fkb').menge === 1450", 3000);

  b.abschnitt('Eine freie Zeile für das, was der Katalog nicht kennt');
  await taste('.bau-material', '+ Zeile');
  b.gleich(await bau('bau.material.length'), 2, 'Die freie Zeile steht in der Planung');
  b.gleich(await bau("bau.material.filter(z => z.artikel === 'sonstiges').length"), 1,
    'Und trägt den Artikel „Sonstiges“');
  await seite.schreibe('.bau-material .mat-freizeile input', 'Kabelbrücke, geliehen');
  await seite.warteAuf(
    "window.fbp.store.projekt.strecken[0].bau.material" +
    ".some(z => z.bemerkung === 'Kabelbrücke, geliehen')", 3000);
  b.pruefe(true, 'Die Bezeichnung wird geschrieben');


  b.abschnitt('Ein gelöschter Bauabschnitt lässt keine doppelte Materialzeile zurück');
  /* Der Fall, der die Summe verfälscht: eine Menge steht ohne Bauabschnitt da,
     eine zweite desselben Artikels im Abschnitt. Wird der Abschnitt gelöscht,
     treffen beide auf „ohne Abschnitt“. Ungezogen zeigte der Bogen die erste
     und rechnete mit beiden – der Trupp sähe eine andere Zahl, als er meldet. */
  const doppelt = await seite.auswerten(`
    const st = await import('./js/state.js');
    const bd = await import('./js/baudoku.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    const merk = JSON.stringify(s.bau);
    let vorher, nachher, angezeigt;
    window.fbp.store.aendern(() => {
      const bau = bd.bauSichern(s);
      bau.material = [];
      const a = bd.bauabschnittAnlegen(s);
      bd.materialSetzen(s, 'ffkb', null, 400);
      bd.materialSetzen(s, 'ffkb', a.id, 350);
      vorher = bd.materialSumme(s).get('ffkb');
      bd.bauabschnittLoeschen(s, a.id);
      nachher = bd.materialSumme(s).get('ffkb');
      angezeigt = bd.materialzeile(s, 'ffkb', null).menge;
    }, 'bau');
    const zeilen = s.bau.material.filter(z => z.artikel === 'ffkb').length;
    window.fbp.store.aendern(() => { s.bau = JSON.parse(merk); }, 'bau');
    return { vorher, nachher, angezeigt, zeilen };`);
  b.gleich(doppelt.vorher, 750, 'Vor dem Löschen zählt die Summe beide Zeilen');
  b.gleich(doppelt.zeilen, 1, 'Danach steht nur noch eine Zeile da');
  b.gleich(doppelt.nachher, 750, 'Die Summe bleibt dieselbe – nichts geht verloren');
  b.gleich(doppelt.angezeigt, 750, 'Und der Bogen zeigt, womit gerechnet wird');

  b.abschnitt('Das Soll steht in der Einheit des Feldes');
  /* Ein Feld, das Meter nimmt, und „542,37 km“ darunter: wer das liest, tippt
     542. Deshalb steht das Soll in derselben Einheit wie die Zeile. */
  const sollText = await seite.auswerten(`
    const f = [...document.querySelectorAll('.bau-material .mat-zeile')]
      .find(x => x.querySelector('.feld-titel').textContent === 'Feldkabel FKb');
    return f ? (f.querySelector('.mat-fuss')?.textContent || '') : null;`);
  b.pruefe(/ m\b/.test(sollText || ''),
    `Der Bedarf steht in Metern (${sollText})`);
  b.pruefe(!/km/.test(sollText || ''), 'Und nicht in Kilometern');
  const einheitDrin = await seite.auswerten(`
    const f = [...document.querySelectorAll('.bau-material .mat-zeile')]
      .find(x => x.querySelector('.feld-titel').textContent === 'Feldkabel FKb');
    const e = f.querySelector('.feld-einheit');
    const i = f.querySelector('input');
    return e.getBoundingClientRect().bottom <= i.getBoundingClientRect().bottom + 1;`);
  b.pruefe(einheitDrin === true,
    'Die Einheit steht im Eingabefeld und nicht darunter neben der Fußnote');
  // ------------------------------------------------------------ Baumeldungen

  b.abschnitt('Baumeldungen als Zeitschiene');
  b.gleich(await bau('bau.meldungen.length'), 0, 'Noch keine Meldung');
  await taste('.bau-meldungen', 'Meldung mitschreiben');
  /* Seit der vierten Runde legt der Griff eine Zeile zum Schreiben auf und
     noch keine Meldung: eine Unterbrechung ließ sonst eine leere zurück, die
     beim Planer als Baumeldung ohne Inhalt ankam. */
  b.gleich(await bau('bau.meldungen.length'), 0,
    'Der Griff schlägt eine Zeile auf, legt aber noch keine leere Meldung an');
  b.gleich(await seite.anzahl('.bau-meldungen .bm-entwurf'), 1, 'Die Zeile zum Schreiben steht da');
  const tippZeit = Date.now();
  /* Ein Neuaufbau der Liste – ein Punkt kommt an, der Stand wechselt – nimmt
     die Zeile nicht mit. */
  await seite.auswerten('window.fbp.store.aendern(() => {}, "bau"); return true;');
  b.gleich(await seite.anzahl('.bau-meldungen .bm-entwurf'), 1,
    'Sie übersteht einen Neuaufbau der Liste');
  await seite.schreibe('.bm-entwurf .feld input', 'E');
  b.gleich(await bau('bau.meldungen.length'), 1, 'Mit dem ersten Zeichen wird sie eine Meldung');
  /* Wird der Text wieder ganz gelöscht, bleibt keine leere Meldung stehen:
     „Baumeldung ohne Text gibt es nicht“ gilt auch rückwärts. Je nachdem, ob
     das erste Zeichen den Stand gewechselt hat, steht die Zeile noch als
     Entwurf oder schon als Meldung da – beide Wege enden gleich. */
  const meldungFeld = () => seite.auswerten(`return document.querySelector('.bm-entwurf .feld input')
    ? '.bm-entwurf .feld input' : '.bm-zeile .feld input'`);
  await seite.schreibe(await meldungFeld(), '');
  b.gleich(await bau('bau.meldungen.length'), 0, 'Wieder geleert, ist es keine Meldung mehr');
  if (!(await seite.anzahl('.bau-meldungen .bm-entwurf'))) {
    await taste('.bau-meldungen', 'Meldung mitschreiben');
  }
  b.gleich(await seite.anzahl('.bau-meldungen .bm-entwurf'), 1, 'Die Zeile zum Schreiben steht wieder da');
  await seite.schreibe('.bm-entwurf .feld input', 'E');
  b.gleich(await bau('bau.meldungen.length'), 1, 'Das nächste Zeichen legt sie wieder an');
  b.pruefe(await bau('!!bau.meldungen[0].zeit') &&
    Math.abs(await bau('Date.parse(bau.meldungen[0].zeit)') - tippZeit) < 60000,
    'Die Uhrzeit ist die des Tipps – nachträglich geschätzt wäre sie keine Bauzeit');
  b.pruefe(await bau('!!bau.meldungen[0].abschnitt'),
    'Die Meldung hängt am aktiven Bauabschnitt');
  await seite.schreibe('.bm-zeile .feld input', 'Erste Länge verbaut, Trasse frei');
  await seite.warteAuf(
    "window.fbp.store.projekt.strecken[0].bau.meldungen[0].text.startsWith('Erste Länge')", 3000);
  b.pruefe(true, 'Der Text wird nachgetragen');
  b.gleich(await bau('bau.meldungen.length'), 1, 'Und es bleibt bei einer Meldung');

  /* Material und Meldungstext schreiben über Formularfelder, die die Liste
     nicht neu aufbauen. Im Audit stand deshalb „Noch offen: Material“ unter
     einem ausgefüllten Bogen, bis jemand neu lud. */
  b.abschnitt('Der Rückmeldeblock folgt dem Bogen, ohne dass jemand neu lädt');
  const rueckwegText = () => seite.auswerten(
    `return (document.querySelector('#bau-liste .bau-rueckweg')?.textContent || '').replace(/\\s+/g, ' ')`);
  const merkMaterial = await bau('JSON.stringify(bau.material)');
  await seite.auswerten(`window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau.material = []; }, 'bau'); return true;`);
  await seite.ruhe();
  b.pruefe(/Noch offen:[^.]*Material/.test(await rueckwegText()),
    'Ohne Material nennt der Block es als offen');
  /* Der Block nennt den Code nicht mehr (Paket Z, Z9): er ändert sich mit jeder
     Aufnahme und gilt erst beim Absenden. Gerechnet wird er hier wie im
     Dialog. */
  const codeJetzt0 = () => seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const p = window.fbp.store.projekt;
    return t.meldungsCodeVon(p.strecken.filter(bd.bauBegonnen), bd.eigeneAbschnitte);`);
  const codeVorher = await codeJetzt0();
  await materialFeld('Feldkabel FKb', 1450);
  await seite.warteAuf(`!/Noch offen:[^.]*Material/.test(
    document.querySelector('#bau-liste .bau-rueckweg').textContent)`, 3000);
  b.pruefe(true, 'Eingetragen verschwindet es dort sofort');
  const codeNachher = await codeJetzt0();
  b.pruefe(/^[2-9A-HJ-NP-Z]{4}$/.test(codeNachher || ''),
    `Der Kurzcode besteht aus vier gut sprechbaren Zeichen (${codeNachher})`);
  /* „Meldung WQ64“ stand im Audit neben drei anderen Dingen namens „Meldung“.
     Vor dem Absenden steht im Block kein Code, nur wann er entsteht – ein
     Code, der sich mit jeder Aufnahme ändert, wurde dem Planer vorab genannt
     (Paket Z, Z9). */
  b.pruefe(/Rückgabe-Code wird beim Absenden festgelegt/.test(await rueckwegText()) &&
    !(await seite.auswerten(`return !!document.querySelector('#bau-liste .bau-rueckweg .bau-code .meldungscode')`)),
    'Vor dem Absenden nennt der Block keinen Code, sondern wann er entsteht');
  b.pruefe(codeVorher && codeNachher !== codeVorher, 'Der Kurzcode ändert sich mit der Eintragung');
  /* Beim Planer wird er aus der Meldung nachgerechnet, nicht mitgeschickt –
     er muss nach dem Weg durch JSON derselbe sein. */
  b.gleich(await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const p = window.fbp.store.projekt;
    const angekommen = JSON.parse(JSON.stringify(t.alsBaumeldung(p, p.strecken, 'Trupp')));
    return t.meldungsCodeAus(angekommen);`), codeNachher,
    'Der Planer rechnet aus der angekommenen Meldung denselben Code');
  await seite.auswerten(`window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau.material = JSON.parse(${JSON.stringify(merkMaterial)}); },
    'bau'); return true;`);
  await seite.ruhe();

  /* Der Link-Dialog: der Weg hinaus ist der Hauptknopf, nicht „Schließen“.
     Und der Vermerk über das Kopieren ist kein Schritt, den „↶“ zurücknimmt –
     im Audit machte ein Tipp, der dem letzten Punkt galt, aus „Link erzeugt“
     wieder „noch nicht gemeldet“. */
  b.abschnitt('Der Link-Dialog schickt hinaus, und „↶“ nimmt den Versand nicht zurück');
  await seite.auswerten(`navigator.clipboard.writeText = () => Promise.resolve(); return true;`);
  const codeJetzt = await codeJetzt0();
  await taste('#bau-liste .bau-rueckweg', 'Als Link');
  await seite.warteAuf(`!document.querySelector('.meldung-link textarea').value.startsWith('wird')`, 5000);
  b.pruefe(await seite.auswerten(`const c = document.querySelector('.meldung-link .meldungscode');
    return !!c && getComputedStyle(c).borderTopStyle !== 'none'`),
    'Der Code steht im Dialog als umrandete Marke da, anders als die Plan-Nr.');
  const linkFuss = await seite.auswerten(`return [...document.querySelectorAll('#dialog-fuss .knopf')]
    .map(k => (k.classList.contains('primaer') ? '*' : '') + k.textContent).join('|')`);
  b.pruefe(!/\*Schließen/.test(linkFuss) && /\*(Kopieren|Teilen)/.test(linkFuss),
    `Hauptknopf ist Kopieren oder Teilen, nicht Schließen (${linkFuss})`);
  b.pruefe(!!codeJetzt && (await seite.text('.meldung-link') || '').includes(codeJetzt),
    'Der Dialog nennt denselben Kurzcode wie der Block');
  const undoVorher = await seite.auswerten('return window.fbp.store.undoStapel.length');
  await taste('#dialog-fuss', 'Kopieren');
  await seite.warteAuf('!!window.fbp.store.projekt.strecken[0].bau.abgesetzt', 3000);
  const pille = await seite.text('#hinweisbox');
  b.pruefe(/^Link kopiert – jetzt verschicken/.test(pille || '') && !/abgesetzt/.test(pille || ''),
    `Die Pille sagt, was jetzt zu tun ist, und nicht „abgesetzt“ (${pille})`);
  b.gleich(await seite.auswerten('return window.fbp.store.undoStapel.length'), undoVorher,
    'Der Vermerk legt keinen Rückgängig-Schritt an');
  await taste('#dialog-fuss', 'Schließen');

  /* Achte Runde: die Warnung „Kein Trupp genannt“ hat einen Weg zum Feld. */
  const truppMerk = await seite.auswerten(`const bd = await import('./js/baudoku.js');
    const v = bd.truppAmGeraet(); bd.truppAmGeraetSetzen({ trupp: '', fuehrer: '' });
    const s = window.fbp.store.projekt.strecken[0];
    window.__abschMerk = JSON.stringify(s.bau.abschnitte);
    window.fbp.store.aendern(() => { for (const a of s.bau.abschnitte) { a.trupp = ''; a.fuehrer = ''; } },
      'bau', { undo: false });
    return JSON.stringify(v);`);
  await seite.auswerten(`(await import('./js/ui.js')).zeichneBauListe(); return true;`);
  await taste('#bau-liste .bau-rueckweg', 'Als Link');
  await seite.warteAuf(`!document.querySelector('.meldung-link textarea').value.startsWith('wird')`, 5000);
  b.pruefe(await seite.auswerten(`return /Kein Trupp genannt/.test(document.querySelector('.meldung-link').textContent) &&
    [...document.querySelectorAll('.meldung-link button')].some(k => /Trupp eintragen/.test(k.textContent))`),
    'Ohne Trupp bietet der Linkdialog „Trupp eintragen“ an');
  await taste('.meldung-link', 'Trupp eintragen');
  await seite.warteAuf(`document.getElementById('dialog-titel').textContent === 'Trupp eintragen'`, 3000);
  await seite.auswerten(`document.querySelector('#te-trupp').value = '4. FmTr'; return true;`);
  await taste('#dialog-fuss', 'Eintragen');
  await seite.warteAuf(`document.getElementById('dialog-titel').textContent === 'Baumeldung als Link'`, 3000);
  await seite.warteAuf(`!document.querySelector('.meldung-link textarea').value.startsWith('wird')`, 5000);
  b.pruefe(await seite.auswerten(`return !/Kein Trupp genannt/.test(document.querySelector('.meldung-link').textContent)`),
    'Nach dem Eintragen entsteht der Link neu, ohne die Warnung');
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`(await import('./js/baudoku.js')).truppAmGeraetSetzen(${truppMerk});
    window.fbp.store.aendern(() => { window.fbp.store.projekt.strecken[0].bau.abschnitte =
      JSON.parse(window.__abschMerk); }, 'bau', { undo: false }); return true;`);

  /* Der Vermerk hielt den Code nicht fest: nach der nächsten Eintragung stand
     nur noch der neue da, und nannte der Planer über Funk den verschickten,
     war am Gerät nichts zu finden. */
  b.abschnitt('Der verschickte Rückgabe-Code bleibt lesbar');
  b.gleich(await bau('bau.abgesetzt.code'), codeJetzt, 'Der Vermerk hält den verschickten Code fest');
  await seite.auswerten(`window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau.abweichung = 'Probe für den Code'; }, 'bau'); return true;`);
  await seite.ruhe();
  const nachVersand = await rueckwegText();
  const codeNeu = await codeJetzt0();
  b.pruefe(codeNeu !== codeJetzt && nachVersand.includes(`Zuletzt verschickt: ${codeJetzt}`) &&
    nachVersand.includes(`jetzt: ${codeNeu}`),
    `Nach einer Eintragung stehen beide da: verschickt ${codeJetzt}, jetzt ${codeNeu}`);
  b.pruefe(await seite.auswerten(`
    const st = await import('./js/state.js');
    return st.migrieren(JSON.parse(JSON.stringify(window.fbp.store.projekt))).strecken[0].bau.abgesetzt.code;`)
    === codeJetzt, 'Der Code übersteht Speichern und Laden – ohne neues Schema');
  await seite.auswerten('window.fbp.store.undo(); return true;');
  await seite.ruhe();

  /* Schlug das Kopieren fehl, gab der Trupp den Link von Hand weiter – und der
     Block sagte weiter „noch nicht gemeldet“. */
  b.abschnitt('Kopieren misslungen: der Versand lässt sich trotzdem vermerken');
  await seite.auswerten(`window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau.abgesetzt = null; }, 'bau', { undo: false });
    navigator.clipboard.writeText = () => Promise.reject(new Error('verweigert')); return true;`);
  await seite.ruhe();
  await taste('#bau-liste .bau-rueckweg', 'Als Link');
  await seite.warteAuf(`!document.querySelector('.meldung-link textarea').value.startsWith('wird')`, 5000);
  /* Gemessen wird, was am Schirm steht, nicht das Attribut: `hidden` schlug
     gegen `.tastenreihe { display: flex }`, die Zeile stand sichtbar da, und
     ein Fehltipp vermerkte „Verschickt“ ohne Versand. */
  b.pruefe(await seite.auswerten(`return [...document.querySelectorAll('.meldung-link button')]
    .every(k => k.getClientRects().length === 0 || !/von Hand/.test(k.textContent))`),
    'Vor dem Fehlschlag steht kein Griff „von Hand“ da – auch nicht am Schirm');
  /* Der offene Dialog erfährt den Netzwechsel: der Hinweis „Kein Netz“ wurde
     nur beim Öffnen gelesen und blieb stehen, wenn das Netz kam. */
  const keinNetzZeile = `[...document.querySelectorAll('.meldung-link .bau-warnung')]
    .some(w => /Kein Netz/.test(w.textContent) && w.getClientRects().length > 0)`;
  b.pruefe(!(await seite.auswerten(`return ${keinNetzZeile}`)), 'Mit Netz steht kein „Kein Netz“ im Dialog');
  await seite.ohneNetz();
  await seite.warteAuf(keinNetzZeile, 3000);
  b.pruefe(true, 'Fällt das Netz weg, während der Dialog offen ist, steht der Hinweis da');
  await seite.mitNetz();
  await seite.warteAuf(`!(${keinNetzZeile})`, 3000);
  b.pruefe(true, 'Kommt es zurück, geht der Hinweis wieder');
  await taste('#dialog-fuss', 'Kopieren');
  await seite.warteAuf(`[...document.querySelectorAll('.meldung-link button')]
    .some(k => /von Hand/.test(k.textContent) && k.getClientRects().length > 0)`, 3000);
  b.pruefe(true, 'Nach dem Fehlschlag bietet der Dialog „Ich habe den Link von Hand weitergegeben“ an');
  await taste('.meldung-link', 'von Hand weitergegeben');
  b.pruefe(await bau('!!bau.abgesetzt && bau.abgesetzt.weg === "link"'), 'Und vermerkt den Versand');
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`navigator.clipboard.writeText = () => Promise.resolve(); return true;`);
  await seite.auswerten(`window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau.abweichung = 'Probe'; }, 'bau'); return true;`);
  await seite.auswerten('window.fbp.store.undo(); return true;');
  await seite.ruhe();
  b.pruefe(await bau('!!bau.abgesetzt'),
    '„↶“ nimmt die Eintragung danach zurück, den Versandvermerk aber nicht');
  b.pruefe(await seite.auswerten(`const e = document.querySelector('#bau-liste .bau-abgesetzt');
    return !!e && getComputedStyle(e).color !== 'rgb(27, 122, 61)'`),
    'Der Satz „weiß dieses Gerät nicht“ steht nicht in Erfolgsgrün');
  /* Die Fälle zum Rückweg weiter unten beginnen ohne Vermerk. */
  await seite.auswerten(`window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau.abgesetzt = null; }, 'bau'); return true;`);

  b.abschnitt('Nachgetragen wird auch eine Woche später');
  /* Die Tagwahl bot nur die letzten vier Tage. Ein Baunachweis, der eine Woche
     im Fahrzeug lag, ließ sich damit nicht richtig datieren – „anderer Tag …“
     öffnet ein Datumsfeld, und der Tag landet am Eintrag. */
  const vorZehn = await seite.auswerten(`
    const d = new Date(); d.setDate(d.getDate() - 10);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');`);
  const tagwahl = await seite.auswerten(`
    const box = document.querySelector('#bau-liste .bau-punkte .zeit-wahl:not(.knapp)');
    if (!box) return JSON.stringify({ fehlt: true });
    const tag = box.querySelector('select.zw-tag');
    const datum = box.querySelector('input.zw-datum');
    const vorher = { verborgen: datum ? datum.hidden : null,
                     wahl: [...tag.options].some(o => o.textContent === 'anderer Tag …') };
    tag.value = 'anderer';
    tag.dispatchEvent(new Event('change', { bubbles: true }));
    const st = getComputedStyle(datum);
    const offen = { sichtbar: !datum.hidden && st.display !== 'none',
                    /* Die Zeile kann eingeklappt sein (Befund eines bestätigten
                       Punktes) – dann misst der Kasten 0, die Regel aber nicht. */
                    schrift: parseFloat(st.fontSize),
                    hoehe: Math.max(datum.getBoundingClientRect().height, parseFloat(st.minHeight) || 0),
                    max: datum.max };
    datum.value = ${JSON.stringify(vorZehn)};
    datum.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(f => setTimeout(f, 300));
    return JSON.stringify({ ...vorher, ...offen });`).then(x => JSON.parse(x));
  b.pruefe(!tagwahl.fehlt, 'Im Bau-Reiter steht eine Tagwahl');
  b.pruefe(tagwahl.wahl && tagwahl.verborgen === true,
    '„anderer Tag …“ steht in der Liste, das Datumsfeld erst auf Wahl');
  b.pruefe(tagwahl.sichtbar, 'Gewählt, erscheint das Datumsfeld');
  b.pruefe(tagwahl.schrift >= 16 && tagwahl.hoehe >= 44,
    `Es hält 16 px Schrift und 44 px Höhe (${tagwahl.schrift} px, ${Math.round(tagwahl.hoehe)} px)`);
  b.pruefe(!!tagwahl.max, 'Ein Tag in der Zukunft ist nicht wählbar');
  b.pruefe(await bau(`bau.punkte.some(p => {
      const d = new Date(p.zeit);
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
        String(d.getDate()).padStart(2, '0') === ${JSON.stringify(vorZehn)};
    })`), 'Der Eintrag trägt danach den Tag vor zehn Tagen');
  // Zurück auf den Stand davor: die Prüfungen danach rechnen mit Zeiten von heute.
  await seite.auswerten('window.fbp.store.undo(); return true;');
  await seite.ruhe();

  /* Drei Wege, auf denen „anderer Tag …“ still nichts schrieb: eine Uhrzeit,
     bevor ein Tag gewählt ist; ein Tag in der Zukunft, der auf heute
     zurücksprang; und derselbe Tag wie vorbelegt, der kein `change` auslöste. */
  b.abschnitt('„anderer Tag …“ verwirft nichts still');
  const andererTag = await seite.auswerten(`
    const box = document.querySelector('#bau-liste .bau-punkte .zeit-wahl:not(.knapp)');
    const tag = box.querySelector('select.zw-tag');
    const zeit = box.querySelector('input.bm-zeit');
    const datum = box.querySelector('input.zw-datum');
    tag.value = 'anderer';
    tag.dispatchEvent(new Event('change', { bubbles: true }));
    const leer = datum.value === '';
    const morgen = new Date(); morgen.setDate(morgen.getDate() + 2);
    datum.value = morgen.getFullYear() + '-' + String(morgen.getMonth() + 1).padStart(2, '0') + '-' +
      String(morgen.getDate()).padStart(2, '0');
    datum.dispatchEvent(new Event('change', { bubbles: true }));
    const zukunft = document.getElementById('hinweisbox').textContent;
    const offen = !datum.hidden && tag.value === 'anderer';
    zeit.value = '03:17';
    zeit.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 300));
    return { leer, zukunft, offen, pille: document.getElementById('hinweisbox').textContent };`);
  b.pruefe(andererTag.leer, 'Das Datumsfeld beginnt leer – auch der bisherige Tag ist eine Wahl');
  b.pruefe(/in der Zukunft/.test(andererTag.zukunft) && andererTag.offen,
    `Ein Tag in der Zukunft wird benannt, und das Feld bleibt offen (${andererTag.zukunft.trim()})`);
  b.pruefe(await bau(`bau.punkte.some(p => p.zeit && new Date(p.zeit).getHours() === 3 &&
      new Date(p.zeit).getMinutes() === 17)`) && /erst das Datum wählen/.test(andererTag.pille),
    `Eine Uhrzeit ohne gewählten Tag gilt auf dem bisherigen, und die Meldung sagt das (${andererTag.pille.trim()})`);
  await seite.auswerten('window.fbp.store.undo(); return true;');
  await seite.ruhe();

  /* Der Bogen verspricht, dass sich Uhrzeit und Datum so nachtragen lassen,
     wie sie dort stehen. Vorher stempelte „✓ wie geplant“ die Uhrzeit des
     Abtippens, und der Tag war an jedem Punkt einzeln zu wählen. */
  b.abschnitt('Vom Baunachweis nachtragen: ein Tag für die ganze Abschrift');
  const nachtragMerk = await bau('JSON.stringify(bau)');
  await seite.auswerten(`window.fbp.store.aendern(() => {
    const b = window.fbp.store.projekt.strecken[0].bau;
    b.punkte = []; b.meldungen = []; b.pruefung = null; }, 'bau'); return true;`);
  await seite.ruhe();
  const vorDrei = await seite.auswerten(`
    const d = new Date(); d.setDate(d.getDate() - 3);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');`);
  const tagVon = iso => seite.auswerten(`const d = new Date(${JSON.stringify(iso)});
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' +
      String(d.getMinutes()).padStart(2, '0');`);
  b.gleich(await seite.anzahl('#bau-liste .bau-nachtrag'), 0, 'Ohne Wahl läuft kein Nachtrag');
  b.pruefe(!(await seite.auswerten(`[...document.querySelectorAll('#bau-liste .bau-punkte button')]
    .some(k => /Koordinate/.test(k.textContent))`)),
    'Der Koordinatengriff steht nur im Nachtrag – am Bauort ist „◉ hier“ der genauere Weg');
  await taste('#bau-liste .bau-punkte', 'Vom Baunachweis nachtragen');
  b.gleich(await seite.anzahl('#bau-liste .bau-nachtrag'), 1, 'Der Nachtrag steht oben im Reiter');
  /* Nachts stand das Fenster mit #0b2e7a auf #1b2a47 (rund 1,2:1) kaum von der
     Seitenleiste ab. Gemessen: der Rand gegen den Grund der Leiste, und eine
     gefüllte Kopfzeile, die ihn benennt. */
  const nachtNachtrag = await seite.auswerten(`
    const lum = c => {
      const [r, g, b] = c.match(/\\d+(\\.\\d+)?/g).slice(0, 3).map(Number).map(v => {
        v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const verh = (a, c) => { const x = lum(a), y = lum(c);
      return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    document.body.classList.add('nacht');
    const n = document.querySelector('#bau-liste .bau-nachtrag');
    const kopf = n.querySelector('.gruppen-titel');
    const cn = getComputedStyle(n), ck = getComputedStyle(kopf);
    const leiste = getComputedStyle(document.querySelector('#bau-liste')).backgroundColor;
    const grund = getComputedStyle(document.body).getPropertyValue('--flaeche').trim() || 'rgb(21, 28, 37)';
    const aus = { rand: verh(cn.borderTopColor, 'rgb(21, 28, 37)'), kopfFuell: ck.backgroundColor,
      kopfSchrift: verh(ck.color, ck.backgroundColor), kopf: kopf.textContent.trim(),
      kopfGegenFenster: verh(ck.backgroundColor, cn.backgroundColor) };
    document.body.classList.remove('nacht');
    return JSON.stringify(aus);`).then(JSON.parse);
  b.pruefe(nachtNachtrag.rand >= 3,
    `Nachts hebt sich der Rand des Nachtrag-Fensters ab (${nachtNachtrag.rand.toFixed(2)}:1)`);
  b.pruefe(nachtNachtrag.kopfSchrift >= 4.5 && nachtNachtrag.kopfGegenFenster >= 2,
    `Die Kopfzeile „${nachtNachtrag.kopf}“ ist gefüllt und lesbar (${nachtNachtrag.kopfSchrift.toFixed(2)}:1, ` +
    `${nachtNachtrag.kopfGegenFenster.toFixed(2)}:1 gegen das Fenster)`);
  const tagSetzen = async wert => {
    await seite.auswerten(`const e = document.querySelector('#bau-liste .bau-nachtrag .bn-tag input');
      e.value = ${JSON.stringify(wert)}; e.dispatchEvent(new Event('input', { bubbles: true }));
      return true;`);
    await seite.ruhe();
  };
  await tagSetzen('2099-01-01');
  b.pruefe(/in der Zukunft/.test(await seite.text('#hinweisbox') || ''),
    'Ein Baudatum in der Zukunft wird abgewiesen und benannt');
  await tagSetzen(vorDrei);
  b.gleich(await seite.auswerten(`(await import('./js/baudoku.js')).nachtragTag()`), vorDrei,
    'Der Tag vom Blatt gilt für den ganzen Nachtrag');
  await seite.auswerten(`[...document.querySelector('#bau-liste .bp-zeile:not(.bestaetigt)')
    .querySelectorAll('button')].find(k => k.textContent.includes('wie geplant')).click(); return true;`);
  await seite.ruhe();
  b.gleich(await bau('bau.punkte[0].zeit'), '',
    '„✓ wie geplant“ stempelt keine Uhrzeit – die des Abtippens wäre keine Bauzeit');
  b.pruefe(await bau('!!bau.punkte[0].nachgetragen'), 'Der Punkt trägt den Zeitpunkt der Abschrift');
  b.pruefe(/Uhrzeit nicht eingetragen – kann leer bleiben/.test(
    await seite.text('#bau-liste .bp-zeile.bestaetigt') || ''),
    'Die Zeile sagt, dass die Uhrzeit vom Blatt noch fehlt – und dass das so bleiben darf');
  await seite.auswerten(`const e = document.querySelector('#bau-liste .bp-zeile.bestaetigt > .zeit-wahl input.bm-zeit');
    e.value = '14:20'; e.dispatchEvent(new Event('change', { bubbles: true })); return true;`);
  await seite.ruhe();
  b.gleich(await tagVon(await bau('bau.punkte[0].zeit')), `${vorDrei} 14:20`,
    'Die Uhrzeit in der Zeile gilt auf dem Tag vom Blatt');

  await taste('#bau-liste .bau-meldungen', 'Meldung mitschreiben');
  b.pruefe(await seite.anzahl('#bau-liste .bm-entwurf select.zw-tag') === 1,
    'Die Meldung bietet im Nachtrag den Tag zur Wahl, samt „anderer Tag …“');
  await seite.schreibe('.bm-entwurf .feld input', 'Zweite Länge verbaut');
  await seite.warteAuf('window.fbp.store.projekt.strecken[0].bau.meldungen.length === 1', 3000);
  b.gleich(await bau('bau.meldungen[0].zeit'), '', 'Sie entsteht ohne Uhrzeit des Tipps');
  await seite.auswerten(`const e = document.querySelector('#bau-liste .bm-zeile .zeit-wahl input.bm-zeit');
    e.value = '15:05'; e.dispatchEvent(new Event('change', { bubbles: true })); return true;`);
  await seite.ruhe();
  b.gleich(await tagVon(await bau('bau.meldungen[0].zeit')), `${vorDrei} 15:05`,
    'Und bekommt die Uhrzeit vom Blatt auf dessen Tag');

  await taste('.bau-uebergabe', '+ Stamm');
  b.gleich(await bau('bau.pruefung.staemme[0].zeit'), '', 'Die Prüfzeile ebenso');
  await seite.auswerten(`const e = document.querySelector('#bau-liste .pz-zeile .zeit-wahl input.bm-zeit');
    e.value = '16:40'; e.dispatchEvent(new Event('change', { bubbles: true })); return true;`);
  await seite.ruhe();
  b.gleich(await tagVon(await bau('bau.pruefung.staemme[0].zeit')), `${vorDrei} 16:40`,
    'Die Prüfzeile hat ein Zeitfeld und nimmt den Tag vom Blatt');

  b.abschnitt('Ein abweichender Punkt kommt als Koordinate vom Blatt');
  /* Der Bogen verwies auf ein Feld „Koordinate“, das es im Baumodus nicht
     gab. Geschrieben wird der Ist-Punkt mit Herkunft „Papier“; der geplante
     Punkt bleibt, wo er ist. */
  const kooDialog = async (zeile, mgrs, haken = false) => {
    await seite.auswerten(`
      const z = document.querySelectorAll('#bau-liste .bp-zeile')[${zeile}];
      [...z.querySelectorAll('button')].find(k => k.textContent.includes('Koordinate')).click(); return true;`);
    await seite.ruhe();
    return seite.auswerten(`
      const e = document.getElementById('ik-eingabe');
      e.value = ${JSON.stringify(mgrs)};
      if (${haken}) { const h = document.getElementById('ik-fern'); if (h) h.checked = true; }
      [...document.querySelectorAll('#dialog-fuss button')].find(k => k.textContent === 'Übernehmen').click();
      await new Promise(r => setTimeout(r, 200));
      return { offen: !document.getElementById('dialog').hidden,
               status: document.getElementById('ik-status')?.textContent || '' };`);
  };
  const soll2 = await bau('JSON.stringify([s.punkte[1].lat, s.punkte[1].lng])');
  const neben = await seite.auswerten(`const g = await import('./js/geo.js');
    const p = window.fbp.store.projekt.strecken[0].punkte[1];
    return { nah: g.toMGRS(p.lat + 0.0004, p.lng, 5), fern: g.toMGRS(p.lat + 0.05, p.lng, 5) };`);
  const fern = await kooDialog(1, neben.fern);
  b.pruefe(fern.offen && /Zahlendreher/.test(fern.status),
    `5 km neben dem Plan fragt der Dialog nach einem Zahlendreher (${fern.status.trim()})`);
  await seite.auswerten(`[...document.querySelectorAll('#dialog-fuss button')]
    .find(k => k.textContent === 'Abbrechen').click(); return true;`);
  await seite.ruhe();
  const nah = await kooDialog(1, neben.nah);
  b.pruefe(!nah.offen, 'Eine Koordinate 45 m daneben wird übernommen');
  b.gleich(await bau(`bau.punkte.find(p => p.sollPunkt === s.punkte[1].id)?.quelle`), 'papier',
    'Der Punkt trägt die Herkunft „Papier“');
  b.gleich(await bau('JSON.stringify([s.punkte[1].lat, s.punkte[1].lng])'), soll2,
    'Der geplante Punkt bleibt unangetastet');
  b.pruefe(await bau(`bau.punkte.find(p => p.sollPunkt === s.punkte[1].id).nachgetragen !== ''`),
    'Und den Zeitpunkt der Abschrift');
  await seite.auswerten(`[...document.querySelectorAll('#bau-liste .bau-punkte button')]
    .find(k => k.textContent.includes('Punkt nach Koordinate')).click(); return true;`);
  await seite.ruhe();
  await seite.auswerten(`document.getElementById('ik-eingabe').value = ${JSON.stringify(neben.nah)};
    [...document.querySelectorAll('#dialog-fuss button')].find(k => k.textContent === 'Übernehmen').click();
    return true;`);
  await seite.ruhe();
  b.pruefe(await bau(`bau.punkte.some(p => !p.sollPunkt && p.quelle === 'papier')`),
    'Ein zusätzlicher Punkt lässt sich ebenso nach Koordinate aufnehmen');

  /* Paket Z, Z4: auch ein zusätzlicher Punkt wird gegen die Trasse geprüft,
     Länge und Breite vertauscht wird erkannt, und der Haken gilt nur für den
     Wert, bei dem er gesetzt wurde. */
  b.abschnitt('Die Koordinate eines zusätzlichen Punktes wird auf Zahlendreher geprüft');
  const vorZusatz = await bau('bau.punkte.length');
  const oeffneKoo = async () => {
    await seite.auswerten(`[...document.querySelectorAll('#bau-liste .bau-punkte button')]
      .find(k => k.textContent.includes('Punkt nach Koordinate')).click(); return true;`);
    await seite.ruhe();
  };
  const kooEingeben = wert => seite.auswerten(`
    const e = document.getElementById('ik-eingabe');
    e.value = ${JSON.stringify(wert)}; e.dispatchEvent(new Event('input', { bubbles: true }));
    return true;`);
  const kooUebernehmen = () => seite.auswerten(`
    [...document.querySelectorAll('#dialog-fuss button')].find(k => k.textContent === 'Übernehmen').click();
    await new Promise(r => setTimeout(r, 200));
    return { offen: !document.getElementById('dialog').hidden,
             status: document.getElementById('ik-status')?.textContent || '',
             fern: !document.querySelector('.ik-fern')?.hidden };`);
  const trasse2 = await seite.auswerten(`const p = window.fbp.store.projekt.strecken[0].punkte[1];
    return { lat: p.lat, lng: p.lng };`);
  await oeffneKoo();
  await kooEingeben(`${trasse2.lng}, ${trasse2.lat}`);
  const vertauscht = await kooUebernehmen();
  b.pruefe(vertauscht.offen && /Zahlendreher/.test(vertauscht.status) && /vertauscht/.test(vertauscht.status),
    `Länge und Breite vertauscht: der Dialog fragt, statt 6.000 km neben der Trasse aufzunehmen (${vertauscht.status.trim()})`);
  b.gleich(await bau('bau.punkte.length'), vorZusatz, 'Aufgenommen ist nichts');
  await taste('#dialog-inhalt', 'tauschen');
  b.gleich(await seite.auswerten(`return document.getElementById('ik-eingabe').value`),
    `${trasse2.lat.toFixed(5)}, ${trasse2.lng.toFixed(5)}`, '„tauschen“ stellt Breite und Länge um');
  const getauscht = await kooUebernehmen();
  b.pruefe(!getauscht.offen, 'Und die getauschte Lage wird übernommen');
  b.gleich(await bau('bau.punkte.length'), vorZusatz + 1, 'Als zusätzlicher Punkt');
  await oeffneKoo();
  await kooEingeben(`${trasse2.lat + 0.05}, ${trasse2.lng}`);
  const erster = await kooUebernehmen();
  b.pruefe(erster.offen && erster.fern, 'Ein Punkt 5 km neben der Trasse fragt und bietet den Haken an');
  await seite.auswerten(`document.getElementById('ik-fern').checked = true; return true;`);
  await kooEingeben(`${trasse2.lat + 0.15}, ${trasse2.lng}`);
  b.pruefe(await seite.auswerten(`return !document.getElementById('ik-fern').checked`),
    'Ändert sich der Wert, ist der Haken wieder weg');
  const zweiter = await kooUebernehmen();
  b.pruefe(zweiter.offen && /Zahlendreher/.test(zweiter.status),
    'Ein zweiter, noch weiterer Wert geht nicht ohne neue Rückfrage durch');
  await seite.auswerten(`[...document.querySelectorAll('#dialog-fuss button')]
    .find(k => k.textContent === 'Abbrechen').click(); return true;`);
  await seite.ruhe();

  b.abschnitt('Bauabschnitt von Punkt bis Punkt und der Geräteausfall');
  /* Der Bogen fragt seit der vierten Runde danach; das Gerät konnte beides
     nicht aufnehmen. */
  await seite.auswerten(`const s = window.fbp.store.projekt.strecken[0];
    const w = (marke, wert) => { const e = document.querySelector('[data-bau-feld="' + marke + '"]');
      e.value = wert; e.dispatchEvent(new Event('change', { bubbles: true })); };
    const a = s.bau.abschnitte[0];
    w('ba-von-' + a.id, s.punkte[0].id);
    w('ba-bis-' + a.id, s.punkte[2].id);
    return true;`);
  await seite.ruhe();
  await seite.auswerten(`const s = window.fbp.store.projekt.strecken[0];
    const a = s.bau.abschnitte[0];
    const e = document.querySelector('[data-bau-feld="ausfall-nach-' + a.id + '"]');
    e.value = s.punkte[1].id; e.dispatchEvent(new Event('change', { bubbles: true }));
    return true;`);
  await seite.ruhe();
  await seite.auswerten(`const z = document.querySelector('#bau-liste .ba-eintrag .bau-ausfall input.bm-zeit');
    z.value = '13:05'; z.dispatchEvent(new Event('change', { bubbles: true })); return true;`);
  await seite.ruhe();
  b.pruefe(await bau(`bau.abschnitte[0].vonPunkt === s.punkte[0].id && bau.abschnitte[0].bisPunkt === s.punkte[2].id`),
    'Der Abschnitt trägt von und bis Punkt als Kennung');
  b.pruefe(await bau(`bau.abschnitte[0].ausfallNach === s.punkte[1].id && !!bau.abschnitte[0].ausfallZeit`),
    'Und den Geräteausfall mit Uhrzeit und Punkt');
  b.gleich(await tagVon(await bau('bau.abschnitte[0].ausfallZeit')), `${vorDrei} 13:05`,
    'Der Ausfall liegt auf dem Tag vom Blatt');
  const nachtragStand = await bau('JSON.stringify(bau)');

  b.abschnitt('Jede abgeschriebene Zeile trägt ihren Bautag, und das Ende wird gesagt');
  /* Paket Z, Z1: nach Neuladen oder Reiterwechsel galt für die Uhrzeit einer
     Zeile ohne Uhrzeit „heute“ – „14:20“ stand dann einen Tag nach dem Bau. */
  const tagKurzErw = vorDrei.slice(8) + '.' + vorDrei.slice(5, 7) + '.';
  b.gleich(await bau('bau.punkte[0].nachtragTag'), vorDrei, 'Der Punkt trägt den Bautag vom Blatt');
  b.gleich(await bau('bau.meldungen[0].nachtragTag'), vorDrei, 'Die Meldung ebenso');
  b.gleich(await bau('bau.pruefung.staemme[0].nachtragTag'), vorDrei, 'Und die Prüfzeile');
  b.pruefe((await seite.text('#bau-ziel') || '').startsWith(`Nachtrag vom ${tagKurzErw}`),
    `Die Bauleiste nennt den Nachtrag auch auf der Karte (${await seite.text('#bau-ziel')})`);
  const kopfZeile = await seite.auswerten(`
    const m = await import('./js/baukarte.js');
    const s = window.fbp.store.projekt.strecken[0];
    m.punktkarteOeffnen(s, { ist: s.bau.punkte[0] });
    await new Promise(r => setTimeout(r, 300));
    const text = document.querySelector('#punktkarte .pk-strecke')?.textContent || '';
    m.punktkarteSchliessen();
    return text;`);
  b.pruefe(kopfZeile.includes(`Nachtrag vom ${tagKurzErw}`),
    `Und die Punktkarte im Kopf (${kopfZeile.trim()})`);

  /* Z5: der Tag steht fest, gefragt wird nur die Uhrzeit */
  const feldArt = titel => seite.auswerten(`
    const f = [...document.querySelectorAll('#bau-liste .feld')]
      .find(x => (x.querySelector('.feld-titel')?.textContent || '').startsWith(${JSON.stringify(titel)}));
    return f ? f.querySelector('input').type : 'kein Feld';`);
  b.gleich(await feldArt('Baubeginn'), 'time', 'Baubeginn fragt im Nachtrag nur die Uhrzeit');
  b.gleich(await feldArt('Bauende'), 'time', 'Bauende ebenso');
  b.gleich(await feldArt('Zeitpunkt'), 'time', 'Und der Zeitpunkt der Übergabe');
  await seite.auswerten(`const f = [...document.querySelectorAll('#bau-liste .feld')]
    .find(x => (x.querySelector('.feld-titel')?.textContent || '').startsWith('Baubeginn'));
    const e = f.querySelector('input'); e.value = '07:30';
    e.dispatchEvent(new Event('input', { bubbles: true })); return true;`);
  await seite.ruhe();
  await seite.warteAuf("window.fbp.store.projekt.strecken[0].bau.abschnitte[0].beginn !== ''", 3000);
  b.gleich(await bau('bau.abschnitte[0].beginn'), `${vorDrei}T07:30`,
    'Der Baubeginn übernimmt den Tag vom Blatt');

  /* Z6: freiwillig steht dran */
  b.pruefe(/\(freiwillig\)/.test(await seite.text('#bau-liste .bau-nachtrag .bau-ausfall') || '') ||
    /\(freiwillig\)/.test(await seite.text('#bau-liste .ba-eintrag .bau-ausfall') || ''),
    'Die Felder zum Geräteausfall sagen „(freiwillig)“');

  /* Z2: das Baudatum-Feld */
  const datumPruefen = async (wert, ereignisse) => {
    await seite.auswerten(`const e = document.querySelector('#bau-liste .bau-nachtrag .bn-tag input');
      e.focus(); e.value = ${JSON.stringify(wert)};
      ${ereignisse.includes('input') ? "e.dispatchEvent(new Event('input', { bubbles: true }));" : ''}
      e.dispatchEvent(new Event('blur')); return true;`);
    await seite.ruhe();
  };
  const datumFeld = () => seite.auswerten(
    `return document.querySelector('#bau-liste .bau-nachtrag .bn-tag input').value`);
  const nachtragTagJetzt = () => seite.auswerten(`return (await import('./js/baudoku.js')).nachtragTag()`);
  await datumPruefen('2099-01-01', ['input']);
  b.gleich(await datumFeld(), vorDrei, 'Ein abgewiesenes Baudatum verschwindet auch aus dem Feld');
  await datumPruefen('', ['input']);
  b.gleich(await datumFeld(), vorDrei, 'Leeren bringt den alten Tag zurück');
  b.pruefe(/braucht einen Tag/.test(await seite.text('#hinweisbox') || ''), 'Und sagt es');
  await datumPruefen('2016-10-03', ['input']);
  b.pruefe(/Vor \d+ (Monaten|Jahren) – stimmt das Jahr\?/.test(await seite.text('#dialog-titel') || ''),
    `Ein Baudatum von vor Jahren fragt nach dem Jahr (${await seite.text('#dialog-titel')})`);
  b.gleich(await nachtragTagJetzt(), vorDrei, 'Bis zur Antwort gilt der alte Tag');
  await taste('#dialog-fuss', 'Datum prüfen');
  b.gleich(await datumFeld(), vorDrei, '„Datum prüfen“ stellt das Feld zurück');
  await datumPruefen('2016-10-03', ['input']);
  await taste('#dialog-fuss', 'Ja, ');
  b.gleich(await nachtragTagJetzt(), '2016-10-03', 'Bestätigt gilt der Tag');
  await tagSetzen(vorDrei);
  b.gleich(await nachtragTagJetzt(), vorDrei, 'Ein Tag der letzten 30 Tage braucht keine Rückfrage');

  /* Z7: Neu setzen im Nachtrag lässt die Bauzeit eines draußen aufgenommenen Punktes */
  const verschobenZ = await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const st = window.fbp.store;
    const s = st.projekt.strecken[0];
    const merk = JSON.stringify(s.bau);
    const lauf = bd.nachtragTag();
    bd.nachtragSetzen(null);
    let draussen, papier;
    st.aendern(() => { draussen = bd.istPunktSetzen(s, s.punkte[2].lat, s.punkte[2].lng,
      { quelle: 'karte', zeit: '2026-10-01T09:15:00.000Z' }); }, 'bau');
    bd.nachtragSetzen(${JSON.stringify(vorDrei)});
    st.aendern(() => { papier = bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng,
      { sollPunkt: s.punkte[0].id, quelle: 'plan', ersetzt: null }); }, 'bau');
    const papierId = papier.id;
    st.aendern(() => { bd.istPunktSetzen(s, draussen.lat + 0.0002, draussen.lng,
      { quelle: 'karte', ersetzt: draussen.id }); }, 'bau');
    st.aendern(() => { bd.istPunktSetzen(s, papier.lat + 0.0002, papier.lng,
      { quelle: 'karte', ersetzt: papierId }); }, 'bau');
    const a = s.bau.punkte.find(x => x.id === draussen.id);
    const p = s.bau.punkte.find(x => x.id === papierId);
    const erg = { zeit: a.zeit, nachgetragen: a.nachgetragen, tag: a.nachtragTag,
      papierZeit: p.zeit, papierNachgetragen: !!p.nachgetragen, papierTag: p.nachtragTag };
    st.aendern(() => { s.bau = JSON.parse(merk); }, 'bau');
    bd.nachtragSetzen(lauf);
    return erg;`);
  b.gleich(verschobenZ.zeit, '2026-10-01T09:15:00.000Z',
    '„Auf Karte verschieben“ im Nachtrag lässt die Bauzeit des draußen aufgenommenen Punktes');
  b.pruefe(verschobenZ.nachgetragen === '' && verschobenZ.tag === '',
    'Und macht aus ihm keinen abgeschriebenen');
  b.pruefe(verschobenZ.papierZeit === '' && verschobenZ.papierNachgetragen && verschobenZ.papierTag === vorDrei,
    'Ein schon abgeschriebener bleibt es, mit seinem Tag');

  /* Z1: das Ende des Nachtrags wird gesagt, und die offene Zeile behält ihren Tag */
  const offenVorher = await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    return bd.nachtragOffene(window.fbp.store.projekt.strecken[0]).length;`);
  b.pruefe(offenVorher >= 2, `Zeilen ohne Uhrzeit sind da (${offenVorher})`);
  await seite.klick('.reiter button[data-reiter="strecken"]');
  b.pruefe(new RegExp(`Nachtrag vom ${tagKurzErw.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')} beendet – ${offenVorher} Zeilen ohne Uhrzeit`)
    .test(await seite.text('#hinweisbox') || ''),
    `Der Reiterwechsel beendet den Nachtrag und sagt es (${await seite.text('#hinweisbox')})`);
  await seite.klick('.reiter button[data-reiter="bau"]');
  await seite.ruhe();
  b.gleich(await seite.anzahl('#bau-liste .bau-nachtrag-wieder'), 1,
    'Im Bau-Reiter steht der beendete Nachtrag mit seinen offenen Zeilen');
  b.pruefe(/Nachtrag fortsetzen/.test(await seite.text('#bau-liste .bau-nachtrag-wieder') || ''),
    'Und bietet das Fortsetzen an');
  const zeileOhneUhr = await seite.auswerten(`
    const s = window.fbp.store.projekt.strecken[0];
    return s.bau.punkte.find(p => p.nachgetragen && !p.zeit && p.sollPunkt).sollPunkt;`);
  const tagGewaehlt = await seite.auswerten(`
    const z = [...document.querySelectorAll('#bau-liste .bp-zeile')]
      .find(x => x.dataset.pid === ${JSON.stringify(zeileOhneUhr)});
    const w = z.querySelector('.zeit-wahl select.zw-tag');
    return w ? w.selectedOptions[0].textContent : 'keine Tagwahl';`);
  b.pruefe(tagGewaehlt !== 'heute' && tagGewaehlt !== 'keine Tagwahl',
    `Die Zeile ohne Uhrzeit bietet nie „heute“ an (${tagGewaehlt})`);
  await seite.auswerten(`
    const z = [...document.querySelectorAll('#bau-liste .bp-zeile')]
      .find(x => x.dataset.pid === ${JSON.stringify(zeileOhneUhr)});
    const e = z.querySelector('.zeit-wahl input.bm-zeit');
    e.value = '14:20'; e.dispatchEvent(new Event('change', { bubbles: true })); return true;`);
  await seite.ruhe();
  b.gleich(await tagVon(await bau(`bau.punkte.find(p => p.sollPunkt === ${JSON.stringify(zeileOhneUhr)}).zeit`)),
    `${vorDrei} 14:20`, '„14:20“ gilt auf dem Bautag und nicht auf heute (P1 der sechsten Runde)');
  /* Eine Meldung ohne Uhrzeit nach dem Ende bekommt die volle Tagwahl und nicht die knappe */
  await seite.auswerten(`window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau.meldungen[0].zeit = ''; }, 'bau'); return true;`);
  await seite.ruhe();
  b.gleich(await seite.anzahl('#bau-liste .bm-zeile:not(.bm-entwurf) select.zw-tag'), 1,
    'Eine Meldung ohne Uhrzeit bietet auch nach dem Ende die volle Tagwahl');
  await seite.auswerten(`const e = document.querySelector('#bau-liste .bm-zeile .zeit-wahl input.bm-zeit');
    e.value = '15:05'; e.dispatchEvent(new Event('change', { bubbles: true })); return true;`);
  await seite.ruhe();
  b.gleich(await tagVon(await bau('bau.meldungen[0].zeit')), `${vorDrei} 15:05`,
    'Ihre Uhrzeit gilt auf dem Bautag');
  await taste('#bau-liste .bau-nachtrag-wieder', 'Nachtrag fortsetzen');
  b.gleich(await nachtragTagJetzt(), vorDrei, '„Nachtrag fortsetzen“ nimmt den Tag der offenen Zeilen');

  /* Der Nachtrag ist Sitzungszustand: wer den Reiter verlässt, beendet ihn –
     sonst nähme der Trupp am nächsten Morgen mit dem Tag von gestern auf. */
  await seite.klick('.reiter button[data-reiter="strecken"]');
  await seite.klick('.reiter button[data-reiter="bau"]');
  await seite.ruhe();
  b.gleich(await seite.anzahl('#bau-liste .bau-nachtrag'), 0,
    'Wer den Bau-Reiter verlässt, beendet den Nachtrag');
  await seite.auswerten(`window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau = JSON.parse(${JSON.stringify(nachtragMerk)}); }, 'bau');
    return true;`);
  await seite.ruhe();

  b.abschnitt('Ein Nachtrag, der beim Neuladen endet, sagt es auch ohne offene Zeilen – nur dem Gerät, das ihn begann');
  /* Beim Neuladen läuft kein Code mehr, der das Ende vermerken könnte. Trugen
     alle Zeilen eine Uhrzeit, gab es weder Block noch Pille, und die nächste
     Zeile vom Blatt bekam die Uhrzeit des Tippens. Der laufende Nachtrag steht
     deshalb schon im Sitzungsspeicher. Und der Planer, der nie einen begonnen
     hat, soll nach dem Einspielen einer Abschrift nichts von einem Nachtrag
     lesen. Die Voraussetzungen stellt der Fall selbst her. */
  const nachNeuladen = await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const ui = await import('./js/ui.js');
    const st = window.fbp.store;
    const s = st.projekt.strecken[0];
    const merkBau = JSON.stringify(s.bau);
    const merkGeraet = localStorage.getItem('fbp.nachtraggeraet.v1');
    const merkEnde = sessionStorage.getItem('fbp.nachtragende.v1');
    /* Alle Zeilen tragen eine Uhrzeit: nichts ist offen. */
    st.aendern(() => {
      for (const e of [...s.bau.punkte, ...s.bau.meldungen]) if (e.nachgetragen && !e.zeit) {
        e.zeit = '2026-10-03T10:00:00.000Z';
      }
    }, 'bau');
    bd.nachtragSetzen(null);
    sessionStorage.removeItem('fbp.nachtragende.v1');
    localStorage.removeItem('fbp.nachtraggeraet.v1');
    bd.nachtragSetzen('2026-10-03');
    const laeuft = sessionStorage.getItem('fbp.nachtragende.v1');
    const geraet = localStorage.getItem('fbp.nachtraggeraet.v1');
    bd.nachtragSetzen(null);
    /* So endet er beim Neuladen: der Sitzungsspeicher bleibt, der Zustand im
       Programm ist weg. Das Programm räumt den Vermerk bei jedem Ende, das es
       selbst herbeiführt – hier wird nachgestellt, was ein Neuladen übrig lässt. */
    const nachEnde = sessionStorage.getItem('fbp.nachtragende.v1');
    sessionStorage.setItem('fbp.nachtragende.v1', laeuft);
    ui.zeichneBauListe();
    const block = document.querySelector('#bau-liste .bau-nachtrag-wieder');
    const mitBlock = block ? block.textContent.replace(/\\s+/g, ' ') : null;
    /* Ein Gerät, das nie einen Nachtrag begonnen hat: Zeilen ohne Uhrzeit
       (etwa aus einer eingespielten Abschrift) machen keinen Block. */
    sessionStorage.removeItem('fbp.nachtragende.v1');
    localStorage.removeItem('fbp.nachtraggeraet.v1');
    st.aendern(() => {
      const pt = s.bau.punkte[0];
      if (pt) { pt.nachgetragen = new Date().toISOString(); pt.zeit = ''; pt.nachtragTag = '2026-10-03'; }
    }, 'bau');
    ui.zeichneBauListe();
    const fremd = !!document.querySelector('#bau-liste .bau-nachtrag-wieder');
    st.aendern(() => { s.bau = JSON.parse(merkBau); }, 'bau');
    if (merkGeraet === null) localStorage.removeItem('fbp.nachtraggeraet.v1');
    else localStorage.setItem('fbp.nachtraggeraet.v1', merkGeraet);
    if (merkEnde === null) sessionStorage.removeItem('fbp.nachtragende.v1');
    else sessionStorage.setItem('fbp.nachtragende.v1', merkEnde);
    ui.zeichneBauListe();
    return JSON.stringify({ laeuft, geraet, nachEnde, mitBlock, fremd });`).then(x => JSON.parse(x));
  b.gleich(nachNeuladen.laeuft, '2026-10-03', 'Ein laufender Nachtrag steht schon im Sitzungsspeicher');
  b.gleich(nachNeuladen.geraet, '1', 'Und das Gerät merkt sich, dass hier ein Nachtrag begonnen wurde');
  b.gleich(nachNeuladen.nachEnde, null, 'Ein Ende im Programm räumt den Vermerk wieder');
  b.pruefe(!!nachNeuladen.mitBlock && /Nachtrag vom 03\.10\. ist aus/.test(nachNeuladen.mitBlock),
    `Endet er beim Neuladen, steht der Block auch ohne offene Zeile da („${nachNeuladen.mitBlock}“)`);
  b.pruefe(!nachNeuladen.fremd,
    'Auf einem Gerät ohne eigenen Nachtrag macht eine abgeschriebene Zeile keinen Block');

  // ------------------------------------------------------------ Prüfen und Übergeben

  b.abschnitt('Ohne Prüfung keine Übergabe');
  b.gleich(await bau('bau.pruefung'), null, 'Der Prüfblock entsteht erst bei Bedarf');
  await taste('.bau-uebergabe', '+ Stamm');
  b.gleich(await bau('bau.pruefung.staemme.length'), 1, 'Ein Stamm');
  b.gleich(await bau('bau.pruefung.staemme[0].bestanden'), null,
    '„Noch offen“ und nicht „durchgefallen“ – das ist der Unterschied am Bauort');
  /* Die Strecke fuehrt Feldkabel (FK 1x2). Das Handbuch nennt in 3.5 nur
     Feldfernkabel (Messung) sowie Verbindungs- und Anschlusskabel
     (Sprechprobe); fuer Feldkabel steht dort nichts, es gilt also der
     Ersatzwert. Genau das wird hier geprueft – und darunter die Tabelle
     selbst, damit die Zuordnung nicht unbemerkt verschwinden kann. */
  b.gleich(await bau('bau.pruefung.staemme[0].art'), 'messung',
    'Wo das Handbuch nichts nennt, schlägt die Messung vor');
  const zuordnung = await seite.auswerten(`
    const v = await import('./js/vorschrift.js');
    return { ffk: v.PRUEFART_JE_KABEL.ffk, ak: v.PRUEFART_JE_KABEL.ak,
             vk: v.PRUEFART_JE_KABEL.vk, fk2: v.PRUEFART_JE_KABEL.fk2 || null,
             arten: v.PRUEFARTEN.map(a => a.id).join(',') };`);
  b.gleich(zuordnung.ffk, 'messung', 'Feldfernkabel wird gemessen (3.5)');
  b.gleich(zuordnung.ak, 'sprechprobe', 'Anschlusskabel wird besprochen (3.5)');
  b.gleich(zuordnung.vk, 'sprechprobe', 'Verbindungskabel ebenso (3.5)');
  b.gleich(zuordnung.fk2, null,
    'Für Feldkabel nennt das Handbuch nichts – und hier steht auch nichts');
  b.gleich(zuordnung.arten, 'messung,sprechprobe,uebernahme',
    'Drei Prüfarten, alle drei aus 3.5');

  const ergebnisWahl = '.pz-zeile .pz-felder .feld:nth-child(3) select';
  const zeitErst = await bau('bau.pruefung.staemme[0].zeit');
  await new Promise(r => setTimeout(r, 30));
  await seite.waehle(ergebnisWahl, 'nein');
  await seite.ruhe();
  b.gleich(await bau('bau.pruefung.staemme[0].bestanden'), false, 'Nicht bestanden');
  const zeitNein = await bau('bau.pruefung.staemme[0].zeit');
  b.pruefe(zeitNein > zeitErst, 'Ein neues Ergebnis ist eine neue Messung und trägt ihre Zeit');
  b.pruefe(/nicht bestanden/.test(await seite.text('.bau-uebergabe .bau-warnung') || ''),
    'Die Warnung nennt den Grund, warum nicht übergeben wird');

  await new Promise(r => setTimeout(r, 30));
  await seite.waehle(ergebnisWahl, 'ja');
  await seite.ruhe();
  b.gleich(await bau('bau.pruefung.staemme[0].bestanden'), true, 'Bestanden');
  b.pruefe(await bau('bau.pruefung.staemme[0].zeit') > zeitNein,
    '„Durchgefallen“ → „bestanden“ in derselben Zeile zieht die Zeit nach – sonst bliebe sie beim Planer durchgefallen');
  b.gleich(await seite.anzahl('.bau-uebergabe .bau-warnung'), 0, 'Die Warnung ist weg');

  /* Ein Stamm mit Ergebnis ist die Übernahmemessung selbst – er ging mit
     einem Tipp aufs ✕. Jetzt fragt er nach und nennt das Ergebnis. */
  await seite.auswerten(`document.querySelector('.pz-zeile .pz-abschluss .mini-knopf.gefahr').click(); return true;`);
  await seite.ruhe();
  const stammFrage = await seite.auswerten(
    'return document.getElementById("dialog").hidden ? "" : document.getElementById("dialog-inhalt").textContent');
  b.pruefe(/bestanden/.test(stammFrage),
    `Ein gefüllter Stamm fragt vor dem Löschen und nennt das Ergebnis (${stammFrage.trim() || 'keine Frage'})`);
  await seite.auswerten(`[...document.querySelectorAll('#dialog-fuss button')]
    .find(e => e.textContent.trim() === 'Abbrechen')?.click(); return true;`);
  await seite.ruhe();
  b.gleich(await bau('bau.pruefung.staemme.length'), 1, '„Abbrechen“ lässt ihn stehen');

  b.abschnitt('Die Übergabe wird festgehalten');
  await seite.schreibe('.bu-felder .feld:nth-child(1) input', 'FGr N 2. BA');
  /* Der Zeitpunkt sitzt seit dem Griff „Jetzt“ in einer eigenen Reihe neben
     ihm – gesucht wird deshalb über die Feldart und nicht über die Stelle. */
  await seite.schreibe('.bu-felder input[type="datetime-local"]', '2026-09-15T16:30');
  await seite.warteAuf(
    "window.fbp.store.projekt.strecken[0].bau.pruefung.uebergabeAn === 'FGr N 2. BA'", 3000);
  b.pruefe(await bau("!!bau.pruefung.uebergabeZeit"), 'Zeitpunkt der Übergabe steht');
  const fertig = await seite.auswerten(`
    const m = await import('./js/baudoku.js');
    return m.uebergabestand(window.fbp.store.projekt.strecken[0]).fertig;`);
  b.pruefe(fertig === true,
    'Geprüft UND übergeben – erst beides zusammen ist die Übergabe beendet (3.5)');

  b.abschnitt('Eine übergebene, ungeprüfte Leitung wird gemeldet');
  await taste('.bau-uebergabe', '+ Stamm');
  await seite.ruhe();
  b.pruefe(/noch nicht geprüft/.test(await seite.text('.bau-uebergabe .bau-warnung') || ''),
    'Der zweite, offene Stamm hebt die Übergabe wieder auf');
  await seite.auswerten(`
    const k = [...document.querySelectorAll('.pz-zeile')].pop()
      .querySelector('.mini-knopf.gefahr');
    k.click(); return true;`);
  await seite.ruhe();
  b.gleich(await bau('bau.pruefung.staemme.length'), 1, 'Der zweite Stamm ist wieder weg');

  b.abschnitt('Messgrößen, Teilstrecke und Entstörung');
  const pzFeld = (n, titel) => `[...[...document.querySelectorAll('.pz-zeile')][${n}]
    .querySelectorAll('.pz-felder .feld')].find(f => f.querySelector('.feld-titel').textContent === '${titel}')
    .querySelector('input, select')`;
  const pzSetzen = async (n, titel, wert) => {
    await seite.auswerten(`const e = ${pzFeld(n, titel)}; e.value = ${JSON.stringify(wert)};
      e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); return true;`);
    await new Promise(r => setTimeout(r, 150));
    await seite.ruhe();
  };
  const vorMessung = await seite.auswerten(
    'return JSON.stringify(window.fbp.store.projekt.strecken[0].bau)');
  const plan = await seite.auswerten('return window.fbp.store.projekt.strecken[0].punkte.map(p => p.id)');
  await pzSetzen(0, 'Schleife (Ω)', '96,5');
  await pzSetzen(0, 'Isolation (MΩ)', '200');
  await pzSetzen(0, 'Dämpfung (dB)', '3,2');
  await pzSetzen(0, 'bis Punkt', plan[1]);
  b.gleich(await bau(`(z => [z.schleife, z.isolation, z.daempfung, z.vonPunkt, z.bisPunkt === '${plan[1]}'].join())(bau.pruefung.staemme[0])`),
    '96.5,200,3.2,,true', 'Drei Messgrößen mit Komma und die Teilstrecke stehen in der Prüfzeile');
  await taste('.pz-zeile', 'Störung: nachmessen');
  b.gleich(await seite.anzahl('.pz-zeile'), 2, 'Die Nachmessung ist eine eigene Zeile');
  b.pruefe(/bis Punkt 2.*96,5\u00a0Ω.*3,2\u00a0dB/.test(await seite.text('.pz-vergleich') || ''),
    'Der Übergabewert steht daneben');
  await pzSetzen(1, 'Schleife (Ω)', '480');
  await pzSetzen(1, 'Ergebnis', 'nein');
  const stoerung = await seite.auswerten(`
    const bd = await import('./js/baudoku.js'), t = await import('./js/teilen.js');
    const st = await import('./js/state.js'), bm = await import('./js/baumeldung.js');
    const P = window.fbp.store.projekt, s = P.strecken[0];
    const klon = x => JSON.parse(JSON.stringify(x));
    const r = { fertig: bd.uebergabestand(s).fertig, durch: bd.uebergabestand(s).durchgefallen,
      warnung: bd.bauzeile(s).warnungen[0], alt: s.bau.pruefung.staemme[0].schleife };
    // Meldung: erst durchgefallen, dann dieselbe Zeile bestanden
    const Q = st.migrieren(klon(P)); Q.strecken[0].bau = null;
    const m1 = klon(t.alsBaumeldung(P, [s], '1. FmTr'));
    r.fassung = m1.fassung; r.lesbar = t.istBaumeldung(m1);
    const zu = [Q.strecken[0].id];
    bm.einspielen(Q, m1, zu);
    const G = klon(P), g = G.strecken[0].bau.pruefung.staemme[1];
    r.uebergabeBleibt = Q.strecken[0].bau.pruefung.uebergabeAn;
    g.bestanden = true; g.schleife = 97; g.zeit = new Date(Date.now() + 1000).toISOString();
    bm.einspielen(Q, klon(t.alsBaumeldung(G, G.strecken, '1. FmTr')), zu);
    const q = Q.strecken[0].bau.pruefung.staemme;
    r.nach = q.map(z => z.schleife + ':' + z.bestanden).join();
    r.teil = q.every(z => z.bisPunkt === Q.strecken[0].punkte[1].id);
    r.offen = bd.offeneStoerungen(Q.strecken[0]).length;
    // zwei Teilstrecken desselben Stammes ersetzen einander nicht
    const H = klon(G); H.strecken[0].bau.pruefung.staemme = [klon(G.strecken[0].bau.pruefung.staemme[0])];
    Object.assign(H.strecken[0].bau.pruefung.staemme[0], { vonPunkt: H.strecken[0].punkte[1].id, bisPunkt: null, schleife: 50 });
    bm.einspielen(Q, klon(t.alsBaumeldung(H, H.strecken, '2. FmTr')), zu);
    r.zeilen = Q.strecken[0].bau.pruefung.staemme.map(z => bd.stammText(Q.strecken[0], z)).join(' | ');
    // gelöschter Punkt: die alte Nummer bleibt, auch über Laden und Meldung
    const D = klon(P), d = D.strecken[0], weg = d.punkte.splice(1, 1)[0];
    bd.sollPunktGeloescht(d, weg.id, 2);
    const E = st.migrieren(klon(D)).strecken[0];
    r.geloescht = bd.teilstreckeText(E, E.bau.pruefung.staemme[0]);
    const R = st.migrieren(klon(P)); R.strecken[0].bau = null; R.strecken[0].punkte.pop();
    bm.einspielen(R, klon(m1), [R.strecken[0].id]);
    r.planAnders = bd.teilstreckeText(R.strecken[0], R.strecken[0].bau.pruefung.staemme[0]);
    // ganze Planung durch den Link
    const link = await t.alsLink(P);
    const L = st.migrieren(await t.planungAusFragment(link.slice(link.indexOf('#'))));
    const l = L.strecken[0];
    r.link = l.bau.pruefung.staemme.map(z => bd.stammText(l, z) + ' ' + bd.messwertText(z) + ' ' + !!z.entstoerung).join(' | ');
    // ohne neue Felder bleibt die Meldung für ältere Seiten lesbar
    const A = klon(P); A.strecken[0].bau = JSON.parse(${JSON.stringify(vorMessung)});
    r.fassungAlt = t.alsBaumeldung(A, A.strecken, 'x').fassung;
    return r;`);
  b.pruefe(stoerung.fertig === true && stoerung.durch === 0 && stoerung.alt === 96.5,
    'Eine durchgefallene Nachmessung hebt die Übergabe nicht auf und lässt den Übergabewert stehen');
  b.gleich(stoerung.warnung, 'Störung nicht behoben', 'Die Strecke meldet die offene Störung');
  b.pruefe(/Störung nicht behoben: Stamm 1, bis Punkt 2/.test(await seite.text('.bau-uebergabe .bau-warnung') || ''),
    'Der Bau-Reiter nennt Stamm und Teilstrecke');
  b.pruefe(stoerung.fassung === 2 && stoerung.lesbar && stoerung.fassungAlt === 1,
    'Fassung 2 geht nur hinaus, wo die neuen Felder gefüllt sind');
  b.gleich(stoerung.uebergabeBleibt, 'FGr N 2. BA', 'Auch beim Planer bleibt die Übergabe bestehen');
  b.gleich(stoerung.nach, '96.5:true,97:true', 'Die zweite Meldung führt die Nachmessung nach, statt sie zu verdoppeln');
  b.pruefe(stoerung.teil && stoerung.offen === 0, 'Die Teilstrecke zeigt auf den Plan des Planers, die Störung ist erledigt');
  b.pruefe(/bis Punkt 2.*ab Punkt 2/.test(stoerung.zeilen), `Zwei Teilstrecken eines Stammes stehen nebeneinander (${stoerung.zeilen})`);
  b.gleich(stoerung.geloescht, 'bis Punkt 2 (alte Nr.)', 'Ein gelöschter Punkt macht aus der Teilstrecke keine ganze Leitung');
  b.gleich(stoerung.planAnders, 'bis Punkt 2 (alte Nr.)', 'Ebenso, wenn der Plan beim Empfänger anders ist');
  b.gleich(stoerung.link.replace(/\u00a0/g, ' '), 'Stamm 1, bis Punkt 2 Schleife 96,5 Ω · Isolation 200 MΩ · Dämpfung 3,2 dB false | ' +
    'Stamm 1, bis Punkt 2 Schleife 480 Ω true', 'Alles übersteht den Link');

  for (const [format, ausrichtung, farbe] of [['a4', 'hoch', 'farbe'], ['a4', 'quer', 'sw'],
    ['a3', 'hoch', 'sw'], ['a3', 'quer', 'farbe']]) {
    await seite.auswerten(`
      window.fbpDruckAlt ??= localStorage.getItem('fbp.druck.v1');
      localStorage.setItem('fbp.druck.v1', JSON.stringify({ ...JSON.parse(window.fbpDruckAlt || '{}'),
        format: '${format}', ausrichtung: '${ausrichtung}', farbe: '${farbe}', baunachweis: true }));
      const m = await import('./js/bauauftrag.js');
      m.oeffneBaudoku(window.fbp.store.projekt.strecken[0].id); return true;`);
    await seite.warteAuf('!!document.querySelector("#druck .tab-pruef")', 20000);
    const blatt = await seite.auswerten(`
      const tab = [...document.querySelectorAll('#druck .tab-pruef')];
      return { text: tab.map(t => t.textContent.replace(/\\s+/g, ' ')).join(' # '),
        ueber: tab.some(t => { const i = t.closest('.bl-inhalt').getBoundingClientRect(), r = t.getBoundingClientRect();
          return r.right > i.right + 1 || r.bottom > i.bottom + 1; }) };`);
    b.pruefe(/bis Punkt 2.*Schleife 96,5 Ω.*#.*480 Ω.*bei Übergabe: Schleife 96,5 Ω/.test(blatt.text) && !blatt.ueber,
      `Die Baudokumentation zeigt beides nebeneinander, nichts steht über (${format} ${ausrichtung} ${farbe})`);
    await seite.auswerten(`const m = await import('./js/bauauftrag.js'); m.schliesseBauauftrag();
      m.oeffneBauauftrag(window.fbp.store.projekt.strecken[0].id); return true;`);
    await seite.warteAuf('!!document.querySelector("#druck .tab-nachweis-pruefung")', 20000);
    const vordruck = await seite.auswerten(`
      const t = document.querySelector('#druck .tab-nachweis-pruefung');
      const i = t.closest('.bl-inhalt').getBoundingClientRect(), r = t.getBoundingClientRect();
      return { kopf: [...t.querySelectorAll('th')].map(x => x.textContent).join('|'),
        zellen: [...t.rows].every(z => z.cells.length === t.rows[0].cells.length),
        ueber: r.right > i.right + 1 || r.bottom > i.bottom + 1,
        eng: [...t.querySelectorAll('th')].some(x => x.scrollWidth > x.clientWidth + 1) };`);
    b.pruefe(/Punkt von–bis\|Schleife Ω\|Isolation MΩ\|Dämpfung dB/.test(vordruck.kopf) && vordruck.zellen &&
      !vordruck.ueber && !vordruck.eng, `Der Vordruck trägt dieselben Felder (${format} ${ausrichtung}: ${JSON.stringify(vordruck)})`);
    await seite.auswerten(`const m = await import('./js/bauauftrag.js'); m.schliesseBauauftrag(); return true;`);
    await seite.ruhe();
  }
  await seite.auswerten(`
    if (window.fbpDruckAlt) localStorage.setItem('fbp.druck.v1', window.fbpDruckAlt);
    else localStorage.removeItem('fbp.druck.v1');
    window.fbp.store.aendern(p => { p.strecken[0].bau = JSON.parse(${JSON.stringify(vorMessung)}); }, 'bau'); return true;`);
  await seite.ruhe();

  // ------------------------------------------------------------ Karte im Baumodus

  /* Der zweite Weg zu denselben Eintragungen: nicht über die Liste, sondern
     über die Karte – Bauleiste und Punktkarte aus `js/baukarte.js`. Beides
     schreibt in denselben `bau`-Block; geprüft wird deshalb am Block. */
  const punktkarte = () => seite.auswerten('!document.getElementById("punktkarte").hidden');
  const chipWaehlen = async wert => {
    await seite.auswerten(`
      const c = [...document.querySelectorAll('#punktkarte .pk-chip')]
        .find(x => x.dataset.wert === ${JSON.stringify(wert)});
      if (!c) throw new Error('Chip fehlt: ' + ${JSON.stringify(wert)});
      c.click(); return true;`);
    await seite.ruhe();
  };
  const blattTaste = async text => {
    await seite.auswerten(`
      const k = [...document.querySelectorAll('#punktkarte button')]
        .find(x => x.textContent.includes(${JSON.stringify(text)}));
      if (!k) throw new Error('Taste fehlt auf der Punktkarte: ' + ${JSON.stringify(text)});
      k.click(); return true;`);
    await seite.ruhe();
  };

  /* Der Bauabschnitt nimmt hier nicht auf: die späteren Abschnitte zählen,
     wie viele Punkte einem Trupp zugeordnet sind, und was hier zurückgenommen
     und wieder bestätigt wird, soll dieselbe Zuordnung tragen wie vorher. */
  await seite.klick('.ba-marke.aktiv');
  b.gleich(await seite.anzahl('.ba-marke.aktiv'), 0, 'Kein Bauabschnitt nimmt auf');

  b.abschnitt('Die Bauleiste steht auf der Karte');
  b.pruefe(await seite.sichtbar('#wz-punkt-hier'), '„Punkt hier“ steht in der Werkzeugleiste');
  b.pruefe(await seite.sichtbar('#wz-punkt-karte'), '„Auf Karte“ steht in der Werkzeugleiste');
  b.pruefe(await seite.sichtbar('#wz-standort'), '„Standort“ bleibt');
  b.pruefe(await seite.auswerten('!document.querySelector("#wz-strecke").offsetParent'),
    'Die Planungswerkzeuge bleiben weg');
  b.pruefe(!(await punktkarte()), 'Die Punktkarte ist zu, solange niemand einen Punkt antippt');

  b.abschnitt('Der geplante Punkt wird angetippt, nicht gezogen');
  await seite.auswerten('window.fbp.sl.waehle(window.fbp.store.projekt.strecken[0].id); return true;');
  await seite.ruhe();
  b.gleich(await seite.anzahl('.leaflet-marker-draggable'), 0,
    'Keine Marke ist im Baumodus ziehbar – der Plan bleibt, wie er ist');
  b.gleich(await seite.anzahl('.fbp-einfuegen'), 0, 'Keine Einfügegriffe zwischen den Punkten');

  b.abschnitt('Ein Tipp auf die gebaute Marke schlägt die Punktkarte auf');
  await seite.auswerten('document.querySelector(".fbp-istpunkt").click(); return true;');
  await seite.warteAuf('!document.getElementById("punktkarte").hidden');
  b.pruefe(true, 'Die Punktkarte steht');
  b.pruefe(await seite.anzahl('#punktkarte .pk-chip') >= 7, 'Sieben Arten zur Wahl');
  const artenVorher = await bau('bau.punkte.map(pt => pt.art).join()');
  await chipWaehlen('reserve');
  const artenNachher = await bau('bau.punkte.map(pt => pt.art).join()');
  b.pruefe(artenVorher !== artenNachher &&
           artenNachher.split(',').filter(a => a === 'reserve').length === 1,
    'Genau ein Punkt ist jetzt eine Kabelreserve');
  b.pruefe(await punktkarte(), 'Die Punktkarte bleibt nach der Wahl offen');
  /* Nicht gezählt, sondern gelesen: die Marke des Anfangspunktes trägt schon
     ein A – wird sie zur Reserve, wechselt der Buchstabe, die Zahl bleibt. */
  b.pruefe(await seite.auswerten(
    '[...document.querySelectorAll(".fbp-istpunkt.mit-kurz")].some(m => m.textContent === "R")'),
    'Eine Ist-Marke trägt jetzt das R der Kabelreserve');

  b.abschnitt('Die Querung fragt nach der Bauweise');
  b.gleich(await seite.anzahl('#punktkarte .pk-chip[data-wert="ueberbau"]'), 0,
    'Ohne Querung keine Bauweise zur Wahl');
  await chipWaehlen('querung');
  b.pruefe(await seite.anzahl('#punktkarte .pk-chip[data-wert="ueberbau"]') === 1,
    'An der Querung stehen die Bauweisen');
  await chipWaehlen('ueberbau');
  b.pruefe(await bau('bau.punkte.some(pt => pt.art === "querung" && pt.bauweise === "ueberbau")'),
    'Der Überbau ist am Punkt eingetragen');
  b.pruefe(await seite.auswerten(
    '[...document.querySelectorAll(".fbp-istpunkt.mit-kurz")].some(m => m.textContent === "Ü")'),
    'Die Marke zeigt das Ü der Bauweise');
  await chipWaehlen('punkt');
  b.pruefe(await bau('bau.punkte.every(pt => pt.art === "querung" || pt.bauweise === null)'),
    'Zurück zum Trassenpunkt nimmt die Bauweise mit weg');

  /* Die Bauweise entsteht erst mit der Wahl „Querung“, und zwar unterhalb des
     sichtbaren Ausschnitts: bei 390×690 misst das Blatt 313 px und sein Inhalt
     636. Wer die Frage nicht sieht, beantwortet sie nicht – und die Bauweise
     ist an der Querung die Angabe, um die es geht. Geprüft wird deshalb, dass
     das Blatt hinrollt, nicht nur, dass die Chips im Baum stehen. */
  b.abschnitt('Die Bauweise-Frage kommt ins Bild');
  await chipWaehlen('querung');
  await seite.warteAuf(`
    const b = document.getElementById('punktkarte');
    const f = b.querySelector('.pk-bauweise');
    if (!f) return false;
    const r = f.getBoundingClientRect(), k = b.getBoundingClientRect();
    return r.top >= k.top - 1 && r.bottom <= k.bottom + 1;`, 4000);
  b.pruefe(true, 'Nach der Wahl „Querung“ rollt das Blatt zur Frage „Wie gequert?“');
  b.pruefe(/fehlt noch/.test(await seite.text('#punktkarte .pk-bauweise') || ''),
    'Solange keine Bauweise steht, sagt die Frage das');
  await chipWaehlen('ueberbau');
  b.pruefe(!/fehlt noch/.test(await seite.text('#punktkarte .pk-bauweise') || ''),
    'Mit der Bauweise verschwindet der Zusatz');
  await chipWaehlen('punkt');

  b.abschnitt('Die Bemerkung schreibt, ohne das Blatt zu schließen');
  await seite.schreibe('#punktkarte .pk-bemerkung', 'Wurzelwerk');
  await seite.warteAuf('window.fbp.store.projekt.strecken[0].bau.punkte.some(pt => pt.bemerkung === "Wurzelwerk")', 3000);
  b.pruefe(true, 'Die Bemerkung steht am Punkt');
  b.pruefe(await punktkarte(), 'Das Blatt steht noch – die Eingabe hat es nicht neu aufgebaut');
  await blattTaste('Fertig');
  b.pruefe(!(await punktkarte()), '„Fertig“ schließt es');

  b.abschnitt('Der geplante Punkt: zurücknehmen und wieder bestätigen, alles auf der Karte');
  await seite.auswerten('document.querySelector(".fbp-punkt").click(); return true;');
  await seite.warteAuf('!document.getElementById("punktkarte").hidden');
  b.pruefe(/Punkt 1/.test(await seite.text('#punktkarte .pk-titel') || ''),
    'Das Blatt zeigt Punkt 1');
  await blattTaste('Zurücknehmen');
  b.gleich(await bau('bau.punkte.length'), 3, 'Die Aufnahme ist zurückgenommen');
  b.pruefe(!(await punktkarte()), 'Das Blatt ist zu');
  await seite.auswerten('document.querySelector(".fbp-punkt").click(); return true;');
  await seite.warteAuf('!document.getElementById("punktkarte").hidden');
  b.pruefe(/noch nicht gebaut/.test(await seite.text('#punktkarte') || ''),
    'Der offene Punkt bietet die drei Wege an');
  await blattTaste('Wie geplant');
  b.gleich(await bau('bau.punkte.length'), 4, 'Der Punkt ist wieder bestätigt');
  b.pruefe(await bau('bau.punkte.some(pt => pt.sollPunkt === s.punkte[0].id && pt.quelle === "plan")'),
    'Quelle: aus dem Plan');
  b.pruefe(await seite.anzahl('#punktkarte .pk-chip') >= 7,
    'Das Blatt zeigt jetzt die Aufnahme und fragt, was hier ist');
  await seite.taste('Escape');
  b.pruefe(!(await punktkarte()), 'Esc schließt das Blatt');

  b.abschnitt('„Auf Karte“ aus der Bauleiste');
  await seite.klick('#wz-punkt-karte');
  b.pruefe(await seite.auswerten('!document.querySelector("#zeichen-hinweis").hidden'),
    'Die Modusleiste sagt, dass der nächste Tipp zählt');
  await seite.klickeKarte(700, 560);
  await seite.warteAuf('window.fbp.store.projekt.strecken[0].bau.punkte.length === 5');
  await seite.warteAuf('!document.getElementById("punktkarte").hidden');
  b.pruefe(/Zusätzlicher Punkt/.test(await seite.text('#punktkarte .pk-titel') || ''),
    'Der neue Punkt steht als zusätzlicher auf dem Blatt');
  /* Was der Trupp nicht angetippt hat, steht auch nicht da: vorher trug jeder
     so aufgenommene Punkt „Trassenpunkt“, und wer an der Muffe unterbrochen
     wurde und „Fertig“ drückte, hatte eine Muffe als Trassenpunkt
     dokumentiert – als Aussage des Trupps, nicht als Lücke. */
  /* Der jüngste Punkt und nicht der letzte der Liste: einsortiert wird nach der
     Ordnung der Planung, ein zusätzlicher hängt sich neben seine Nachbarn. */
  const juengster = 'bau.punkte.slice().sort((a, b) => a.zeit < b.zeit ? -1 : 1).pop()';
  b.gleich(await bau(juengster + '.art'), 'offen',
    'Ein auf der Karte gesetzter Punkt kommt ohne Art');
  b.pruefe(/fehlt noch/.test(await seite.text('#punktkarte .pk-frage') || ''),
    'Das Blatt sagt, dass die Art noch fehlt');
  b.gleich(await seite.anzahl('#punktkarte .pk-chip[data-wert="offen"]'), 0,
    '„Art noch offen“ steht nicht als Chip zur Wahl – sie ist keine Antwort');
  await chipWaehlen('muffe');
  b.gleich(await bau(juengster + '.art'), 'muffe', 'Ein Tipp trägt die Art ein');
  await blattTaste('Löschen');
  b.gleich(await bau('bau.punkte.length'), 4, '„Löschen“ nimmt ihn wieder weg');

  b.abschnitt('Das Koordinaten-Popup bietet im Baumodus die Aufnahme an');
  await seite.auswerten(`
    const f = window.fbp; f.sl.auswahl = null; f.zl.auswahl = null; f.fl.auswahl = null;
    f.sl.zeichne(); return true;`);
  await seite.klickeKarte(640, 620);
  await seite.warteAuf('!!document.querySelector(".koord-popup [data-kp=ist]")');
  b.gleich(await seite.anzahl('.koord-popup [data-kp=strecke]'), 0,
    '„Neue Strecke ab hier“ steht im Baumodus nicht da');
  await seite.klick('.koord-popup [data-kp=ist]');
  await seite.warteAuf('window.fbp.store.projekt.strecken[0].bau.punkte.length === 5');
  b.gleich(await bau('bau.punkte.filter(pt => pt.quelle === "karte").length >= 1'), true,
    'Der Punkt kommt von der Karte');
  await seite.warteAuf('!document.getElementById("punktkarte").hidden');
  await blattTaste('Löschen');
  b.gleich(await bau('bau.punkte.length'), 4, 'Wieder vier Punkte');
  /* Zurück zum Stand vor diesem Abschnitt: der Bauabschnitt nimmt wieder auf,
     und genau ein Punkt – der zusätzliche – trägt ihn. Der Anfangspunkt trägt
     wieder seine Art; die Reserve war eine Probe. */
  await seite.klick('.ba-marke');
  b.gleich(await seite.anzahl('.ba-marke.aktiv'), 1, 'Der Bauabschnitt nimmt wieder auf');
  b.gleich(await bau('bau.punkte.filter(pt => pt.abschnitt).length'), 1,
    'Weiterhin trägt genau ein Punkt den Bauabschnitt');

  // ------------------------------------------------------------ Kontext der Aufnahme

  /* Eine zweite Strecke, in der Planung angelegt und umbenannt – zwei Schritte,
     die „↶“ im Baumodus nicht zurücknehmen darf. Sie liegt gut 5 km neben der
     ersten; ihr Punkt 3 steht 22 m hinter Punkt 2, damit es eine Stelle gibt,
     an der zwei offene Punkte in Ortungsnähe liegen. Am Ende des Abschnitts
     wird sie wieder entfernt: die Abschnitte danach zählen Strecken. */
  b.abschnitt('Die in der Planung gewählte Strecke wird die Baustrecke');
  const aktivVorher = await seite.auswerten(
    'return (await import("./js/baudoku.js")).bauabschnittAktivId();');
  await seite.klick('#btn-modus');
  const sued = await seite.auswerten(`
    const st = await import('./js/state.js');
    const f = window.fbp, a = f.store.projekt.strecken[0].punkte[0];
    let sid = null;
    f.store.aendern(p => {
      const s = st.neueStrecke(p);
      s.punkte.push(st.neuerPunkt(a.lat + 0.05, a.lng, 'start'),
        st.neuerPunkt(a.lat + 0.053, a.lng, 'muffe'),
        st.neuerPunkt(a.lat + 0.0532, a.lng, 'ziel'));
      p.strecken.push(s); sid = s.id;
    }, 'strecke');
    f.store.aendern(() => { f.store.strecke(sid).name = 'Strecke Süd'; }, 'strecke');
    f.sl.waehle(sid);
    const s = f.store.strecke(sid);
    return { sid, soll: JSON.stringify(s.punkte), p: s.punkte.map(x => ({ id: x.id, lat: x.lat, lng: x.lng })) };`);
  await seite.klick('#btn-modus');
  const sued2 = ausdruck => seite.auswerten(`
    const s = window.fbp.store.strecke(${JSON.stringify(sued.sid)});
    const bau = s && s.bau;
    return (${ausdruck});`);
  b.gleich(await seite.auswerten('return (await import("./js/baudoku.js")).baustrecke().id'),
    sued.sid, 'Die in der Planung gewählte Strecke ist im Baumodus die Baustrecke');
  b.pruefe(/Strecke Süd/.test(await seite.text('#bau-ziel') || ''),
    'Die Bauleiste nennt die Zielstrecke vor dem ersten Tipp');

  b.abschnitt('„Punkt hier“ neben einem geplanten Punkt schlägt ihn vor');
  /* 8 m neben Punkt 1, und der Ausschnitt steht 5 km daneben: nach der
     Aufnahme muss der Punkt im Bild sein. */
  await altern();
  await seite.standort(sued.p[0].lat + 0.00007, sued.p[0].lng, 6);
  await seite.auswerten(`window.fbp.karte.setView([${sued.p[0].lat - 0.05}, ${sued.p[0].lng}], 16,
    { animate: false }); return true;`);
  await seite.klick('#wz-punkt-hier');
  await seite.warteAuf('!document.getElementById("punktkarte").hidden', 10000);
  await seite.ruhe();
  b.gleich(await sued2('bau.punkte[0].sollPunkt'), sued.p[0].id,
    'Der Punkt in Ortungsnähe ist zugeordnet');
  b.gleich(await sued2('bau.punkte[0].art'), 'start', 'Er trägt die Art des Plans');
  b.gleich(await seite.anzahl('#punktkarte .pk-chip-vorschlag[aria-pressed="true"]'), 1,
    'Die Wahl steht gedrückt und als Vorschlag gezeichnet');
  /* „zugeordnet“ und nicht „vorgeschlagen“: Liste und Kopf zählen den Punkt
     im selben Augenblick als bestätigt, und das Kreuz behält die Zuordnung. */
  b.pruefe(/zugeordnet: Punkt 1.*Zuordnung ändern:/.test(await seite.text('#punktkarte .pk-zuordnung') || ''),
    'Das Blatt nennt sie „zugeordnet: Punkt 1“ und beschriftet die Chips mit „Zuordnung ändern:“');
  b.gleich(await seite.auswerten(
    'document.querySelector("#punktkarte .pk-zu").getAttribute("aria-label")'),
    'Schließen – Punkt bleibt', 'Das Kreuz sagt, dass der Punkt bleibt');
  b.gleich(await seite.anzahl('#punktkarte .pk-chip[data-wert=""]'), 1,
    '„zusätzlich“ steht einen Tipp daneben');
  b.pruefe(await seite.auswerten(`
    const s = window.fbp.store.strecke(${JSON.stringify(sued.sid)}), pt = s.bau.punkte[0];
    const k = window.fbp.karte, p = k.latLngToContainerPoint([pt.lat, pt.lng]);
    const r = k.getContainer().getBoundingClientRect();
    const blatt = document.getElementById('punktkarte').getBoundingClientRect();
    return p.x > 0 && p.x < r.width && p.y > 0 && r.top + p.y < blatt.top;`),
    'Der neue Punkt ist ins Bild gerückt, über dem Blatt');
  await chipWaehlen('');
  b.gleich(await sued2('bau.punkte[0].sollPunkt'), null, '„zusätzlich“ löst die Zuordnung');
  b.gleich(await sued2('bau.punkte[0].art'), 'offen', '… und nimmt die Art des Plans mit');
  await chipWaehlen(sued.p[0].id);
  b.gleich(await sued2('bau.punkte[0].art'), 'start',
    'Über die Punktkarte zugeordnet, trägt er die Art des Plans – wie über „◉ Hier“');
  b.gleich(await seite.anzahl('#punktkarte .pk-zuordnung'), 0,
    'Selbst gewählt, steht die Frage nicht mehr da');
  await blattTaste('Fertig');

  b.abschnitt('Ein zweiter Tipp während der Ortung startet keine zweite');
  await altern();
  await seite.standort(sued.p[0].lat + 0.0015, sued.p[0].lng, 6);
  const vorDoppel = await sued2('bau.punkte.length');
  const ortetText = await seite.auswerten(`
    const m = await import('./js/baukarte.js');
    m.punktHierAufnehmen();
    const t = document.getElementById('wz-punkt-hier').textContent;
    m.punktHierAufnehmen();
    return t;`);
  b.pruefe(/ortet/.test(ortetText), 'Der Knopf zeigt „ortet …“, solange die Ortung läuft');
  await seite.warteAuf('!document.getElementById("punktkarte").hidden', 10000);
  await new Promise(r => setTimeout(r, 400));
  b.gleich(await sued2('bau.punkte.length'), vorDoppel + 1, 'Genau ein neuer Punkt');
  b.pruefe(/Punkt hier/.test(await seite.text('#wz-punkt-hier') || ''),
    'Danach heißt der Knopf wieder „Punkt hier“');
  await blattTaste('Fertig');

  b.abschnitt('„Punkt hier“ nimmt eine frische Position');
  /* 60 m weiter, gleich hinterher: mit einer gemerkten Position lag der
     zweite Punkt auf dem ersten. */
  await altern();
  await seite.standort(sued.p[0].lat + 0.00204, sued.p[0].lng, 6);
  await seite.klick('#wz-punkt-hier');
  await seite.warteAuf(`window.fbp.store.strecke(${JSON.stringify(sued.sid)}).bau.punkte.length === ${vorDoppel + 2}`, 10000);
  b.pruefe(await sued2(`bau.punkte.some(pt => Math.abs(pt.lat - ${sued.p[0].lat + 0.00204}) < 1e-7)`),
    'Der Punkt liegt auf der neuen Position');
  await blattTaste('Fertig');

  b.abschnitt('Zwei offene Punkte in Ortungsnähe: gefragt, nicht vorgeschlagen');
  await altern();
  await seite.standort((sued.p[1].lat + sued.p[2].lat) / 2, sued.p[1].lng, 6);
  await seite.klick('#wz-punkt-hier');
  await seite.warteAuf(`window.fbp.store.strecke(${JSON.stringify(sued.sid)}).bau.punkte.length === ${vorDoppel + 3}`, 10000);
  await seite.warteAuf('!document.getElementById("punktkarte").hidden', 5000);
  b.gleich(await seite.anzahl('#punktkarte .pk-chip-vorschlag'), 0, 'Kein Vorschlag');
  await blattTaste('Fertig');
  b.pruefe(/Zuordnung \(Punkt [23] liegt/.test(
    await seite.auswerten('document.getElementById("hinweisbox").textContent') || ''),
    '„Fertig“ nennt die fehlende Zuordnung');

  b.abschnitt('„ohne Angabe“ führt zum Punkt');
  b.gleich(await seite.anzahl('#bau-summe button.bau-luecke'), 1, 'Die Zahl steht als Griff da');
  await seite.klick('#bau-summe button.bau-luecke');
  await seite.warteAuf('!document.getElementById("punktkarte").hidden', 3000);
  b.pruefe(/fehlt noch/.test(await seite.text('#punktkarte .pk-ist') || ''),
    'Das Blatt des Punktes ohne Art steht offen');
  await seite.taste('Escape');

  b.abschnitt('Ein Standort an einer anderen Strecke wird benannt');
  const ersteVorher = await bau('bau.punkte.length');
  const s1p2 = await seite.auswerten(
    'const pt = window.fbp.store.projekt.strecken[0].punkte[1]; return { lat: pt.lat, lng: pt.lng };');
  await altern();
  await seite.standort(s1p2.lat + 0.00005, s1p2.lng, 6);
  await seite.klick('#wz-punkt-hier');
  await seite.warteAuf('!!document.querySelector("#punktkarte .pk-andere")', 10000);
  b.pruefe(!/Stimmt die Ortung/.test(await seite.text('#punktkarte .pk-ist') || ''),
    'Statt „Stimmt die Ortung?“ steht da, an welcher Strecke der Standort liegt');
  await blattTaste('Zu ');
  b.gleich(await bau('bau.punkte.length'), ersteVorher + 1, 'Der Punkt hängt an der ersten Strecke');
  b.gleich(await seite.auswerten('return (await import("./js/baudoku.js")).baustrecke().id'),
    await seite.auswerten('window.fbp.store.projekt.strecken[0].id'),
    'Die Baustrecke wechselt mit');
  b.pruefe(/Strecke 1/.test(await seite.text('#bau-ziel') || ''),
    'Der Merker an der Bauleiste nennt sofort die neue Strecke');
  await seite.klick('#btn-undo');
  b.gleich(await bau('bau.punkte.length'), ersteVorher, '„↶“ hängt ihn wieder ab');
  b.pruefe(/^Umhängen nach „Strecke 1“ zurückgenommen/.test(
    await seite.auswerten('document.getElementById("hinweisbox").textContent') || ''),
    'Die Meldung nennt das Umhängen, nicht „Löschen eines Punktes“');
  b.gleich(await seite.auswerten('return (await import("./js/baudoku.js")).baustrecke().id'),
    sued.sid, '„↶“ stellt auch die Baustrecke zurück');
  b.pruefe(/Strecke Süd/.test(await seite.text('#bau-ziel') || ''),
    '… und der Merker nennt wieder die alte');
  await seite.klick('#btn-redo');
  b.gleich(await seite.auswerten('return (await import("./js/baudoku.js")).baustrecke().id'),
    await seite.auswerten('window.fbp.store.projekt.strecken[0].id'),
    '„↷“ hängt ihn samt Baustrecke wieder um');
  await seite.klick('#btn-undo');
  await seite.taste('Escape');

  b.abschnitt('Umhängen an eine Strecke, die anderen aufgetragen ist, fragt nach');
  /* Die erste Strecke wird dafür einem anderen Trupp aufgetragen – ohne
     Rückgängig-Schritt, damit „↶“ weiter unten an derselben Grenze hält. */
  const umVorher = await seite.auswerten(`
    const st = await import('./js/baudoku.js');
    const f = window.fbp, s = f.store.projekt.strecken[0];
    const vorher = { trupp: s.trupp || '', aktiv: st.bauabschnittAktivId() };
    f.store.aendern(() => { s.trupp = 'Trupp Nord'; }, 'strecke', { undo: false });
    st.bauabschnittAktivSetzen(null);
    return vorher;`);
  await altern();
  await seite.standort(s1p2.lat + 0.00005, s1p2.lng, 6);
  await seite.klick('#wz-punkt-hier');
  await seite.warteAuf('!!document.querySelector("#punktkarte .pk-andere")', 10000);
  await blattTaste('Zu ');
  b.gleich(await bau('bau.punkte.length'), ersteVorher, 'Der Tipp hängt noch nicht um');
  b.pruefe(/Trupp Nord/.test(await seite.text('#punktkarte .pk-umhaengen') || ''),
    'Das Blatt nennt, wem die Strecke aufgetragen ist, und fragt');
  const umWahl = await seite.auswerten(`
    const k = document.querySelector('#punktkarte .pk-umhaengen button');
    if (!k) return 'keine Antwort im Blatt';
    const s = window.fbp.store.projekt.strecken[0];
    const a = ((s.bau && s.bau.abschnitte) || []).find(x => k.textContent.includes(x.trupp || x.name));
    k.click();
    return a ? a.id : '';`);
  await seite.ruhe();
  b.gleich(await bau('bau.punkte.length'), ersteVorher + 1, 'Erst die Antwort hängt um');
  if (umWahl) {
    b.pruefe(await bau(`bau.punkte.some(pt => pt.abschnitt === ${JSON.stringify(umWahl)})`),
      'Und der Punkt trägt den gewählten Bauabschnitt');
  }
  await seite.klick('#btn-undo');
  await seite.taste('Escape');
  await seite.auswerten(`
    const st = await import('./js/baudoku.js');
    const f = window.fbp, s = f.store.projekt.strecken[0];
    f.store.aendern(() => { s.trupp = ${JSON.stringify(umVorher.trupp)}; }, 'strecke', { undo: false });
    st.bauabschnittAktivSetzen(${JSON.stringify(umVorher.aktiv)});
    return true;`);
  b.gleich(await bau('bau.punkte.length'), ersteVorher, '„↶“ nimmt auch dieses Umhängen zurück');

  b.abschnitt('Umhängen: ein Gerät mit fremdem Trupp bekommt keinen fremden Abschnitt angeboten');
  /* Paket T (T5): Gerät „3. FmTr“, der Strecke aufgetragen „1. FmTr und
     2. FmTr“. Vorher bot das Blatt „Für 1. FmTr“ und „Für 2. FmTr“ – jede
     Wahl trug unter fremdem Namen ein und ersetzte beim Planer deren Aufnahme. */
  const fremdUm = await seite.auswerten(`
    const st = await import('./js/baudoku.js');
    const f = window.fbp, s = f.store.projekt.strecken[0];
    const vorher = { trupp: s.trupp || '', aktiv: st.bauabschnittAktivId(), geraet: { ...st.truppAmGeraet() },
      abschnitte: JSON.stringify((s.bau && s.bau.abschnitte) || []) };
    f.store.aendern(() => {
      s.trupp = '1. FmTr und 2. FmTr';
      if (s.bau) s.bau.abschnitte = [];
    }, 'strecke', { undo: false });
    st.bauabschnittAktivSetzen(null);
    st.truppAmGeraetSetzen({ trupp: '3. FmTr', fuehrer: '' });
    return vorher;`);
  await altern();
  await seite.standort(s1p2.lat + 0.00005, s1p2.lng, 6);
  await seite.klick('#wz-punkt-hier');
  await seite.warteAuf('!!document.querySelector("#punktkarte .pk-andere")', 10000);
  await blattTaste('Zu ');
  const fremdBlatt = await seite.auswerten(`
    return { text: (document.querySelector('#punktkarte .pk-umhaengen')?.textContent || '').replace(/\\s+/g, ' '),
      knoepfe: [...document.querySelectorAll('#punktkarte .pk-umhaengen button')].map(k => k.textContent) };`);
  b.pruefe(/nicht aufgetragen/.test(fremdBlatt.text) && /„3\. FmTr“ anlegen/.test(fremdBlatt.text),
    'Das Blatt sagt „ihr seid nicht aufgetragen“ und fragt nach dem eigenen Abschnitt');
  b.gleich(fremdBlatt.knoepfe.join('|'), 'Ja, Abschnitt „3. FmTr“',
    'Zur Wahl steht nur der eigene, kein „Für 1. FmTr“');
  await seite.auswerten(`document.querySelector('#punktkarte .pk-umhaengen button').click(); return true;`);
  await seite.ruhe();
  b.pruefe(await bau(`bau.abschnitte.some(a => a.trupp === '3. FmTr') &&
    bau.punkte.some(pt => bau.abschnitte.find(a => a.id === pt.abschnitt)?.trupp === '3. FmTr')`),
    'Der Punkt hängt im neuen Abschnitt „3. FmTr“ der Zielstrecke');
  await seite.klick('#btn-undo');
  await seite.taste('Escape');
  await seite.auswerten(`
    const st = await import('./js/baudoku.js');
    const f = window.fbp, s = f.store.projekt.strecken[0];
    f.store.aendern(() => { s.trupp = ${JSON.stringify(fremdUm.trupp)};
      if (s.bau) s.bau.abschnitte = JSON.parse(${JSON.stringify(fremdUm.abschnitte)}); }, 'strecke', { undo: false });
    st.bauabschnittAktivSetzen(${JSON.stringify(fremdUm.aktiv)});
    st.truppAmGeraetSetzen(${JSON.stringify(fremdUm.geraet)});
    return true;`);

  b.abschnitt('Nach dem Neuladen: dieselbe Strecke, und ohne Abschnitt wird gefragt');
  const abschnittSued = await seite.auswerten(`
    const st = await import('./js/baudoku.js');
    const f = window.fbp, s = f.store.strecke(${JSON.stringify(sued.sid)});
    let a = null;
    f.store.aendern(() => { a = st.bauabschnittAnlegen(s); a.trupp = '2. FmTr'; }, 'bau');
    st.baustreckeSetzen(s.id);
    return a.id;`);
  await seite.warteAuf('!document.querySelector("#speicherstatus").classList.contains("offen")', 5000);
  await seite.neuLaden();
  await seite.warteAuf('!!window.fbp');
  b.gleich(await seite.auswerten('return (await import("./js/baudoku.js")).baustrecke().id'),
    sued.sid, 'Die Baustrecke überlebt das Neuladen');
  b.pruefe(/kein Bauabschnitt/.test(await seite.text('#bau-ziel') || ''),
    'Die Bauleiste sagt, dass kein Bauabschnitt gewählt ist');
  await altern();
  await seite.standort(sued.p[0].lat + 0.001, sued.p[0].lng, 6);
  await seite.klick('#wz-punkt-hier');
  await seite.warteAuf('!!document.querySelector("#punktkarte .pk-abschnitt")', 10000);
  await chipWaehlen(abschnittSued);
  b.pruefe(await sued2(`bau.punkte.some(pt => pt.abschnitt === ${JSON.stringify(abschnittSued)})`),
    'Ein Tipp in der Punktkarte gibt dem Punkt den Abschnitt');
  b.pruefe(/2\. FmTr/.test(await seite.text('#bau-ziel') || ''),
    'Und die Bauleiste nennt ihn von da an');
  await blattTaste('Fertig');

  b.abschnitt('„✓ wie geplant“ quittiert mit dem Rückweg');
  await seite.auswerten(`
    const z = document.querySelectorAll('.bp-zeile')[1];
    [...z.querySelectorAll('button')].find(x => x.textContent.includes('wie geplant')).click();
    return true;`);
  await seite.ruhe();
  b.pruefe(/↶/.test(await seite.auswerten('document.getElementById("hinweisbox").textContent') || ''),
    'Die Quittung nennt „↶“');
  const bestaetigt = `bau.punkte.some(pt => pt.sollPunkt === ${JSON.stringify(sued.p[1].id)})`;
  b.pruefe(await sued2(bestaetigt), 'Punkt 2 ist bestätigt');
  await seite.klick('#btn-undo');
  b.pruefe(!(await sued2(bestaetigt)), '„↶“ nimmt genau diese Bestätigung zurück');

  b.abschnitt('„↶“ hält im Baumodus an der Grenze zur Planung');
  for (let i = 0; i < 25; i++) await seite.klick('#btn-undo');
  b.gleich(await sued2('JSON.stringify(s.punkte)'), sued.soll,
    'Die geplanten Punkte der Strecke sind unverändert');
  b.gleich(await sued2('s.name'), 'Strecke Süd', 'Die Umbenennung aus der Planung bleibt');
  /* Die Grenze wird benannt, der Weg darüber nicht: „im Planungsmodus
     zurücknehmen“ lud den Trupp in die Planung ein. */
  const grenze = await seite.auswerten('document.getElementById("hinweisbox").textContent') || '';
  b.pruefe(/^Weiter zurück geht es hier nicht – der nächste Schritt gehört zur Planung \(Name von „Strecke Süd“\)/
    .test(grenze), `Die Meldung nennt die Grenze und den Schritt dahinter (${grenze})`);
  b.pruefe(!/Planungsmodus/.test(grenze), 'Und sie schickt nicht in den Planungsmodus');
  b.gleich(await sued2('bau ? bau.punkte.length : 0'), 0,
    'Die Aufnahmen an der Strecke sind zurückgenommen');
  b.gleich(await bau('bau.punkte.length'), ersteVorher,
    'Die Aufnahme der ersten Strecke aus diesem Lauf bleibt – sie liegt vor der Planung');

  b.abschnitt('Der Strecken-Reiter ändert im Baumodus den Plan nicht');
  await seite.klick('.reiter button[data-reiter="strecken"]');
  await seite.auswerten(`window.fbp.sl.waehle(${JSON.stringify(sued.sid)}); return true;`);
  await seite.ruhe();
  const griffe = await seite.auswerten(`
    const karte = [...document.querySelectorAll('#strecken-liste .eintrag')]
      .find(e => e.querySelector('.eintrag-koerper'));
    if (!karte) return 'keine offene Karte';
    const zu = e => !e || getComputedStyle(e).display === 'none' || !e.offsetParent;
    const knopfMit = t => [...karte.querySelectorAll('button')].find(b => b.textContent.includes(t));
    return JSON.stringify({
      weiter: zu(knopfMit('Weiterzeichnen')), umkehren: zu(knopfMit('Richtung umkehren')),
      loeschen: zu(knopfMit('Strecke löschen')), farbe: zu(karte.querySelector('.farbreihe')),
      kachel: zu(karte.querySelector('.leitungswahl')),
      punktWeg: [...karte.querySelectorAll('.pz-weg')].every(zu),
      hinweis: !zu(karte.querySelector('.bau-planhinweis')),
      bauauftrag: !zu(knopfMit('Bauauftrag')) });`);
  b.gleich(griffe, JSON.stringify({ weiter: true, umkehren: true, loeschen: true, farbe: true,
    kachel: true, punktWeg: true, hinweis: true, bauauftrag: true }),
    'Weiterzeichnen, Umkehren, Löschen, Farbe, Leitung und Punkt-✕ sind weg, der Bauauftrag bleibt');
  /* Name, von/nach, Trupp, Bemerkung, Punktart und Punktbezeichnung blieben in
     der vierten Runde Felder. Name und Punktart gehen in die Plan-Nr. ein –
     das zweite Öffnen desselben Links meldete danach „Plan hat sich geändert“.
     Einzig die Wahl des Koordinatenformats bleibt: sie ist Anzeige. */
  const planFelder = await seite.auswerten(`
    const karte = [...document.querySelectorAll('#strecken-liste .eintrag')]
      .find(e => e.querySelector('.eintrag-koerper'));
    return JSON.stringify({
      felder: [...karte.querySelectorAll('input, select, textarea')]
        .filter(e => e.getClientRects().length && !e.closest('.gruppen-kopf'))
        .map(e => (e.closest('label')?.querySelector('.feld-titel')?.textContent || e.className)),
      art: [...karte.querySelectorAll('.pz-lesen')].filter(e => e.getClientRects().length).length,
      punkte: karte.querySelectorAll('.punktzeile').length });`);
  const pf = JSON.parse(planFelder);
  b.gleich(pf.felder.join(', '), '', 'Im Baumodus ist kein Feld des Plans bedienbar');
  b.pruefe(pf.punkte > 0 && pf.art >= pf.punkte,
    `Die Punktart steht dort als Text (${pf.art} von ${pf.punkte} Zeilen)`);
  await seite.klick('#strecken-liste .koord-knopf');
  await seite.warteAuf('!document.getElementById("dialog").hidden');
  b.gleich(await seite.anzahl('#kd-neu'), 0, 'Die Koordinate eines Punktes ist nur abzulesen');
  await seite.taste('Escape');

  b.abschnitt('Strom und Richtfunk sind im Baumodus nur zu lesen');
  /* Die Felder für Netzform, Last, Aufbauplätze, Band und Kanal blieben in der
     fünften Runde stehen, dazu „Duplizieren“, „Link an den Bautrupp“ und
     „Adresse suchen, Platz setzen“, das den geplanten Endpunkt verschob – und
     mit ihm die Plan-Nr. Am Bauort wird der Plan gelesen, nicht geändert. */
  for (const [art, erwartet] of [['strom', /Netzform/], ['richtfunk', /Frequenzband|Band /]]) {
    const gelesen = JSON.parse(await seite.auswerten(`
      const f = window.fbp, sid = ${JSON.stringify(sued.sid)};
      /* Ohne \`aendern\`: ein Schritt mehr im Verlauf verschöbe die Rückgängig-
         Prüfungen weiter unten um genau diesen. */
      const ui = await import('./js/ui.js');
      const alt = f.store.strecke(sid).kabeltyp;
      f.store.strecke(sid).kabeltyp = ${JSON.stringify(art)};
      f.sl.waehle(null); f.sl.waehle(sid); ui.zeichneStreckenListe();
      await new Promise(r => setTimeout(r, 300));
      const karte = [...document.querySelectorAll('#strecken-liste .eintrag')]
        .find(e => e.querySelector('.eintrag-koerper'));
      const sicht = e => e.getClientRects().length > 0;
      const r = {
        felder: [...karte.querySelectorAll('input, select, textarea')]
          .filter(e => sicht(e) && !e.closest('.gruppen-kopf') && !e.matches('input[type=range]')).length,
        knoepfe: [...karte.querySelectorAll('button')].filter(sicht).map(x => x.textContent.trim())
          .filter(t => /Duplizieren|Link an den Bautrupp|Adresse suchen|als zwei Teilstrecken/.test(t)),
        text: [...karte.querySelectorAll('.nur-baumodus')].filter(sicht).map(x => x.textContent).join(' | ')
      };
      f.store.strecke(sid).kabeltyp = alt; ui.zeichneStreckenListe();
      return JSON.stringify(r);`));
    b.gleich(gelesen.felder, 0, `${art}: im Baumodus ist kein Feld bedienbar`);
    b.gleich(gelesen.knoepfe.join(', '), '', `${art}: Duplizieren, Link und Platzsuche fehlen`);
    b.pruefe(erwartet.test(gelesen.text), `${art}: die Angaben stehen als Text da (${gelesen.text.slice(0, 80)})`);
  }

  /* Aufräumen: die zweite Strecke geht, die erste wird wieder Baustrecke, und
     ihr Abschnitt nimmt wieder auf – wie vor diesem Abschnitt. */
  await seite.klick('#btn-modus');
  await seite.auswerten(`
    const st = await import('./js/baudoku.js');
    const f = window.fbp;
    f.store.aendern(p => {
      p.strecken = p.strecken.filter(s => s.id !== ${JSON.stringify(sued.sid)});
    }, 'strecke');
    f.sl.waehle(null);
    st.baustreckeSetzen(f.store.projekt.strecken[0].id);
    return true;`);
  await seite.auswerten(`(await import('./js/baudoku.js')).bauabschnittAktivSetzen(
    ${JSON.stringify(aktivVorher)}); return true;`);
  await seite.klick('#btn-modus');
  b.gleich(await seite.anzahl('.ba-marke.aktiv'), 1, 'Der Bauabschnitt der ersten Strecke nimmt wieder auf');

  // ------------------------------------------------------------ Schmalansicht

  b.abschnitt('Schmalansicht mit Berührung');
  await seite.schmal(390, 844);
  await seite.warteAuf('true');
  b.pruefe(await seite.sichtbar('#ansicht-wechsel'), 'Der Umschalter Liste/Karte steht');
  b.pruefe(await seite.sichtbar('#btn-modus'), 'Der Moduswechsel bleibt erreichbar');
  const reiterBreite = await seite.auswerten(`
    const r = document.querySelector('.reiter');
    return r.scrollWidth <= r.clientWidth + 1;`);
  b.pruefe(reiterBreite, 'Die Reiterreihe passt ins Fenster, ohne waagerecht zu rollen');
  b.pruefe(await seite.auswerten(`
    const k = [...document.querySelectorAll('.bp-zeile .knopf.bau-taste')];
    return k.length === 0 || k.every(x => x.getBoundingClientRect().height >= 44);`),
    'Die Griffe sind mindestens 44 px hoch');
  b.pruefe(await seite.auswerten('document.documentElement.scrollWidth <= window.innerWidth + 1'),
    'Die Seite rollt nicht waagerecht');
  /* Jedes Raster einzeln, nicht nur die Seite als ganze: ein Raster, das aus
     dem Fenster läuft, bekommt oft eine eigene Rollleiste, und die Seite
     darüber bleibt dann ruhig. Genau so fällt am Bauort die rechte Spalte
     eines Feldes unter den Daumen.

     Acht Bildpunkte Spielraum, und zwar aus einem bestimmten Grund: bei
     Bedienung mit dem Finger erweitert `.mini-knopf` seine Trefferfläche über
     ein `::after` mit `inset: -4px` nach allen Seiten. Das steht absichtlich
     über dem Rand des Knopfes und ist kein Überlauf des Rasters. Ein
     Schwellenwert von einem Bildpunkt meldete deshalb jede Zeile mit einem
     Löschgriff. */
  const ueberbreit = await seite.auswerten(`
    return [...document.querySelectorAll('#bau-liste .feldgruppe, #bau-liste [class*="raster"], ' +
      '#bau-liste .ba-felder, #bau-liste .bp-felder, #bau-liste .pz-felder, ' +
      '#bau-liste .bu-felder, #bau-liste .mat-freizeile, #bau-liste .bm-zeile')]
      .filter(e => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 8)
      .map(e => e.className + ' (' + e.scrollWidth + '/' + e.clientWidth + ')').join(' | ');`);
  b.gleich(ueberbreit, '', 'Kein Feldraster im Baumodus läuft aus dem Fenster');

  b.abschnitt('Zwei schnelle Tipps auf „Punkt hier“ lassen das Blatt offen');
  /* Echte Fingertipps und nicht `click()`: bei schneller Ortung schlug das
     Blatt dort auf, wo „Punkt hier“ stand, und der zweite Tipp eines
     Doppeltipps traf „Fertig“. 150 ms ist ein Doppeltipp mit Handschuh. */
  await seite.auswerten('document.getElementById("aw-karte").click(); return true;');
  await new Promise(r => setTimeout(r, 450));
  const vorTipps = await bau('bau.punkte.length');
  const ph = await seite.auswerten(`
    const r = document.getElementById('wz-punkt-hier').getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };`);
  await seite.tippe(ph.x, ph.y);
  await new Promise(r => setTimeout(r, 150));
  await seite.tippe(ph.x, ph.y);
  await seite.warteAuf('!document.getElementById("punktkarte").hidden', 10000);
  await new Promise(r => setTimeout(r, 500));
  b.pruefe(await punktkarte(), 'Das Blatt steht nach dem zweiten Tipp offen');
  b.gleich(await bau('bau.punkte.length'), vorTipps + 1, 'Und es ist genau ein Punkt entstanden');
  await blattTaste('Löschen');

  // ------------------------------------------------------------ Doppeltipps mit dem Finger

  /* Alles hier mit echten Fingertipps (`seite.tippe`): die Sperren gelten nur
     dem, was ein Finger auslöst, und ein `click()` aus der Prüfung ginge
     durch jede von ihnen hindurch. */
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const mitte = wahl => seite.auswerten(`
    const e = ${wahl};
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };`);

  b.abschnitt('Ein Doppeltipp auf „Fertig“ trifft nicht die Bauleiste darunter');
  const vorFertig = await bau('bau.punkte.length');
  const idsVorFertig = await bau('JSON.stringify(bau.punkte.map(pt => pt.id))');
  await seite.klick('#wz-punkt-hier');
  await seite.warteAuf('!document.getElementById("punktkarte").hidden', 10000);
  await warte(500);
  /* Wo der zweite Tipp landet, hängt an der Fenstergröße: bei 360×740 lag
     unter „Fertig“ „Punkt hier“, bei 390×844 knapp darüber. Hier trifft er
     „Punkt hier“ selbst – der Griff, der den Phantompunkt anlegte. */
  const fertigOrt = await mitte(`document.querySelector('#punktkarte .pk-abschluss button')`);
  await seite.tippe(fertigOrt.x, fertigOrt.y);
  const hierOrt = await mitte(`document.getElementById('wz-punkt-hier')`);
  b.pruefe(!!hierOrt && hierOrt.x > 0, 'Nach dem Schließen steht „Punkt hier“ wieder da');
  await seite.tippe(hierOrt.x, hierOrt.y);
  /* Geschluckt wird er nicht mehr stumm: der Knopf blitzt kurz auf, damit
     ein gewollter schneller Tipp nicht für einen defekten Griff gehalten
     wird. Gemessen unmittelbar nach dem Tipp – der Wink dauert eine halbe
     Sekunde. */
  b.pruefe(await seite.auswerten(`document.getElementById('wz-punkt-hier').classList.contains('tipp-wink')`),
    'Der geschluckte Tipp lässt „Punkt hier“ kurz aufblitzen');
  await warte(600);
  /* Eine Sekunde und nicht 0,45: unter der Kuppe, die eben getippt hat, war
     der Wink vorbei, ehe sie den Knopf freigab. */
  b.pruefe(await seite.auswerten(`document.getElementById('wz-punkt-hier').classList.contains('tipp-wink')`),
    'Der Wink steht nach 600 ms noch (er dauert eine Sekunde)');
  b.gleich(await bau('bau.punkte.length'), vorFertig + 1, 'Der zweite Tipp legt keinen zweiten Punkt an');
  b.pruefe(!(await punktkarte()), 'Das Blatt bleibt zu');
  const karteOrt = await mitte(`document.getElementById('wz-punkt-karte')`);
  /* Die Tippsperre ist vorbei; dass hier an derselben Stelle ein zweiter Punkt
     aufgenommen wird, hält erst die Pause von sechs Sekunden auf (Fall unten). */
  await altern();
  await seite.tippe(hierOrt.x, hierOrt.y);
  await seite.warteAuf('!document.getElementById("punktkarte").hidden', 10000);
  b.gleich(await bau('bau.punkte.length'), vorFertig + 2, 'Nach der Frist nimmt „Punkt hier“ wieder an');
  await warte(500);
  const fertig2 = await mitte(`document.querySelector('#punktkarte .pk-abschluss button')`);
  await seite.tippe(fertig2.x, fertig2.y);
  await seite.tippe(karteOrt.x, karteOrt.y);
  await warte(300);
  b.pruefe(await seite.auswerten('!window.fbp.sl.istSetzModus'),
    'Auch „Auf Karte“ startet nach „Fertig“ nicht still den Setzmodus');
  await warte(300);
  await seite.tippe(karteOrt.x, karteOrt.y);
  await warte(200);
  b.pruefe(await seite.auswerten('!!window.fbp.sl.istSetzModus'), '… und danach wieder an');
  await seite.auswerten(`document.querySelector('#zeichen-hinweis [data-akt=abbruch]').click(); return true;`);
  await warte(200);
  /* Aufräumen: die zwei Punkte dieses Abschnitts gehen wieder. */
  await seite.auswerten(`const f = window.fbp, s = f.store.projekt.strecken[0];
    const ids = new Set(${idsVorFertig});
    f.store.aendern(() => { s.bau.punkte = s.bau.punkte.filter(pt => ids.has(pt.id)); }, 'bau');
    return true;`);
  await seite.warteAuf(`window.fbp.store.projekt.strecken[0].bau.punkte.length === ${vorFertig + 0}`, 3000);

  b.abschnitt('Ein Doppeltipp auf „Punkt hier“ im Bau-Reiter legt keinen zweiten Punkt an');
  /* Runde 9: zwei deckungsgleiche Punkte, 90 bis 215 ms auseinander. Die Sperre
     „Position wird noch ermittelt“ hält nur, solange die Ortung läuft – liefert
     das Gerät sofort (Fix aus dem Zwischenspeicher), kam der zweite Tipp danach
     durch. Hier liefert die Ortung im selben Augenblick, und beide Tipps fallen
     in einen Takt. */
  await altern();
  const vorDoppeltipp = await bau('bau.punkte.length');
  const idsVorDoppeltipp = await bau('JSON.stringify(bau.punkte.map(pt => pt.id))');
  await seite.auswerten(`
    const s = window.fbp.store.projekt.strecken[0];
    const p = s.punkte[0];
    navigator.geolocation.getCurrentPosition = ok =>
      ok({ coords: { latitude: p.lat + 0.00002, longitude: p.lng, accuracy: 6 } });
    const knopf = [...document.querySelectorAll('.bau-punkte button')]
      .find(k => /Punkt hier/.test(k.textContent));
    knopf.click(); knopf.click();
    return true;`);
  await seite.ruhe();
  b.gleich(await bau('bau.punkte.length'), vorDoppeltipp + 1, 'Zwei Tipps im selben Takt ergeben einen Punkt');
  b.pruefe(/^Gerade aufgenommen/.test(
    await seite.auswerten('document.getElementById("hinweisbox").textContent') || ''),
    'Der zweite Tipp wird mit „Gerade aufgenommen“ beantwortet');
  await seite.auswerten('delete navigator.geolocation.getCurrentPosition; return true;');
  await seite.taste('Escape');
  await seite.auswerten(`const f = window.fbp, s = f.store.projekt.strecken[0];
    const ids = new Set(${idsVorDoppeltipp});
    f.store.aendern(() => { s.bau.punkte = s.bau.punkte.filter(pt => ids.has(pt.id)); }, 'bau');
    return true;`);
  await seite.ruhe();
  b.gleich(await bau('bau.punkte.length'), vorDoppeltipp, 'Aufgeräumt');

  b.abschnitt('Ein zweiter „Punkt hier“ an derselben Stelle heißt „eben schon aufgenommen“');
  /* Ab Runde 9 nimmt die Aufnahme an derselben Stelle (unter 3 m) binnen sechs
     Sekunden keinen zweiten Punkt auf – das fängt der Fall davor. Der Zwilling
     im Blatt bleibt für die Ortung, die ein paar Meter daneben ansetzt: vier
     Meter, innerhalb der Genauigkeit von 6 m. */
  await altern();
  await seite.standort(sued.p[0].lat + 0.001, sued.p[0].lng, 6);
  await seite.klick('#wz-punkt-hier');
  await seite.warteAuf(`window.fbp.store.projekt.strecken[0].bau.punkte.length === ${vorFertig + 1}`, 10000);
  await seite.warteAuf('!document.getElementById("punktkarte").hidden', 5000);
  await blattTaste('Fertig');
  await seite.standort(sued.p[0].lat + 0.001 + 0.000036, sued.p[0].lng, 6);
  await seite.klick('#wz-punkt-hier');
  await seite.warteAuf(`window.fbp.store.projekt.strecken[0].bau.punkte.length === ${vorFertig + 2}`, 10000);
  await seite.warteAuf('!document.getElementById("punktkarte").hidden', 5000);
  const zwilling = await seite.text('#punktkarte .pk-ist') || '';
  b.pruefe(/Eben schon aufgenommen \((Punkt \d+|zusätzlicher Punkt), vor \d+ s\)/.test(zwilling),
    'Das Blatt nennt den Punkt, der eben schon aufgenommen wurde, samt Sekunden');
  b.pruefe(!/Stimmt die Ortung/.test(zwilling), 'und verdächtigt nicht die Ortung');
  await blattTaste('Diesen wieder löschen');
  b.gleich(await bau('bau.punkte.length'), vorFertig + 1, '„Diesen wieder löschen“ nimmt den doppelten weg');
  b.pruefe(await punktkarte(), 'und das Blatt zeigt den ersten');

  b.abschnitt('Ein Kartentipp gleich nach dem Aufschlagen schließt das Blatt nicht');
  /* Quer und auf dem Tablet steht das Blatt seitlich, und der zweite Tipp
     eines Doppeltipps auf „Punkt hier“ traf die Karte daneben. Hier wird das
     Blatt aus dem Programm aufgeschlagen und gleich danach neben ihm getippt. */
  await blattTaste('Fertig');
  const nebenBlatt = await seite.auswerten(`
    const m = await import('./js/baukarte.js');
    const s = window.fbp.store.projekt.strecken[0];
    m.punktkarteOeffnen(s, { ist: s.bau.punkte[0] });
    /* Die Oberkante aus dem Satz und nicht aus dem Rechteck: das Blatt läuft
       gerade von unten ein, und sein Rechteck steht noch tiefer. */
    const pk = document.getElementById('punktkarte');
    const oben = pk.offsetParent.getBoundingClientRect().top + pk.offsetTop;
    for (let y = oben - 10; y > 0; y -= 6) {
      for (let x = 30; x < innerWidth - 30; x += 15) {
        const e = document.elementFromPoint(x, y);
        if (e && (e.classList.contains('leaflet-tile') || e.id === 'karte' ||
            e.classList.contains('leaflet-tile-container'))) return { x, y };
      }
    }
    return null;`);
  b.pruefe(!!nebenBlatt, `Über dem Blatt liegt freie Karte (${JSON.stringify(nebenBlatt)})`);
  if (nebenBlatt) {
    await seite.tippe(nebenBlatt.x, nebenBlatt.y);
    await warte(100);
    b.pruefe(await punktkarte(), 'Der Tipp in den ersten Augenblicken lässt das Blatt offen');
    await warte(450);
    await seite.tippe(nebenBlatt.x, nebenBlatt.y);
    await warte(150);
    b.pruefe(!(await punktkarte()), 'Danach schließt ein Kartentipp es wie bisher');
  }
  b.pruefe(await seite.auswerten(`const h = document.getElementById('hinweisbox');
    return h.hidden || !/ermittelt/.test(h.textContent) || h.classList.contains('geht');`),
    '„Position wird ermittelt …“ steht nach der Aufnahme nicht mehr');
  /* Aufräumen: die Fälle weiter unten zählen die Punkte der ersten Strecke. */
  await seite.auswerten(`const f = window.fbp, s = f.store.projekt.strecken[0];
    const ids = new Set(${idsVorFertig});
    f.store.aendern(() => { s.bau.punkte = s.bau.punkte.filter(pt => ids.has(pt.id)); }, 'bau');
    return true;`);

  b.abschnitt('Quer: ein zweiter Tipp nach „✓ wie geplant“ bestätigt den nächsten Punkt nicht blind');
  /* Im Querformat rollte die Liste nach der Bestätigung rund 110 px weiter, der
     nächste offene Punkt stand unter derselben Fingerstelle, und ein zweiter
     Tipp nach 580 ms bestätigte ihn – „Punkte 2 und 3 bestätigt“, eine falsche
     Ist-Eintragung. Jetzt rollt die Liste nur, wenn der Kopf der nächsten Zeile
     nicht im Bild ist, quer gilt eine Sperre von 700 ms, und ein Tipp auf eine
     eben bestätigte Zeile blitzt auf und sagt „schon bestätigt“, statt die
     Zeile still aufzuklappen. */
  const bauVorQuer = await seite.auswerten(`return JSON.stringify(window.fbp.store.projekt.strecken[0].bau)`);
  /* Mit leerem Bestand, damit mindestens drei Zeilen offen sind. */
  await seite.auswerten(`const s = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { s.bau.punkte = []; }, 'bau', { undo: false });
    return true;`);
  await seite.ruhe();
  await seite.schmal(844, 390);
  await warte(400);
  await seite.auswerten('document.getElementById("aw-liste").click(); return true;');
  await warte(700);
  const offeneZeile = () => seite.auswerten(`
    const z = document.querySelector('#bau-liste .bp-zeile:not(.bestaetigt)');
    z.scrollIntoView({ block: 'center' });
    const k = [...z.querySelectorAll('button')].find(x => x.textContent.includes('wie geplant'));
    const r = k.getBoundingClientRect();
    return { pid: z.dataset.pid, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };`);
  await warte(400);
  const bestaetigte = () => seite.anzahl('#bau-liste .bp-zeile.bestaetigt');
  const querVor = await bestaetigte();
  const querZiel = await offeneZeile();
  await seite.tippe(querZiel.x, querZiel.y);
  await warte(580);
  await seite.tippe(querZiel.x, querZiel.y);
  await warte(200);
  b.gleich(await bestaetigte(), querVor + 1,
    'Der zweite Tipp nach 580 ms an derselben Stelle bestätigt keinen zweiten Punkt');
  const eben = await seite.auswerten(`
    const z = document.querySelector('#bau-liste .bp-zeile[data-pid=' + JSON.stringify(${JSON.stringify(querZiel.pid)}) + ']');
    const a = z.querySelector('.bp-auf'); const r = a.getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2),
             sichtbar: r.top >= 0 && r.bottom <= innerHeight };`);
  if (!eben.sichtbar) {
    await seite.auswerten(`document.querySelector('#bau-liste .bp-zeile[data-pid=' + JSON.stringify(${JSON.stringify(querZiel.pid)}) + ']').scrollIntoView({ block: 'center' }); return true;`);
    await warte(400);
  }
  const eben2 = await seite.auswerten(`
    const z = document.querySelector('#bau-liste .bp-zeile[data-pid=' + JSON.stringify(${JSON.stringify(querZiel.pid)}) + ']');
    const r = z.querySelector('.bp-auf').getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };`);
  /* Die erste Bestätigung liegt jetzt rund eine Sekunde zurück – innerhalb der
     Frist, in der ein Tipp auf die bestätigte Zeile noch zum Rhythmus gehört. */
  await seite.tippe(eben2.x, eben2.y);
  const winkTipp = await seite.auswerten(`
    return { wink: !!document.querySelector('#bau-liste .tipp-wink'),
             zu: document.querySelector('#bau-liste .bp-zeile[data-pid=' + JSON.stringify(${JSON.stringify(querZiel.pid)}) + ']').classList.contains('zu'),
             pille: document.getElementById('hinweisbox').textContent };`);
  b.pruefe(winkTipp.wink && winkTipp.zu && /schon bestätigt/.test(winkTipp.pille),
    `Ein Tipp auf die eben bestätigte Zeile blitzt auf, klappt nichts auf und sagt „schon bestätigt“ („${winkTipp.pille}“)`);
  await seite.auswerten(`const s = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { s.bau = JSON.parse(${JSON.stringify(bauVorQuer)}); }, 'bau', { undo: false });
    return true;`);
  await seite.schmal(390, 844);
  await warte(400);
  await seite.auswerten('document.getElementById("aw-karte").click(); return true;');
  await warte(450);

  b.abschnitt('Ein Dialog nimmt im ersten Augenblick keinen Fingertipp auf seine Fußknöpfe an');
  /* Die Löschrückfrage schlug dort auf, wo eben das ✕ stand, und ein
     Doppeltipp auf das Kreuz bestätigte sie. */
  await seite.auswerten(`
    const ui = await import('./js/ui.js');
    window._probeGeloescht = 0;
    ui.dialog({ titel: 'Probe löschen?', inhalt: '<p>Probe</p>',
      fuss: [{ text: 'Abbrechen' }, { text: 'Löschen', gefahr: true,
               tun: () => { window._probeGeloescht++; } }] });
    return true;`);
  const loeschOrt = await mitte(`document.querySelector('#dialog-fuss .knopf.gefahr')`);
  await seite.tippe(loeschOrt.x, loeschOrt.y);
  b.pruefe(await seite.auswerten('!document.getElementById("dialog").hidden && window._probeGeloescht === 0'),
    'Ein Tipp gleich nach dem Öffnen bestätigt nicht');
  await warte(450);
  await seite.tippe(loeschOrt.x, loeschOrt.y);
  b.pruefe(await seite.auswerten('document.getElementById("dialog").hidden && window._probeGeloescht === 1'),
    'Danach wirkt der Knopf wie gewohnt');

  b.abschnitt('Ein Doppeltipp auf „✓ wie geplant“ bestätigt genau einen Punkt');
  /* Die Liste rollt nach der Bestätigung den nächsten offenen Punkt unter den
     Finger. Für diesen Abschnitt sind die drei geplanten Punkte offen; was
     vorher dastand, kommt danach zurück – beides ohne Rückgängig-Schritt. */
  const bauGemerkt = await bau('JSON.stringify(bau)');
  await seite.auswerten(`const f = window.fbp, s = f.store.projekt.strecken[0];
    f.store.aendern(() => { s.bau.punkte = []; }, 'bau', { undo: false }); return true;`);
  await seite.auswerten('document.getElementById("aw-liste").click(); return true;');
  await seite.klick('.reiter button[data-reiter="bau"]');
  await warte(400);
  const wieGeplant = `[...document.querySelectorAll('#bau-liste .bp-zeile:not(.bestaetigt) button')]
    .find(x => x.textContent.includes('wie geplant'))`;
  await seite.auswerten(`${wieGeplant}.scrollIntoView({ block: 'center' }); return true;`);
  await warte(300);
  const wgOrt = await mitte(wieGeplant);
  await seite.tippe(wgOrt.x, wgOrt.y);
  await warte(150);
  await seite.tippe(wgOrt.x, wgOrt.y);
  await warte(500);
  b.gleich(await bau('bau.punkte.filter(pt => pt.sollPunkt).length'), 1,
    'Der zweite Tipp bestätigt nicht den nächsten Punkt');
  /* Und wenn doch zwei kurz hintereinander kommen – aus dem Programm, also an
     der Sperre vorbei –, nennt die Pille beide. */
  await seite.auswerten(`${wieGeplant}.click(); return true;`);
  b.pruefe(/^Punkte \d+ und \d+ bestätigt/.test(
    await seite.auswerten('document.getElementById("hinweisbox").textContent') || ''),
    'Zwei Bestätigungen kurz hintereinander nennt die Pille beide');

  /* Runde 9: hochkant kam ein zweiter Tipp nach 450 bis 850 ms durch die kurze
     Tippsperre und bestätigte blind den Punkt, den die Liste unter dieselbe
     Fingerstelle gerollt hatte. Die Sperre zu verlängern bremste das
     rhythmische Weitertippen; es zählt der Ort: derselbe Fleck binnen 1,2 s
     nach einer Bestätigung ist der Nachhall, der Tipp danach oder anderswo
     Absicht. Wieder von drei offenen Punkten aus; am Ende stehen zwei da, wie
     vor diesem Fall. */
  await seite.auswerten(`const f = window.fbp, s = f.store.projekt.strecken[0];
    f.store.aendern(() => { s.bau.punkte = []; }, 'bau', { undo: false }); return true;`);
  await warte(1500);
  await seite.auswerten(`${wieGeplant}.scrollIntoView({ block: 'center' }); return true;`);
  await warte(300);
  const folgeOrt = await mitte(wieGeplant);
  await seite.tippe(folgeOrt.x, folgeOrt.y);
  await warte(450);
  /* Die Liste wird so gerollt, wie sie es im Beharrungszustand von selbst tut:
     der nächste Griff steht unter der Fingerstelle von eben. */
  const ersterNachher = await mitte(wieGeplant);
  await seite.auswerten(`const k = document.querySelector('.reiter-inhalt.aktiv');
    k.style.scrollBehavior = 'auto'; k.scrollTop += ${Math.round(ersterNachher.y - folgeOrt.y)}; return true;`);
  const naechster = await mitte(wieGeplant);
  const ortAbstand = naechster ? Math.hypot(naechster.x - folgeOrt.x, naechster.y - folgeOrt.y) : 999;
  b.pruefe(ortAbstand <= 24,
    `Der nächste „✓ wie geplant“ steht unter der Fingerstelle von eben (${Math.round(ortAbstand)} px)`);
  if (ortAbstand <= 24) {
    await seite.tippe(folgeOrt.x, folgeOrt.y);
    await warte(100);
    b.gleich(await bau('bau.punkte.filter(pt => pt.sollPunkt).length'), 1,
      'Ein Tipp nach der Tippsperre, aber an derselben Stelle binnen 1,2 s, bestätigt nicht blind');
    b.pruefe(/^Punkt \d+ ist schon bestätigt – für Punkt \d+ noch einmal tippen/.test(
      await seite.auswerten('document.getElementById("hinweisbox").textContent') || ''),
      'Die Pille sagt, warum nichts geschah');
    await warte(1300);
    const spaeter = await mitte(wieGeplant);
    await seite.tippe(spaeter.x, spaeter.y);
    b.gleich(await bau('bau.punkte.filter(pt => pt.sollPunkt).length'), 2,
      'Nach 1,2 s gilt derselbe Tipp wieder');
  }

  b.abschnitt('Eine späte Ortung reißt nicht aus dem, was inzwischen getan wird');
  /* Die Ortung des Geräts wird hier verzögert nachgestellt: sie antwortet
     erst nach 900 ms, und dazwischen geschieht etwas anderes. */
  const ortungVerzoegern = (ms, lat, lng) => seite.auswerten(`
    navigator.geolocation.getCurrentPosition = (ok) => setTimeout(() => ok({
      coords: { latitude: ${lat}, longitude: ${lng}, accuracy: 6 } }), ${ms});
    return true;`);
  const offenerPunkt = await seite.auswerten(`const s = window.fbp.store.projekt.strecken[0];
    const belegt = new Set(s.bau.punkte.map(pt => pt.sollPunkt));
    const pt = s.punkte.find(x => !belegt.has(x.id));
    return { id: pt.id, lat: pt.lat, lng: pt.lng };`);
  await ortungVerzoegern(900, offenerPunkt.lat + 0.0003, offenerPunkt.lng);
  await seite.auswerten('document.getElementById("aw-karte").click(); return true;');
  await warte(400);
  const vorSpaet = await bau('bau.punkte.length');
  await seite.klick('#wz-punkt-hier');
  await seite.auswerten('document.getElementById("aw-liste").click(); return true;');
  await seite.warteAuf(`window.fbp.store.projekt.strecken[0].bau.punkte.length === ${vorSpaet + 1}`, 5000);
  await warte(200);
  b.pruefe(await seite.auswerten('!document.body.classList.contains("seite-zu")'),
    'Wer inzwischen in die Liste gewechselt hat, bleibt dort');
  b.pruefe(!(await punktkarte()), 'Es schlägt kein Blatt auf');
  b.pruefe(/aufgenommen/.test(await seite.auswerten('document.getElementById("hinweisbox").textContent') || ''),
    'Die Pille sagt still, dass der Punkt steht');
  await seite.auswerten(`const f = window.fbp, s = f.store.projekt.strecken[0];
    f.store.aendern(() => { s.bau.punkte = s.bau.punkte.filter(pt => pt.quelle !== 'standort'); },
      'bau', { undo: false });
    return true;`);
  /* „◉ Hier“ im Blatt des geplanten Punktes, und gleich danach „✓ Wie
     geplant“: die spätere ausdrückliche Wahl gilt. */
  await seite.auswerten('document.getElementById("aw-karte").click(); return true;');
  await warte(400);
  await seite.auswerten(`const m = await import('./js/baukarte.js');
    const s = window.fbp.store.projekt.strecken[0];
    m.punktkarteOeffnen(s, { soll: s.punkte.find(x => x.id === ${JSON.stringify(offenerPunkt.id)}) });
    return true;`);
  await blattTaste('◉ Hier');
  b.pruefe(/ortet/.test(await seite.text('#punktkarte .pk-tasten') || ''),
    '„◉ Hier“ im Blatt zeigt „ortet …“, solange die Ortung läuft');
  await blattTaste('Wie geplant');
  await warte(1100);
  b.gleich(await bau(`(bau.punkte.find(pt => pt.sollPunkt === ${JSON.stringify(offenerPunkt.id)}) || {}).quelle`),
    'plan', 'Die Bestätigung bleibt – die späte Ortung überschreibt sie nicht');
  b.pruefe(/verworfen/.test(await seite.auswerten('document.getElementById("hinweisbox").textContent') || ''),
    'und die Pille sagt, dass die Ortung verworfen wurde');
  await seite.auswerten('delete navigator.geolocation.getCurrentPosition; return true;');
  await seite.taste('Escape');
  await seite.auswerten(`const f = window.fbp, s = f.store.projekt.strecken[0];
    f.store.aendern(() => { s.bau = JSON.parse(${JSON.stringify(bauGemerkt)}); }, 'bau', { undo: false });
    return true;`);

  b.abschnitt('Ein Fehlschlag der Ortung: das Blatt spricht, die Pille schweigt');
  await seite.auswerten(`navigator.geolocation.getCurrentPosition = (ok, fehler) =>
    setTimeout(() => fehler({ code: 2 }), 50); return true;`);
  await seite.klick('#wz-punkt-hier');
  await seite.warteAuf('!!document.querySelector("#punktkarte .pk-fehler")', 5000);
  await warte(250);
  b.pruefe(await seite.auswerten(`const h = document.getElementById('hinweisbox');
    return h.hidden || !h.classList.contains('fehler');`),
    'Keine rote Pille über den Auswegen des Fehlerblatts');
  await seite.auswerten('history.back(); return true;');
  await warte(400);
  b.pruefe(await seite.auswerten('!!window.fbp && !document.querySelector("#punktkarte .pk-fehler")'),
    '„Zurück“ schließt das Fehlerblatt und bleibt in der Anwendung');
  await seite.auswerten('delete navigator.geolocation.getCurrentPosition; return true;');

  b.abschnitt('„Zurück“ beendet den Setzmodus „Auf Karte“');
  await seite.klick('#wz-punkt-karte');
  b.pruefe(await seite.auswerten('!!window.fbp.sl.istSetzModus'), '„Auf Karte“ wartet auf den Tipp');
  await seite.auswerten('history.back(); return true;');
  await warte(400);
  b.pruefe(await seite.auswerten('!!window.fbp && !window.fbp.sl.istSetzModus'),
    '„Zurück“ beendet das Setzen und bleibt in der Anwendung');

  b.abschnitt('Ein Neuladen mitten in der Ortung hinterlässt einen Hinweis');
  await seite.auswerten('navigator.geolocation.getCurrentPosition = () => {}; return true;');
  await seite.klick('#wz-punkt-hier');
  b.pruefe(/ortet/.test(await seite.text('#wz-punkt-hier') || ''), 'Die Ortung läuft');
  await seite.warteAuf('!document.querySelector("#speicherstatus").classList.contains("offen")', 5000);
  await seite.neuLaden();
  await seite.warteAuf('!!window.fbp');
  await seite.warteAuf(
    '/Aufnahme von \\d\\d:\\d\\d wurde unterbrochen/.test(document.getElementById("hinweisbox").textContent)',
    4000);
  b.pruefe(true, 'Nach dem Neustart steht einmal, dass die Aufnahme unterbrochen wurde');
  /* Der Start nach dem Neuladen bleibt in der Liste; die Fälle danach
     beginnen auf der Karte. */
  await seite.auswerten('document.getElementById("aw-karte").click(); return true;');
  await warte(400);

  b.abschnitt('Der Setzmodus endet, wenn die Karte der Liste weicht');
  await seite.klick('#wz-punkt-karte');
  b.pruefe(await seite.auswerten('!!window.fbp.sl.istSetzModus'), '„Auf Karte“ wartet auf den Tipp');
  await seite.auswerten('document.getElementById("aw-liste").click(); return true;');
  await new Promise(r => setTimeout(r, 300));
  b.pruefe(await seite.auswerten('!window.fbp.sl.istSetzModus'),
    'In der Liste wartet kein Kartentipp mehr');
  b.pruefe(await seite.auswerten('document.getElementById("hinweisbox").hidden'),
    'Die Pille „Auf die Karte tippen …“ steht nicht über der Liste');
  await seite.breit(1440, 900);

  // ------------------------------------------------------------ Zurück in die Planung

  b.abschnitt('Zurück in den Planungsmodus');
  await seite.klick('#btn-modus');
  b.pruefe(!(await seite.auswerten('document.body.classList.contains("baumodus")')),
    'Die Modusklasse ist weg');
  b.pruefe(await seite.sichtbar('#wz-strecke'), 'Das Streckenwerkzeug ist wieder da');
  b.pruefe(await seite.auswerten('!document.querySelector("#wz-punkt-hier").offsetParent'),
    'Die Bauleiste ist weg');
  await seite.auswerten('window.fbp.sl.waehle(window.fbp.store.projekt.strecken[0].id); return true;');
  await seite.ruhe();
  b.pruefe(await seite.anzahl('.fbp-einfuegen') >= 1,
    'Die Einfügegriffe sind in der Planung wieder da');
  /* Die Auswahl wieder lösen: die Streckenkarte in der Liste ist offen, solange
     die Strecke gewählt ist, und der nächste Abschnitt klappt sie selbst auf. */
  await seite.auswerten('window.fbp.sl.waehle(null); return true;');
  await seite.ruhe();
  b.pruefe(await seite.anzahl('.bau-zeile') >= 1,
    'Die Streckenliste meldet, dass an dieser Strecke gebaut wird');

  b.abschnitt('Das Soll bleibt unangetastet');
  b.gleich(await seite.auswerten('window.fbp.store.projekt.strecken[0].punkte.length'), 3,
    'Die geplante Trasse hat weiter drei Punkte');

  // ------------------------------------------------------------ Duplizieren

  b.abschnitt('Duplizieren lässt die Aufnahme beim Original');
  await seite.klick('.eintrag .eintrag-name');
  await seite.ruhe();
  await taste('.eintrag', 'Duplizieren');
  b.gleich(await seite.auswerten('window.fbp.store.projekt.strecken.length'), 2,
    'Zwei Strecken');
  b.gleich(await seite.auswerten('window.fbp.store.projekt.strecken[1].bau'), null,
    'Die Kopie trägt keine Baudokumentation');
  b.gleich(await bau('bau.punkte.length'), 4, 'Das Original behält seine');

  // ------------------------------------------------------------ Punkt löschen

  b.abschnitt('Ein gelöschter Trassenpunkt lässt keinen toten Verweis zurück');
  const vorher = await bau('bau.punkte.filter(pt => pt.sollPunkt).length');
  await seite.auswerten(`
    const s = window.fbp.store.projekt.strecken[0];
    const pid = s.punkte[1].id;
    window.fbp.store.aendern(() => {
      s.punkte = s.punkte.filter(x => x.id !== pid);
      s.bau.punkte.forEach(pt => { if (pt.sollPunkt === pid) pt.sollPunkt = null; });
    }, 'strecke');
    return true;`);
  await seite.ruhe();
  b.gleich(await bau('bau.punkte.filter(pt => pt.sollPunkt).length'), vorher - 1,
    'Der Verweis auf den gelöschten Punkt ist gelöst');
  b.gleich(await bau('bau.punkte.length'), 4,
    'Der am Bauort aufgenommene Punkt bleibt stehen');

  // ------------------------------------------------------------ Der Weg zurück

  b.abschnitt('Die Baudokumentation reist im Link mit');
  const rund = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const p = window.fbp.store.projekt;
    const link = await t.alsLink(p);
    const roh = await t.planungAusFragment('#' + link.split('#')[1]);
    const st = await import('./js/state.js');
    const zurueck = st.migrieren(roh);
    const a = p.strecken[0], z = zurueck.strecken[0];
    return {
      laenge: link.length,
      istPunkte: z.bau ? z.bau.punkte.length : 0,
      abschnitte: z.bau ? z.bau.abschnitte.length : 0,
      quellen: z.bau ? z.bau.punkte.map(pt => pt.quelle).join(',') : '',
      quellenVorher: a.bau.punkte.map(pt => pt.quelle).join(','),
      verweiseHeil: z.bau ? z.bau.punkte.every(pt =>
        pt.sollPunkt === null || z.punkte.some(q => q.id === pt.sollPunkt)) : false,
      zuordnungGleich:
        a.bau.punkte.map(pt => a.punkte.findIndex(q => q.id === pt.sollPunkt)).join(',') ===
        z.bau.punkte.map(pt => z.punkte.findIndex(q => q.id === pt.sollPunkt)).join(','),
      abschnittZuordnung: z.bau.punkte.filter(pt => pt.abschnitt).length,
      stand: z.bau ? z.bau.stand : null,
      material: (z.bau.material || []).map(m => m.artikel + ':' + m.menge).join(','),
      materialVorher: (a.bau.material || []).map(m => m.artikel + ':' + m.menge).join(','),
      materialAmAbschnitt: (z.bau.material || [])
        .filter(m => m.abschnitt && z.bau.abschnitte.some(x => x.id === m.abschnitt)).length,
      freieBemerkung: (z.bau.material || [])
        .filter(m => m.artikel === 'sonstiges').map(m => m.bemerkung).join('|'),
      meldungen: (z.bau.meldungen || []).length,
      meldungstext: (z.bau.meldungen || []).map(m => m.text).join('|'),
      meldungszeit: (z.bau.meldungen || []).map(m => m.zeit).join('|'),
      meldungszeitVorher: (a.bau.meldungen || []).map(m => m.zeit).join('|'),
      pruefarten: (z.bau.pruefung ? z.bau.pruefung.staemme : []).map(x => x.art).join(','),
      pruefartenVorher: (a.bau.pruefung ? a.bau.pruefung.staemme : []).map(x => x.art).join(','),
      bestanden: (z.bau.pruefung ? z.bau.pruefung.staemme : []).map(x => x.bestanden).join(','),
      uebergabeAn: z.bau.pruefung ? z.bau.pruefung.uebergabeAn : null
    };`);
  b.gleich(rund.istPunkte, 4, 'Alle vier Ist-Punkte kommen an');
  b.gleich(rund.abschnitte, 1, 'Der Bauabschnitt kommt an');
  b.gleich(rund.quellen, rund.quellenVorher, 'Die Herkunft jeder Koordinate bleibt erhalten');
  b.pruefe(rund.verweiseHeil, 'Jeder Verweis zeigt beim Empfänger auf einen echten Punkt');
  b.pruefe(rund.zuordnungGleich, 'Jeder Ist-Punkt bestätigt denselben geplanten wie vorher');
  b.gleich(rund.abschnittZuordnung, 1, 'Die Zuordnung zum Bauabschnitt bleibt');
  b.gleich(rund.stand, 'laeuft', 'Der Baustand reist mit');
  b.gleich(rund.material, rund.materialVorher, 'Jede Materialzeile kommt mit ihrer Menge an');
  /* Beide Zeilen – die Kabelzeile und die freie – sind bei aktivem Abschnitt
     eingetragen worden und müssen deshalb auch beim Empfänger an ihm hängen. */
  b.gleich(rund.materialAmAbschnitt, 2,
    'Und hängt beim Empfänger wieder am richtigen Bauabschnitt');
  b.gleich(rund.freieBemerkung, 'Kabelbrücke, geliehen',
    'Die freie Zeile behält ihre Bezeichnung');
  b.gleich(rund.meldungen, 1, 'Die Baumeldung reist mit');
  b.gleich(rund.meldungstext, 'Erste Länge verbaut, Trasse frei', 'Samt ihrem Text');
  b.gleich(rund.meldungszeit, rund.meldungszeitVorher,
    'Und samt ihrer Uhrzeit – ohne sie wäre die Zeitschiene wertlos');
  b.gleich(rund.pruefarten, rund.pruefartenVorher,
    'Die Prüfart bleibt, was sie war – nicht jede Sprechprobe wird zur Messung');
  b.gleich(rund.bestanden, 'true', 'Das Ergebnis der Prüfung reist mit');
  b.gleich(rund.uebergabeAn, 'FGr N 2. BA', 'Und die Übergabe');
  b.pruefe(rund.laenge < 8000,
    `Der Link bleibt unter der Grenze für Mailprogramme (${rund.laenge} Zeichen)`);

  b.abschnitt('Und über die Datei');
  const ueberDatei = await seite.auswerten(`
    const st = await import('./js/state.js');
    const p = window.fbp.store.projekt;
    const kopie = st.migrieren(JSON.parse(JSON.stringify(p)));
    return kopie.strecken[0].bau ? kopie.strecken[0].bau.punkte.length : 0;`);
  b.gleich(ueberDatei, 4, 'Die Sicherungsdatei trägt die Aufnahme');

  b.abschnitt('Die Plan-Kennung ist beim Trupp dieselbe wie beim Planer');
  /* Der Link trägt sechs Nachkommastellen. 51,80375474 kommt als 51,803755 an,
     und auf fünf Stellen gerundet gab das beim Trupp 51,80376, beim Planer
     51,80375 – derselbe Plan mit zwei Kennungen. Geprüft an einer Abschrift,
     die Planung selbst bleibt unberührt. */
  const kennungen = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const st = await import('./js/state.js');
    const kopie = JSON.parse(JSON.stringify(window.fbp.store.projekt));
    kopie.strecken[0].punkte[0].lat = 51.80375474;
    kopie.strecken[0].punkte[0].lng = 10.61234549;
    const link = await t.alsLink(kopie);
    const zurueck = st.migrieren(await t.planungAusFragment('#' + link.split('#')[1]));
    const angekommen = zurueck.strecken[0].punkte[0];
    return { planer: st.planKennung([kopie.strecken[0]]), trupp: st.planKennung([zurueck.strecken[0]]),
             kippt: (51.80375474).toFixed(5) !== angekommen.lat.toFixed(5) };`);
  b.pruefe(kennungen.kippt, 'Die Koordinate kippt beim Runden auf sechs Stellen über die Grenze');
  b.gleich(kennungen.trupp, kennungen.planer,
    `Trotzdem tragen Planer und Trupp dieselbe Kennung (${kennungen.planer})`);

  /* Im Audit legte ein zweites Öffnen desselben Bauauftrags still eine leere
     Kopie an: „Bau beginnen“ öffnete „0 von 4 bestätigt“, und unter
     „Gespeicherte Planungen“ standen zwei gleiche Einträge. */
  b.abschnitt('Ein zweites Mal geöffneter Bauauftrag führt zur vorhandenen Aufnahme');
  const fussText = () => seite.auswerten(`return [...document.querySelectorAll('#dialog-fuss .knopf')]
    .map(k => (k.classList.contains('primaer') ? '*' : '') + k.textContent).join('|')`);
  const auftrag = await seite.auswerten(`
    const io = await import('./js/io.js');
    const t = await import('./js/teilen.js');
    const p = window.fbp.store.projekt;
    return { link: await t.alsLink(io.streckeAlsProjekt(p.strecken[0].id)), planer: p.id,
             zahl: Object.keys(JSON.parse(localStorage.getItem('fbp.projekte.v1'))).length };`);
  await seite.auswerten(`location.hash = ${JSON.stringify(auftrag.link.split('#')[1])}; return true;`);
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Bauauftrag geöffnet"', 8000);
  b.pruefe(!/liegt schon im Gerät/.test(await seite.text('#dialog-inhalt') || ''),
    'Beim ersten Öffnen ist von einer vorhandenen Aufnahme keine Rede');
  /* „Übernehmen“ und „Bau beginnen“ standen ohne ein Wort zur Folge da, und
     schmal rutschte der Hauptknopf unter „Verwerfen“. */
  b.gleich(await fussText(), 'Verwerfen|Nur übernehmen|*Bau beginnen',
    'Die Knöpfe heißen nach dem, was danach kommt');
  b.pruefe(/Nur übernehmen – nur ansehen und planen/.test((await seite.text('#dialog-inhalt') || '')
    .replace(/\s+/g, ' ')) && /Bau beginnen – jetzt bauen und dokumentieren/.test(
    (await seite.text('#dialog-inhalt') || '').replace(/\s+/g, ' ')),
    'Je Knopf steht eine Zeile Folge im Dialog');
  b.pruefe(await seite.auswerten(`const f = document.getElementById('dialog-fuss');
    const k = [...f.querySelectorAll('.knopf')];
    const v = k[0].getBoundingClientRect(), h = k[2].getBoundingClientRect();
    return f.classList.contains('hauptknopf-rechts') && h.left - v.right > 100;`),
    '„Bau beginnen“ steht weit weg von „Verwerfen“');
  await taste('#dialog-fuss', 'Bau beginnen');
  await seite.warteAuf('!!window.fbp.store.projekt.herkunft', 3000);
  /* „Wer baut?“ kann folgen – ein schon getippter Name bleibt bei „Später“. */
  await seite.ruhe();
  if (await seite.auswerten('return !!document.querySelector("#tf-trupp")')) {
    /* Siebte Runde: „Weiter“ mit leeren Feldern heißt so, wie es ist. */
    const hauptLeer = await seite.auswerten(
      `return document.querySelector('#dialog-fuss .knopf.primaer').textContent`);
    await seite.auswerten(`const f = document.querySelector('#tf-trupp'); f.value = 'Trupp Probe';
      f.dispatchEvent(new Event('input', { bubbles: true })); return true;`);
    b.pruefe(hauptLeer === 'Ohne Namen weiter' && await seite.auswerten(
      `return document.querySelector('#dialog-fuss .knopf.primaer').textContent`) === 'Weiter',
    'Ohne Namen heißt der Hauptknopf „Ohne Namen weiter“, mit Namen „Weiter“');
    await taste('#dialog-fuss', 'Später');
    b.gleich(await seite.auswerten(`return (await import('./js/baudoku.js')).truppAmGeraet().trupp`),
      'Trupp Probe', '„Später“ behält den schon getippten Namen');
  }
  const kopie = await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const s = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => {
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng, { sollPunkt: s.punkte[0].id, quelle: 'plan' });
    }, 'bau');
    /* Und im Planungsmodus umbenannt: der Auftrag im Link ist trotzdem
       derselbe, verglichen wird mit dem Plan, wie er übernommen wurde. */
    window.fbp.store.aendern(() => { s.name = s.name + ' (umbenannt)'; }, 'strecke');
    window.fbp.store.speichern();
    return window.fbp.store.projekt.id;`);
  await seite.auswerten(`location.hash = ${JSON.stringify(auftrag.link.split('#')[1])}; return true;`);
  await seite.warteAuf('/liegt schon im Gerät/.test(document.getElementById("dialog-inhalt").textContent)', 8000);
  b.pruefe(/\d+ Punkte? aufgenommen, zuletzt/.test(await seite.text('#dialog-inhalt') || ''),
    'Das zweite Öffnen sagt, dass der Auftrag schon im Gerät liegt – samt Aufnahme');
  b.pruefe(!/Plan hat sich/.test(await seite.text('#dialog-inhalt') || ''),
    'Eine Änderung im Gerät seit der Übernahme macht daraus keinen geänderten Plan');
  b.pruefe(/^Verwerfen\|Als neue Planung übernehmen\|\*Dort weiterbauen$/.test(await fussText()),
    `„Dort weiterbauen“ ist der Hauptknopf, „Als neue Planung“ steht daneben (${await fussText()})`);
  /* Die Zurück-Taste nahm die Adresse, während der Dialog blieb – ein Neuladen
     danach fand nichts mehr. */
  await seite.auswerten('history.back(); return true;');
  await new Promise(f => setTimeout(f, 400));
  b.pruefe(await seite.auswerten('return location.hash.startsWith("#p1.")'),
    'Die Zurück-Taste nimmt den Link nicht aus der Adresse, solange der Dialog offen ist');
  await taste('#dialog-fuss', 'Dort weiterbauen');
  b.gleich(await seite.auswerten('return window.fbp.store.projekt.id'), kopie,
    '„Dort weiterbauen“ öffnet die vorhandene Planung');
  b.gleich(await seite.auswerten(`return Object.keys(JSON.parse(localStorage.getItem('fbp.projekte.v1'))).length`),
    auftrag.zahl + 1, 'Und legt keine zweite Kopie an');
  b.pruefe(!(await seite.auswerten('return !!location.hash')), 'Danach ist die Adresse geräumt');

  /* Ein neu verschickter Auftrag trägt die Aufnahme des Planers mit. Der
     Dialog sagte oben „4 Ist-Punkte“ und unten „mit leerer Aufnahme“, und
     „Dort weiterbauen“ verschwieg, dass diese Aufnahme nicht mitkommt. */
  const mitAufnahme = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const st = await import('./js/state.js');
    const bd = await import('./js/baudoku.js');
    /* Derselbe Plan wie im Auftrag oben, nur mit einem aufgenommenen Punkt. */
    const p = st.migrieren(await t.planungAusFragment('#' + ${JSON.stringify(auftrag.link.split('#')[1])}));
    const s = p.strecken[0];
    bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng, { sollPunkt: s.punkte[0].id, quelle: 'plan' });
    return await t.alsLink(p);`);
  await seite.auswerten(`document.getElementById('dialog-inhalt').innerHTML = ''; location.hash = ${JSON.stringify(mitAufnahme.split('#')[1])}; return true;`);
  await seite.warteAuf('/liegt schon im Gerät/.test(document.getElementById("dialog-inhalt").textContent)', 8000);
  const aufnahmeText = (await seite.text('#dialog-inhalt') || '').replace(/\s+/g, ' ');
  b.pruefe(/Ist-Punkt/.test(aufnahmeText) && !/mit leerer Aufnahme/.test(aufnahmeText) &&
    /mit der Aufnahme aus dem Link/.test(aufnahmeText),
    'Bringt der Link eine Aufnahme mit, steht nicht „leere Aufnahme“ im Dialog');
  b.pruefe(/„Dort weiterbauen“ öffnet .* mit der bisherigen Aufnahme\. Was der Link an Aufnahme mitbringt \(.*\), kommt nicht dazu/
    .test(aufnahmeText), 'Und „Dort weiterbauen“ sagt, dass diese Aufnahme nicht dazukommt');
  await taste('#dialog-fuss', 'Verwerfen');

  /* Ein geänderter Plan ist nicht derselbe Auftrag: dann wird das gesagt, und
     gebaut wird nach dem neuen. */
  const geaendert = await seite.auswerten(`
    const io = await import('./js/io.js');
    const t = await import('./js/teilen.js');
    window.fbp.store.laden(${JSON.stringify(auftrag.planer)});
    const s = window.fbp.store.projekt.strecken[0];
    const merk = s.punkte[1].lat;
    window.fbp.store.aendern(() => { s.punkte[1].lat += 0.001; }, 'strecke');
    const link = await t.alsLink(io.streckeAlsProjekt(s.id));
    window.fbp.store.aendern(() => { s.punkte[1].lat = merk; }, 'strecke');
    return link;`);
  await seite.auswerten(`location.hash = ${JSON.stringify(geaendert.split('#')[1])}; return true;`);
  await seite.warteAuf('/Plan hat sich/.test(document.getElementById("dialog-inhalt").textContent)', 8000);
  b.pruefe(/\*Bau beginnen$/.test(await fussText()) && /Bisherige öffnen/.test(await fussText()),
    `Bei geändertem Plan bleibt „Bau beginnen“ vorn, die bisherige ist einen Griff weit (${await fussText()})`);
  await taste('#dialog-fuss', 'Verwerfen');
  /* „Der Link ist damit verbraucht“ stimmte nicht. */
  b.pruefe(/derselbe Link öffnet sie wieder/.test(await seite.text('#hinweisbox') || ''),
    'Verwerfen sagt, dass derselbe Link den Auftrag wieder öffnet');
  await seite.auswerten(`(await import('./js/ui.js')).projektDialog(); return true;`);
  const planliste = (await seite.text('#dialog-inhalt') || '').replace(/\s+/g, ' ');
  b.pruefe(/Plan-Nr\. [0-9A-Z]{4}/.test(planliste) && /\d+ Punkte? aufgenommen/.test(planliste),
    'Die gespeicherten Planungen nennen Plan-Nr. und Aufnahme je Eintrag');
  /* Zwillinge gleichen Namens, von denen einer die Aufnahme trägt: der
     Löschdialog nannte Strecken und Zeichen, die Aufnahme nicht. */
  b.abschnitt('Wer eine Planung mit Bauaufnahme löscht, wird gewarnt');
  await seite.auswerten(`
    const ui = await import('./js/ui.js');
    const zeile = [...document.querySelectorAll('#dialog-inhalt .pl-zeile')]
      .find(z => /Punkte? aufgenommen/.test(z.textContent) && !/0 Punkte aufgenommen/.test(z.textContent));
    [...zeile.querySelectorAll('button')].find(k => k.textContent === 'Löschen').click();
    return true;`);
  await seite.ruhe();
  const loeschText = (await seite.text('#dialog-inhalt') || '').replace(/\s+/g, ' ');
  b.pruefe(/Darin steht eine Bauaufnahme: \d+ aufgenommene? Punkte?/.test(loeschText),
    'Der Löschdialog nennt die Bauaufnahme ausdrücklich');
  b.pruefe(/Plan-Nr\. [0-9A-Z]{4}/.test(loeschText), 'Samt Plan-Nr. und Baustand');
  /* Ist es die geöffnete Planung, nennt der Dialog die Folge: danach steht eine
     andere da oder eine leere „Neue Planung“. */
  const loeschOffen = await seite.auswerten(`
    const offen = window.fbp.store.projekt.id;
    const zeile = [...document.querySelectorAll('#dialog-inhalt .pl-zeile')]
      .find(z => z.classList.contains('aktiv'));
    return !!zeile;`);
  if (loeschOffen) {
    await taste('#dialog-fuss', 'Abbrechen');
    await seite.auswerten(`const zeile = [...document.querySelectorAll('#dialog-inhalt .pl-zeile')]
      .find(z => z.classList.contains('aktiv'));
      [...zeile.querySelectorAll('button')].find(k => k.textContent === 'Löschen').click(); return true;`);
    await seite.ruhe();
    b.pruefe(/Das ist die geöffnete Planung\. Danach öffnet sich/.test(
      (await seite.text('#dialog-inhalt') || '').replace(/\s+/g, ' ')),
      'Bei der geöffneten Planung nennt der Löschdialog die Folge');
  }
  await taste('#dialog-fuss', 'Abbrechen');
  await seite.auswerten(`(await import('./js/ui.js')).schliesseDialog();
    window.fbp.store.loeschen(${JSON.stringify(kopie)});
    window.fbp.store.laden(${JSON.stringify(auftrag.planer)}); return true;`);
  await seite.ruhe();
  if (await seite.auswerten('return document.body.classList.contains("baumodus")')) {
    await seite.klick('#btn-modus');
  }

  /* Fünfte Runde: der erste Trupp stand vorgewählt da, der zweite tippte
     „Weiter“ und baute unter fremdem Namen. Und wer „Später“ drückte, wurde
     nie wieder gefragt – jede Aufnahme ging ohne Abschnitt hinaus. */
  b.abschnitt('Welcher Trupp: nichts vorgewählt, und gefragt wird bei der ersten Aufnahme wieder');
  const truppVorher = await seite.auswerten(`return { ...(await import('./js/baudoku.js')).truppAmGeraet() }`);
  const zweiAuftrag = await seite.auswerten(`
    const io = await import('./js/io.js');
    const t = await import('./js/teilen.js');
    const s = window.fbp.store.projekt.strecken[0];
    const alt = s.trupp;
    window.fbp.store.aendern(() => { s.trupp = '1. FmTr und 2. FmTr'; }, 'strecke');
    const link = await t.alsLink(io.streckeAlsProjekt(s.id));
    window.fbp.store.aendern(() => { s.trupp = alt; }, 'strecke');
    return link;`);
  await seite.auswerten(`location.hash = ${JSON.stringify(zweiAuftrag.split('#')[1])}; return true;`);
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Bauauftrag geöffnet"', 8000);
  await taste('#dialog-fuss', 'Bau beginnen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Welcher Trupp seid ihr?"', 5000);
  const wahlAnfang = await seite.auswerten(`return {
    chips: [...document.querySelectorAll('.trupp-chip')].map(c => c.textContent.trim()).join('|'),
    gewaehlt: document.querySelectorAll('.trupp-chip[aria-checked="true"]').length,
    weiter: [...document.querySelectorAll('#dialog-fuss .knopf')].find(k => k.textContent === 'Weiter').disabled,
    hoehe: Math.min(...[...document.querySelectorAll('.trupp-chip')].map(c => c.getBoundingClientRect().height)) };`);
  b.gleich(wahlAnfang.chips, '1. FmTr|2. FmTr', 'Beide Trupps stehen als Chips da – „und“ trennt');
  b.gleich(wahlAnfang.gewaehlt, 0, 'Keiner ist vorgewählt');
  b.pruefe(wahlAnfang.weiter, '„Weiter“ geht erst, wenn einer gewählt ist');
  b.pruefe(wahlAnfang.hoehe >= 44, `Die Chips haben Handschuhmaß (${Math.round(wahlAnfang.hoehe)} px)`);
  /* Neunte Runde: „Weiter“ stand blass da, ohne zu sagen, warum – und die
     Fläche zwischen Titel und erstem Satz war doppelt so hoch wie nötig. Ein
     Gerät mit Trupp, der nicht aufgetragen ist, sieht den Hauptweg „Eigener
     Abschnitt“ statt eines blassen „Weiter“; die Frage kommt hier für ein
     Gerät ohne Namen noch einmal. */
  const wahlHinweis = await seite.auswerten(`
    const bd = await import('./js/baudoku.js'); const ui = await import('./js/ui.js');
    const sicher = { ...bd.truppAmGeraet() };
    ui.schliesseDialog();
    bd.truppAmGeraetSetzen({ trupp: '', fuehrer: '' });
    document.dispatchEvent(new CustomEvent('fbp:truppwahl',
      { detail: { id: window.fbp.store.projekt.strecken[0].id } }));
    await new Promise(r => setTimeout(r, 250));
    const h = document.querySelector('.tw-wahlhinweis');
    const p = document.querySelector('.trupp-wahl > p:first-child');
    const kopf = document.querySelector('.dialog-kopf').getBoundingClientRect();
    const r = { text: h ? h.textContent : '', luft: Math.round(p.getBoundingClientRect().top - kopf.bottom) };
    document.querySelector('.trupp-chip').click();
    r.weg = !document.querySelector('.tw-wahlhinweis');
    ui.schliesseDialog();
    bd.truppAmGeraetSetzen(sicher);
    document.dispatchEvent(new CustomEvent('fbp:truppwahl',
      { detail: { id: window.fbp.store.projekt.strecken[0].id } }));
    await new Promise(r => setTimeout(r, 250));
    return JSON.stringify(r);`).then(x => JSON.parse(x));
  b.pruefe(/Erst einen Trupp antippen/.test(wahlHinweis.text),
    'Neben dem blassen „Weiter“ steht, was fehlt: erst einen Trupp antippen');
  b.pruefe(wahlHinweis.luft <= 24,
    `Zwischen Titel und erstem Satz liegen ${wahlHinweis.luft} px (höchstens 24)`);
  b.pruefe(wahlHinweis.weg, 'Mit der Wahl geht der Hinweis weg');
  await taste('#dialog-fuss', 'Später');
  await seite.ruhe();
  await seite.auswerten(`(await import('./js/ui.js')).schliesseDialog(); return true;`);
  const truppPlanung = await seite.auswerten('return window.fbp.store.projekt.id');
  await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const s = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng,
      { sollPunkt: s.punkte[0].id, quelle: 'plan' }), 'bau');
    return true;`);
  await seite.warteAuf('!document.getElementById("dialog").hidden && ' +
    'document.getElementById("dialog-titel").textContent === "Welcher Trupp seid ihr?"', 5000);
  b.pruefe(/Euer Trupp – antippen|gehört doch zu einem davon/
    .test(await seite.text('#dialog-inhalt') || ''),
    'Nach „Später“ fragt die erste Aufnahme noch einmal');
  /* Paket T: der Dialog ist geschützt – ein Tipp neben ihn oder Esc schließt
     ihn nicht. Im Review ging er auf den zweiten Tipp eines Doppeltipps zu,
     und ohne Wahl baute der Trupp ohne Abschnitt weiter. */
  const abgewiesen = await seite.auswerten(`
    const ui = await import('./js/ui.js');
    const zu = ui.dialogAbweisen();
    return { zu, offen: !document.getElementById('dialog').hidden,
      kreuz: document.querySelector('#dialog [data-akt="dialog-zu"]').hidden };`);
  b.pruefe(!abgewiesen.zu && abgewiesen.offen, 'Ein Tipp neben den Dialog oder Esc schließt ihn nicht');
  b.pruefe(abgewiesen.kreuz, 'Er hat auch kein Schließkreuz, das nichts täte');
  /* „Später“ ist der bewusste Ausgang, und die Frage kommt bei der nächsten
     Aufnahme wieder – nicht nur einmal je Sitzung. */
  await taste('#dialog-fuss', 'Später');
  await seite.ruhe();
  /* Die Voraussetzung wird hier hergestellt und nicht aus früheren Fällen
     geerbt: hat die Strecke weniger als `nr + 1` geplante Punkte, wird die
     Trasse bis dahin verlängert. Der Lauf brach sonst unter Last mit
     „Cannot read properties of undefined (reading 'lat')“ ab – dann nämlich,
     wenn ein früherer Fall die Strecke auf zwei Punkte gekürzt hatte. */
  const punktNr = nr => seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const sd = await import('./js/state.js');
    const s = window.fbp.store.projekt.strecken[0];
    if (s.punkte.length <= ${nr}) {
      window.fbp.store.aendern(() => {
        while (s.punkte.length <= ${nr}) {
          const l = s.punkte[s.punkte.length - 1];
          s.punkte.push(sd.neuerPunkt(l.lat + 0.0006, l.lng + 0.0004));
        }
      }, 'strecke');
    }
    window.fbp.store.aendern(() => bd.istPunktSetzen(s, s.punkte[${nr}].lat, s.punkte[${nr}].lng,
      { sollPunkt: s.punkte[${nr}].id, quelle: 'plan' }), 'bau');
    return true;`);
  const fragtAuf = '!document.getElementById("dialog").hidden && ' +
    'document.getElementById("dialog-titel").textContent === "Welcher Trupp seid ihr?"';
  /* Paket T (T4): mitten in einer Texteingabe kommt die Frage nicht. Sie
     wartet und kommt mit dem Ende der Eingabe – gleich bei der zweiten
     Aufnahme, obwohl in dieser Sitzung schon gefragt wurde. */
  await seite.auswerten(`const e = document.createElement('input'); e.id = 'pruef-eingabe';
    document.body.appendChild(e); e.focus(); return true;`);
  await punktNr(1);
  await new Promise(r => setTimeout(r, 1300));
  b.pruefe(await seite.auswerten('return document.getElementById("dialog").hidden'),
    'Solange ein Eingabefeld den Fokus hat, kommt die Frage nicht');
  await seite.auswerten(`document.getElementById('pruef-eingabe').remove(); return true;`);
  await seite.warteAuf(fragtAuf, 5000);
  b.pruefe(true, 'Mit dem Ende der Eingabe kommt sie');
  await taste('#dialog-fuss', 'Später');
  await seite.ruhe();
  /* Siebte Runde: nach dem zweiten „Später“ bei einer Aufnahme ruht die Frage –
     ein Dialog nach jedem Punkt war es, was die Trupps vom Gerät vertrieb.
     Statt dessen steht „Trupp wählen“ als feste Marke in der Bauleiste. */
  await punktNr(2);
  await new Promise(r => setTimeout(r, 1500));
  b.pruefe(await seite.auswerten('return document.getElementById("dialog").hidden'),
    'Nach zweimal „Später“ kommt die Frage nicht mehr nach jedem Punkt');
  b.pruefe(/Trupp wählen/.test(await seite.text('#bau-ziel') || ''),
    'Dafür steht „Trupp wählen“ als feste Marke in der Bauleiste');
  /* Achte Runde: ein echter Tipp auf die Marke, nicht das Ereignis – sie war
     toter 11-px-Text. */
  const marke = await seite.auswerten(`const z = document.getElementById('bau-ziel'),
    r = z.getBoundingClientRect(); return JSON.stringify({ h: r.height,
    zeigt: getComputedStyle(z).pointerEvents });`).then(x => JSON.parse(x));
  b.pruefe(marke.h >= 44 && marke.zeigt === 'auto', `Die Marke ist ein Griff auf Handschuhmaß (${marke.h} px)`);
  await seite.klick('#bau-ziel');
  await seite.warteAuf(fragtAuf, 5000);
  b.pruefe(true, 'Ein Tipp auf die Marke öffnet die Frage');
  await seite.auswerten(`[...document.querySelectorAll('.trupp-chip')][1].click();
    document.querySelector('#tf-fuehrer').value = 'Schulz'; return true;`);
  await taste('#dialog-fuss', 'Weiter');
  /* Siebte Runde: das Gerät heißt „Trupp Probe“ – ein aufgetragener Trupp
     macht es zu „2. FmTr“, an allen Strecken. Das wird vorher gesagt und
     bestätigt, statt als „Punkt 1 bestätigt“ unterzugehen. */
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Gerät umbenennen?"', 5000);
  b.pruefe(/Dieses Gerät heißt dann 2\. FmTr/.test(await seite.text('#dialog-inhalt') || ''),
    'Ein anderer Name für das Gerät wird vor der Übernahme bestätigt');
  await taste('#dialog-fuss', 'Gerät heißt 2. FmTr');
  /* Paket T (T3): mit der Wahl bekommt ALLES ohne Abschnitt den Abschnitt –
     nicht nur, was in dieser Sitzung wartete. */
  b.pruefe(await seite.auswerten(`
    const s = window.fbp.store.projekt.strecken[0];
    return s.bau.punkte.length >= 3 && s.bau.punkte.every(pt => !!pt.abschnitt);`),
    'Alle bis dahin aufgenommenen Punkte bekommen den gewählten Abschnitt');
  const nachWahl = await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const s = window.fbp.store.projekt.strecken[0];
    const eigen = s.bau.abschnitte.find(a => a.trupp === '2. FmTr');
    const punkt = s.bau.punkte.find(pt => pt.sollPunkt === s.punkte[0].id);
    return { abschnitt: eigen ? eigen.name + '/' + eigen.fuehrer : '',
             zugeordnet: !!eigen && punkt.abschnitt === eigen.id,
             absender: bd.absenderText([s]) };`);
  b.gleich(nachWahl.abschnitt, '2. FmTr/Schulz', 'Der gewählte Trupp bekommt seinen Bauabschnitt');
  b.pruefe(nachWahl.zugeordnet, 'Und der eben aufgenommene Punkt kommt nachträglich hinein');
  b.gleich(nachWahl.absender, '2. FmTr · Schulz', 'Die Meldung nennt Trupp und Truppführer');
  /* Neunte Runde: wo man die Fehlwahl sieht, steht der Weg zurück – kurz nach der
     Wahl als Marke der Bauleiste. */
  const falschMarke = await seite.auswerten(`const z = document.getElementById('bau-ziel');
    const k = document.getElementById('wz-punkt-hier');
    const r = z.getBoundingClientRect(), kr = k ? k.getBoundingClientRect() : null;
    return JSON.stringify({ text: z.textContent, griff: z.classList.contains('bau-ziel-wahl'),
      h: r.height, rand: getComputedStyle(z).borderTopWidth,
      ueber: kr && kr.width ? Math.round(r.bottom - kr.top) : 0 });`).then(x => JSON.parse(x));
  b.pruefe(/Falsch gewählt\? Trupp wechseln ›/.test(falschMarke.text) && falschMarke.griff,
    `Nach der Wahl steht „Falsch gewählt? Trupp wechseln“ an der Marke („${falschMarke.text}“)`);
  b.pruefe(falschMarke.h >= 44 && parseFloat(falschMarke.rand) >= 1,
    'Die Marke ist ein umrandeter Griff auf Handschuhmaß, kein Statusschild');
  b.pruefe(falschMarke.ueber <= 0, `Sie überlappt „Punkt hier“ nicht (${falschMarke.ueber} px)`);
  await seite.klick('#bau-ziel');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Trupp wechseln"', 5000);
  b.pruefe(true, 'Ein Tipp darauf öffnet „Trupp wechseln“');
  await taste('#dialog-fuss', 'Abbrechen');
  await seite.ruhe();
  /* Der Fehlstart am Einfügegriff spricht vom Einfügen, nicht vom Verschieben. */
  const fehlstartText = await seite.auswerten(`
    const m = document.createElement('div');
    m.className = 'leaflet-marker-icon fbp-einfuegen haelt'; document.body.appendChild(m);
    document.dispatchEvent(new CustomEvent('fbp:ziehen-fehlstart'));
    const t = document.getElementById('hinweisbox').textContent; m.remove(); return t;`);
  b.pruefe(/Zum Einfügen ruhig halten/.test(fehlstartText) && !/Verschieben/.test(fehlstartText),
    `Am Einfügegriff heißt es „${fehlstartText}“`);
  /* Paket T (T5): ein Gerät, dessen Trupp nicht aufgetragen ist, bekommt
     „eigener Abschnitt“ als Hauptweg und keine fremden zur Wahl. */
  await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    bd.truppAmGeraetSetzen({ trupp: '3. FmTr', fuehrer: '' });
    const s = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => bd.istPunktSetzen(s, s.punkte[0].lat + 0.0007, s.punkte[0].lng,
      { quelle: 'karte' }), 'bau');
    return true;`);
  /* Die Frage ruht an dieser Strecke (zweimal „Später“): sie kommt über die
     Marke. */
  await seite.auswerten(`document.dispatchEvent(new CustomEvent('fbp:truppwahl',
    { detail: { id: window.fbp.store.projekt.strecken[0].id } })); return true;`);
  await seite.warteAuf(fragtAuf, 5000);
  const fremdFrage = await seite.auswerten(`
    return { text: document.getElementById('dialog-inhalt').textContent.replace(/\\s+/g, ' '),
      knoepfe: [...document.querySelectorAll('#dialog-fuss .knopf')]
        .map(k => k.textContent + (k.classList.contains('primaer') ? '*' : '')),
      chips: [...document.querySelectorAll('.trupp-chip')].map(c => c.textContent.trim()) };`);
  b.pruefe(/3\. FmTr/.test(fremdFrage.text) && /nicht aufgetragen/.test(fremdFrage.text),
    'Das Gerät „3. FmTr“ erfährt, dass es an dieser Strecke nicht aufgetragen ist');
  b.pruefe(fremdFrage.knoepfe.includes('Eigener Abschnitt „3. FmTr“*'),
    'Der Hauptweg ist der eigene Abschnitt');
  b.gleich(fremdFrage.chips.join('|'), '1. FmTr|2. FmTr', 'Gewählt werden können nur die aufgetragenen');
  await taste('#dialog-fuss', 'Eigener Abschnitt');
  b.pruefe(await seite.auswerten(`
    const s = window.fbp.store.projekt.strecken[0];
    const a = s.bau.abschnitte.find(x => x.trupp === '3. FmTr');
    return !!a && s.bau.punkte.every(pt => !!pt.abschnitt);`),
    'Der Abschnitt „3. FmTr“ entsteht, und der Punkt ohne Abschnitt kommt hinein');
  await seite.auswerten(`
    (await import('./js/baudoku.js')).truppAmGeraetSetzen(${JSON.stringify(truppVorher)});
    window.fbp.store.laden(${JSON.stringify(auftrag.planer)});
    window.fbp.store.loeschen(${JSON.stringify(truppPlanung)}); return true;`);
  await seite.ruhe();
  if (await seite.auswerten('return document.body.classList.contains("baumodus")')) {
    await seite.klick('#btn-modus');
  }

  // ------------------------------------- Trupp und Abschnitt am Gerät (Paket T)

  /* Ohne Undo-Schritte: der Stapel fasst 60, und die Fälle weiter unten zählen
     Schritte. */

  b.abschnitt('Ein Abschnitt des Geräts nimmt auf, auch ohne „Auftrag an“');
  /* Der Normalfall der einfachen Ansicht: die Strecke trägt keinen Trupp, das
     Gerät kennt seinen, und es gibt einen Abschnitt dieses Namens. Entstanden
     auch durch „als eigenen Bauabschnitt einspielen“ beim Planer und den
     nächsten Link zurück. Vorher entstanden neue Punkte ohne Abschnitt, und die
     Baumeldung ließ sie weg: zwei Punkte, eine Meldung, null gingen hinaus. */
  const lageT1 = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const st = await import('./js/state.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    window.__tMerk = { bau: JSON.stringify(s.bau), trupp: s.trupp, geraet: { ...bd.truppAmGeraet() },
      baustrecke: (bd.baustrecke() || {}).id };
    window.fbp.store.aendern(() => {
      s.trupp = ''; s.bau = null;
      const a = bd.bauabschnittAnlegen(s); a.name = '1. FmTr'; a.trupp = '1. FmTr';
    }, 'bau', { undo: false });
    bd.truppAmGeraetSetzen({ trupp: '1. FmTr', fuehrer: '' });
    bd.bauabschnittAktivSetzen(null);
    const eigen = s.bau.abschnitte[0].id;
    const aktiv = (bd.aktiverBauabschnitt(s) || {}).id === eigen;
    window.fbp.store.aendern(() => {
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng, { quelle: 'karte' });
      bd.istPunktSetzen(s, s.punkte[0].lat + 0.0005, s.punkte[0].lng, { quelle: 'karte' });
      bd.baumeldungAnlegen(s, 'Erste Länge');
    }, 'bau', { undo: false });
    const m = t.alsBaumeldung(p, [s], bd.absenderText([s]), bd.eigeneAbschnitte);
    const code = t.meldungsCodeVon([s], bd.eigeneAbschnitte);
    const nur = (m.strecken[0] || {}).bau || {};
    /* Altbestand: ein Punkt ohne Abschnitt, wie ihn ein früherer Stand ließ. */
    window.fbp.store.aendern(() => {
      s.bau.punkte.push(st.neuerIstPunkt(s.punkte[1].lat, s.punkte[1].lng));
    }, 'bau', { undo: false });
    const mAlt = t.alsBaumeldung(p, [s], '', bd.eigeneAbschnitte);
    return JSON.stringify({ aktiv, punkte: (nur.punkte || []).length, meldungen: (nur.meldungen || []).length,
      mitAbschnitt: s.bau.punkte.filter(x => x.abschnitt === eigen).length,
      leer: bd.ohneAbschnitt(s).punkte, text: bd.ohneAbschnittText(s),
      altPunkte: ((mAlt.strecken[0] || {}).bau.punkte || []).length,
      traegt: t.meldungTraegt(s, bd.eigeneAbschnitte(s)), codeVier: /^[2-9A-HJ-NP-Z]{4}$/.test(code) });`)
    .then(x => JSON.parse(x));
  b.pruefe(lageT1.aktiv, 'Der Abschnitt des Geräts gilt als aktiv, ohne „Auftrag an“ und ohne Wahl');
  b.gleich(lageT1.mitAbschnitt, 2, 'Beide neuen Punkte tragen ihn');
  b.gleich(lageT1.punkte, 2, 'Beide gehen in der Baumeldung hinaus');
  b.gleich(lageT1.meldungen, 1, 'Und die Meldung ebenso');
  b.gleich(lageT1.leer, 1, 'Der Altbestand ohne Abschnitt wird gezählt');
  b.gleich(lageT1.text, '1 Punkt', 'Und benannt');
  b.gleich(lageT1.altPunkte, 2,
    'Er geht nicht still mit hinaus – es könnte der Bestand des Planers sein');
  b.pruefe(lageT1.traegt && lageT1.codeVier, 'Eine tragende Meldung hat ihren Rückgabe-Code');

  b.abschnitt('Der Rückmeldeblock nennt, was ohne Abschnitt dasteht');
  await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const ui = await import('./js/ui.js');
    bd.baustreckeSetzen(window.fbp.store.projekt.strecken[0].id);
    ui.zeichneBauListe(); return true;`);
  const blockT1 = await seite.auswerten(
    `return (document.querySelector('#bau-liste .bau-ohne-abschnitt')?.textContent || '').replace(/\\s+/g, ' ')`);
  b.pruefe(/1 Punkt ohne Abschnitt geht nicht mit – zuordnen\?/.test(blockT1),
    `Der Block sagt die Zahl: „${blockT1.trim()}“`);
  await taste('#bau-liste .bau-ohne-abschnitt', 'zuordnen');
  b.gleich(await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    return bd.ohneAbschnitt(window.fbp.store.projekt.strecken[0]).summe`), 0,
    'Der Griff ordnet dem Abschnitt des Geräts zu');
  b.gleich(await seite.anzahl('#bau-liste .bau-ohne-abschnitt'), 0, 'Danach steht die Warnung nicht mehr da');

  b.abschnitt('Trägt eine Meldung nichts, ist sie keine Quittung wert');
  const leerT = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const st = await import('./js/state.js');
    const ui = await import('./js/ui.js');
    const s = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => {
      s.bau.punkte = [st.neuerIstPunkt(s.punkte[0].lat, s.punkte[0].lng)];
      s.bau.material = [];
      s.bau.meldungen = [st.neueBaumeldung({ text: 'ohne Abschnitt' })];
    }, 'bau', { undo: false });
    ui.zeichneBauListe();
    const roh = document.querySelector('#bau-liste .bau-rueckweg');
    return JSON.stringify({ traegt: t.meldungTraegt(s, bd.eigeneAbschnitte(s)),
      eintrag: t.alsBaumeldung(window.fbp.store.projekt, [s], '', bd.eigeneAbschnitte).strecken.length,
      text: roh.textContent.replace(/\\s+/g, ' '),
      knoepfe: [...roh.querySelectorAll('.bau-tasten button')].map(k => k.textContent) });`)
    .then(x => JSON.parse(x));
  b.pruefe(!leerT.traegt && leerT.eintrag === 0, 'Ohne eigenen Eintrag trägt die Strecke nichts');
  b.pruefe(/Nichts zu melden/.test(leerT.text) && !/Rückgabe-Code/.test(leerT.text),
    'Der Block sagt „Nichts zu melden“ und nennt keinen Rückgabe-Code');
  b.pruefe(/1 Punkt, 1 Meldung ohne Abschnitt gehen nicht mit/.test(leerT.text),
    'Und er nennt, was ohne Abschnitt zurückbleibt');
  b.gleich(leerT.knoepfe.length, 0, 'Absetzen wird nicht angeboten');

  b.abschnitt('Ein Gerät, das an der Strecke nicht aufgetragen ist, trägt keine fremden Abschnitte');
  const fremdT = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    window.fbp.store.aendern(() => {
      s.trupp = '1. FmTr und 2. FmTr'; s.bau = null;
      for (const n of ['1. FmTr', '2. FmTr']) {
        const a = bd.bauabschnittAnlegen(s); a.name = n; a.trupp = n;
        bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng, { quelle: 'karte', abschnitt: a.id });
      }
    }, 'bau', { undo: false });
    bd.truppAmGeraetSetzen({ trupp: '3. FmTr', fuehrer: '' });
    bd.bauabschnittAktivSetzen(null);
    const eigene = bd.eigeneAbschnitte(s);
    const r = {
      leereMenge: !!eigene && eigene.size === 0,
      waehlbar: bd.waehlbareAbschnitte(s).length,
      aktiv: bd.aktiverBauabschnitt(s),
      offen: bd.truppWahlOffen(s), nichtAufgetragen: bd.truppNichtAufgetragen(s),
      hinaus: t.alsBaumeldung(p, [s], bd.absenderText([s]), bd.eigeneAbschnitte).strecken.length,
      absender: bd.absenderText([s])
    };
    window.fbp.store.aendern(() => {
      const a = bd.eigenenAbschnittSichern(s, '3. FmTr', '');
      bd.istPunktSetzen(s, s.punkte[1].lat, s.punkte[1].lng, { quelle: 'karte' });
    }, 'bau', { undo: false });
    const m = t.alsBaumeldung(p, [s], bd.absenderText([s]), bd.eigeneAbschnitte);
    r.nachher = m.strecken[0].bau.abschnitte.map(a => a.name).join(',');
    r.nachherPunkte = (m.strecken[0].bau.punkte || []).length;
    return JSON.stringify(r);`).then(x => JSON.parse(x));
  b.pruefe(fremdT.leereMenge, 'Eigene Abschnitte: eine leere Menge, nicht „alle“');
  b.gleich(fremdT.waehlbar, 0, 'Fremde Abschnitte sind nicht wählbar');
  b.pruefe(fremdT.aktiv === null, 'Und keiner nimmt auf');
  b.pruefe(fremdT.offen && fremdT.nichtAufgetragen, 'Die Frage nach dem eigenen Abschnitt steht offen');
  b.gleich(fremdT.hinaus, 0, 'Es geht nichts hinaus – die Aufnahme der anderen beiden bleibt beim Planer');
  b.gleich(fremdT.absender, '3. FmTr', 'Der Absender ist das Gerät und nicht „1. FmTr, 2. FmTr“');
  b.gleich(fremdT.nachher, '3. FmTr', 'Nach dem Anlegen trägt die Meldung nur den eigenen Abschnitt');
  b.gleich(fremdT.nachherPunkte, 1, 'Mit dem Punkt, der dort hineinkam');

  b.abschnitt('„Trupp wechseln“ stellt Gerät, Abschnitt und Absender gemeinsam um');
  const wechselT = await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const ui = await import('./js/ui.js');
    const s = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { s.trupp = ''; s.bau = null;
      const a = bd.bauabschnittAnlegen(s); a.name = '2. FmTr'; a.trupp = '2. FmTr'; }, 'bau', { undo: false });
    bd.truppAmGeraetSetzen({ trupp: '2. FmTr', fuehrer: '' });
    bd.baustreckeSetzen(s.id);
    ui.zeichneBauListe();
    return !![...document.querySelectorAll('#bau-liste .bau-rueckweg button')]
      .find(k => k.textContent.includes('Trupp wechseln'));`);
  b.pruefe(wechselT, 'Der Griff steht im Rückmeldeblock, auch wenn die Felder dort ausgeblendet sind');
  /* Der Griff ist der Weg zurück aus einer Fehlwahl und maß als `.knopf.klein`
     40 px. */
  const griffHoehe = await seite.auswerten(`
    const k = [...document.querySelectorAll('#bau-liste .bau-rueckweg button')]
      .find(x => x.textContent.includes('Trupp wechseln'));
    return parseFloat(getComputedStyle(k).minHeight);`);
  b.pruefe(griffHoehe >= 44, `„Trupp wechseln …“ verlangt ${griffHoehe} px Höhe (mindestens 44)`);
  await taste('#bau-liste .bau-rueckweg', 'Trupp wechseln');
  /* Das Feld trägt beim Öffnen keinen Fokus: die Bildschirmtastatur nahm dem
     Dialog das halbe Bild – quer 360 von 375 px – samt Fuß. */
  await new Promise(r => setTimeout(r, 120));
  b.pruefe(await seite.auswerten(`return document.activeElement.id !== 'tw-trupp' &&
    !document.activeElement.matches('input, textarea')`),
    'Der Dialog „Trupp wechseln“ öffnet ohne Fokus im Eingabefeld');
  b.pruefe(await seite.auswerten(`
    const f = document.getElementById('dialog-fuss');
    return getComputedStyle(f).flexWrap === 'nowrap' || !f.closest('.dialog').matches(':has(.trupp-wechseln)');`),
    'Die Fußknöpfe des Dialogs stehen in einer festen Reihe');
  await seite.schreibe('#tw-trupp', '1. FmTr');
  await taste('#dialog-fuss', 'Wechseln');
  const nachWechsel = await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const s = window.fbp.store.projekt.strecken[0];
    return JSON.stringify({ geraet: bd.truppAmGeraet().trupp,
      abschnitte: s.bau.abschnitte.map(a => a.name + '/' + a.trupp).join(','),
      absender: bd.absenderText([s]), aktiv: (bd.aktiverBauabschnitt(s) || {}).trupp });`)
    .then(x => JSON.parse(x));
  b.gleich(nachWechsel.geraet, '1. FmTr', 'Das Gerät trägt den neuen Trupp');
  b.gleich(nachWechsel.abschnitte, '1. FmTr/1. FmTr', 'Der leere Abschnitt bekam den neuen Namen – kein zweiter');
  b.gleich(nachWechsel.absender, '1. FmTr', 'Der Absender folgt');
  b.gleich(nachWechsel.aktiv, '1. FmTr', 'Und neue Punkte gehen an den neuen Trupp');
  /* Siebte Runde: der Gerätetrupp liegt im Gerätespeicher, der Abschnitt im
     Verlauf. „↶“ nahm nur den Abschnitt zurück – er hieß wieder „2. FmTr“, das
     Gerät blieb „1. FmTr“, der Abschnitt galt als fremd, und die Baumeldung trug
     null Punkte. Beide Hälften gehören zu einem Schritt. */
  await seite.klick('#btn-undo');
  const nachUndo = await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const s = window.fbp.store.projekt.strecken[0];
    const eigene = bd.eigeneAbschnitte(s);
    return JSON.stringify({ geraet: bd.truppAmGeraet().trupp,
      abschnitte: s.bau.abschnitte.map(a => a.name + '/' + a.trupp).join(','),
      eigen: !!eigene && eigene.size, hinweis: document.getElementById('hinweisbox').textContent });`)
    .then(x => JSON.parse(x));
  b.gleich(nachUndo.geraet, '2. FmTr', '„↶“ nach „Trupp wechseln“ stellt auch das Gerät zurück');
  b.gleich(nachUndo.abschnitte, '2. FmTr/2. FmTr', 'Und der Abschnitt heißt wieder wie das Gerät');
  b.gleich(nachUndo.eigen, 1, 'Er gilt nicht als fremd – die Meldung trägt ihn');
  b.pruefe(/Trupp wechseln/.test(nachUndo.hinweis), 'Die Pille nennt, was zurückgenommen wurde');
  await seite.klick('#btn-redo');
  b.gleich(await seite.auswerten(`return (await import('./js/baudoku.js')).truppAmGeraet().trupp`),
    '1. FmTr', '„↷“ stellt das Gerät wieder auf den neuen Trupp');
  /* Die Schreibweise zählt nicht: „1.fmtr“ ist der aufgetragene „1. FmTr“. */
  const schreibweise = await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const s = { trupp: '1. FmTr und 2. FmTr' };
    const sicher = bd.truppAmGeraet();
    bd.truppAmGeraetSetzen({ trupp: '2.fmtr', fuehrer: '' });
    const r = { nichtAufgetragen: bd.truppNichtAufgetragen(s),
      treffer: bd.aufgetragenerTrupp(s, ' 1.FMTR '), keiner: bd.aufgetragenerTrupp(s, '3. FmTr') };
    bd.truppAmGeraetSetzen(sicher);
    return JSON.stringify(r);`).then(x => JSON.parse(x));
  b.pruefe(schreibweise.nichtAufgetragen === false, '„2.fmtr“ gilt am Gerät als aufgetragener Trupp');
  b.gleich(schreibweise.treffer, '1. FmTr', 'Eine Eingabe findet den aufgetragenen Trupp in seiner Schreibweise');
  b.pruefe(schreibweise.keiner === null, 'Ein anderer Trupp findet keinen');
  /* Achte Runde: der Schlüssel hält „1.2 FmTr“ und „12 FmTr“ auseinander und
     macht „FmTr-1“ zu „FmTr 1“; und der Absender trägt den Führer auch bei
     abweichender Schreibweise des Gerätenamens. */
  const schluessel = await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const k = bd.truppSchluessel;
    const sicher = bd.truppAmGeraet();
    const s = window.fbp.store.projekt.strecken[0];
    const merk = JSON.stringify(s.bau);
    window.fbp.store.aendern(() => {
      s.bau = JSON.parse(merk);
      s.bau.abschnitte = [{ id: 'AX', name: '1. FmTr', trupp: '1. FmTr' }];
    }, 'bau', { undo: false });
    bd.truppAmGeraetSetzen({ trupp: '1.fmtr', fuehrer: 'Meier' });
    const absender = bd.absenderText([s]);
    window.fbp.store.aendern(() => { s.bau = JSON.parse(merk); }, 'bau', { undo: false });
    bd.truppAmGeraetSetzen(sicher);
    return JSON.stringify({ a: k('1.2 FmTr') === k('12 FmTr'), b: k('FmTr-1') === k('FmTr 1'),
      c: k('1. fmtr') === k('1.FmTr'), d: k('1 FmTr') === k('1. FmTr'), absender });`)
    .then(x => JSON.parse(x));
  b.pruefe(!schluessel.a, '„1.2 FmTr“ und „12 FmTr“ sind zwei Trupps');
  b.pruefe(schluessel.b && schluessel.c && schluessel.d, 'Bindestrich, Punkt und Leerzeichen trennen keine Trupps');
  b.gleich(schluessel.absender, '1. FmTr · Meier', 'Der Absender trägt den Führer auch bei „1.fmtr“ am Gerät');
  /* Mit Einträgen im Abschnitt: jeder Knopf sagt seine Folge, keiner ist
     hervorgehoben, das Führerfeld ist nicht mit dem alten Führer vorbelegt. */
  await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const s = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => {
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng, { quelle: 'karte' });
    }, 'bau', { undo: false });
    bd.truppAmGeraetSetzen({ trupp: '1. FmTr', fuehrer: 'Lang' });
    (await import('./js/ui.js')).zeichneBauListe(); return true;`);
  await taste('#bau-liste .bau-rueckweg', 'Trupp wechseln');
  const wechselDlg = await seite.auswerten(`
    return JSON.stringify({ text: document.getElementById('dialog-inhalt').textContent.replace(/\\s+/g, ' '),
      knoepfe: [...document.querySelectorAll('#dialog-fuss .knopf')]
        .map(k => k.textContent + (k.classList.contains('primaer') ? '*' : '')),
      fuehrer: document.querySelector('#tw-fuehrer').value,
      strecken: document.querySelectorAll('.tw-strecken li').length,
      zeile: (document.querySelector('.tw-strecken li') || {}).textContent });`).then(x => JSON.parse(x));
  /* Neunte Runde: „Abbrechen“ steht zuletzt, auch quer – es stand links, 8 px
     neben dem ersten Weg, der Einträge umhängt. */
  b.gleich(wechselDlg.knoepfe.join('|'), 'Anderer Trupp übernimmt|Nur Namen korrigieren|Abbrechen',
    'Der Wechseldialog trägt Knöpfe, die ihre Folge im Wort haben – „Abbrechen“ zuletzt, kein Hauptknopf');
  b.pruefe(/Nur Namen korrigieren – falsch gewählt: die Einträge gehören dem neuen Trupp und gehen mit/
    .test(wechselDlg.text) &&
    /Anderer Trupp übernimmt – der andere Trupp baut weiter: die Einträge bleiben/.test(wechselDlg.text),
    'Je Knopf steht ein Satz mit seiner Folge, ohne Schachtelsatz');
  b.pruefe(/„↶“ (oben|oder Strg\+Z) nimmt den ganzen Wechsel zurück/.test(wechselDlg.text),
    'Der Dialog sagt, dass ↶ den Wechsel zurücknimmt');
  b.pruefe(wechselDlg.text.indexOf('Anderer Trupp übernimmt –') < wechselDlg.text.indexOf('Neuer Trupp'),
    'Die Folge-Sätze stehen vor den Feldern');
  b.pruefe(wechselDlg.strecken === 1 && /Pkt|Punkt/.test(wechselDlg.zeile),
    `Je Strecke eine Zeile mit Zahlen („${wechselDlg.zeile}“)`);
  b.gleich(wechselDlg.fuehrer, '', 'Der alte Truppführer ist nicht vorbelegt');
  await taste('#dialog-fuss', 'Abbrechen');
  /* Achte Runde: steht der Abschnitt des neuen Trupps schon da, gehen die
     Einträge bei „Nur Namen korrigieren“ wirklich dorthin – die Meldung trug
     vorher 0 Strecken, obwohl der Dialog „sie gehen mit“ sagte. */
  await seite.auswerten(`
    const st = await import('./js/state.js'); const bd = await import('./js/baudoku.js');
    const s = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => {
      s.bau = st.bauNormalisieren({ stand: 'laeuft', abschnitte: [
        { id: 'A1', name: '1. FmTr', trupp: '1. FmTr' }, { id: 'A2', name: '2. FmTr', trupp: '2. FmTr' }] });
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng, { quelle: 'karte', abschnitt: 'A1' });
      bd.istPunktSetzen(s, s.punkte[1].lat, s.punkte[1].lng, { quelle: 'karte', abschnitt: 'A1' });
    }, 'bau', { undo: false });
    bd.truppAmGeraetSetzen({ trupp: '1. FmTr', fuehrer: 'Lang' });
    (await import('./js/ui.js')).zeichneBauListe(); return true;`);
  await taste('#bau-liste .bau-rueckweg', 'Trupp wechseln');
  await seite.auswerten(`const f = document.querySelector('#tw-trupp'); f.value = '2. FmTr';
    f.dispatchEvent(new Event('input')); return true;`);
  b.pruefe(/hängt die Einträge in den vorhandenen Abschnitt von 2\. FmTr/
    .test(await seite.text('.tw-ueberschneidung') || ''),
    'Der Dialog sagt, dass die Einträge in den vorhandenen Abschnitt wandern – sobald der Name feststeht');
  await taste('#dialog-fuss', 'Nur Namen korrigieren');
  const zusammen = await seite.auswerten(`
    const bd = await import('./js/baudoku.js'); const t = await import('./js/teilen.js');
    const s = window.fbp.store.projekt.strecken[0];
    const m = t.alsBaumeldung(window.fbp.store.projekt, [s], bd.absenderText([s]), bd.eigeneAbschnitte);
    return JSON.stringify({ a1: s.bau.punkte.filter(p => p.abschnitt === 'A1').length,
      a2: s.bau.punkte.filter(p => p.abschnitt === 'A2').length,
      hinaus: m.strecken.length && (m.strecken[0].bau.punkte || []).length,
      pille: document.getElementById('hinweisbox').textContent });`).then(x => JSON.parse(x));
  b.gleich(zusammen.a1 + '/' + zusammen.a2, '0/2', 'Die Einträge stehen im vorhandenen Abschnitt des neuen Trupps');
  b.gleich(zusammen.hinaus, 2, 'Und gehen mit der Meldung hinaus');
  b.pruefe(/2 Einträge in den vorhandenen Abschnitt/.test(zusammen.pille), 'Die Pille nennt, was geschah');
  /* Neunte Runde: ein vorhandener Zielabschnitt ließ Doppeltes stehen, ohne es zu
     nennen. A1 (1. FmTr) Punkte 1 und 2 und 300 m FK, A2 (2. FmTr) Punkte 2 und 3
     und 200 m – nach „Nur Namen korrigieren“ stand Punkt 2 doppelt in A2, und
     die Pille sagte nur „3 Einträge übernommen“. */
  b.abschnitt('„Trupp wechseln“ nennt Doppeltes vorher und bietet das Zusammenführen an');
  const doppeltAufbau = `
    const st = await import('./js/state.js'); const bd = await import('./js/baudoku.js');
    const s = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => {
      while (s.punkte.length < 3) {
        const l = s.punkte[s.punkte.length - 1];
        s.punkte.push(st.neuerPunkt(l.lat + 0.0006, l.lng + 0.0004));
      }
      s.bau = st.bauNormalisieren({ stand: 'laeuft', abschnitte: [
        { id: 'A1', name: '1. FmTr', trupp: '1. FmTr' }, { id: 'A2', name: '2. FmTr', trupp: '2. FmTr' }] });
      const p = (i, a) => bd.istPunktSetzen(s, s.punkte[i].lat, s.punkte[i].lng,
        { sollPunkt: s.punkte[i].id, quelle: 'plan', abschnitt: a });
      p(0, 'A1'); p(1, 'A1'); p(1, 'A2'); p(2, 'A2');
      bd.materialSetzen(s, 'fkb', 'A1', 300); bd.materialSetzen(s, 'fkb', 'A2', 200);
    }, 'bau', { undo: false });
    bd.truppAmGeraetSetzen({ trupp: '1. FmTr', fuehrer: 'Lang' });
    bd.baustreckeSetzen(s.id);
    (await import('./js/ui.js')).zeichneBauListe(); return true;`;
  const doppeltLage = `
    const s = window.fbp.store.projekt.strecken[0];
    const bd = await import('./js/baudoku.js');
    return JSON.stringify({ a1: s.bau.punkte.filter(p => p.abschnitt === 'A1').length,
      a2: s.bau.punkte.filter(p => p.abschnitt === 'A2').length,
      fk: s.bau.material.filter(m => m.artikel === 'fkb').map(m => m.abschnitt + ':' + m.menge).join(','),
      geraet: bd.truppAmGeraet().trupp,
      pille: document.getElementById('hinweisbox').textContent,
      warnung: document.getElementById('hinweisbox').classList.contains('warnung') });`;
  await seite.auswerten(doppeltAufbau);
  await taste('#bau-liste .bau-rueckweg', 'Trupp wechseln');
  /* Das Feld trägt die Meldung selbst – die Pille läge über „Abbrechen“. */
  await taste('#dialog-fuss', 'Nur Namen korrigieren');
  const feldLeer = await seite.auswerten(`return JSON.stringify({
    offen: !document.getElementById('dialog').hidden,
    pille: !document.getElementById('hinweisbox').hidden &&
      /Erst den neuen Trupp/.test(document.getElementById('hinweisbox').textContent),
    rahmen: document.getElementById('tw-trupp-feld').classList.contains('feld-abgewiesen'),
    meldung: (document.querySelector('#tw-trupp-feld .feld-meldung') || {}).textContent });`)
    .then(x => JSON.parse(x));
  b.pruefe(feldLeer.offen && feldLeer.rahmen && /Erst den neuen Trupp eintragen/.test(feldLeer.meldung || ''),
    'Ein leeres Feld wird am Feld markiert, der Dialog bleibt offen');
  b.pruefe(!feldLeer.pille, 'Und keine Pille liegt über dem Fußknopf „Abbrechen“');
  /* Der bisherige Trupp als Eingabe: die Chips schließen ihn aus, das Feld nicht. */
  for (const [eingabe, erwartet] of [['1. FmTr', /Das ist schon euer Trupp\./],
    ['1.fmtr', /nur die Schreibweise weicht ab/]]) {
    await seite.auswerten(`const f = document.querySelector('#tw-trupp'); f.value = ${JSON.stringify(eingabe)};
      f.dispatchEvent(new Event('input')); return true;`);
    await taste('#dialog-fuss', 'Anderer Trupp übernimmt');
    b.pruefe(await seite.auswerten(`return !document.getElementById('dialog').hidden`) &&
      erwartet.test(await seite.text('#tw-trupp-feld .feld-meldung') || ''),
      `„${eingabe}“ ist schon der bisherige Trupp und wird abgefangen`);
  }
  const geraetUnberuehrt = await seite.auswerten(doppeltLage).then(x => JSON.parse(x));
  b.pruefe(geraetUnberuehrt.geraet === '1. FmTr' && geraetUnberuehrt.a1 === 2,
    'Dabei ändert sich nichts am Gerät und an den Einträgen');
  /* Je Strecke eine Zeile mit Zahlen, die Folge davor, Abbrechen zuletzt. */
  const dlgZeilen = await seite.auswerten(`return JSON.stringify({
    zeilen: [...document.querySelectorAll('.tw-strecken li')].map(l => l.textContent),
    knoepfe: [...document.querySelectorAll('#dialog-fuss .knopf')].map(k => k.textContent) });`)
    .then(x => JSON.parse(x));
  b.pruefe(dlgZeilen.zeilen.some(z => /1\. FmTr: 2 Punkte, 1 Materialzeile/.test(z)),
    `Der Dialog nennt je Strecke die Zahlen („${dlgZeilen.zeilen[0]}“)`);
  b.gleich(dlgZeilen.knoepfe.at(-1), 'Abbrechen', '„Abbrechen“ steht zuletzt');
  /* Nach dem Namen steht die Überschneidung da, samt Angebot. */
  await seite.auswerten(`const f = document.querySelector('#tw-trupp'); f.value = '2. FmTr';
    f.dispatchEvent(new Event('input')); return true;`);
  const ueber = await seite.auswerten(`return JSON.stringify({
    text: document.querySelector('.tw-ueberschneidung').textContent.replace(/\\s+/g, ' '),
    haken: !!document.querySelector('#tw-zusammen') });`).then(x => JSON.parse(x));
  b.pruefe(/Punkt 2 steht in beiden Abschnitten/.test(ueber.text), 'Der Dialog nennt Punkt 2 als doppelt');
  b.pruefe(/Feldkabel FKb 300 m \+ 200 m = 500 m wird addiert/.test(ueber.text),
    `Und das Material mit der Summe („${ueber.text}“)`);
  b.pruefe(ueber.haken, 'Bei wenigen Punkten wird „Doppelte Punkte zusammenführen“ angeboten');
  await taste('#dialog-fuss', 'Nur Namen korrigieren');
  const ohneHaken = await seite.auswerten(doppeltLage).then(x => JSON.parse(x));
  b.gleich(ohneHaken.a2, 4, 'Ohne Haken steht Punkt 2 in A2 doppelt – wie der Dialog sagte');
  b.gleich(ohneHaken.fk, 'A2:500', 'Das Material ist zu einer Zeile addiert');
  b.pruefe(/Pkt\.\s2 steht jetzt doppelt/.test(ohneHaken.pille) && ohneHaken.warnung,
    `Auch die Pille nennt es und trägt Warnfarbe („${ohneHaken.pille}“)`);
  await seite.klick('#btn-undo');
  const zurueck = await seite.auswerten(doppeltLage).then(x => JSON.parse(x));
  b.pruefe(zurueck.a1 === 2 && zurueck.a2 === 2 && zurueck.geraet === '1. FmTr' && zurueck.fk === 'A1:300,A2:200',
    '„↶“ nimmt alles zurück: Punkte, Material und Gerät');
  /* Mit dem Haken: der jüngere Eintrag gilt, Punkt 2 steht nur einmal. */
  await taste('#bau-liste .bau-rueckweg', 'Trupp wechseln');
  await seite.auswerten(`const f = document.querySelector('#tw-trupp'); f.value = '2. FmTr';
    f.dispatchEvent(new Event('input')); document.querySelector('#tw-zusammen').click(); return true;`);
  await taste('#dialog-fuss', 'Nur Namen korrigieren');
  const mitHaken = await seite.auswerten(doppeltLage).then(x => JSON.parse(x));
  b.gleich(mitHaken.a2, 3, 'Mit dem Haken steht Punkt 2 nur einmal in A2');
  b.pruefe(/zusammengeführt/.test(mitHaken.pille) && !mitHaken.warnung,
    `Die Pille sagt „zusammengeführt“ („${mitHaken.pille}“)`);
  await seite.klick('#btn-undo');
  b.gleich((await seite.auswerten(doppeltLage).then(x => JSON.parse(x))).a1, 2,
    '„↶“ holt auch den zusammengeführten Punkt zurück');
  await seite.auswerten(`(await import('./js/ui.js')).schliesseDialog(); return true;`);

  /* Neunte Runde: Schreibweisen. Ein Nullbreitenleerzeichen aus dem Messenger
     machte aus „1. FmTr“ einen anderen, nicht aufgetragenen Trupp. */
  const schreib = await seite.auswerten(`
    const bd = await import('./js/baudoku.js'); const k = bd.truppSchluessel;
    const s = { trupp: '1. FmTr und 2. FmTr' };
    return JSON.stringify({ zw: k('1. FmTr\\u200b') === k('1. FmTr'), zw2: k('1.\\u200bFmTr') === k('1. FmTr'),
      bom: k('\\ufeff1. FmTr') === k('1. FmTr'), breit: k('１. FmTr') === k('1. FmTr'),
      klammer: k('1.FmTr (Meier)') === k('1. FmTr'), umgestellt: k('FmTr 1') === k('1. FmTr'),
      aehnlich: [bd.aehnlicherTrupp(s, 'FmTr 1'), bd.aehnlicherTrupp(s, '1.FmTr (Meier)'),
        bd.aehnlicherTrupp(s, '1. FmTr'), bd.aehnlicherTrupp(s, '3. FmTr'),
        bd.aehnlicherTrupp(s, '1.2 FmTr')] });`).then(x => JSON.parse(x));
  b.pruefe(schreib.zw && schreib.zw2 && schreib.bom && schreib.breit,
    'Unsichtbare Zeichen und breite Ziffern machen keinen anderen Trupp');
  b.pruefe(!schreib.klammer && !schreib.umgestellt,
    '„1.FmTr (Meier)“ und „FmTr 1“ bleiben verschieden – gleichgesetzt wird nichts');
  b.gleich(schreib.aehnlich.join('|'), '1. FmTr|1. FmTr|||',
    'Beide gelten als bloße Schreibweise von „1. FmTr“; „3. FmTr“ und „1.2 FmTr“ nicht');

  /* Aufräumen: die Strecke und das Gerät, wie sie vorher waren. */
  await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const s = window.fbp.store.projekt.strecken[0];
    const m = window.__tMerk;
    window.fbp.store.aendern(() => { s.trupp = m.trupp; s.bau = JSON.parse(m.bau); }, 'bau', { undo: false });
    bd.truppAmGeraetSetzen(m.geraet);
    bd.bauabschnittAktivSetzen(null);
    if (m.baustrecke) bd.baustreckeSetzen(m.baustrecke);
    return true;`);

  // ------------------------------------------------------------ Rückweg

  b.abschnitt('Zwei Trupps melden zurück, ohne einander zu überschreiben');
  /* Der Fall, für den die Bauabschnitte da sind: zwei Trupps bauen an einer
     Strecke aufeinander zu (Hdb Feldfernkabelbau, 3.6) und melden getrennt.
     Die zweite Meldung darf die erste nicht wegnehmen – sonst wäre die Arbeit
     eines Trupps verloren, und zwar unbemerkt. */
  const zweiTrupps = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const bm = await import('./js/baumeldung.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    const merk = JSON.stringify(s.bau);

    /* Trupp Nord baut und meldet. */
    let meldungNord;
    window.fbp.store.aendern(() => {
      s.bau = null;
      const a = bd.bauabschnittAnlegen(s);
      a.name = 'Nord'; a.trupp = '1. FmTr';
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng,
        { sollPunkt: s.punkte[0].id, quelle: 'plan', abschnitt: a.id });
      bd.materialSetzen(s, 'fkb', a.id, 400);
      bd.baumeldungAnlegen(s, 'Nord: erste Länge verbaut', a.id);
    }, 'bau');
    meldungNord = JSON.parse(JSON.stringify(t.alsBaumeldung(p, [s])));

    /* Trupp Süd baut am selben Auftrag, kennt Nord aber nicht. */
    let meldungSued;
    window.fbp.store.aendern(() => {
      s.bau = null;
      const a = bd.bauabschnittAnlegen(s);
      a.name = 'Süd'; a.trupp = '2. FmTr';
      const letzter = s.punkte[s.punkte.length - 1];
      bd.istPunktSetzen(s, letzter.lat, letzter.lng,
        { sollPunkt: letzter.id, quelle: 'plan', abschnitt: a.id });
      bd.materialSetzen(s, 'fkb', a.id, 350);
    }, 'bau');
    meldungSued = JSON.parse(JSON.stringify(t.alsBaumeldung(p, [s])));

    /* Beim Planer steht noch nichts. */
    window.fbp.store.aendern(() => { s.bau = null; }, 'bau');
    const ordnung = [s.id];
    window.fbp.store.aendern(pr => bm.einspielen(pr, meldungNord, ordnung), 'meldung');
    const nachNord = {
      abschnitte: bd.bauabschnitte(s).map(a => a.name).join(','),
      punkte: bd.istPunkte(s).length,
      material: bd.materialSumme(s).get('fkb')
    };
    window.fbp.store.aendern(pr => bm.einspielen(pr, meldungSued, ordnung), 'meldung');
    const nachBeiden = {
      abschnitte: bd.bauabschnitte(s).map(a => a.name).sort().join(','),
      punkte: bd.istPunkte(s).length,
      material: bd.materialSumme(s).get('fkb'),
      truppe: bd.bauabschnitte(s).map(a => a.trupp).sort().join(','),
      meldungen: bd.baumeldungen(s).length
    };

    /* Und derselbe Weg noch einmal: eine zweite Meldung zu DEMSELBEN Abschnitt
       muss als Kollision gemeldet werden, nicht stillschweigend verschmelzen. */
    const befundWieder = bm.befund(p, meldungNord, ordnung);
    const kollision = befundWieder[0].kollision.map(a => a.name).join(',');

    window.fbp.store.aendern(() => { s.bau = JSON.parse(merk); }, 'bau');
    return { nachNord, nachBeiden, kollision,
             gemeldetNord: meldungNord.strecken.length,
             truppNord: bm.truppText(meldungNord) };`);

  b.gleich(zweiTrupps.gemeldetNord, 1, 'Die Meldung trägt genau die bebaute Strecke');
  b.gleich(zweiTrupps.truppNord, '1. FmTr', 'Und nennt den Trupp, der gemeldet hat');
  b.gleich(zweiTrupps.nachNord.abschnitte, 'Nord', 'Nach der ersten Meldung steht Nord da');
  b.gleich(zweiTrupps.nachNord.material, 400, 'Mit seinem Material');
  b.gleich(zweiTrupps.nachBeiden.abschnitte, 'Nord,Süd',
    'Nach der zweiten stehen beide da – die erste ist nicht weggenommen');
  b.gleich(zweiTrupps.nachBeiden.punkte, 2, 'Beide aufgenommenen Punkte sind da');
  b.gleich(zweiTrupps.nachBeiden.material, 750, 'Und beide Materialmengen addieren sich');
  b.gleich(zweiTrupps.nachBeiden.truppe, '1. FmTr,2. FmTr', 'Jeder Abschnitt trägt seinen Trupp');
  b.gleich(zweiTrupps.nachBeiden.meldungen, 1, 'Die Baumeldung von Nord steht noch da');
  b.gleich(zweiTrupps.kollision, 'Nord',
    'Eine zweite Meldung zum selben Abschnitt wird als Kollision gemeldet');

  b.abschnitt('Zwei Trupps, die den Vorgabenamen stehen lassen');
  /* Der Regelfall, und der gefährlichste: niemand benennt den ersten
     Bauabschnitt um. Trägt der Name nicht mit, sucht das Einspielen erst mit
     einem leeren Namen (findet nichts, legt eine frische Kennung an) und gleich
     darauf doch mit dem hergestellten Namen (findet den vorhandenen) – der
     Bogen beider Trupps wäre weg, lautlos. */
  const vorgabename = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const bm = await import('./js/baumeldung.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    const merk = JSON.stringify(s.bau);
    const meldungVon = (trupp, stelle) => {
      window.fbp.store.aendern(() => {
        s.bau = null;
        const a = bd.bauabschnittAnlegen(s);   // heisst „Bauabschnitt 1“
        a.trupp = trupp;
        const pt = s.punkte[stelle];
        bd.istPunktSetzen(s, pt.lat, pt.lng,
          { sollPunkt: pt.id, quelle: 'plan', abschnitt: a.id });
        bd.materialSetzen(s, 'fkb', a.id, 100);
      }, 'bau');
      return JSON.parse(JSON.stringify(t.alsBaumeldung(p, [s])));
    };
    const a1 = meldungVon('1. FmTr', 0);
    const a2 = meldungVon('2. FmTr', s.punkte.length - 1);
    const name1 = a1.strecken[0].bau.abschnitte[0].name;

    window.fbp.store.aendern(() => { s.bau = null; }, 'bau');
    window.fbp.store.aendern(pr => bm.einspielen(pr, a1, [s.id]), 'meldung');
    const nachErster = { punkte: bd.istPunkte(s).length, material: bd.materialSumme(s).get('fkb') };
    const befundZwei = bm.befund(p, a2, [s.id])[0];
    window.fbp.store.aendern(pr => bm.einspielen(pr, a2, [s.id]), 'meldung');
    const nachZweiter = {
      abschnitte: bd.bauabschnitte(s).length,
      punkte: bd.istPunkte(s).length,
      trupp: bd.bauabschnitte(s).map(x => x.trupp).join(','),
      material: bd.materialSumme(s).get('fkb')
    };
    window.fbp.store.aendern(() => { s.bau = JSON.parse(merk); }, 'bau');
    return { name1, nachErster, nachZweiter,
             kollision: befundZwei.kollision.map(x => x.name).join(','),
             ersetzt: befundZwei.ersetzt };`);
  b.gleich(vorgabename.name1, 'Bauabschnitt 1', 'Der Vorgabename reist mit');
  b.gleich(vorgabename.nachErster.punkte, 1, 'Die erste Meldung kommt an');
  b.gleich(vorgabename.kollision, 'Bauabschnitt 1',
    'Die zweite wird als Kollision auf demselben Abschnitt erkannt');
  b.gleich(vorgabename.ersetzt, 1, 'Und die Vorschau sagt, dass dabei ein Punkt weicht');
  b.gleich(vorgabename.nachZweiter.abschnitte, 1, 'Danach steht ein Bauabschnitt da');
  b.gleich(vorgabename.nachZweiter.punkte, 1, 'Mit dem Punkt des zweiten Trupps');
  b.gleich(vorgabename.nachZweiter.trupp, '2. FmTr', 'Und dessen Trupp');
  b.gleich(vorgabename.nachZweiter.material, 100,
    'Das Material wird ersetzt und nicht verdoppelt');

  b.abschnitt('Was ohne Bauabschnitt aufgenommen wurde, geht nicht verloren');
  const ohneZuordnung = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const bm = await import('./js/baumeldung.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    const merk = JSON.stringify(s.bau);
    window.fbp.store.aendern(() => {
      s.bau = null;
      const a = bd.bauabschnittAnlegen(s);
      a.name = 'Nord'; a.trupp = '1. FmTr';
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng,
        { sollPunkt: s.punkte[0].id, quelle: 'plan', abschnitt: a.id });
      /* Und einer ohne Zuordnung – wer aufnimmt, ohne oben einen Abschnitt
         zu wählen, landet genau hier. */
      const letzter = s.punkte[s.punkte.length - 1];
      bd.istPunktSetzen(s, letzter.lat, letzter.lng,
        { sollPunkt: letzter.id, quelle: 'karte' });
      bd.materialSetzen(s, 'ffkb', null, 55);
      bd.baumeldungAnlegen(s, 'ohne Abschnitt gemeldet', null);
    }, 'bau');
    const meldung = JSON.parse(JSON.stringify(t.alsBaumeldung(p, [s])));
    const befundEins = bm.befund(p, meldung, [s.id])[0];
    window.fbp.store.aendern(() => { s.bau = null; }, 'bau');
    window.fbp.store.aendern(pr => bm.einspielen(pr, meldung, [s.id]), 'meldung');
    const erst = { punkte: bd.istPunkte(s).length, material: bd.materialSumme(s).get('ffkb'),
                   meldungen: bd.baumeldungen(s).length };
    /* Zweimal einspielen darf nicht verdoppeln – am Bauort wird eine Meldung
       eher zweimal geschickt als zwei Trupps ohne Zuordnung arbeiten. */
    window.fbp.store.aendern(pr => bm.einspielen(pr, meldung, [s.id]), 'meldung');
    const zweit = { punkte: bd.istPunkte(s).length, material: bd.materialSumme(s).get('ffkb'),
                    meldungen: bd.baumeldungen(s).length };
    window.fbp.store.aendern(() => { s.bau = JSON.parse(merk); }, 'bau');
    return { unzugeordnet: befundEins.unzugeordnet, erst, zweit };`);
  b.gleich(ohneZuordnung.unzugeordnet, 3,
    'Die Vorschau zählt, was ohne Bauabschnitt mitkommt');
  b.gleich(ohneZuordnung.erst.punkte, 2, 'Beide Punkte kommen an, auch der ohne Abschnitt');
  b.gleich(ohneZuordnung.erst.material, 55, 'Die Materialzeile ohne Abschnitt ebenso');
  b.gleich(ohneZuordnung.erst.meldungen, 1, 'Und die Baumeldung ohne Abschnitt');
  b.gleich(ohneZuordnung.zweit.punkte, 2, 'Zweimal einspielen verdoppelt nichts');
  b.gleich(ohneZuordnung.zweit.material, 55, 'Auch das Material nicht');

  b.abschnitt('Der Baustand einer Teilmeldung hebt, aber nicht über „im Bau“');
  const staende = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const bm = await import('./js/baumeldung.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    const merk = JSON.stringify(s.bau);
    window.fbp.store.aendern(() => {
      s.bau = null;
      const a = bd.bauabschnittAnlegen(s);
      a.name = 'Nord';
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng,
        { sollPunkt: s.punkte[0].id, quelle: 'plan', abschnitt: a.id });
      s.bau.stand = 'gebaut';
    }, 'bau');
    const meldung = JSON.parse(JSON.stringify(t.alsBaumeldung(p, [s])));
    window.fbp.store.aendern(() => { s.bau = null; }, 'bau');
    window.fbp.store.aendern(pr => bm.einspielen(pr, meldung, [s.id]), 'meldung');
    const nachTeil = s.bau.stand;
    /* Und die Gegenprobe: der Planer hat schon „übergeben“ gesetzt – eine
       Teilmeldung darf ihn nicht zurückwerfen. */
    window.fbp.store.aendern(() => { s.bau.stand = 'uebergeben'; }, 'bau');
    window.fbp.store.aendern(pr => bm.einspielen(pr, meldung, [s.id]), 'meldung');
    const nachUebergeben = s.bau.stand;
    window.fbp.store.aendern(() => { s.bau = JSON.parse(merk); }, 'bau');
    return { nachTeil, nachUebergeben };`);
  b.gleich(staende.nachTeil, 'laeuft',
    'Aus „noch nicht begonnen“ wird „im Bau“ – gebaut ist erst, was der Planer feststellt');
  b.gleich(staende.nachUebergeben, 'uebergeben',
    'Und eine Teilmeldung wirft einen weiter fortgeschrittenen Stand nicht zurück');

  /* Fünfte Runde: Trupp 1 hatte Stamm 1 bestanden gemeldet, Trupp 2 meldete
     ihn durchgefallen – und weil beim Planer schon eine Prüfung stand, ging
     die Meldung still verloren. Die Baudokumentation druckte „bestanden,
     übergeben“ über einer Leitung, die nicht ging. */
  b.abschnitt('Ein durchgefallener Stamm des zweiten Trupps geht nicht verloren');
  const pruefMerge = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const bm = await import('./js/baumeldung.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    const merk = JSON.stringify(s.bau);
    const frueh = new Date(Date.now() - 3600e3).toISOString();
    /* Beim Planer: Nord hat gemeldet, Stamm 1 bestanden, übergeben. */
    window.fbp.store.aendern(() => {
      s.bau = null;
      const a = bd.bauabschnittAnlegen(s); a.name = 'Nord'; a.trupp = '1. FmTr';
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng,
        { sollPunkt: s.punkte[0].id, quelle: 'plan', abschnitt: a.id });
      const z = bd.pruefzeileAnlegen(s); z.stamm = 'Stamm 1'; z.bestanden = true; z.zeit = frueh;
      s.bau.pruefung.uebergabeAn = 'FGr N'; s.bau.stand = 'uebergeben';
    }, 'bau');
    const planer = JSON.stringify(s.bau);
    /* Süd misst denselben Stamm und findet ihn durchgefallen. */
    window.fbp.store.aendern(() => {
      s.bau = null;
      const a = bd.bauabschnittAnlegen(s); a.name = 'Süd'; a.trupp = '2. FmTr';
      const letzter = s.punkte[s.punkte.length - 1];
      bd.istPunktSetzen(s, letzter.lat, letzter.lng, { sollPunkt: letzter.id, quelle: 'plan', abschnitt: a.id });
      const z = bd.pruefzeileAnlegen(s); z.stamm = 'Stamm 1'; z.bestanden = false;
    }, 'bau');
    const sued = JSON.parse(JSON.stringify(t.alsBaumeldung(p, [s], '2. FmTr')));
    /* Und umgekehrt: hier durchgefallen, gemeldet bestanden. */
    const suedGut = JSON.parse(JSON.stringify(sued));
    suedGut.strecken[0].bau.pruefung.staemme[0].bestanden = true;
    /* Von einem ANDEREN Trupp: derselbe Trupp mit gleicher Zeit gälte als
       Nachmessung (siebte Runde), und das ist ein eigener Fall weiter unten. */
    suedGut.von = '3. FmTr · Fremd';
    window.fbp.store.aendern(() => { s.bau = JSON.parse(planer); }, 'bau');
    const vorschau = bm.befund(p, sued, [s.id])[0];
    window.fbp.store.aendern(pr => bm.einspielen(pr, sued, [s.id]), 'meldung');
    const nach = { stamm: s.bau.pruefung.staemme.map(z => z.stamm + ':' + z.bestanden).join(','),
                   stand: s.bau.stand, an: s.bau.pruefung.uebergabeAn,
                   war: s.bau.uebergabeZurueckWar, zeitZurueck: s.bau.uebergabeZurueckZeit };
    const umgekehrt = bm.befund(p, suedGut, [s.id])[0];
    window.fbp.store.aendern(pr => bm.einspielen(pr, suedGut, [s.id]), 'meldung');
    const nachGut = s.bau.pruefung.staemme.map(z => z.stamm + ':' + z.bestanden).join(',');
    window.fbp.store.aendern(() => { s.bau = JSON.parse(merk); }, 'bau');
    return JSON.stringify({ hinweise: vorschau.pruefhinweise, nach, umgekehrt: umgekehrt.pruefhinweise, nachGut });`)
    .then(x => JSON.parse(x));
  b.pruefe(pruefMerge.hinweise.some(h => h.stamm === 'Stamm 1' && h.hier === 'bestanden' &&
    h.gemeldet === 'durchgefallen' && h.uebernommen),
    'Die Vorschau nennt den Stamm: hier bestanden, gemeldet durchgefallen – übernommen');
  b.gleich(pruefMerge.nach.stamm, 'Stamm 1:false', 'Nach dem Einspielen steht der Stamm durchgefallen da');
  b.gleich(pruefMerge.nach.stand, 'gebaut',
    'Die Übergabe ist aufgehoben – übergeben wird nur mit bestandener Prüfung');
  b.pruefe(pruefMerge.hinweise.some(h => h.uebergabeAufgehoben),
    'Und die Vorschau sagt das vorher');
  /* Achte Runde: die Übergabe gilt neben dem durchgefallenen Stamm nicht mehr
     und steht nicht mehr als „übergeben an …“ in der Prüfung – festgehalten ist
     sie als Vermerk an der Strecke. */
  b.gleich(pruefMerge.nach.an, '', 'Die aufgehobene Übergabe steht nicht mehr als gültige in der Prüfung');
  b.pruefe(/^FGr N\n/.test(pruefMerge.nach.war) && !!pruefMerge.nach.zeitZurueck,
    `Wer übernommen hatte, bleibt als Vermerk an der Strecke stehen (${JSON.stringify(pruefMerge.nach.war)})`);
  b.pruefe(pruefMerge.umgekehrt.some(h => h.hier === 'durchgefallen' && h.gemeldet === 'bestanden' &&
    !h.uebernommen), 'Ein gemeldetes „bestanden“ gegen „durchgefallen“ hier wird genannt, nicht übernommen');
  b.gleich(pruefMerge.nachGut, 'Stamm 1:false', 'Und „durchgefallen“ bleibt stehen');

  /* Ein neu verschickter Auftrag trägt den ganzen Bau-Block, also auch den
     Abschnitt des anderen Trupps. Die nächste Meldung brachte ihn mit, nannte
     „1. FmTr, 2. FmTr“ und überschrieb beim Planer den neueren Stand von 1. */
  b.abschnitt('Kennt das Gerät seinen Trupp, meldet es nur dessen Abschnitte');
  const nurEigene = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    const merk = JSON.stringify(s.bau);
    const vorher = { ...bd.truppAmGeraet() };
    window.fbp.store.aendern(() => {
      s.bau = null;
      const a = bd.bauabschnittAnlegen(s); a.name = '1. FmTr'; a.trupp = '1. FmTr'; a.fuehrer = 'Krause';
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng, { sollPunkt: s.punkte[0].id, quelle: 'plan', abschnitt: a.id });
      bd.materialSetzen(s, 'fkb', a.id, 400);
      const c = bd.bauabschnittAnlegen(s); c.name = '2. FmTr'; c.trupp = '2. FmTr';
      const letzter = s.punkte[s.punkte.length - 1];
      bd.istPunktSetzen(s, letzter.lat, letzter.lng, { sollPunkt: letzter.id, quelle: 'plan', abschnitt: c.id });
      bd.istPunktSetzen(s, letzter.lat + 0.001, letzter.lng, { quelle: 'karte' });
    }, 'bau');
    bd.truppAmGeraetSetzen({ trupp: '2. FmTr', fuehrer: 'Schulz' });
    const m = t.alsBaumeldung(p, [s], bd.absenderText([s]), bd.eigeneAbschnitte);
    const voll = t.alsBaumeldung(p, [s], '');
    const codeEigen = t.meldungsCodeVon([s], bd.eigeneAbschnitte);
    const codeAus = t.meldungsCodeAus(JSON.parse(JSON.stringify(m)));
    window.fbp.store.aendern(() => bd.absetzenVermerken(s, 'link', codeEigen), 'bau', { undo: false });
    /* Der fremde Abschnitt ändert sich am Gerät – etwa durch einen neuen
       Auftrag. Das ist keine Änderung an der eigenen Meldung. */
    window.fbp.store.aendern(() => { s.bau.material[0].menge = 500; }, 'bau');
    const standNachFremd = bd.absetzstand(s).stand;
    const fremd = bd.fremderAbschnitt(s, s.bau.abschnitte[0]);
    /* Ein Gerät mit einem Trupp, der zu keinem Abschnitt passt, trägt KEINE
       fremden (Paket T): erst ohne Namen kommt der ganze Bogen hinaus. */
    bd.truppAmGeraetSetzen({ trupp: '3. FmTr', fuehrer: '' });
    const fremdesGeraet = t.alsBaumeldung(p, [s], '', bd.eigeneAbschnitte).strecken.length;
    bd.truppAmGeraetSetzen({ trupp: '', fuehrer: '' });
    const ohneTrupp = t.alsBaumeldung(p, [s], '', bd.eigeneAbschnitte).strecken[0].bau.abschnitte.length;
    bd.truppAmGeraetSetzen(vorher);
    window.fbp.store.aendern(() => { s.bau = JSON.parse(merk); }, 'bau');
    return JSON.stringify({
      abschnitte: m.strecken[0].bau.abschnitte.map(a => a.name).join(','),
      punkte: (m.strecken[0].bau.punkte || []).length,
      material: (m.strecken[0].bau.material || []).length,
      vollAbschnitte: voll.strecken[0].bau.abschnitte.length,
      von: m.von, gleicherCode: codeEigen === codeAus,
      codeAnders: codeEigen !== t.meldungsCodeVon([s]), standNachFremd, fremd, ohneTrupp, fremdesGeraet });`)
    .then(x => JSON.parse(x));
  b.gleich(nurEigene.abschnitte, '2. FmTr', 'Die Meldung trägt nur den Abschnitt des eigenen Trupps');
  b.gleich(nurEigene.punkte, 1, 'Mit dessen Punkt – ohne den des anderen und ohne den ohne Abschnitt');
  b.gleich(nurEigene.material, 0, 'Und ohne das Material des anderen Trupps');
  b.gleich(nurEigene.vollAbschnitte, 2, 'Ohne diese Auswahl ginge der ganze Bogen hinaus');
  b.gleich(nurEigene.von, '2. FmTr · Schulz', 'Der Absender nennt Trupp und Truppführer');
  b.pruefe(nurEigene.gleicherCode, 'Der Rückgabe-Code rechnet über genau das, was hinausgeht');
  b.gleich(nurEigene.standNachFremd, 'aktuell',
    'Eine Änderung am fremden Abschnitt macht die eigene Meldung nicht veraltet');
  b.pruefe(nurEigene.fremd, 'Der fremde Abschnitt gilt am Gerät als fremd');
  b.gleich(nurEigene.ohneTrupp, 2, 'Kennt das Gerät seinen Trupp nicht, bleibt alles wie bisher');
  b.gleich(nurEigene.fremdesGeraet, 0,
    'Passt der Trupp des Geräts zu keinem Abschnitt, geht keiner der fremden hinaus');

  /* „älter“ verglich die Aufnahmezeiten über die ganze Strecke – beim
     abschnittsweisen Bau also Trupp 1 gegen Trupp 2. */
  b.abschnitt('„Älter“ vergleicht nur, was die Meldung ersetzt');
  const alter = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const bm = await import('./js/baumeldung.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    const merk = JSON.stringify(s.bau);
    const vor = h => new Date(Date.now() - h * 3600e3).toISOString();
    window.fbp.store.aendern(() => {
      s.bau = null;
      const sued = bd.bauabschnittAnlegen(s); sued.name = 'Süd'; sued.trupp = '2. FmTr';
      const letzter = s.punkte[s.punkte.length - 1];
      bd.istPunktSetzen(s, letzter.lat, letzter.lng, { sollPunkt: letzter.id, quelle: 'plan', abschnitt: sued.id });
      s.bau.punkte[0].zeit = vor(1);
    }, 'bau');
    const meldung = JSON.parse(JSON.stringify(t.alsBaumeldung(p, [s], '2. FmTr')));
    /* Beim Planer: Süd von vor zwei Stunden, Nord eben erst. */
    window.fbp.store.aendern(() => {
      s.bau.punkte[0].zeit = vor(2);
      const nord = bd.bauabschnittAnlegen(s); nord.name = 'Nord'; nord.trupp = '1. FmTr';
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng, { sollPunkt: s.punkte[0].id, quelle: 'plan', abschnitt: nord.id });
    }, 'bau');
    const mehrtrupp = bm.befund(p, meldung, [s.id])[0].aelter;
    /* Gegenprobe: derselbe Abschnitt ist hier neuer – dann bleibt es „älter“. */
    window.fbp.store.aendern(() => { s.bau.punkte.find(x => x.abschnitt === s.bau.abschnitte[0].id).zeit = vor(0); }, 'bau');
    const wirklich = bm.befund(p, meldung, [s.id])[0].aelter;
    window.fbp.store.aendern(() => { s.bau = JSON.parse(merk); }, 'bau');
    return { mehrtrupp, wirklich };`);
  b.gleich(alter.mehrtrupp, false,
    'Eine Meldung von Süd ist nicht „älter“, nur weil Nord zuletzt etwas eingetragen hat');
  b.gleich(alter.wirklich, true, 'Ist Süd hier neuer als gemeldet, bleibt die Warnung');

  /* Zwei Trupps ohne Bauabschnitt – in der einfachen Ansicht der Regelfall.
     Beim Planer blieb nur entweder – oder. */
  b.abschnitt('Zwei Trupps ohne Bauabschnitt: als eigener Abschnitt einspielen');
  const eigener = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const bm = await import('./js/baumeldung.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    const merk = JSON.stringify(s.bau);
    window.fbp.store.aendern(() => {
      s.bau = null;
      const letzter = s.punkte[s.punkte.length - 1];
      bd.istPunktSetzen(s, letzter.lat, letzter.lng, { sollPunkt: letzter.id, quelle: 'plan' });
      s.bau.punkte[0].zeit = new Date(Date.now() - 3600e3).toISOString();
    }, 'bau');
    const meldungB = JSON.parse(JSON.stringify(t.alsBaumeldung(p, [s], 'Trupp B · Lange')));
    /* Beim Planer steht schon die Aufnahme von Trupp A, ohne Abschnitt, neuer. */
    window.fbp.store.aendern(() => {
      s.bau = null;
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng, { sollPunkt: s.punkte[0].id, quelle: 'plan' });
      s.bau.gemeldetVon = 'Trupp A';
    }, 'bau');
    const zuordnung = [s.id];
    const vorher = bm.befund(p, meldungB, zuordnung)[0];
    zuordnung.eigenerAbschnitt = [true];
    const mit = bm.befund(p, meldungB, zuordnung)[0];
    window.fbp.store.aendern(pr => bm.einspielen(pr, meldungB, zuordnung), 'meldung');
    const nach = {
      abschnitte: s.bau.abschnitte.map(a => a.name + '/' + a.fuehrer).join(','),
      ohne: s.bau.punkte.filter(x => !x.abschnitt).length,
      imAbschnitt: s.bau.punkte.filter(x => x.abschnitt).length,
      code: s.bau.gemeldetCode, erwartet: t.meldungsCodeAus(meldungB)
    };
    /* Die nächste Meldung desselben Trupps findet ihren Abschnitt wieder. */
    const ui = await import('./js/ui.js');
    ui.baumeldungDialog(meldungB, 'Datei');
    const vorbelegt = !!document.querySelector('.mv-eigener input:checked');
    const satz = (document.querySelector('.mv-eigener') || {}).textContent || '';
    ui.schliesseDialog();
    /* Der Inhalt bleibt nach dem Schließen stehen – die Fälle danach warten auf
       eine neue Vorschau und fänden sonst diese. */
    document.getElementById('dialog-inhalt').innerHTML = '';
    window.fbp.store.aendern(() => { s.bau = JSON.parse(merk); }, 'bau');
    return JSON.stringify({ moeglich: vorher.eigenerAbschnittMoeglich, verlorenVorher: vorher.verloren.punkte,
      aelter: vorher.aelter, verlorenMit: mit.verloren.punkte, nach, vorbelegt, satz });`)
    .then(x => JSON.parse(x));
  b.pruefe(eigener.moeglich, 'Bei anderem Absender ohne Abschnitt wird der eigene Abschnitt angeboten');
  b.gleich(eigener.aelter, false, 'Zwei verschiedene Trupps sind nicht „älter“ als einander');
  b.pruefe(eigener.verlorenVorher >= 1 && eigener.verlorenMit === 0,
    'Ganz eingespielt ginge die Aufnahme von A verloren, als eigener Abschnitt nicht');
  b.gleich(eigener.nach.abschnitte, 'Trupp B/Lange', 'Danach steht der Abschnitt „Trupp B“ samt Truppführer');
  b.gleich(eigener.nach.ohne, 1, 'Die Aufnahme von A bleibt ohne Abschnitt stehen');
  b.gleich(eigener.nach.imAbschnitt, 1, 'Die von B steht in ihrem Abschnitt');
  b.gleich(eigener.nach.code, eigener.nach.erwartet,
    'Der Rückgabe-Code der Meldung steht danach an der Strecke');
  b.pruefe(eigener.vorbelegt && /Trupp B/.test(eigener.satz),
    'Kommt Trupp B wieder, ist „als eigenen Bauabschnitt“ schon gewählt');

  b.abschnitt('„und“ trennt aufgetragene Trupps wie das Komma');
  b.gleich(await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    return [bd.auftragsTrupps({ trupp: '1. FmTr und 2. FmTr' }).join('|'),
            bd.auftragsTrupps({ trupp: 'Trupp A u. Trupp B; Trupp C' }).join('|')].join(' / ');`),
    '1. FmTr|2. FmTr / Trupp A|Trupp B|Trupp C', '„1. FmTr und 2. FmTr“ sind zwei Trupps');

  b.abschnitt('Bei verschobener Punktliste wird der Planbezug gelöst, nicht geraten');
  const verschoben = await seite.auswerten(`
    const st = await import('./js/state.js');
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const bm = await import('./js/baumeldung.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    const merk = JSON.stringify(s.bau);
    const merkPunkte = JSON.stringify(s.punkte);
    window.fbp.store.aendern(() => {
      s.bau = null;
      const a = bd.bauabschnittAnlegen(s);
      a.name = 'Nord';
      const zweiter = s.punkte[1] || s.punkte[0];
      bd.istPunktSetzen(s, zweiter.lat, zweiter.lng,
        { sollPunkt: zweiter.id, quelle: 'plan', abschnitt: a.id });
    }, 'bau');
    const meldung = JSON.parse(JSON.stringify(t.alsBaumeldung(p, [s])));
    /* Der Planer fügt inzwischen vorn einen Punkt ein – alle Stellen rutschen. */
    window.fbp.store.aendern(() => {
      s.punkte.unshift(st.neuerPunkt(s.punkte[0].lat + 0.01, s.punkte[0].lng));
      s.bau = null;
    }, 'strecke');
    const befundEins = bm.befund(p, meldung, [s.id])[0];
    window.fbp.store.aendern(pr => bm.einspielen(pr, meldung, [s.id]), 'meldung');
    const bezuege = bd.istPunkte(s).map(pt => pt.sollPunkt === null ? 'gelöst' : 'gesetzt').join(',');
    const punkte = bd.istPunkte(s).length;
    window.fbp.store.aendern(() => {
      s.punkte = JSON.parse(merkPunkte);
      s.bau = JSON.parse(merk);
    }, 'strecke');
    return { warnt: befundEins.planAbweicht, bezuege, punkte };`);
  b.pruefe(verschoben.warnt === true, 'Die Vorschau erkennt die verschobene Punktliste');
  b.gleich(verschoben.punkte, 1, 'Der aufgenommene Punkt bleibt stehen');
  b.gleich(verschoben.bezuege, 'gelöst',
    'Sein Bezug zum Plan wird gelöst statt auf den falschen Punkt gelegt');

  b.abschnitt('Eine präparierte Baumeldung wird gar nicht erst angenommen');
  const gefaelscht = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const faelle = {
      punkteKeineListe: { fassung: 1, strecken: [{ name: 'S', bau: { punkte: 'x' } }] },
      bauKeinObjekt:    { fassung: 1, strecken: [{ name: 'S', bau: [] }] },
      pruefungKaputt:   { fassung: 1, strecken: [{ name: 'S', bau: { pruefung: { staemme: 7 } } }] },
      nameFehlt:        { fassung: 1, strecken: [{ bau: {} }] },
      echtePlanung:     { version: 14, name: 'P', kopf: {}, ansicht: {}, strecken: [] },
      echteMeldung:     { fassung: 1, strecken: [{ name: 'S', sollPunkte: 2,
                          bau: { abschnitte: [], punkte: [], material: [], meldungen: [] } }] }
    };
    const raus = {};
    for (const [k, v] of Object.entries(faelle)) raus[k] = t.istBaumeldung(v);
    return raus;`);
  b.gleich(gefaelscht.punkteKeineListe, false, 'Eine Punktliste, die keine ist, fällt durch');
  b.gleich(gefaelscht.bauKeinObjekt, false, 'Ein bau-Block, der eine Liste ist, ebenso');
  b.gleich(gefaelscht.pruefungKaputt, false, 'Und eine Prüfung mit kaputten Stämmen');
  b.gleich(gefaelscht.nameFehlt, false, 'Eine Strecke ohne Namen ebenso');
  b.gleich(gefaelscht.echtePlanung, false, 'Eine echte Planung ist keine Baumeldung');
  b.gleich(gefaelscht.echteMeldung, true, 'Eine echte Baumeldung kommt durch');

  b.abschnitt('Die Baumeldung reist durch den Link');
  const rundMeldung = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    const merk = JSON.stringify(s.bau);
    window.fbp.store.aendern(() => {
      s.bau = null;
      const a = bd.bauabschnittAnlegen(s);
      a.name = 'Nord'; a.trupp = '1. FmTr';
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng,
        { sollPunkt: s.punkte[0].id, quelle: 'standort', genauigkeit: 7, abschnitt: a.id });
      bd.materialSetzen(s, 'fkb', a.id, 400);
      bd.pruefzeileAnlegen(s);
    }, 'bau');
    const link = await t.meldungAlsLink(p, [s]);
    const zurueck = await t.baumeldungAusFragment('#' + link.split('#')[1]);
    const vorher = t.alsBaumeldung(p, [s]);
    window.fbp.store.aendern(() => { s.bau = JSON.parse(merk); }, 'bau');
    return {
      laenge: link.length,
      istMeldung: t.istBaumeldung(zurueck),
      strecken: zurueck.strecken.length,
      name: zurueck.strecken[0].name,
      sollPunkte: zurueck.strecken[0].sollPunkte,
      quelle: zurueck.strecken[0].bau.punkte[0].quelle,
      genauigkeit: zurueck.strecken[0].bau.punkte[0].genauigkeit,
      material: JSON.stringify(zurueck.strecken[0].bau.material),
      materialVorher: JSON.stringify(vorher.strecken[0].bau.material),
      pruefung: !!zurueck.strecken[0].bau.pruefung
    };`);
  b.pruefe(rundMeldung.istMeldung, 'Der Link wird als Baumeldung erkannt');
  b.gleich(rundMeldung.strecken, 1, 'Eine Strecke kommt an');
  b.gleich(rundMeldung.quelle, 'standort', 'Die Herkunft der Koordinate bleibt');
  b.gleich(rundMeldung.genauigkeit, 7, 'Samt Genauigkeit');
  b.gleich(rundMeldung.material, rundMeldung.materialVorher, 'Der Materialbogen reist mit');
  b.pruefe(rundMeldung.pruefung, 'Die Prüfzeilen reisen mit');
  b.pruefe(rundMeldung.laenge < 2000,
    `Die Meldung ist deutlich kürzer als die Planung (${rundMeldung.laenge} Zeichen)`);

  /* Nach einer Unterbrechung ist die erste Frage des Truppführers: habe ich das
     schon gemeldet? Vorher war sie am Gerät nicht zu beantworten – der Block
     sah vor und nach dem Absetzen gleich aus, und der Bau-Block war
     zeichengleich. Doppelt gemeldet ersetzt beim Planer Eintragungen, gar
     nicht gemeldet fehlt dort alles. */
  /* Schema 19: was der Bogen abfragt, muss auch beim Planer ankommen – in der
     Baumeldung UND im Link der ganzen Planung. Punktverweise reisen dabei als
     Stelle, wie `vonPunkt` seit Schema 13. */
  b.abschnitt('Abschrift, Herkunft „Papier“ und Geräteausfall reisen mit');
  const papierReise = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bm = await import('./js/baumeldung.js');
    const st = await import('./js/state.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    const merk = JSON.stringify(s.bau);
    window.fbp.store.aendern(() => {
      s.bau = st.bauNormalisieren(JSON.parse(${JSON.stringify(nachtragStand)}));
      s.bau.ausfallZeit = '2026-09-30T11:00:00.000Z';
      s.bau.ausfallNach = s.punkte[2].id;
    }, 'bau');
    const quelle = JSON.parse(JSON.stringify(s.bau));
    // Rückweg: Baumeldung als Link, beim Planer in eine Abschrift eingespielt
    const link = await t.meldungAlsLink(p, [s], 'Trupp Nord');
    const meldung = await t.baumeldungAusFragment('#' + link.split('#')[1]);
    const ziel = JSON.parse(JSON.stringify(p));
    ziel.strecken[0].bau = null;
    bm.einspielen(ziel, meldung, [ziel.strecken[0].id]);
    const an = ziel.strecken[0].bau;
    // Hinweg: die ganze Planung als Link
    const plink = await t.alsLink(p);
    const zurueck = await t.planungAusFragment('#' + plink.split('#')[1]);
    const migriert = st.migrieren(zurueck);
    const pz = migriert.strecken[0];
    window.fbp.store.aendern(() => { s.bau = JSON.parse(merk); }, 'bau');
    const nrVon = (liste, id) => liste.findIndex(x => x.id === id);
    const zusammen = (bau, punkte) => JSON.stringify({
      papier: bau.punkte.filter(x => x.quelle === 'papier').length,
      nachgetragen: bau.punkte.filter(x => x.nachgetragen).length +
        bau.meldungen.filter(x => x.nachgetragen).length +
        (bau.pruefung ? bau.pruefung.staemme.filter(x => x.nachgetragen).length : 0),
      /* Schema 20: der Bautag vom Blatt reist mit, sonst bekäme der Planer eine
         Zeile ohne Uhrzeit und ohne Tag. */
      tage: bau.punkte.filter(x => x.nachtragTag).length + bau.meldungen.filter(x => x.nachtragTag).length +
        (bau.pruefung ? bau.pruefung.staemme.filter(x => x.nachtragTag).length : 0),
      von: nrVon(punkte, bau.abschnitte[0].vonPunkt), bis: nrVon(punkte, bau.abschnitte[0].bisPunkt),
      ausfallA: [bau.abschnitte[0].ausfallZeit, nrVon(punkte, bau.abschnitte[0].ausfallNach)],
      zeitPunkt: bau.punkte.find(x => x.nachgetragen)?.zeit || 'leer'
    });
    return JSON.stringify({
      quelle: zusammen(quelle, s.punkte),
      meldung: zusammen(an, ziel.strecken[0].punkte),
      planung: zusammen(pz.bau, pz.punkte),
      ausfallBauPlanung: [pz.bau.ausfallZeit, nrVon(pz.punkte, pz.bau.ausfallNach)]
    });`).then(JSON.parse);
  b.gleich(papierReise.meldung, papierReise.quelle,
    'Die Baumeldung bringt Herkunft, Abschrift, von–bis und Geräteausfall zum Planer');
  b.gleich(papierReise.planung, papierReise.quelle, 'Der Link der Planung ebenso');
  b.pruefe(JSON.parse(papierReise.quelle).tage >= 3, 'Der Bautag vom Blatt reist mit (Schema 20)');
  b.gleich(JSON.stringify(papierReise.ausfallBauPlanung), JSON.stringify(['2026-09-30T11:00:00.000Z', 2]),
    'Der Ausfall ohne Bauabschnitt reist als Stelle und kommt am selben Punkt an');

  b.abschnitt('Ein Stand von Schema 18 öffnet ohne Umweg');
  const alt18 = await seite.auswerten(`
    const st = await import('./js/state.js');
    const s = window.fbp.store.projekt.strecken[0];
    const p = st.migrieren({ version: 18, name: 'Alt', kopf: {}, ansicht: {}, strecken: [{
      name: 'A', punkte: s.punkte.map(x => ({ ...x })),
      bau: { stand: 'laeuft', abschnitte: [{ id: 'a1', name: 'Nord', vonPunkt: s.punkte[0].id }],
             punkte: [{ lat: s.punkte[0].lat, lng: s.punkte[0].lng, quelle: 'standort',
                        zeit: '2026-09-01T08:00:00.000Z', sollPunkt: s.punkte[0].id },
                      { lat: s.punkte[1].lat, lng: s.punkte[1].lng, quelle: 'unbekannt',
                        zeit: '2026-09-01T09:00:00.000Z' }],
             meldungen: [{ zeit: '2026-09-01T08:30:00.000Z', text: 'x' }] } }] });
    const b = p.strecken[0].bau;
    return JSON.stringify({ version: p.version, quellen: b.punkte.map(x => x.quelle),
      nachgetragen: b.punkte.map(x => x.nachgetragen).concat(b.meldungen.map(x => x.nachgetragen)),
      ausfall: [b.ausfallZeit, b.ausfallNach, b.abschnitte[0].ausfallZeit, b.abschnitte[0].ausfallNach],
      von: b.abschnitte[0].vonPunkt === p.strecken[0].punkte[0].id,
      zeiten: b.punkte.map(x => x.zeit) });`).then(JSON.parse);
  b.gleich(alt18.version, 22, 'Er wird auf Schema 22 gehoben');
  b.gleich(alt18.quellen.join(','), 'standort,karte',
    'Die Herkunft bleibt, eine unbekannte fällt auf „Karte“ wie bisher');
  b.pruefe(alt18.nachgetragen.every(x => x === '') && alt18.ausfall.every(x => !x),
    'Nichts gilt nachträglich als vom Papier – das wäre geraten');
  b.pruefe(alt18.von && alt18.zeiten.every(Boolean), 'Abschnitt und Zeiten bleiben, wie sie waren');

  b.abschnitt('Ein Stand von Schema 19 öffnet, und einer von einer neueren Version sagt es');
  const alt19 = await seite.auswerten(`
    const st = await import('./js/state.js');
    const s = window.fbp.store.projekt.strecken[0];
    const roh = { version: 19, name: 'Alt', kopf: {}, ansicht: {}, strecken: [{
      name: 'A', punkte: s.punkte.map(x => ({ ...x })),
      bau: { stand: 'laeuft', punkte: [{ lat: s.punkte[0].lat, lng: s.punkte[0].lng, quelle: 'papier',
               zeit: '', nachgetragen: '2026-10-05T20:00:00.000Z', sollPunkt: s.punkte[0].id }] } }] };
    const p = st.migrieren(JSON.parse(JSON.stringify(roh)));
    const b = p.strecken[0].bau.punkte[0];
    const neuer = st.migrieren({ ...JSON.parse(JSON.stringify(roh)), version: 99, zukunft: { x: 1 } });
    return JSON.stringify({ version: p.version, tag: b.nachtragTag, nachgetragen: !!b.nachgetragen,
      zeit: b.zeit, f99: st.stammtVonNeuerer({ version: 99 }), f19: st.stammtVonNeuerer({ version: 19 }),
      fOhne: st.stammtVonNeuerer({}), v99: neuer.version });`).then(JSON.parse);
  b.pruefe(alt19.version === 22 && alt19.tag === '' && alt19.nachgetragen && alt19.zeit === '',
    'Ein Stand von Schema 19 öffnet; der Bautag fehlt dort und wird nicht geraten');
  b.pruefe(alt19.f99 && !alt19.f19 && !alt19.fOhne, 'Eine höhere Version wird erkannt, eine gleiche oder fehlende nicht');
  /* Z10: über „Datei laden“ sagt ein Dialog, dass nicht alles gelesen wird.
     Danach steht die Planung von vorher wieder da. */
  const vorNeuer = await seite.auswerten('return JSON.stringify(window.fbp.store.projekt)');
  await seite.auswerten(`
    const roh = JSON.parse(${JSON.stringify(vorNeuer)});
    roh.version = 99; roh.name = 'Von morgen'; roh.zukunft = { x: 1 };
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify(roh)], 'morgen.json', { type: 'application/json' }));
    const inp = document.getElementById('datei-import');
    inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
    return true;`);
  await seite.warteAuf('!document.getElementById("dialog").hidden', 5000);
  b.pruefe(/neueren Version/.test(await seite.text('#dialog-titel') || '') &&
    /Nicht alles wird gelesen/.test(await seite.text('#dialog-inhalt') || ''),
    'Eine Datei von einer neueren Version öffnet mit ausdrücklichem Hinweis statt still');
  /* Die Datei wird nicht geöffnet, bevor der Dialog gesprochen hat: sie stand
     sonst schon als aktuelle Planung da, und wer „Verstanden“ tippte, arbeitete
     in einem Stand, dem Teile fehlten. Der Rat nennt das Schließen aller
     Fenster, denn ein Neuladen allein holt den Wächter-Stand nicht. */
  const imNeuer = await seite.auswerten(`return JSON.stringify({
    name: window.fbp.store.projekt.name, id: window.fbp.store.projekt.id,
    text: document.getElementById('dialog-inhalt').textContent,
    knoepfe: [...document.querySelectorAll('#dialog-fuss .knopf')].map(k => k.textContent + (k.classList.contains('primaer') ? '*' : '')) })`).then(JSON.parse);
  b.pruefe(imNeuer.id === JSON.parse(vorNeuer).id && imNeuer.name !== 'Von morgen',
    'Die Datei von einer neueren Version ist noch nicht geöffnet, solange der Dialog steht');
  b.pruefe(/alle Fenster/.test(imNeuer.text) && /Neuladen allein/.test(imNeuer.text) &&
    !/(der Wächter holt dabei|Seite\s+neu laden)/.test(imNeuer.text),
    'Der Rat sagt „alle Fenster schließen“ und nicht „neu laden“ (ein Neuladen allein genügt nicht)');
  b.gleich(imNeuer.knoepfe.join('|'), 'Nicht öffnen*|Trotzdem öffnen',
    'Vorn steht „Nicht öffnen“; „Trotzdem öffnen“ ist kein Hauptknopf');
  await taste('#dialog-fuss', 'Nicht öffnen');
  await seite.ruhe();
  b.gleich(await seite.auswerten('return window.fbp.store.projekt.id'), JSON.parse(vorNeuer).id,
    '„Nicht öffnen“ lässt die Planung, wie sie war');
  await seite.auswerten(`
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify({ ...JSON.parse(${JSON.stringify(vorNeuer)}), version: 99,
      name: 'Von morgen', zukunft: { x: 1 } })], 'morgen.json', { type: 'application/json' }));
    const inp = document.getElementById('datei-import');
    inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
    return true;`);
  await seite.warteAuf('!document.getElementById("dialog").hidden', 5000);
  await taste('#dialog-fuss', 'Trotzdem öffnen');
  await seite.ruhe();
  b.gleich(await seite.auswerten('return window.fbp.store.projekt.name'), 'Von morgen',
    'Auf ausdrücklichen Wunsch öffnet sie');
  await seite.auswerten(`window.fbp.store.uebernehmen(JSON.parse(${JSON.stringify(vorNeuer)})); return true;`);
  await seite.ruhe();

  b.abschnitt('Das Absetzen hinterlässt einen Vermerk');
  const vermerk = await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const s = window.fbp.store.projekt.strecken[0];
    /* Ohne Trupp am Gerät: der ganze Bogen geht hinaus, und jede Aufnahme
       ändert den Abdruck. Mit einem Trupp, der zu keinem Abschnitt passt, ginge
       nichts hinaus (Paket T) – das prüft ein eigener Fall. */
    const geraet = { ...bd.truppAmGeraet() };
    bd.truppAmGeraetSetzen({ trupp: '', fuehrer: '' });
    const vorher = bd.absetzstand(s).stand;
    window.fbp.store.aendern(() => bd.absetzenVermerken(s, 'link'), 'bau');
    const gleich = bd.absetzstand(s).stand;
    window.fbp.store.aendern(() => {
      bd.istPunktSetzen(s, s.punkte[0].lat + 0.004, s.punkte[0].lng + 0.004, { quelle: 'karte' });
    }, 'bau');
    const danach = bd.absetzstand(s);
    bd.truppAmGeraetSetzen(geraet);
    return { vorher, gleich, danach: danach.stand, weg: danach.weg, zeit: !!danach.zeit };`);
  b.gleich(vermerk.vorher, 'nie', 'Vor dem ersten Absetzen steht kein Vermerk');
  b.gleich(vermerk.gleich, 'aktuell', 'Nach dem Absetzen gilt die Meldung als aktuell');
  b.gleich(vermerk.weg, 'link', 'Der Weg ist festgehalten');
  b.pruefe(vermerk.zeit, 'Und die Uhrzeit');
  b.gleich(vermerk.danach, 'veraltet',
    'Eine Aufnahme nach dem Absetzen macht den Vermerk veraltet – der Abdruck merkt es');
  b.pruefe(await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const s = window.fbp.store.projekt.strecken[0];
    const schlank = JSON.parse(JSON.stringify(t.alsBaumeldung(window.fbp.store.projekt, [s])));
    return schlank.strecken[0].bau.abgesetzt === undefined;`),
    'Der Vermerk bleibt am Gerät und reist nicht mit der Meldung');

  b.abschnitt('Die Meldung nennt, wer sie absetzt');
  b.pruefe(await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const m = await import('./js/baumeldung.js');
    const s = window.fbp.store.projekt.strecken[0];
    const meldung = t.alsBaumeldung(window.fbp.store.projekt, [s], '2. FmTr · Gruppenführer');
    return m.truppText(meldung).includes('2. FmTr');`),
    'Der Absender des Geräts steht in der Meldung – auch ohne Bauabschnitt');

  b.abschnitt('Der Planer sieht die Vorschau, bevor etwas geschrieben wird');
  await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    window.fbp.store.aendern(() => {
      const a = bd.bauabschnittAnlegen(s);
      a.name = 'Ost'; a.trupp = '3. FmTr';
    }, 'bau');
    const link = await t.meldungAlsLink(p, [s]);
    window.fbp.store.aendern(() => {
      s.bau.abschnitte = s.bau.abschnitte.filter(a => a.name !== 'Ost');
    }, 'bau');
    location.hash = link.split('#')[1];
    return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 8000);
  b.pruefe(true, 'Der Dialog steht');
  const vorschautext = (await seite.text('.meldung-vorschau') || '').replace(/\s+/g, ' ');
  b.pruefe(/3\. FmTr/.test(vorschautext), 'Er nennt den Trupp');
  b.pruefe(/Verschmolzen wird nichts/.test(vorschautext),
    'Und sagt ausdrücklich, dass nicht verschmolzen wird');
  b.pruefe(/Ost/.test(vorschautext), 'Und welchen Bauabschnitt die Meldung betrifft');
  b.gleich(await bau('bau.abschnitte.filter(a => a.name === "Ost").length'), 0,
    'Vor dem Druck auf „Einspielen“ ist nichts geschrieben');

  /* Der Fehlgriff, der eine Meldung kostete: Esc oder ein Tipp neben den
     Dialog schlossen ihn, und weil das Fragment schon geräumt war, holte auch
     ein Neuladen nichts zurück. Beides muss abprallen, und das Fragment muss
     stehen bleiben, bis entschieden ist. */
  await seite.taste('Escape');
  await seite.auswerten('document.getElementById("dialog").click(); return true;');
  await seite.ruhe();
  /* Nicht `sichtbar`: die Hülle liegt fest im Fenster, und ein fest
     positioniertes Element hat gar kein `offsetParent` – die Probe wäre
     immer falsch. Gefragt wird nach dem Merkmal, das der Dialog selbst
     setzt. */
  b.pruefe(await seite.auswerten('!document.getElementById("dialog").hidden'),
    'Esc und Schleiertipp schließen ihn nicht');
  b.pruefe(await seite.auswerten('!!location.hash'),
    'Solange niemand entschieden hat, steht die Meldung noch in der Adresse');
  b.pruefe(await seite.auswerten(
    'document.querySelector(\'[data-akt="dialog-zu"]\').hidden'),
    'Ein Schließkreuz, das nichts täte, steht gar nicht erst da');

  await taste('#dialog-fuss', 'Einspielen');
  await seite.ruhe();
  b.gleich(await bau('bau.abschnitte.filter(a => a.name === "Ost").length'), 1,
    'Danach steht der gemeldete Bauabschnitt in der Planung');
  /* Gefragt wird nach der Sichtbarkeit und nicht nach dem Vorhandensein:
     `schliesseDialog()` blendet die Hülle aus, ohne ihren Inhalt zu leeren. */
  b.pruefe(!(await seite.sichtbar('#dialog')), 'Und der Dialog ist zu');

  b.abschnitt('Verwerfen schreibt nichts');
  await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    window.fbp.store.aendern(() => {
      const a = bd.bauabschnittAnlegen(s);
      a.name = 'West'; a.trupp = '4. FmTr';
    }, 'bau');
    const link = await t.meldungAlsLink(p, [s]);
    window.fbp.store.aendern(() => {
      s.bau.abschnitte = s.bau.abschnitte.filter(a => a.name !== 'West');
    }, 'bau');
    location.hash = link.split('#')[1];
    return true;`);
  /* Auf den offenen Dialog warten, nicht auf die Vorschau: `schliesseDialog()`
     leert den Inhalt nicht, die Vorschau der vorigen Meldung steht also schon
     da. Seit jeder Fußknopf nur einmal wirkt, traf der Griff sonst den
     gesperrten Knopf des alten Dialogs, und die neue Meldung kam erst danach. */
  await seite.warteAuf('!document.getElementById("dialog").hidden && ' +
    '!!document.querySelector(".meldung-vorschau")', 8000);
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.ruhe();
  b.gleich(await bau('bau.abschnitte.filter(a => a.name === "West").length'), 0,
    'Der verworfene Bauabschnitt steht nirgends');
  b.pruefe(!(await seite.auswerten('!!location.hash')),
    'Mit der Entscheidung ist die Adresse geräumt');

  /* Vierte Runde: „Einspielen“ blieb Hauptknopf, wenn derselbe Absender
     weniger meldete, als beim Planer stand; eine Aufnahme 80 km neben der
     Trasse kam ohne Wort an; und vom Inhalt der Meldungen stand im Dialog
     nichts als ihre Zahl. */
  b.abschnitt('Der Empfangsdialog nennt, was verloren ginge, und zeigt, was kommt');
  const fussJetzt = () => seite.auswerten(`return [...document.querySelectorAll('#dialog-fuss .knopf')]
    .map(k => (k.classList.contains('primaer') ? '*' : '') + k.textContent +
      (k.disabled ? '(gesperrt)' : '')).join('|')`);
  const inhaltJetzt = async () => (await seite.text('#dialog-inhalt') || '').replace(/\s+/g, ' ');
  await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    window.fbpMerk = JSON.stringify(s.bau);
    window.fbp.store.aendern(() => { s.bau.gemeldetVon = '1. FmTr'; }, 'meldung');
    window.fbpVoll = JSON.parse(JSON.stringify(t.alsBaumeldung(p, [s], '1. FmTr')));
    return true;`);
  const varianten = await seite.auswerten(`
    const bm = await import('./js/baumeldung.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    const v = () => JSON.parse(JSON.stringify(window.fbpVoll));
    const weniger = v(); weniger.strecken[0].bau.punkte = weniger.strecken[0].bau.punkte.slice(0, 1);
    const benannt = v(); benannt.strecken[0].bau.punkte[0].name = 'Muffe 3';
    const fern = v(); fern.strecken[0].bau.punkte.forEach(pt => { pt.lat += 0.75; });
    const uebergeben = v(); uebergeben.strecken[0].bau.stand = 'uebergeben';
    uebergeben.strecken[0].bau.pruefung = { staemme: [{ stamm: '1', bestanden: false }] };
    const neu = v(); (neu.strecken[0].bau.meldungen = neu.strecken[0].bau.meldungen || [])
      .push({ zeit: new Date().toISOString(), text: 'Kabel gerissen bei der Brücke, Ersatz unterwegs' });
    const b = m => bm.befund(p, m, [s.id])[0];
    /* Derselbe Absender wie der Bestand – der Fall, in dem es vorher still blieb. */
    weniger.von = b(v()).bisherVon || weniger.von;
    window.fbpVarianten = { weniger, benannt, fern, uebergeben, neu };
    return {
      weniger: b(weniger).verloren.punkte,
      benannt: b(benannt).verloren.punkte, benanntGeaendert: b(benannt).verloren.punkteGeaendert,
      fern: b(fern).daneben, uebergeben: b(uebergeben).uebergabeFraglich,
      neu: b(neu).neueMeldungen.map(x => x.text).join('|'),
      danach: b(neu).danach && b(neu).danach.bestaetigt
    };`);
  b.pruefe(varianten.weniger >= 1, 'Meldet derselbe Trupp weniger Punkte, zählt der Befund sie als verloren');
  b.gleich(varianten.benannt, 0, 'Ein nachträglich benannter Punkt ist nicht verloren');
  b.gleich(varianten.benanntGeaendert, 1, 'Sondern geändert');
  b.pruefe(varianten.fern && varianten.fern.alle && varianten.fern.naechster > 50000,
    'Eine Aufnahme 80 km neben der Trasse wird erkannt');
  b.gleich(varianten.uebergeben, 'mit durchgefallener Prüfung',
    '„Übergeben“ mit durchgefallener Prüfung wird benannt');
  b.gleich(varianten.neu, 'Kabel gerissen bei der Brücke, Ersatz unterwegs',
    'Neu ist nur die Baumeldung, die hier noch nicht steht');

  const dialogMit = async name => {
    await seite.auswerten(`(await import('./js/ui.js')).baumeldungDialog(
      window.fbpVarianten.${name}, 'Datei'); return true;`);
    await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  };
  await dialogMit('weniger');
  /* Was der Planer vom Papier abgeschrieben hat, geht nicht verloren (sechste
     Runde): gezählt wird nur, was das Gerät tatsächlich nicht kennt. */
  b.pruefe(/kennt \d+ aufgenommene[rn]? Punkte? nicht/.test(await inhaltJetzt()),
    'Der Dialog sagt es ausdrücklich – „beim Trupp nachfragen“');
  b.pruefe(/^\*Verwerfen\|Erst als Datei sichern\|Einspielen$/.test(await fussJetzt()),
    `Und „Verwerfen“ steht vorn, auch beim selben Absender (${await fussJetzt()})`);
  await taste('#dialog-fuss', 'Verwerfen');
  await dialogMit('fern');
  b.pruefe(/neben der Strecke/.test(await inhaltJetzt()) && /^\*Verwerfen/.test(await fussJetzt()),
    'Eine Aufnahme neben der Trasse wird genannt und stellt „Verwerfen“ nach vorn');
  await taste('#dialog-fuss', 'Verwerfen');
  await dialogMit('uebergeben');
  b.pruefe(/Als übergeben gemeldet, aber mit durchgefallener Prüfung/.test(await inhaltJetzt()),
    'Eine Übergabe mit durchgefallener Prüfung steht im Dialog');
  b.pruefe(await seite.auswerten(`return [...document.querySelectorAll('#dialog-inhalt .bau-warnung')]
    .some(p => /Als übergeben gemeldet/.test(p.textContent) && p.classList.contains('fehler'));`),
    'Und sie ist wie die aufgehobene Übergabe rot gezeichnet');
  await taste('#dialog-fuss', 'Verwerfen');
  await dialogMit('neu');
  const neuText = await inhaltJetzt();
  b.pruefe(/Kabel gerissen bei der Brücke/.test(neuText), 'Die neue Baumeldung steht im Wortlaut da');
  b.pruefe(/Bisher .* → danach /.test(neuText), 'Und eine Zeile „bisher → danach“');
  const kurz = await seite.auswerten(
    `return (await import('./js/teilen.js')).meldungsCodeAus(window.fbpVarianten.neu)`);
  b.pruefe(neuText.includes('Rückgabe-Code ' + kurz), `Der Dialog nennt den Rückgabe-Code der Meldung (${kurz})`);
  /* Ein Doppeltipp ergab im Audit zwei Rückgängig-Schritte. */
  const schritte = await seite.auswerten(`
    const vor = window.fbp.store.undoStapel.length;
    const k = [...document.querySelectorAll('#dialog-fuss .knopf')].find(x => x.textContent === 'Einspielen');
    k.click(); k.click();
    return window.fbp.store.undoStapel.length - vor;`);
  b.gleich(schritte, 1, 'Ein Doppeltipp auf „Einspielen“ spielt einmal ein');
  b.pruefe((await seite.text('#hinweisbox') || '').includes('Rückgabe-Code ' + kurz),
    'Die Meldung nach dem Einspielen nennt den Rückgabe-Code zum Zurückfunken');
  b.pruefe(await seite.auswerten(`(await import('./js/ui.js')).zeichneStreckenListe();
    return [...document.querySelectorAll('#strecken-liste .bz-code')]
    .some(e => e.textContent.includes(${JSON.stringify(kurz)}))`),
    'Und er bleibt an der Strecke stehen, nicht nur drei Sekunden in der Pille');

  /* Liegt die Planung nicht hier, wird das gesagt, und eingespielt wird nichts. */
  await seite.auswerten(`const m = JSON.parse(JSON.stringify(window.fbpVoll));
    m.strecken[0].name = 'Strecke, die es hier nicht gibt';
    (await import('./js/ui.js')).baumeldungDialog(m, 'Datei'); return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  b.pruefe(/liegt nicht in diesem Browser/.test(await inhaltJetzt()),
    'Ohne passende Strecke sagt der Dialog, dass die Planung nicht hier liegt');
  b.pruefe(/\*Verwerfen/.test(await fussJetzt()) && /Einspielen\(gesperrt\)/.test(await fussJetzt()),
    `Und „Einspielen“ ist gesperrt, bis von Hand zugeordnet ist (${await fussJetzt()})`);
  await taste('#dialog-fuss', 'Verwerfen');
  /* Der Code quittierte den Empfang, nicht die Übernahme: der Trupp hörte
     „angekommen“ und hielt die Meldung für eingespielt. */
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  b.pruefe(/Meldung [2-9A-HJ-NP-Z]{4} nicht übernommen – Grund: Planung liegt hier nicht vor/
    .test(await inhaltJetzt()), 'Nach „Verwerfen“ steht die Funkformel mit dem Grund da');
  /* „NICHT übernommen“ ist im Funkdialog dieselbe Tatsache wie im Empfangsdialog:
     Rotfläche mit „✖“ statt Amber (2,0:1 gegen den Grund). */
  b.pruefe(await seite.auswerten(`const f = document.querySelector('.mv-funkformel');
    return !!f && f.classList.contains('bau-warnung') && f.classList.contains('fehler') &&
      getComputedStyle(f, '::before').content.includes('✖');`),
    'Die Funkformel „nicht übernommen“ ist rot mit „✖“');
  await taste('#dialog-fuss', 'Schließen');

  /* Kamen mehrere Planungen in Frage, öffnete der Griff die zuletzt
     geänderte – im Audit die Probekopie eines Bauauftrags. */
  b.abschnitt('Kennen mehrere Planungen die Strecke, stehen alle zur Wahl');
  const kandidat = await seite.auswerten(`
    const st = await import('./js/state.js');
    const kopie = (herkunft, name) => {
      const p = JSON.parse(JSON.stringify(window.fbp.store.projekt));
      p.id = st.id(); p.name = name; p.strecken[0].name = 'Kandidatenstrecke';
      p.geaendert = new Date(Date.now() + (herkunft ? 60000 : 0)).toISOString();
      if (herkunft) p.herkunft = { projekt: 'Original', strecke: 'Kandidatenstrecke' };
      st.projektAblegen(p);
      return p.id;
    };
    const ids = [kopie(false, 'Original beim Planer'), kopie(true, 'Probekopie aus dem Auftrag')];
    const m = JSON.parse(JSON.stringify(window.fbpVoll));
    m.strecken[0].name = 'Kandidatenstrecke';
    window.fbpKandidaten = ids;
    (await import('./js/ui.js')).baumeldungDialog(m, 'Datei');
    return ids;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  b.pruefe(/In Frage kommen 2 Planungen/.test(await inhaltJetzt()) && /\*Planung wählen/.test(await fussJetzt()),
    `Der Dialog nennt beide und bietet die Wahl an (${await fussJetzt()})`);
  await taste('#dialog-fuss', 'Planung wählen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Welche Planung?"', 3000);
  const wahlListe = await seite.auswerten(`return [...document.querySelectorAll('#dialog-inhalt .pl-zeile')]
    .map(z => z.textContent.replace(/\\s+/g, ' ').trim())`);
  b.pruefe(wahlListe.length === 2 && /^Original beim Planer/.test(wahlListe[0]) &&
    /aus Bauauftrag übernommen/.test(wahlListe[1]) && /Plan-Nr\. /.test(wahlListe[0]),
    `Die Planung des Planers steht vorn, die übernommene Kopie ist als solche benannt (${wahlListe.join(' / ')})`);
  await taste('#dialog-fuss', 'Zurück zur Meldung');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Baumeldung eingegangen"', 3000);
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.auswerten(`(await import('./js/ui.js')).schliesseDialog();
    for (const id of ${JSON.stringify(kandidat)}) window.fbp.store.loeschen(id); return true;`);
  await seite.ruhe();

  /* Folgemeldung desselben Trupps ohne Verlust: kein Gelb. Und eine
     Teilmeldung „übergeben“ sagt, warum die Strecke im Bau bleibt. */
  b.abschnitt('Die Folgemeldung desselben Trupps ist keine Warnung, der gedeckelte Stand wird erklärt');
  await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const p = window.fbp.store.projekt;
    const s = p.strecken[0];
    window.fbpMerk2 = JSON.stringify(s.bau);
    window.fbp.store.aendern(() => {
      s.bau = null;
      const nord = bd.bauabschnittAnlegen(s); nord.name = 'Nord'; nord.trupp = '1. FmTr';
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng, { sollPunkt: s.punkte[0].id, quelle: 'plan', abschnitt: nord.id });
      const sued = bd.bauabschnittAnlegen(s); sued.name = 'Süd'; sued.trupp = '2. FmTr';
      const letzter = s.punkte[s.punkte.length - 1];
      bd.istPunktSetzen(s, letzter.lat, letzter.lng, { sollPunkt: letzter.id, quelle: 'plan', abschnitt: sued.id });
      const z = bd.pruefzeileAnlegen(s); z.stamm = 'Stamm 1'; z.bestanden = true;
      z.zeit = new Date(Date.now() - 3600e3).toISOString();
      s.bau.gemeldetVon = '1. FmTr';
    }, 'bau');
    const planer = JSON.stringify(s.bau);
    window.fbp.store.aendern(() => {
      const nord = s.bau.abschnitte[0];
      bd.istPunktSetzen(s, s.punkte[1].lat, s.punkte[1].lng, { sollPunkt: s.punkte[1].id, quelle: 'plan', abschnitt: nord.id });
      s.bau.pruefung.staemme[0].bestanden = false;
      s.bau.pruefung.staemme[0].zeit = new Date().toISOString();
      s.bau.stand = 'uebergeben';
    }, 'bau');
    const nurNord = new Set([s.bau.abschnitte[0].id]);
    window.fbpFolge = JSON.parse(JSON.stringify(t.alsBaumeldung(p, [s], '1. FmTr', () => nurNord)));
    window.fbp.store.aendern(() => { s.bau = JSON.parse(planer); }, 'bau');
    (await import('./js/ui.js')).baumeldungDialog(window.fbpFolge, 'Datei');
    return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  const folge = await seite.auswerten(`return {
    folge: (document.querySelector('.mv-folge') || {}).textContent || '',
    gelb: [...document.querySelectorAll('.mv-zeile .bau-warnung')].some(e => /hängt hier schon eine Aufnahme/.test(e.textContent)),
    gedeckelt: ((document.querySelector('.mv-gedeckelt') || {}).textContent || '').replace(/\\s+/g, ' '),
    stamm: [...document.querySelectorAll('.mv-zeile .bau-warnung')].map(e => e.textContent.replace(/\\s+/g, ' ')).join(' | ') };`);
  b.pruefe(/Folgemeldung von 1\. FmTr/.test(folge.folge) && !folge.gelb,
    'Meldet derselbe Trupp ohne Verlust nach, steht eine neutrale Zeile statt Gelb');
  b.pruefe(/Gemeldet: übergeben – die Strecke bleibt .*, weil 2\. FmTr noch offen ist/.test(folge.gedeckelt),
    `„Übergeben“ für einen Abschnitt wird erklärt (${folge.gedeckelt})`);
  b.pruefe(/Stamm 1: hier bestanden, gemeldet durchgefallen – übernommen/.test(folge.stamm),
    'Und der durchgefallene Stamm steht im Dialog');
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.auswerten(`(await import('./js/ui.js')).schliesseDialog();
    window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau = JSON.parse(window.fbpMerk2); }, 'bau'); return true;`);
  await seite.auswerten(`window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau = JSON.parse(window.fbpMerk); }, 'bau'); return true;`);
  await seite.ruhe();

  /* ------------------------------------------------------------------
     Sechste Runde, Paket E: Einspielen, Empfangsdialog, Prüfung und
     Übergabe, Rückgabe-Codes. Die Fälle rechnen an Abschriften der Planung
     und fassen den Speicher der Seite nur dort an, wo der Dialog es tut. */
  const E_VORSPANN = `
    const st = await import('./js/state.js');
    const bd = await import('./js/baudoku.js');
    const t = await import('./js/teilen.js');
    const bm = await import('./js/baumeldung.js');
    const plan = JSON.parse(JSON.stringify(window.fbp.store.projekt));
    plan.strecken = [plan.strecken[0]];
    plan.strecken[0].bau = null;
    const anzahl = plan.strecken[0].punkte.length;
    const geraet = () => JSON.parse(JSON.stringify(plan));
    const aufnehmen = (p, stellen) => {
      const x = p.strecken[0];
      for (const i of stellen) {
        const pt = bd.istPunktSetzen(x, x.punkte[i].lat, x.punkte[i].lng,
          { sollPunkt: x.punkte[i].id, quelle: 'plan' });
        pt.zeit = new Date(2026, 9, 5, 8, 10 * i).toISOString();
      }
    };
    const meld = (p, von) => JSON.parse(JSON.stringify(t.alsBaumeldung(p, p.strecken, von)));
    const ablauf = p => {
      const x = p.strecken[0];
      return { abschnitte: x.bau.abschnitte.map(a => a.name),
        punkte: x.bau.punkte.map(pt => (x.punkte.findIndex(q => q.id === pt.sollPunkt) + 1) + ':' +
          ((x.bau.abschnitte.find(a => a.id === pt.abschnitt) || {}).name || '-')) };
    };
    const stamm = (p, nr, ok, zeit) => {
      const z = bd.pruefzeileAnlegen(p.strecken[0]); z.stamm = nr; z.bestanden = ok; z.zeit = zeit; return z;
    };`;

  b.abschnitt('Die Prüfregel gilt auch ohne Bauabschnitt – je Stamm, durchgefallen gewinnt');
  /* Im Audit ersetzte die Meldung ohne Abschnitt den ganzen Bogen samt
     Prüfung: ein durchgefallener Stamm stand neben „übergeben“, und ein
     „bestanden nach Reparatur“ des zweiten Trupps nahm ihn still weg. */
  const ohneAbschnittPruefung = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const g1 = geraet(), g2 = geraet();
    aufnehmen(g1, [0]); aufnehmen(g2, [anzahl - 1]);
    stamm(g1, 'Stamm 1', false, '2026-10-05T08:00:00.000Z');
    const z = [P.strecken[0].id];
    bm.einspielen(P, meld(g1, '1. FmTr · Meier'), z);
    /* Trupp 2 meldet denselben Stamm bestanden und übergibt. */
    stamm(g2, 'Stamm 1', true, '2026-10-05T10:00:00.000Z');
    g2.strecken[0].bau.pruefung.uebergabeAn = 'FGr N'; g2.strecken[0].bau.stand = 'uebergeben';
    const m2 = meld(g2, '2. FmTr · Schulz');
    const vorschau = bm.befund(P, m2, z)[0];
    bm.einspielen(P, m2, z);
    const x = P.strecken[0].bau;
    /* Gegenfall: hier bestanden und übergeben, gemeldet durchgefallen. */
    const Q = geraet(); const g3 = geraet(), g4 = geraet();
    aufnehmen(g3, [0]); aufnehmen(g4, [anzahl - 1]);
    stamm(g3, 'Stamm 1', true, '2026-10-05T08:00:00.000Z');
    g3.strecken[0].bau.pruefung.uebergabeAn = 'FGr N'; g3.strecken[0].bau.stand = 'uebergeben';
    bm.einspielen(Q, meld(g3, '1. FmTr · Meier'), [Q.strecken[0].id]);
    stamm(g4, 'Stamm 1', false, '2026-10-05T10:00:00.000Z');
    g4.strecken[0].bau.stand = 'uebergeben';
    const m4 = meld(g4, '2. FmTr · Schulz');
    const vorschau4 = bm.befund(Q, m4, [Q.strecken[0].id])[0];
    bm.einspielen(Q, m4, [Q.strecken[0].id]);
    const y = Q.strecken[0].bau;
    return JSON.stringify({
      hinweise: vorschau.pruefhinweise, stamm: x.pruefung.staemme.map(s => s.stamm + ':' + s.bestanden),
      stand: x.stand, an: x.pruefung.uebergabeAn,
      stamm4: y.pruefung.staemme.map(s => s.stamm + ':' + s.bestanden), stand4: y.stand,
      hinweise4: vorschau4.pruefhinweise });`).then(x => JSON.parse(x));
  b.gleich(ohneAbschnittPruefung.stamm.join(), 'Stamm 1:false',
    'Ohne Abschnitt: ein „bestanden“ des zweiten Trupps nimmt „durchgefallen“ nicht weg');
  b.gleich(ohneAbschnittPruefung.stand, 'gebaut',
    'Und die Strecke steht nie auf „übergeben“, solange ein Stamm durchgefallen ist');
  b.gleich(ohneAbschnittPruefung.an, '', 'Die gemeldete Übergabe wird nicht übernommen');
  b.pruefe(ohneAbschnittPruefung.hinweise.some(h => h.stamm === 'Stamm 1' && h.hier === 'durchgefallen' &&
    h.gemeldet === 'bestanden' && !h.uebernommen && h.fraglich) &&
    ohneAbschnittPruefung.hinweise.some(h => h.uebergabeNichtUebernommen),
    'Die Vorschau nennt den Stamm je Ergebnis und dass die Übergabe nicht übernommen wird');
  b.gleich(ohneAbschnittPruefung.stamm4.join(), 'Stamm 1:false',
    'Gegenfall ohne Abschnitt: „durchgefallen“ gewinnt gegen „bestanden“ hier');
  b.gleich(ohneAbschnittPruefung.stand4, 'gebaut',
    'Und die bisherige Übergabe ist aufgehoben (Stand „gebaut“)');
  b.pruefe(ohneAbschnittPruefung.hinweise4.some(h => h.uebergabeAufgehoben),
    'Die Vorschau sagt das vorher');

  b.abschnitt('Eine Nachmessung desselben Trupps ersetzt seine durchgefallene Messung');
  /* Wer eine Leitung repariert und neu misst, meldet „bestanden“ – an der
     eigenen alten Messung darf die Übergabe nicht scheitern (Lauf des
     Workflow-Reviewers: „Übergabe unerreichbar“). */
  const nachmessung = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const g = geraet();
    aufnehmen(g, [0]);
    const z = stamm(g, 'Stamm 1', false, '2026-10-05T08:00:00.000Z');
    bm.einspielen(P, meld(g, '2. FmTr · Schulz'), [P.strecken[0].id]);
    z.bestanden = true; z.zeit = '2026-10-05T10:00:00.000Z';
    g.strecken[0].bau.pruefung.uebergabeAn = 'FGr N'; g.strecken[0].bau.stand = 'uebergeben';
    const m = meld(g, '2. FmTr · Schulz');
    const vorschau = bm.befund(P, m, [P.strecken[0].id])[0];
    bm.einspielen(P, m, [P.strecken[0].id]);
    const eigen = { stamm: P.strecken[0].bau.pruefung.staemme.map(s => s.stamm + ':' + s.bestanden).join(),
      stand: P.strecken[0].bau.stand, an: P.strecken[0].bau.pruefung.uebergabeAn,
      nachmessung: vorschau.pruefhinweise.some(h => h.nachmessung && h.uebernommen) };
    /* Dieselbe Nachmessung, von einem Truppführerwechsel begleitet: derselbe Trupp. */
    const W = geraet();
    bm.einspielen(W, (() => { const q = geraet(); aufnehmen(q, [0]);
      stamm(q, 'Stamm 1', false, '2026-10-05T08:00:00.000Z'); return meld(q, '2. FmTr · Schulz'); })(),
      [W.strecken[0].id]);
    bm.einspielen(W, (() => { const q = geraet(); aufnehmen(q, [0]);
      stamm(q, 'Stamm 1', true, '2026-10-05T10:00:00.000Z'); return meld(q, '2. FmTr · Krause'); })(),
      [W.strecken[0].id]);
    const schicht = W.strecken[0].bau.pruefung.staemme.map(s => s.stamm + ':' + s.bestanden).join();
    /* Ein ANDERER Trupp meldet „bestanden“: bleibt durchgefallen, der Planer hat die Wahl. */
    const Q = geraet();
    bm.einspielen(Q, (() => { const q = geraet(); aufnehmen(q, [0]);
      stamm(q, 'Stamm 1', false, '2026-10-05T08:00:00.000Z'); return meld(q, '2. FmTr · Schulz'); })(),
      [Q.strecken[0].id]);
    const m3 = (() => { const q = geraet(); aufnehmen(q, [anzahl - 1]);
      stamm(q, 'Stamm 1', true, '2026-10-05T10:00:00.000Z'); return meld(q, '3. FmTr · Fremd'); })();
    const z3 = [Q.strecken[0].id];
    const ohneWahl = bm.befund(Q, m3, z3)[0].pruefhinweise.find(h => h.stamm);
    z3.messung = [{ 'stamm 1': true }];
    const mitWahl = bm.befund(Q, m3, z3)[0].pruefhinweise.find(h => h.stamm);
    bm.einspielen(Q, m3, z3);
    return JSON.stringify({ eigen, schicht,
      fremd: { ohneWahl: [ohneWahl.fraglich, ohneWahl.uebernommen], mitWahl: [mitWahl.fraglich, mitWahl.uebernommen],
        nach: Q.strecken[0].bau.pruefung.staemme.map(s => s.stamm + ':' + s.bestanden).join() } });`)
    .then(x => JSON.parse(x));
  b.gleich(nachmessung.eigen.stamm, 'Stamm 1:true', 'Die spätere Messung desselben Absenders ersetzt „durchgefallen“');
  b.gleich(nachmessung.eigen.an + '|' + nachmessung.eigen.stand, 'FGr N|uebergeben',
    'Damit ist die Übergabe erreichbar');
  b.pruefe(nachmessung.eigen.nachmessung, 'Die Vorschau nennt es eine Nachmessung');
  b.gleich(nachmessung.schicht, 'Stamm 1:true', 'Ein Wechsel des Truppführers im selben Trupp ändert daran nichts');
  b.pruefe(nachmessung.fremd.ohneWahl[0] && !nachmessung.fremd.ohneWahl[1],
    'Ein anderer Trupp: „durchgefallen“ bleibt stehen, die Vorschau bietet die Wahl an');
  b.pruefe(nachmessung.fremd.mitWahl[1] && nachmessung.fremd.nach === 'Stamm 1:true',
    'Und mit ausdrücklicher Wahl des Planers wird die Messung übernommen');

  b.abschnitt('Die Nachmessung gehört der Prüfzeile, nicht dem letzten Absender der Strecke');
  /* Achte Runde: „derselbe Trupp“ hing am letzten Absender der ganzen Strecke.
     Meldete der zweite Trupp dazwischen, galt die Nachmessung des ersten als
     fremd; und die abgelehnte Messung des zweiten galt beim nächsten Einspielen
     derselben Meldung als eigene und löschte die Messung des ersten. */
  const absenderZeile = await seite.auswerten(E_VORSPANN + `
    const ergebnis = P => P.strecken[0].bau.pruefung.staemme.map(s => s.stamm + ':' + s.bestanden).join();
    /* (a) T1 durchgefallen, T2 unverändert, T1 misst neu und meldet bestanden. */
    const A = geraet(); const a1 = geraet(), a2 = geraet();
    aufnehmen(a1, [0]); aufnehmen(a2, [anzahl - 1]);
    const za = stamm(a1, 'Stamm 1', false, '2026-10-05T08:00:00.000Z');
    stamm(a2, 'Stamm 1', false, '2026-10-05T08:00:00.000Z');
    const zA = [A.strecken[0].id];
    bm.einspielen(A, meld(a1, '1. FmTr · Meier'), zA);
    bm.einspielen(A, meld(a2, '2. FmTr · Schulz'), zA);
    za.bestanden = true; za.zeit = '2026-10-05T10:00:00.000Z';
    const m1b = meld(a1, '1. FmTr · Meier');
    const vA = bm.befund(A, m1b, zA)[0];
    bm.einspielen(A, m1b, zA);
    const stammA = ergebnis(A);
    /* (b) Der Planer lässt „Messung übernehmen“ aus: T1 durchgefallen, T2
       bestanden. Dieselbe Meldung nochmals: die Messung von T1 bleibt. */
    const B = geraet(); const b1 = geraet(), b2 = geraet();
    aufnehmen(b1, [0]); aufnehmen(b2, [anzahl - 1]);
    stamm(b1, 'Stamm 1', false, '2026-10-05T08:00:00.000Z');
    stamm(b2, 'Stamm 1', true, '2026-10-05T10:00:00.000Z');
    b2.strecken[0].bau.pruefung.uebergabeAn = 'FGr N'; b2.strecken[0].bau.stand = 'uebergeben';
    const zB = [B.strecken[0].id];
    bm.einspielen(B, meld(b1, '1. FmTr · Meier'), zB);
    const m2 = meld(b2, '2. FmTr · Schulz');
    bm.einspielen(B, m2, zB);
    const nachErstem = ergebnis(B);
    const vB = bm.befund(B, m2, zB)[0].pruefhinweise.find(h => h.stamm);
    bm.einspielen(B, m2, zB);
    /* Bestand ohne Absender an der Zeile (vor dieser Runde): gilt wie bisher der
       letzte Absender an der Strecke. */
    const C = geraet(); const c1 = geraet();
    aufnehmen(c1, [0]);
    const zc = stamm(c1, 'Stamm 1', false, '2026-10-05T08:00:00.000Z');
    bm.einspielen(C, meld(c1, '1. FmTr · Meier'), [C.strecken[0].id]);
    C.strecken[0].bau.pruefung.staemme.forEach(z => { z.von = ''; });
    zc.bestanden = true; zc.zeit = '2026-10-05T10:00:00.000Z';
    bm.einspielen(C, meld(c1, '1. FmTr · Meier'), [C.strecken[0].id]);
    /* Die Zeile trägt ihren Absender, auch nach Speichern und Laden. */
    const geladen = st.bauNormalisieren(JSON.parse(JSON.stringify(A.strecken[0].bau)));
    return JSON.stringify({ stammA, nachmessungA: vA.pruefhinweise.some(h => h.nachmessung && h.uebernommen),
      verlorenA: vA.verdraengt, nachErstem, vB: [vB.uebernommen, !!vB.fraglich, !!vB.nachmessung],
      stammB: ergebnis(B), stammC: ergebnis(C),
      vonA: A.strecken[0].bau.pruefung.staemme[0].von, vonGeladen: geladen.pruefung.staemme[0].von,
      imLink: JSON.stringify(t.alsBaumeldung(A, A.strecken, 'X')).includes('Meier') });`).then(x => JSON.parse(x));
  b.gleich(absenderZeile.stammA, 'Stamm 1:true',
    'Die Nachmessung des ersten Trupps gilt, auch wenn der zweite dazwischen gemeldet hat');
  b.pruefe(absenderZeile.nachmessungA, 'Und die Vorschau nennt sie eine Nachmessung desselben Trupps');
  b.gleich(absenderZeile.nachErstem, 'Stamm 1:false', 'Das „bestanden“ des zweiten Trupps wird ohne Wahl nicht übernommen');
  b.pruefe(absenderZeile.vB[0] === false && absenderZeile.vB[1] && !absenderZeile.vB[2],
    'Dieselbe Meldung nochmals: keine Nachmessung, die Wahl bleibt beim Planer');
  b.gleich(absenderZeile.stammB, 'Stamm 1:false',
    'Und die abgelehnte Messung eines Fremden löscht die durchgefallene still nicht');
  b.gleich(absenderZeile.stammC, 'Stamm 1:true',
    'Eine Zeile ohne Absender (Bestand) gilt wie bisher nach dem letzten Absender');
  b.pruefe(/1\. FmTr/.test(absenderZeile.vonA), `Die Zeile trägt ihren Absender (${absenderZeile.vonA})`);
  b.gleich(absenderZeile.vonGeladen, absenderZeile.vonA, 'Der Absender überlebt das Laden (Weißliste)');
  b.pruefe(!absenderZeile.imLink, 'Und geht nicht mit hinaus: er ist eine Notiz des Planers');
  b.gleich(absenderZeile.verlorenA.pruefzeilen, 0,
    'Eine berichtigte Prüfzeile (gleicher Stamm, neues Ergebnis) steht nicht als „Verlust“ da');

  b.abschnitt('Die aufgehobene Übergabe wird geleert, vermerkt und dem Trupp genannt');
  const uebergabeWeg = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const g1 = geraet(), g2 = geraet();
    aufnehmen(g1, [0]); aufnehmen(g2, [anzahl - 1]);
    for (const [g, n] of [[g1, 'Nord'], [g2, 'Süd']]) {
      const x = g.strecken[0]; const a = bd.bauabschnittAnlegen(x); a.name = n; a.trupp = n + '-Trupp';
      x.bau.punkte.forEach(pt => { pt.abschnitt = a.id; });
    }
    stamm(g1, 'Stamm 1', true, '2026-10-05T08:00:00.000Z');
    g1.strecken[0].bau.pruefung.uebergabeAn = 'FGr N';
    g1.strecken[0].bau.pruefung.uebergabeName = 'Krause';
    g1.strecken[0].bau.pruefung.uebergabeZeit = '2026-10-05T09:00:00.000Z';
    const auswahl = bd.eigeneAbschnitte;
    bd.truppAmGeraetSetzen({ trupp: 'Nord-Trupp', fuehrer: '' });
    const mA = JSON.parse(JSON.stringify(t.alsBaumeldung(g1, g1.strecken, 'Nord-Trupp', auswahl)));
    bd.truppAmGeraetSetzen({ trupp: 'Süd-Trupp', fuehrer: '' });
    stamm(g2, 'Stamm 1', false, '2026-10-05T10:00:00.000Z');
    const mB = JSON.parse(JSON.stringify(t.alsBaumeldung(g2, g2.strecken, 'Süd-Trupp', auswahl)));
    bd.truppAmGeraetSetzen({ trupp: '', fuehrer: '' });
    bm.einspielen(P, mA, [P.strecken[0].id]);
    const stand0 = P.strecken[0].bau.stand;
    const bericht = bm.einspielen(P, mB, [P.strecken[0].id]);
    const x = P.strecken[0].bau;
    const d = bm.durchgabe(bericht);
    return JSON.stringify({ stand0, an: x.pruefung.uebergabeAn, name: x.pruefung.uebergabeName,
      zeit: x.pruefung.uebergabeZeit, war: x.uebergabeZurueckWar, staemme: x.uebergabeZurueckStaemme,
      nicht: d.nicht, neuMessen: d.neuMessen });`).then(x => JSON.parse(x));
  b.pruefe(uebergabeWeg.stand0 !== 'uebergeben', 'Vorher: die Teilmeldung hat den Stand gedeckelt, die Übergabe steht trotzdem');
  b.gleich(uebergabeWeg.an + uebergabeWeg.name + uebergabeWeg.zeit, '',
    'Nach dem durchgefallenen Stamm gilt keine Übergabe mehr – auch im Abschnittsfall');
  b.pruefe(/^FGr N\nKrause\n/.test(uebergabeWeg.war) && uebergabeWeg.staemme === 'Stamm 1',
    `Was eingetragen war, bleibt als Vermerk an der Strecke (${JSON.stringify(uebergabeWeg.war)})`);
  b.pruefe(uebergabeWeg.nicht.some(t => /Übergabe( von Krause)? aufgehoben \(Stamm 1 ist durchgefallen\).*FGr N.*Krause/.test(t)) &&
      uebergabeWeg.neuMessen,
    `Die Funkformel nennt die Aufhebung samt dem, was eingetragen war (${JSON.stringify(uebergabeWeg.nicht)})`);

  b.abschnitt('Die Funkformel nennt Verlust, Rückfragen und die ausgelassene Strecke');
  const formel = await seite.auswerten(E_VORSPANN + `
    /* Verlust: die Meldung eines zweiten Trupps ohne Abschnitt ersetzt die Aufnahme des ersten. */
    const P = geraet(); const g1 = geraet(), g2 = geraet();
    aufnehmen(g1, [0, 1]); aufnehmen(g2, [anzahl - 1]);
    const z = [P.strecken[0].id];
    bm.einspielen(P, meld(g1, '1. FmTr · Meier'), z);
    const bericht = bm.einspielen(P, meld(g2, '2. FmTr · Schulz'), z);
    const d = bm.durchgabe(bericht);
    /* Ausgelassen: bewusst abgewählt. */
    const Q = geraet(); const q = geraet(); aufnehmen(q, [0]);
    const b2 = bm.einspielen(Q, meld(q, '1. FmTr'), [null]);
    const d2 = bm.durchgabe(b2);
    /* Papier in der Meldung. */
    const W = geraet(); const w = geraet(); aufnehmen(w, [0, 1]);
    w.strecken[0].bau.punkte[0].nachgetragen = '2026-10-06T08:00:00.000Z'; w.strecken[0].bau.punkte[0].zeit = '';
    const papier = bm.befund(W, meld(w, '1. FmTr'), [W.strecken[0].id])[0].papierGemeldet;
    return JSON.stringify({ verlust: d.verlust, rueck: d.rueckfragen, nicht: d.nicht,
      aus: d2.ausgelassen, neuMessen2: d2.neuMessen, nicht2: d2.nicht, papier, papierText: bm.papierText(papier) });`)
    .then(x => JSON.parse(x));
  b.pruefe(formel.verlust.length === 1 && /^Strecke Strecke 1: Punkt 1 und 2 \(Aufnahme von 1\. FmTr, Meier\)$/.test(formel.verlust[0]),
    `Was beim Planer entfällt, steht in der Formel (${JSON.stringify(formel.verlust)})`);
  b.pruefe(formel.aus.length === 1 && /^Strecke „.+“ nicht eingespielt/.test(formel.aus[0]) &&
      !formel.neuMessen2 && !formel.nicht2.length,
    `Die abgewählte Strecke wird genannt und verlangt kein Neumessen (${JSON.stringify(formel.aus)})`);
  b.pruefe(formel.papier.zahl === 1 && formel.papier.ohneZeit === 1 &&
      /davon 1 Eintrag vom Papier, ohne Uhrzeit/.test(formel.papierText),
    `Der Empfangsdialog kann die Papierabschrift nennen (${formel.papierText})`);

  b.abschnitt('Neunte Runde: Rücknahme-Vermerk, Sperre gegen die alte Übergabe, Funkformel');
  /* Schulz übergibt, Meier meldet Stamm 1 durchgefallen (die Übergabe fällt),
     ein dritter Trupp meldet Harmloses, Meier misst nach, und dann schickt
     Schulz seine alte Meldung noch einmal. */
  const neunte = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const z = [P.strecken[0].id];
    const gS = geraet(); aufnehmen(gS, [0]);
    stamm(gS, 'Stamm 1', true, '2026-10-05T08:00:00.000Z');
    const pr = gS.strecken[0].bau.pruefung;
    pr.uebergabeAn = 'FGr N'; pr.uebergabeName = 'Schulz'; pr.uebergabeZeit = '2026-10-05T09:00:00.000Z';
    gS.strecken[0].bau.stand = 'uebergeben';
    const mS = meld(gS, '2. FmTr · Schulz');
    bm.einspielen(P, mS, z);
    const gM = geraet(); aufnehmen(gM, [1]);
    stamm(gM, 'Stamm 1', false, '2026-10-05T10:00:00.000Z');
    const b2 = bm.einspielen(P, meld(gM, '1. FmTr · Meier'), z);
    const x2 = JSON.parse(JSON.stringify(P.strecken[0].bau));
    const f2 = bm.funkformel(b2, 'ABCD');
    /* Ein harmloser Dritter, ohne Prüfung. */
    const gD = geraet(); aufnehmen(gD, [anzahl - 1]);
    bm.einspielen(P, meld(gD, '3. FmTr · Fremd'), z);
    const x3 = JSON.parse(JSON.stringify(P.strecken[0].bau));
    /* Meier misst nach: bestanden. */
    const gM2 = geraet(); aufnehmen(gM2, [1]);
    stamm(gM2, 'Stamm 1', true, '2026-10-05T11:00:00.000Z');
    bm.einspielen(P, meld(gM2, '1. FmTr · Meier'), z);
    const x4 = JSON.parse(JSON.stringify(P.strecken[0].bau));
    /* Schulz schickt dieselbe alte Meldung noch einmal. */
    const b5 = bm.einspielen(P, mS, z);
    const x5 = JSON.parse(JSON.stringify(P.strecken[0].bau));
    const f5 = bm.funkformel(b5, 'ABCD');
    /* Eine NEUERE Übergabe gilt wieder. */
    const gS2 = geraet(); aufnehmen(gS2, [0]);
    stamm(gS2, 'Stamm 1', true, '2026-10-05T11:30:00.000Z');
    const pr2 = gS2.strecken[0].bau.pruefung;
    pr2.uebergabeAn = 'FGr N'; pr2.uebergabeName = 'Schulz'; pr2.uebergabeZeit = '2026-10-05T12:00:00.000Z';
    gS2.strecken[0].bau.stand = 'uebergeben';
    bm.einspielen(P, meld(gS2, '2. FmTr · Schulz'), z);
    const x6 = JSON.parse(JSON.stringify(P.strecken[0].bau));
    return JSON.stringify({
      z2: x2.uebergabeZurueckZeit, st2: x2.stand, an2: x2.pruefung.uebergabeAn, f2: f2.satz,
      z3: x3.uebergabeZurueckZeit, s3: x3.uebergabeZurueckStaemme,
      z4: x4.uebergabeZurueckZeit, war4: x4.uebergabeZurueckWar,
      st5: x5.stand, an5: x5.pruefung.uebergabeAn, veraltet5: b5.pruefhinweise.some(h => h.uebergabeVeraltet),
      geaendert5: b5.geaendert, f5: f5.satz,
      st6: x6.stand, an6: x6.pruefung.uebergabeAn, z6: x6.uebergabeZurueckZeit, war6: x6.uebergabeZurueckWar });`)
    .then(x => JSON.parse(x));
  b.pruefe(!!neunte.z2 && neunte.st2 !== 'uebergeben' && neunte.an2 === '',
    `Meier macht die Übergabe von Schulz zunichte, vermerkt (${neunte.z2}, ${neunte.st2})`);
  b.pruefe(!!neunte.z3 && neunte.s3 === 'Stamm 1',
    'Der Vermerk überlebt die harmlose Meldung eines dritten Trupps');
  b.pruefe(neunte.z4 === '' && /FGr N\nSchulz/.test(neunte.war4),
    'Besteht die Prüfung, erledigt sich die Warnung – die Sperre (was aufgehoben war) bleibt');
  b.pruefe(neunte.st5 === 'gebaut' && neunte.an5 === '' && neunte.veraltet5,
    `Die alte Meldung von Schulz bringt die Übergabe nicht still zurück (${neunte.st5}, „${neunte.an5}“)`);
  b.pruefe(/Schulz \(2\. FmTr\)/.test(neunte.f2) && /Meier \(1\. FmTr\):/.test(neunte.f2) &&
      !/Rückfrage/.test(neunte.f2),
    `Die Formel nennt, wem die aufgehobene Übergabe gehörte, und ruft beide getrennt (${neunte.f2.replace(/[<>]/g, ' ')})`);
  b.pruefe(/Neu übergeben|neu übergeben/.test(neunte.f5) && /NICHT übernommen/.test(neunte.f5),
    'Und die abgewiesene alte Übergabe wird in der Formel genannt');
  b.pruefe(neunte.st6 === 'uebergeben' && neunte.an6 === 'FGr N' && neunte.z6 === '' && neunte.war6 === '',
    'Eine NEUERE Übergabe gilt wieder – Stand, Übergabe und Vermerk bleiben synchron');

  /* Abgewiesene Meldung: nicht „neu“, kein Verlaufsschritt beim Wiederholen,
     der Code trägt die Kennzeichnung. */
  const abgewiesenZ = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const g1 = geraet();
    aufnehmen(g1, [0]); stamm(g1, 'Stamm 1', false, '2026-10-05T08:00:00.000Z');
    const z = [P.strecken[0].id];
    bm.einspielen(P, meld(g1, '1. FmTr · Meier'), z);
    const g2 = JSON.parse(JSON.stringify(g1));
    const zz = g2.strecken[0].bau.pruefung.staemme[0];
    zz.bestanden = true; zz.zeit = '2026-10-05T10:00:00.000Z';
    const m2 = meld(g2, '2. FmTr · Schulz');
    const erst = bm.einspielen(P, m2, z);
    const n1 = JSON.stringify(P.strecken[0].bau.letzteMeldungNichtUebernommen);
    const nochmal = bm.einspielen(P, m2, z);
    const n2 = JSON.stringify(P.strecken[0].bau.letzteMeldungNichtUebernommen);
    const f = bm.funkformel(erst, 'WXYZ');
    /* Dieselbe Meldung eines Trupps, die ganz angenommen wird, zweimal. */
    const Q = geraet(); const q = geraet(); aufnehmen(q, [0]);
    const mq = meld(q, '1. FmTr · Meier');
    const e1 = bm.einspielen(Q, mq, [Q.strecken[0].id]);
    const e2 = bm.einspielen(Q, mq, [Q.strecken[0].id]);
    const roh = JSON.parse(JSON.stringify(P.strecken[0].bau));
    const norm = st.bauNormalisieren(roh).letzteMeldungNichtUebernommen;
    const geteilt = JSON.stringify(t.alsBaumeldung(P, P.strecken, '1. FmTr'));
    return JSON.stringify({ wirksam1: erst.wirksam.length, unwirksam1: erst.unwirksam.length,
      geaendert1: erst.geaendert, geaendert2: nochmal.geaendert, n1, same: n1 === n2,
      f: f.satz.replace(/<[^>]+>/g, ''), hilfe: f.hilfe, neuMessen: bm.durchgabe(erst).neuMessen,
      q1: e1.geaendert, q2: e2.geaendert, norm: norm && norm.code,
      imLink: geteilt.includes('letzteMeldungNichtUebernommen') });`).then(x => JSON.parse(x));
  b.pruefe(abgewiesenZ.wirksam1 === 0 && abgewiesenZ.unwirksam1 === 1,
    'Eine abgewiesene Meldung ist keine wirksame: die Oberfläche setzt kein „neu“');
  b.pruefe(abgewiesenZ.geaendert1 && /"code":"[0-9A-Z]{4}"/.test(abgewiesenZ.n1),
    `Der Code gehört an die Strecke, gekennzeichnet als nicht übernommen (${abgewiesenZ.n1})`);
  b.pruefe(abgewiesenZ.geaendert2 === false && abgewiesenZ.same,
    'Dieselbe abgewiesene Meldung noch einmal ändert nichts (`geaendert` ist false, die Zeit bleibt)');
  b.pruefe(abgewiesenZ.q1 === true && abgewiesenZ.q2 === false,
    'Auch eine angenommene Meldung, die ein zweites Mal kommt, ändert nichts');
  b.pruefe(abgewiesenZ.norm === JSON.parse(abgewiesenZ.n1).code && !abgewiesenZ.imLink,
    'Das Feld übersteht bauNormalisieren und reist nicht im Link');
  b.pruefe(/Neu messen ist nicht nötig/.test(abgewiesenZ.f) && /Messung von Meier \(1\. FmTr\)/.test(abgewiesenZ.f) &&
      !abgewiesenZ.neuMessen,
    `Eine fremde Messung verlangt kein Neumessen, sondern nennt, wessen Messung gilt (${abgewiesenZ.f})`);

  /* Verlust: Punktnummern, Papier, kein „übernommen“ davor, keine Rückfrage. */
  const verlustFormel = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const g1 = geraet(), g2 = geraet();
    aufnehmen(g1, [0, 1]); aufnehmen(g2, [anzahl - 1]);
    const z = [P.strecken[0].id];
    bm.einspielen(P, meld(g1, '1. FmTr · Meier'), z);
    P.strecken[0].bau.punkte.forEach(pt => { pt.nachgetragen = '2026-10-06T08:00:00.000Z'; });
    const bericht = bm.einspielen(P, meld(g2, '2. FmTr · Schulz'), z);
    const f = bm.funkformel(bericht, 'QQ93');
    return JSON.stringify({ satz: f.satz.replace(/<[^>]+>/g, ''), hilfe: f.hilfe,
      verwerfen: bm.verwerfFormel(bm.GRUND_SCHON_DA, 'QQ93', 'Link').satz.replace(/<[^>]+>/g, '') });`)
    .then(x => JSON.parse(x));
  b.pruefe(/^Meldung QQ93 angekommen, ABER beim Planer entfallen: Strecke Strecke 1: Punkt 1 und 2 \(Abschrift vom Papier\)\. Bitte Punkte erneut melden oder mit dem Papier abgleichen\.$/
      .test(verlustFormel.satz),
    `Bei Verlust steht ein Satz, der sich sprechen lässt (${verlustFormel.satz})`);
  b.pruefe(!/Rückfrage/.test(verlustFormel.hilfe + verlustFormel.satz) && !/übernommen\./.test(verlustFormel.satz),
    'Ohne Rückfrage keine „Rückfrage“, und nicht „übernommen“ vor dem Entfallen');
  b.pruefe(verlustFormel.verwerfen === 'Meldung QQ93 nicht eingespielt – dieser Stand war schon eingespielt.',
    'Beim Verwerfen: „nicht eingespielt – dieser Stand war schon eingespielt“');

  b.abschnitt('Die Übergabe einer Teilmeldung wird nicht über eine durchgefallene Prüfung übernommen');
  const teilUebergabe = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const g1 = geraet(), g2 = geraet();
    aufnehmen(g1, [0]); aufnehmen(g2, [anzahl - 1]);
    for (const [g, n] of [[g1, 'Nord'], [g2, 'Süd']]) {
      const x = g.strecken[0]; const a = bd.bauabschnittAnlegen(x); a.name = n; a.trupp = n + '-Trupp';
      x.bau.punkte.forEach(pt => { pt.abschnitt = a.id; });
      bd.truppAmGeraetSetzen({ trupp: n + '-Trupp', fuehrer: '' });
    }
    stamm(g1, 'Stamm 1', false, '2026-10-05T08:00:00.000Z');
    const auswahl = bd.eigeneAbschnitte;
    const mA = JSON.parse(JSON.stringify(t.alsBaumeldung(g1, g1.strecken, 'Nord-Trupp', auswahl)));
    bd.truppAmGeraetSetzen({ trupp: 'Süd-Trupp', fuehrer: '' });
    stamm(g2, 'Stamm 2', true, '2026-10-05T09:00:00.000Z');
    g2.strecken[0].bau.pruefung.uebergabeAn = 'FGr N'; g2.strecken[0].bau.stand = 'uebergeben';
    const mB = JSON.parse(JSON.stringify(t.alsBaumeldung(g2, g2.strecken, 'Süd-Trupp', auswahl)));
    bd.truppAmGeraetSetzen({ trupp: '', fuehrer: '' });
    bm.einspielen(P, mA, [P.strecken[0].id]);
    const vorschau = bm.befund(P, mB, [P.strecken[0].id])[0];
    const bericht = bm.einspielen(P, mB, [P.strecken[0].id]);
    const x = P.strecken[0].bau;
    return JSON.stringify({ an: x.pruefung.uebergabeAn, stand: x.stand,
      stamm: x.pruefung.staemme.map(s => s.stamm + ':' + s.bestanden).join(),
      hinweis: vorschau.pruefhinweise.some(h => h.uebergabeNichtUebernommen && h.staemme.includes('Stamm 1')),
      pille: bm.berichtText(bericht) });`).then(x => JSON.parse(x));
  b.gleich(teilUebergabe.an, '', 'Die Übergabe der zweiten Teilmeldung bleibt draußen, solange Stamm 1 durchgefallen ist');
  b.pruefe(teilUebergabe.hinweis, 'Der Dialog nennt, dass die Übergabe nicht übernommen wurde');
  b.pruefe(/Übergabe nicht übernommen/.test(teilUebergabe.pille),
    `Und die Quittung nach dem Einspielen nennt die Teilübernahme (${teilUebergabe.pille})`);

  b.abschnitt('Zwei Trupps ohne Abschnitt: die Wahl steht vorn, Folgemeldungen verdoppeln nichts');
  /* Im Audit stand „Als eigenen Bauabschnitt“ aus, der Hauptknopf hieß
     „Verwerfen“, die Folgemeldung des ersten Trupps löschte den zweiten oder
     verdoppelte die eigenen Punkte (6 Ist bei 3 Soll). */
  const sichtbar = () => seite.auswerten(`return [...document.querySelectorAll('#dialog-fuss .knopf')]
    .filter(k => getComputedStyle(k).display !== 'none')
    .map(k => (k.classList.contains('primaer') ? '*' : '') + k.textContent).join('|')`);
  const haken = () => seite.auswerten(`return [...document.querySelectorAll('.mv-eigener input')]
    .map(i => (i.checked ? '1' : '0')).join('')`);
  await seite.auswerten(E_VORSPANN + `
    window.fbpE = { merk: JSON.stringify(window.fbp.store.projekt.strecken[0].bau),
      g1: geraet(), g2: geraet(), aufnehmen };
    window.fbp.store.aendern(() => { window.fbp.store.projekt.strecken[0].bau = null; }, 'bau');
    aufnehmen(window.fbpE.g1, [0, 1]); aufnehmen(window.fbpE.g2, [anzahl - 1]);
    window.fbpE.m1 = meld(window.fbpE.g1, '1. FmTr · Meier');
    window.fbpE.m2 = meld(window.fbpE.g2, '2. FmTr · Schulz');
    return true;`);
  await seite.auswerten(`(await import('./js/ui.js')).baumeldungDialog(window.fbpE.m1, 'Datei'); return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  b.gleich(await haken(), '', 'Die erste Meldung an eine leere Strecke bietet kein „eigener Abschnitt“ an');
  await taste('#dialog-fuss', 'Einspielen');
  /* Trupp 2: das Häkchen steht, der Hauptknopf sagt, was er tut. */
  await seite.auswerten(`(await import('./js/ui.js')).baumeldungDialog(window.fbpE.m2, 'Datei'); return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  b.gleich(await haken(), '11',
    'Zwei Absender ohne Abschnitt: „als eigenen Bauabschnitt“ und „Meldung von 1. FmTr ebenfalls“ sind vorbelegt');
  b.gleich(await sichtbar(), 'Verwerfen|*Als eigenen Abschnitt einspielen',
    `Der Hauptknopf nennt den Weg (${await sichtbar()})`);
  b.pruefe(/Aufnahme von „1\. FmTr“ ebenfalls als Bauabschnitt führen/.test(await inhaltJetzt()),
    'Und der Dialog bietet an, die erste Meldung als Abschnitt ihres Absenders zu führen');
  /* Das Häkchen weg: Verlust und Warnung kehren zurück, und die Knöpfe folgen
     dem Befund (vorher wurde das nur beim Öffnen gerechnet). */
  await seite.auswerten(`document.querySelector('.mv-eigener input').click(); return true;`);
  await seite.ruhe();
  b.gleich(await sichtbar(), '*Verwerfen|Erst als Datei sichern|Einspielen',
    `Ohne Häkchen steht „Verwerfen“ vorn, das Sichern erscheint (${await sichtbar()})`);
  b.pruefe(/Darunter „Als eigenen Bauabschnitt“ ankreuzen/.test(await inhaltJetzt()),
    'Und die gelbe Warnung nennt das Häkchen');
  /* Verwerfen ohne das Häkchen: die Funkformel nennt den wahren Grund. */
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  b.pruefe(/würde die Aufnahme von 1\. FmTr · Meier ersetzen – als eigenen Bauabschnitt melden/.test(await inhaltJetzt()),
    `Die Funkformel nennt den Grund (${(await inhaltJetzt()).slice(0, 160)})`);
  await taste('#dialog-fuss', 'Schließen');
  /* Einspielen mit dem Häkchen. */
  await seite.auswerten(`(await import('./js/ui.js')).baumeldungDialog(window.fbpE.m2, 'Datei'); return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  await taste('#dialog-fuss', 'Als eigenen Abschnitt einspielen');
  const nachZwei = await seite.auswerten(`const bd = await import('./js/baudoku.js');
    const x = window.fbp.store.projekt.strecken[0];
    return { abschnitte: bd.bauabschnitte(x).map(a => a.name).join(), punkte: bd.istPunkte(x).length,
      ohne: bd.istPunkte(x).filter(pt => !pt.abschnitt).length };`);
  b.gleich(nachZwei.abschnitte, '1. FmTr,2. FmTr',
    'Danach hat auch die erste Meldung ihren Abschnitt');
  b.gleich(nachZwei.ohne, 0, 'Und nichts steht mehr ohne Abschnitt da');
  /* Folgemeldung von Trupp 1: das Häkchen steht von selbst, nichts doppelt. */
  await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const g = window.fbpE.g1; const x = g.strecken[0];
    window.fbpE.aufnehmen(g, [x.punkte.length > 2 ? 2 : 1]);
    window.fbpE.m1b = JSON.parse(JSON.stringify(t.alsBaumeldung(g, g.strecken, '1. FmTr · Meier')));
    (await import('./js/ui.js')).baumeldungDialog(window.fbpE.m1b, 'Datei'); return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  b.gleich((await haken())[0], '1', 'Die Folgemeldung des ersten Trupps hat das Häkchen schon');
  await taste('#dialog-fuss', 'Als eigenen Abschnitt einspielen');
  const folgeNach = await seite.auswerten(`const bd = await import('./js/baudoku.js');
    const x = window.fbp.store.projekt.strecken[0];
    const je = {};
    for (const a of bd.bauabschnitte(x)) je[a.name] = bd.istPunkte(x).filter(pt => pt.abschnitt === a.id).length;
    return { je, gesamt: bd.istPunkte(x).length,
      codes: bd.bauabschnitte(x).length };`);
  b.gleich(folgeNach.je['2. FmTr'], 1, 'Trupp 2 ist nach der Folgemeldung von Trupp 1 unverändert');
  b.pruefe(folgeNach.je['1. FmTr'] >= 2 && folgeNach.gesamt === folgeNach.je['1. FmTr'] + folgeNach.je['2. FmTr'],
    `Und die Punkte von Trupp 1 stehen einmal da, nicht doppelt (${JSON.stringify(folgeNach.je)})`);

  b.abschnitt('Ein Altbestand ohne Abschnitt wird bei der Folgemeldung nicht verdoppelt');
  /* Der Stand vor dieser Runde: A ohne Abschnitt, B als Abschnitt, A meldet
     nach. Dieselbe Aufnahme stand danach zweimal da. */
  const altbestand = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const g1 = geraet(), g2 = geraet();
    aufnehmen(g1, [0, 1]); aufnehmen(g2, [anzahl - 1]);
    bm.einspielen(P, meld(g1, '1. FmTr · Meier'), [P.strecken[0].id]);
    const z2 = [P.strecken[0].id]; z2.eigenerAbschnitt = [true];
    bm.einspielen(P, meld(g2, '2. FmTr · Schulz'), z2);
    aufnehmen(g1, [anzahl - 1]);
    const m = meld(g1, '1. FmTr · Meier');
    const z3 = [P.strecken[0].id]; z3.eigenerAbschnitt = [true];
    const vorschau = bm.befund(P, m, z3)[0];
    bm.einspielen(P, m, z3);
    const x = P.strecken[0];
    /* Derselbe Trupp, anderer Truppführer: kein anderer Absender. */
    const W = geraet(); const g5 = geraet();
    aufnehmen(g5, [0, 1]);
    bm.einspielen(W, meld(g5, '1. FmTr · Meier'), [W.strecken[0].id]);
    const wechsel = bm.befund(W, meld(g5, '1. FmTr · Krause'), [W.strecken[0].id])[0];
    return JSON.stringify({ ablauf: ablauf(P), entfernt: vorschau.verdopplung.entfernt.punkte,
      gesamt: x.bau.punkte.length,
      schicht: { moeglich: wechsel.eigenerAbschnittMoeglich, fuehrer: wechsel.fuehrerWechsel } });`)
    .then(x => JSON.parse(x));
  b.gleich(altbestand.entfernt, 2, 'Die Vorschau nennt, dass 2 Punkte schon ohne Abschnitt dastanden');
  b.gleich(altbestand.gesamt, 4, 'Gezählt wird, was wirklich da ist: 3 Punkte des ersten Trupps, 1 des zweiten');
  b.gleich(altbestand.ablauf.punkte.filter(p => p.endsWith(':-')).length, 0,
    'Dieselbe Aufnahme steht nicht ein zweites Mal ohne Abschnitt da');
  b.pruefe(!altbestand.schicht.moeglich && altbestand.schicht.fuehrer &&
    altbestand.schicht.fuehrer.alt === 'Meier' && altbestand.schicht.fuehrer.neu === 'Krause',
    'Ein Wechsel des Truppführers bietet keinen eigenen Abschnitt an, bleibt aber sichtbar');
  await seite.auswerten(`window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau = JSON.parse(window.fbpE.merk); }, 'bau'); return true;`);

  b.abschnitt('Der Rückgabe-Code gilt je Absender');
  const codes = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const g1 = geraet(), g2 = geraet();
    aufnehmen(g1, [0]); aufnehmen(g2, [anzahl - 1]);
    const m1 = meld(g1, '1. FmTr · Meier'), m2 = meld(g2, '3. FmTr · Fremd');
    const z = [P.strecken[0].id];
    bm.einspielen(P, m1, z);
    const z2 = [P.strecken[0].id]; z2.eigenerAbschnitt = [true];
    bm.einspielen(P, m2, z2);
    const bau = P.strecken[0].bau;
    aufnehmen(g1, [1]);
    const m1b = meld(g1, '1. FmTr · Meier');
    const z3 = [P.strecken[0].id]; z3.eigenerAbschnitt = [true];
    bm.einspielen(P, m1b, z3);
    return JSON.stringify({ liste: bm.codesLesen(P.strecken[0].bau), c1: t.meldungsCodeAus(m1),
      c2: t.meldungsCodeAus(m2), c1b: t.meldungsCodeAus(m1b), jung: P.strecken[0].bau.gemeldetCode,
      mitCodes: JSON.stringify(st.migrieren(JSON.parse(JSON.stringify(P))).strecken[0].bau.gemeldetCodes) });`)
    .then(x => JSON.parse(x));
  b.gleich(codes.liste.length, 2, 'Zwei Absender, zwei Codes');
  b.pruefe(codes.liste.find(z => /^3\. FmTr/.test(z.von)).code === codes.c2,
    'Der Code des zweiten Trupps bleibt stehen, auch wenn der erste später meldet');
  b.pruefe(codes.liste.find(z => /^1\. FmTr/.test(z.von)).code === codes.c1b,
    'Der erste Trupp hat nur seinen jüngsten Code');
  b.gleich(codes.jung, codes.c1b, 'Der jüngste Code steht weiter in `gemeldetCode`');
  b.pruefe(codes.mitCodes.length > 20, 'Und die Liste übersteht Speichern und Laden (kein Schema 20 nötig)');

  b.abschnitt('Funkformel und Quittung: bereits übernommen, Trupp ohne Namen, nichts geändert');
  await seite.auswerten(E_VORSPANN + `
    const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = null; }, 'bau');
    const g = geraet(); aufnehmen(g, [0, 1]);
    window.fbpE.eins = meld(g, '1. FmTr · Meier');
    const g9 = geraet(); aufnehmen(g9, [anzahl - 1]);
    window.fbpE.ohneNamen = meld(g9, '');
    window.fbp.store.aendern(pr => bm.einspielen(pr, window.fbpE.eins, [x.id]), 'meldung');
    return true;`);
  /* Derselbe Link ein zweites Mal. */
  await seite.auswerten(`(await import('./js/ui.js')).baumeldungDialog(window.fbpE.eins, 'Link'); return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  b.gleich(await sichtbar(), '*Verwerfen|Einspielen',
    `Ein doppelt eingespielter Link: „Verwerfen“ ist der Hauptknopf (${await sichtbar()})`);
  await taste('#dialog-fuss', 'Einspielen');
  b.pruefe(/^Nichts geändert/.test(await seite.text('#hinweisbox') || ''),
    `Und die Quittung sagt „nichts geändert“ (${await seite.text('#hinweisbox')})`);
  await seite.auswerten(`(await import('./js/ui.js')).baumeldungDialog(window.fbpE.eins, 'Link'); return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  /* Neunte Runde: der Planer hat VERWORFEN – „übernommen“ stimmte nicht. */
  b.pruefe(/nicht eingespielt – dieser Stand war schon eingespielt\./.test(await inhaltJetzt()) &&
      !/nicht übernommen/.test(await inhaltJetzt()) && /Das so durchgeben:/.test(await inhaltJetzt()),
    'Die Funkformel sagt „nicht eingespielt – dieser Stand war schon eingespielt“ und beginnt mit „Das so durchgeben:“');
  b.pruefe(!/Derselbe Link öffnet die Meldung wieder/.test(await inhaltJetzt()),
    'Und der Zusatz „Derselbe Link öffnet die Meldung wieder“ fehlt, wo er nicht zum Grund passt');
  await taste('#dialog-fuss', 'Schließen');
  /* Eine Meldung ohne Trupp an einer Strecke, an der Trupp 1 gemeldet hat. */
  await seite.auswerten(`(await import('./js/ui.js')).baumeldungDialog(window.fbpE.ohneNamen, 'Link'); return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  b.pruefe(/Die Meldung nennt keinen Trupp/.test(await inhaltJetzt()) && (await haken()) === '',
    'Ohne Trupp gibt es kein Häkchen, dafür die Auskunft, was der Trupp tun soll');
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  b.pruefe(/Trupp ohne Namen – bitte Trupp und Truppführer eintragen und neu melden/.test(await inhaltJetzt()),
    'Die Funkformel sagt dem Trupp, dass er sich benennen soll');
  await taste('#dialog-fuss', 'Schließen');
  /* Achte Runde: bewusst abgewählt ist nicht „Keine Strecke dieses Namens“, und
     eine Teilübernahme ohne Wirkung ist nicht „teilweise übernommen“. */
  await seite.auswerten(`(await import('./js/ui.js')).baumeldungDialog(window.fbpE.eins, 'Link'); return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  await seite.auswerten(`const sel = document.querySelector('[data-mv-stelle="0"]');
    sel.value = ''; sel.dispatchEvent(new Event('change', { bubbles: true })); return true;`);
  await seite.ruhe();
  b.pruefe(/Nicht einspielen: die Strecke „[^“]+“ gibt es hier/.test(await inhaltJetzt()) &&
      !/Keine Strecke dieses Namens/.test(await inhaltJetzt()),
    'Eine bewusst abgewählte Strecke heißt nicht „Keine Strecke dieses Namens“');
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  await taste('#dialog-fuss', 'Schließen');
  /* Die Pille eines verworfenen Links liegt im nächsten Dialog nicht über dem Hauptknopf. */
  await seite.auswerten(`(await import('./js/ui.js')).baumeldungDialog(window.fbpE.eins, 'Link'); return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  b.pruefe(await seite.auswerten(`const h = document.getElementById('hinweisbox');
    return h.hidden || h.classList.contains('geht') || getComputedStyle(h).opacity === '0'`),
    'Beim Öffnen des nächsten Empfangsdialogs ist die Pille des vorigen weg');
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau = JSON.parse(window.fbpE.merk); }, 'bau'); return true;`);

  // ------------------------------------------- Siebte Runde: Empfang und Quittung

  /* Alles hier prüft den Empfangsdialog an Befunden der siebten Runde. Die Fälle
     rechnen an Abschriften der Planung (`E_VORSPANN`), die Oberfläche arbeitet
     an der offenen; was sie dort ändert, wird am Ende jedes Falls zurückgestellt. */
  const klickEinspielen = () => seite.auswerten(
    `document.querySelector('#dialog-fuss .fuss-einspielen').click(); return true;`);
  const oeffneA = async (name, entschieden) => {
    await seite.auswerten(`window.fbpEnt = false;
      (await import('./js/ui.js')).baumeldungDialog(window.fbpA.${name}, 'Datei',
        ${entschieden ? '() => { window.fbpEnt = true; }' : 'null'}); return true;`);
    await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  };
  const stellePlanungEin = js => seite.auswerten(E_VORSPANN + js);

  b.abschnitt('Ändert die Meldung nichts, weil ihre Prüfung scheitert, heißt es nicht „schon eingespielt“');
  /* Im Audit: die Nachmessung eines ANDEREN Trupps „bestanden“ gegen „durchgefallen“
     hier. Der Bogen blieb gleich, also hieß es „Genau dieser Stand ist hier schon
     eingespielt – verwerfen genügt“, das Häkchen „Messung übernehmen“ fehlte, und
     die Funkformel sagte „bereits übernommen“. */
  const abgelehnt = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const g1 = geraet();
    aufnehmen(g1, [0]); stamm(g1, 'Stamm 1', false, '2026-10-05T08:00:00.000Z');
    const z = [P.strecken[0].id];
    bm.einspielen(P, meld(g1, '1. FmTr · Meier'), z);
    const g2 = JSON.parse(JSON.stringify(g1));
    const zz = g2.strecken[0].bau.pruefung.staemme[0];
    zz.bestanden = true; zz.zeit = '2026-10-05T10:00:00.000Z';
    const m2 = meld(g2, '2. FmTr · Schulz');
    const bf = bm.befund(P, m2, z)[0];
    window.fbpA = { m2, bau: JSON.stringify(P.strecken[0].bau), von: bf.bisherVon };
    return JSON.stringify({ schonDa: bf.schonDa, nichts: bf.nichtsGeaendert,
      fraglich: bf.pruefhinweise.some(h => h.fraglich) });`).then(x => JSON.parse(x));
  b.pruefe(!abgelehnt.schonDa && abgelehnt.nichts && abgelehnt.fraglich,
    `Der Befund sagt „ändert nichts“, nicht „schon da“, und bietet die Wahl an (${JSON.stringify(abgelehnt)})`);
  const merkA = await seite.auswerten(`return JSON.stringify(window.fbp.store.projekt.strecken[0].bau);`);
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(window.fbpA.bau); }, 'bau'); return true;`);
  await oeffneA('m2');
  /* Der Dialog belegt „als eigenen Bauabschnitt“ vor, wo hier die Aufnahme
     eines anderen Trupps ohne Abschnitt steht; der Fall hier ist der ohne. */
  await seite.auswerten(`document.querySelector('.mv-eigener input[data-mv-stelle^="e"]').click(); return true;`);
  await seite.ruhe();
  const textA = await inhaltJetzt();
  b.pruefe(!/Genau dieser Stand ist hier schon eingespielt/.test(textA) && /Einspielen ändert nichts/.test(textA),
    'Der Dialog behauptet nicht, der Stand sei schon da, sondern nennt den Grund');
  b.pruefe(await seite.auswerten(`return !!document.querySelector('.mv-eigener input[data-mv-stelle^="m"]')`),
    'Und das Häkchen „Messung von … übernehmen“ steht da');
  b.pruefe(/^\*Verwerfen/.test(await fussJetzt()), 'Hauptknopf ist „Verwerfen“, weil das Einspielen nichts bringt');
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  const funkA = await inhaltJetzt();
  b.pruefe(/ändert nichts – Prüfung Stamm 1/.test(funkA) && !/bereits übernommen/.test(funkA),
    `Die Funkformel nennt den wahren Grund und nicht „bereits übernommen“ (${funkA.slice(0, 200)})`);
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(${JSON.stringify(merkA)}); }, 'bau'); return true;`);

  b.abschnitt('Eine Nachmessung desselben Trupps gilt auch bei gleicher Zeit');
  /* Dass die Prüfzeile beim Ändern des Ergebnisses ihre Zeit nachzieht, steht
     bei den Prüfzeilen im Bau-Reiter. Hier die Regel dahinter: Geräte der
     Version davor ließen die Zeit stehen, und beim Planer blieb „durchgefallen“. */
  const gleichZeit = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const g = geraet();
    aufnehmen(g, [0]);
    const z = stamm(g, 'Stamm 1', false, '2026-10-05T08:00:00.000Z');
    bm.einspielen(P, meld(g, '2. FmTr · Schulz'), [P.strecken[0].id]);
    z.bestanden = true;
    bm.einspielen(P, meld(g, '2. FmTr · Schulz'), [P.strecken[0].id]);
    return P.strecken[0].bau.pruefung.staemme.map(s => s.stamm + ':' + s.bestanden).join();`);
  b.gleich(gleichZeit, 'Stamm 1:true', 'Dieselbe Zeit, dasselbe Gerät, neues Ergebnis: die Meldung gilt als Nachmessung');

  b.abschnitt('Die Funkformel nach „Einspielen“ sagt nicht „teilweise“, wenn nichts übernommen wurde');
  /* Die Pille sagte „Nichts geändert“, der Dialog darunter „nur teilweise
     übernommen“ – obwohl der Stand derselbe geblieben war. */
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(window.fbpA.bau); }, 'bau'); return true;`);
  await oeffneA('m2');
  await seite.auswerten(`document.querySelector('.mv-eigener input[data-mv-stelle^="e"]').click(); return true;`);
  await seite.ruhe();
  await klickEinspielen();
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  const nichtsFormel = await inhaltJetzt();
  b.pruefe(/angekommen, aber NICHTS übernommen/.test(nichtsFormel) && !/nur teilweise/.test(nichtsFormel) &&
      /NICHT übernommen: Prüfung Stamm 1/.test(nichtsFormel),
    `Angekommen, aber nichts übernommen – nicht „teilweise“ (${nichtsFormel.slice(0, 200)})`);
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(${JSON.stringify(merkA)}); }, 'bau'); return true;`);

  b.abschnitt('Nach „Einspielen“ steht die Funkformel mit dem Code – und mit dem, was NICHT übernommen wurde');
  /* Die Pille ging nach drei Sekunden, und „Prüfung Stamm 1 nicht übernommen,
     Übergabe nicht übernommen“ stand nur an ihrem Ende. */
  await stellePlanungEin(`
    const P = geraet(); const g1 = geraet(), g3 = geraet();
    aufnehmen(g1, [0]); stamm(g1, 'Stamm 1', false, '2026-10-05T08:00:00.000Z');
    const z = [P.strecken[0].id];
    bm.einspielen(P, meld(g1, '1. FmTr · Meier'), z);
    aufnehmen(g3, [anzahl - 1]); stamm(g3, 'Stamm 1', true, '2026-10-05T10:00:00.000Z');
    g3.strecken[0].bau.pruefung.uebergabeAn = 'FGr N'; g3.strecken[0].bau.stand = 'uebergeben';
    window.fbpA = { m3: meld(g3, '3. FmTr · Fremd'), bau: JSON.stringify(P.strecken[0].bau) };
    return true;`);
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(window.fbpA.bau); }, 'bau'); return true;`);
  await oeffneA('m3');
  const codeA = await seite.auswerten(
    `return (await import('./js/teilen.js')).meldungsCodeAus(window.fbpA.m3)`);
  await klickEinspielen();
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  const nachEinspielen = await inhaltJetzt();
  b.pruefe(nachEinspielen.includes(codeA), 'Nach „Einspielen“ steht der Rückgabe-Code in der Funkformel');
  b.pruefe(/nur teilweise übernommen/.test(nachEinspielen) &&
    /NICHT übernommen: Prüfung Stamm 1 \(hier gilt die Messung von [^:]+: durchgefallen, gemeldet bestanden\); Übergabe/.test(nachEinspielen),
    `Und was NICHT übernommen wurde (${nachEinspielen.slice(0, 220)})`);
  await new Promise(r => setTimeout(r, 3800));
  b.pruefe(!(await seite.auswerten('return document.getElementById("dialog").hidden')) &&
    (await inhaltJetzt()).includes(codeA), 'Die Funkformel bleibt stehen, auch wenn die Pille längst weg ist');
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(${JSON.stringify(merkA)}); }, 'bau'); return true;`);

  b.abschnitt('Bei vollem Speicher ist nichts übernommen, und die Meldung bleibt in der Adresse');
  /* Der Code erschien sofort, das Speichern scheiterte 400 ms später, und nach
     dem Neuladen war alles weg. */
  await stellePlanungEin(`
    const g = geraet(); aufnehmen(g, [0, 1]);
    window.fbpA = { m: meld(g, '1. FmTr · Meier') };
    return true;`);
  const vorVoll = await seite.auswerten(`return JSON.stringify(window.fbp.store.projekt.strecken[0].bau)`);
  await seite.auswerten(`
    /* Der Fehlschlag ist hier der Fall und kein Fehler der Anwendung. */
    window.fbpConsoleError = console.error; console.error = () => {};
    window.fbpSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k) === 'fbp.projekte.v1') throw new DOMException('voll', 'QuotaExceededError');
      return window.fbpSetItem.call(this, k, v);
    };
    return true;`);
  const planungsObjekt = await seite.auswerten(`window.fbpObjekt = window.fbp.store.projekt; return true;`);
  await oeffneA('m', true);
  await klickEinspielen();
  await seite.ruhe();
  const voll = await seite.auswerten(`return {
    offen: !document.getElementById('dialog').hidden,
    titel: document.getElementById('dialog-titel').textContent,
    entschieden: window.fbpEnt,
    gleichesObjekt: window.fbp.store.projekt === window.fbpObjekt,
    bau: JSON.stringify(window.fbp.store.projekt.strecken[0].bau),
    text: document.getElementById('dialog-inhalt').textContent.replace(/\\s+/g, ' ') }`);
  b.pruefe(voll.offen && voll.titel === 'Baumeldung eingegangen', 'Der Dialog bleibt offen, keine Funkformel');
  b.pruefe(!voll.entschieden, 'Die Adresse wird nicht geräumt');
  b.gleich(voll.bau, vorVoll, 'Die Planung ist unverändert');
  b.pruefe(voll.gleichesObjekt, 'Und es ist dasselbe Planungsobjekt (der offene Dialog sieht nichts Halbes)');
  b.pruefe(/NICHT übernommen: der Speicher ist voll/.test(voll.text), 'Der Dialog sagt es in Worten');
  b.pruefe(/Erst als Datei sichern/.test(await fussJetzt()), 'Und „Erst als Datei sichern“ steht als Ausweg da');
  await seite.auswerten(`Storage.prototype.setItem = window.fbpSetItem;
    console.error = window.fbpConsoleError; return true;`);
  await klickEinspielen();
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  b.pruefe(await seite.auswerten('return window.fbpEnt === true'), 'Erst mit dem Speichern wird die Adresse geräumt');
  b.pruefe(/(übernommen|angekommen)/.test(await inhaltJetzt()), 'Und die Funkformel quittiert');
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(${JSON.stringify(vorVoll)}); }, 'bau'); return true;`);

  b.abschnitt('Nach einem Speicherfehler beim Einspielen stimmt alles wieder, und der Ausweg steht vorn');
  /* Der Rollback nahm nur das Projekt zurück: der Redo-Stapel und die Marke
     „neu“ blieben verändert, das Band meldete „nur im Fenster“ für Aufnahmen,
     die es nicht gab, die Statusleiste blieb bei „wird gespeichert …“, und
     „Verwerfen“ stand als blauer Hauptknopf da – mit der Funkformel „vom Planer
     verworfen“. */
  await stellePlanungEin(`
    const g = geraet(); aufnehmen(g, [0, 1]);
    window.fbpA = { m: meld(g, '1. FmTr · Meier') };
    return true;`);
  const vorVoll2 = await seite.auswerten(`
    const st = window.fbp.store;
    st.aendern(p => { p.kopf.ort = 'Redo-Probe'; }, 'formular');
    st.undo();
    localStorage.setItem('fbp.neu.v1', JSON.stringify({ alt: '2026-10-01T10:00:00.000Z' }));
    window.fbpMarke = localStorage.getItem('fbp.neu.v1');
    return JSON.stringify({ redo: st.redoStapel.length, bau: JSON.stringify(st.projekt.strecken[0].bau) });`)
    .then(x => JSON.parse(x));
  b.pruefe(vorVoll2.redo >= 1, 'Vorbereitung: ein Schritt liegt im Redo-Stapel');
  await seite.auswerten(`
    window.fbpConsoleError = console.error; console.error = () => {};
    window.fbpSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k) === 'fbp.projekte.v1') throw new DOMException('voll', 'QuotaExceededError');
      return window.fbpSetItem.call(this, k, v);
    };
    return true;`);
  await oeffneA('m', true);
  await klickEinspielen();
  await new Promise(r => setTimeout(r, 450));
  const nachVoll = await seite.auswerten(`
    const st = window.fbp.store;
    const block = document.querySelector('.bau-speicherwarnung');
    return JSON.stringify({ redo: st.redoStapel.length, marke: localStorage.getItem('fbp.neu.v1'),
      status: document.getElementById('speicherstatus').textContent,
      band: document.getElementById('sb-stand').textContent,
      block: block ? block.textContent : null,
      bau: JSON.stringify(st.projekt.strecken[0].bau),
      pille: document.getElementById('hinweisbox').hidden ? '' : document.getElementById('hinweisbox').textContent });`)
    .then(x => JSON.parse(x));
  b.gleich(nachVoll.redo, vorVoll2.redo, 'Der Rollback gibt auch den Redo-Stapel zurück');
  b.gleich(nachVoll.marke, await seite.auswerten('return window.fbpMarke'), 'Und die Marke „neu“ bleibt, wie sie war');
  b.gleich(nachVoll.bau, vorVoll2.bau, 'Die Planung ist unverändert');
  b.pruefe(!/wird gespeichert|nicht gespeichert/.test(nachVoll.status),
    `Die Statusleiste bleibt nicht bei „wird gespeichert …“ stehen („${nachVoll.status}“)`);
  b.pruefe(!/nur im Fenster/.test(nachVoll.band) && !nachVoll.block,
    `Nichts steht „nur im Fenster“, denn alles ist zurückgenommen („${nachVoll.band}“)`);
  b.pruefe(!/NICHT übernommen/.test(nachVoll.pille),
    'Keine rote Pille über den Fußknöpfen – der Block im Dialog sagt es');
  const fussVoll = await fussJetzt();
  b.pruefe(!/\*Verwerfen/.test(fussVoll) && /\*Erst als Datei sichern/.test(fussVoll),
    `Vorn steht das Sichern als Datei und nicht „Verwerfen“ (${fussVoll})`);
  b.pruefe(/Noch einmal einspielen/.test(fussVoll), 'Und der zweite Versuch heißt so');
  /* „Verwerfen“ nennt den Grund: der Speicher, nicht die Meldung. */
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  b.pruefe(/Grund: Speicher beim Planer voll/.test(await inhaltJetzt()),
    `Die Funkformel nennt den vollen Speicher („${(await inhaltJetzt()).slice(0, 160)}“)`);
  /* Die Funkformel geht nicht beiläufig zu: weder Esc noch ein Tipp neben den
     Dialog noch das Schließversuch-Kommando schließen sie. */
  const schutzFunk = await seite.auswerten(`
    const ui = await import('./js/ui.js');
    const a = ui.dialogAbweisen();
    document.getElementById('dialog').click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return { a, offen: !document.getElementById('dialog').hidden,
      kreuz: document.querySelector('#dialog [data-akt="dialog-zu"]').hidden };`);
  b.pruefe(!schutzFunk.a && schutzFunk.offen, 'Die Funkformel schließt weder auf Esc noch auf einen Tipp daneben');
  b.pruefe(schutzFunk.kreuz, 'Und sie trägt kein Schließkreuz');
  await taste('#dialog-fuss', 'Schließen');
  b.pruefe(await seite.auswerten('return document.getElementById("dialog").hidden'),
    'Mit „Schließen“ geht sie zu');
  /* Beim Verlassen der Seite wird gefragt, solange ein Schreibvorgang scheitert –
     auch wenn irgendwann eine Datei gesichert wurde. */
  const verlassen = await seite.auswerten(`
    const st = window.fbp.store;
    const fragt = () => { const e = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(e); return e.defaultPrevented; };
    st.aendern(p => { p.kopf.ort = 'Verlassen-Probe'; }, 'formular');
    st.speichern();                     // scheitert: der Speicher ist noch voll
    return fragt();`);
  b.pruefe(verlassen, 'Beim Verlassen der Seite mit gescheitertem Speichern wird immer gefragt');
  await seite.auswerten(`Storage.prototype.setItem = window.fbpSetItem;
    console.error = window.fbpConsoleError; window.fbp.store.speichern(); return true;`);
  await seite.auswerten(`const st = window.fbp.store;
    st.aendern(p => { p.kopf.ort = ''; }, 'formular');
    localStorage.removeItem('fbp.neu.v1'); return true;`);

  b.abschnitt('„↶“ nach dem Einspielen sagt, dass die quittierte Baumeldung zurückgenommen ist');
  /* Die Strecke ist leer, damit das Einspielen sicher etwas bringt – Punkte, die
     ein früherer Fall dort ließ, machten die Meldung zu „nichts Neues“. */
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = null; }, 'bau'); return true;`);
  await stellePlanungEin(`
    const g = geraet(); aufnehmen(g, [0, 1]);
    window.fbpA = { m: meld(g, '1. FmTr · Meier') };
    return true;`);
  const codeU = await seite.auswerten(
    `return (await import('./js/teilen.js')).meldungsCodeAus(window.fbpA.m)`);
  const istVor = await seite.auswerten(
    `return ((window.fbp.store.projekt.strecken[0].bau || {}).punkte || []).length`);
  await oeffneA('m', true);
  await klickEinspielen();
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  await taste('#dialog-fuss', 'Schließen');
  const istNach = await seite.auswerten(`return window.fbp.store.projekt.strecken[0].bau.punkte.length`);
  b.pruefe(istNach > istVor, `Vorbereitung: das Einspielen hat Punkte gebracht (${istVor} → ${istNach})`);
  await seite.auswerten(`document.getElementById('btn-undo').click(); return true;`);
  await seite.ruhe();
  /* Neunte Runde: nicht nur die Pille nach drei Sekunden, sondern ein stehender
     Funkdialog, damit der Planer dem Trupp die Rücknahme durchgeben kann. */
  const pilleU = (await seite.text('#dialog-inhalt') || '').replace(/\s+/g, ' ');
  b.pruefe(pilleU.includes(codeU) && /gilt nicht mehr – bitte nochmal melden/.test(pilleU) &&
    pilleU.includes('1. FmTr'),
    `Der Funkdialog nennt Meldung, Absender und Folge („${pilleU}“)`);
  b.pruefe(await seite.auswerten(`return !document.getElementById('dialog').hidden &&
      document.getElementById('dialog-titel').textContent === 'Dem Trupp durchgeben'`),
    'Und er steht, bis er geschlossen wird');
  await taste('#dialog-fuss', 'Schließen');
  b.gleich(await seite.auswerten(`return ((window.fbp.store.projekt.strecken[0].bau || {}).punkte || []).length`), istVor,
    'Die Punkte sind zurückgenommen');
  await seite.auswerten(`document.getElementById('btn-redo').click(); return true;`);
  await seite.ruhe();
  b.pruefe(/gilt wieder/.test(await seite.text('#dialog-inhalt') || '') &&
    (await seite.text('#dialog-inhalt') || '').includes(codeU),
    'Und ↷ holt sie zurück und sagt es im Funkdialog');
  await taste('#dialog-fuss', 'Schließen');
  b.gleich(await seite.auswerten(`return window.fbp.store.projekt.strecken[0].bau.punkte.length`), istNach,
    'Danach stehen die Punkte wieder da');
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(${JSON.stringify(vorVoll2.bau)}); }, 'bau'); return true;`);

  // ------------------------------------------- Neunte Runde: Verlauf und Dialoge

  b.abschnitt('Zwei Trupps nacheinander eingespielt: jedes „↶“ nennt Meldung und Absender');
  /* Im Review nannte nur der erste Schritt zurück die zweite Meldung; der
     zweite nahm die des ersten ohne ein Wort zurück, und dieser Trupp hielt
     seine Aufnahme für übernommen. */
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = null; }, 'bau'); return true;`);
  await stellePlanungEin(`
    const g1 = geraet(); aufnehmen(g1, [0, 1]);
    const g2 = geraet(); aufnehmen(g2, [anzahl - 2, anzahl - 1]);
    window.fbpA = { m1: meld(g1, '1. FmTr · Meier'), m2: meld(g2, '2. FmTr · Schulz') };
    return true;`);
  const codes2 = await seite.auswerten(`const t = await import('./js/teilen.js');
    return [t.meldungsCodeAus(window.fbpA.m1), t.meldungsCodeAus(window.fbpA.m2)];`);
  for (const m of ['m1', 'm2']) {
    await oeffneA(m, true);
    await klickEinspielen();
    await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
    await taste('#dialog-fuss', 'Schließen');
  }
  const funkText = async () => (await seite.text('#dialog-inhalt') || '').replace(/\s+/g, ' ');
  const schritt = async knopf => {
    await seite.auswerten(`document.getElementById('${knopf}').click(); return true;`);
    await seite.ruhe();
    const t = await funkText();
    await taste('#dialog-fuss', 'Schließen');
    return t;
  };
  const z2 = await schritt('btn-undo');
  b.pruefe(z2.includes(codes2[1]) && z2.includes('2. FmTr') && /gilt nicht mehr/.test(z2),
    `Der erste Schritt zurück nennt die zweite Meldung und ihren Absender („${z2}“)`);
  const z1 = await schritt('btn-undo');
  b.pruefe(z1.includes(codes2[0]) && z1.includes('1. FmTr') && /gilt nicht mehr/.test(z1),
    `Der zweite nennt die erste und ihren Absender („${z1}“)`);
  const v1 = await schritt('btn-redo');
  b.pruefe(v1.includes(codes2[0]) && /gilt wieder/.test(v1), `Und ↷ nennt sie wieder („${v1}“)`);
  const v2 = await schritt('btn-redo');
  b.pruefe(v2.includes(codes2[1]) && /gilt wieder/.test(v2), `Dann die zweite („${v2}“)`);

  b.abschnitt('Die letzte Funkformel bleibt an der Strecke abrufbar');
  const ff = await seite.auswerten(`
    const k = [...document.querySelectorAll('#strecken-liste .bz-gesehen')]
      .find(x => x.textContent === 'Letzte Funkformel');
    if (!k) return null;
    k.click();
    await new Promise(r => setTimeout(r, 100));
    const titel = document.getElementById('dialog-titel').textContent;
    const text = document.getElementById('dialog-inhalt').textContent.replace(/\\s+/g, ' ');
    const zu = (await import('./js/ui.js')).dialogAbweisen();
    return { titel, text, zu, gespeichert: !!localStorage.getItem('fbp.funkformel.v1') };`);
  b.pruefe(ff && ff.titel === 'Letzte Funkformel' && ff.text.includes(codes2[1]),
    `Der Knopf „Letzte Funkformel“ zeigt die letzte Meldung (${JSON.stringify(ff)})`);
  b.pruefe(ff && ff.zu && ff.gespeichert, 'Die Nachschau schließt beiläufig; die Formel liegt im Gerät');

  b.abschnitt('Eine Einspielung, die nichts ändert, legt keinen Verlaufsschritt an');
  const tiefeVor = await seite.auswerten(`const s = window.fbp.store;
    return [s.undoStapel.length, s.quittungen.length];`);
  /* Die zweite noch einmal: die erste hätte als Meldung ohne Bauabschnitt den
     ganzen Bogen ersetzt, also etwas geändert. */
  await oeffneA('m2', true);
  await klickEinspielen();
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  await taste('#dialog-fuss', 'Schließen');
  const tiefeNach = await seite.auswerten(`const s = window.fbp.store;
    return [s.undoStapel.length, s.quittungen.length, s.wirkungslos];`);
  b.gleich(tiefeNach.slice(0, 2).join('/'), tiefeVor.join('/'),
    'Kein Verlaufsschritt und keine Quittung für die wirkungslose Einspielung');
  b.pruefe(tiefeNach[2] === true, 'Der Speicher meldet sie als wirkungslos');
  const zl = await schritt('btn-undo');
  b.pruefe(zl.includes(codes2[1]) && /gilt nicht mehr/.test(zl),
    `„↶“ trifft weiter den letzten echten Schritt, die zweite Meldung („${zl}“)`);
  await schritt('btn-redo');

  b.abschnitt('„Zurück“ verlässt die Anwendung auch im geschützten Dialog nicht');
  await seite.auswerten(`(await import('./js/ui.js')).funkDialog('Probe <b>ABCD</b>', 'Hilfe'); return true;`);
  const zurueckTaste = async () => seite.auswerten(`
    const vorher = location.origin + location.pathname;
    history.back();
    await new Promise(r => setTimeout(r, 600));
    return { daheim: location.origin + location.pathname === vorher,
      offen: !document.getElementById('dialog').hidden };`);
  const zt1 = await zurueckTaste();
  b.pruefe(zt1.daheim && zt1.offen, `Zurück lässt den Funkdialog stehen (${JSON.stringify(zt1)})`);
  const zt2 = await zurueckTaste();
  b.pruefe(zt2.daheim && zt2.offen, `Und auch ein zweites Mal (${JSON.stringify(zt2)})`);
  await seite.auswerten(`(await import('./js/ui.js')).schliesseDialog(); return true;`);

  b.abschnitt('Die Aufnahme eines anderen Absenders zählt in Summe und Knopfstand');
  const kollM = await seite.auswerten(`
    const t = await import('./js/teilen.js');
    const bd = await import('./js/baudoku.js');
    const p = window.fbp.store.projekt; const s = p.strecken[0];
    const merk = JSON.stringify(s.bau);
    const nord = (trupp, i) => window.fbp.store.aendern(() => {
      s.bau = null;
      const a = bd.bauabschnittAnlegen(s);
      a.name = 'Nord'; a.trupp = trupp;
      bd.istPunktSetzen(s, s.punkte[i].lat, s.punkte[i].lng,
        { sollPunkt: s.punkte[i].id, quelle: 'plan', abschnitt: a.id });
    }, 'bau');
    nord('2. FmTr', 1);
    const m = JSON.parse(JSON.stringify(t.alsBaumeldung(p, [s], '2. FmTr · Schulz')));
    nord('1. FmTr', 0);
    m.strecken = Array.from({ length: 6 }, () => JSON.parse(JSON.stringify(m.strecken[0])));
    window.fbpK = { m, merk };
    return true;`);
  await seite.auswerten(`(await import('./js/ui.js')).baumeldungDialog(window.fbpK.m, 'Datei'); return true;`);
  await seite.warteAuf('!!document.querySelector(".mv-summe")', 4000);
  const kollS = await seite.auswerten(`
    const sichern = [...document.querySelectorAll('#dialog-fuss .knopf')]
      .find(k => k.textContent === 'Erst als Datei sichern');
    return { summe: document.querySelector('.mv-summe').textContent,
      sprung: !!document.querySelector('.mv-sprung'),
      sichern: !!sichern && sichern.style.display !== 'none',
      verwerfenVorn: document.querySelector('#dialog-fuss .fuss-verwerfen').classList.contains('primaer'),
      warnungen: document.querySelectorAll('.mv-zeile[data-warnung]').length };`);
  b.pruefe(/6 mit Warnung/.test(kollS.summe) && !/keine mit Warnung/.test(kollS.summe),
    `Die Summe zählt die Kollision („${kollS.summe}“)`);
  b.pruefe(kollS.sichern && kollS.verwerfenVorn,
    'Das Sichern als Datei steht da, und „Einspielen“ ist nicht der Hauptknopf');
  b.pruefe(kollS.sprung && kollS.warnungen === 6, 'Und „Zur ersten Warnung“ springt in die Liste');
  const zt3 = await zurueckTaste();
  b.pruefe(zt3.daheim && zt3.offen, `Zurück lässt auch den Empfangsdialog stehen (${JSON.stringify(zt3)})`);
  await seite.auswerten(`(await import('./js/ui.js')).schliesseDialog();
    const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(window.fbpK.merk); }, 'bau'); return true;`);

  b.abschnitt('Nach dem Platzschaffen nennt „Verwerfen“ nicht mehr den vollen Speicher');
  await seite.auswerten(`
    window.fbpSetItem = Storage.prototype.setItem;
    window.fbpConsoleError = console.error; console.error = () => {};
    Storage.prototype.setItem = function (k, v) {
      if (String(k) === 'fbp.projekte.v1') throw new DOMException('voll', 'QuotaExceededError');
      return window.fbpSetItem.call(this, k, v);
    };
    return true;`);
  await stellePlanungEin(`const g = geraet(); aufnehmen(g, [0]);
    window.fbpA = { m: meld(g, '3. FmTr · Probe') }; return true;`);
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = null; }, 'bau'); return true;`);
  await oeffneA('m', true);
  await klickEinspielen();
  await new Promise(r => setTimeout(r, 450));
  await seite.auswerten(`Storage.prototype.setItem = window.fbpSetItem;
    console.error = window.fbpConsoleError; return true;`);
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  b.pruefe(!/Speicher beim Planer voll/.test(await inhaltJetzt()),
    `Die Formel nennt keinen vollen Speicher mehr („${(await inhaltJetzt()).slice(0, 140)}“)`);
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(${JSON.stringify(vorVoll2.bau)}); }, 'bau'); return true;`);

  b.abschnitt('Der Empfangsdialog mit vielen Strecken trägt oben eine Summenzeile');
  const summe = await seite.auswerten(`
    const m = JSON.parse(JSON.stringify(window.fbpA.m));
    m.strecken = [0, 1, 2, 3, 4, 5].map(i => ({ ...JSON.parse(JSON.stringify(m.strecken[0])),
      name: 'Strecke ohne Gegenstück ' + i }));
    (await import('./js/ui.js')).baumeldungDialog(m, 'Datei'); return true;`)
    .then(() => seite.warteAuf('!!document.querySelector(".mv-summe")', 4000))
    .then(() => seite.text('.mv-summe'));
  b.pruefe(/^6 Strecken:/.test(summe || '') && /6 ohne Zuordnung/.test(summe || ''),
    `Ab sechs Strecken steht die Summe oben („${summe}“)`);
  await seite.auswerten(`(await import('./js/ui.js')).schliesseDialog(); return true;`);

  b.abschnitt('Abgeschriebenes ohne Abschnitt geht bei einer Meldung über die ganze Strecke nicht still verloren');
  const papierO = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const x = P.strecken[0];
    for (const i of [1, 2]) {
      const pt = bd.istPunktSetzen(x, x.punkte[i].lat, x.punkte[i].lng,
        { sollPunkt: x.punkte[i].id, quelle: 'papier' });
      pt.zeit = new Date(2026, 9, 1, 9, 20 + i).toISOString(); pt.nachgetragen = new Date().toISOString();
    }
    const zeile = bd.pruefzeileAnlegen(x); zeile.stamm = 'Stamm 1'; zeile.bestanden = true;
    zeile.zeit = '2026-10-01T11:00:00.000Z';
    x.bau.pruefung.uebergabeAn = 'FGr N'; x.bau.stand = 'uebergeben';
    const g = geraet(); aufnehmen(g, [0]);
    const m = meld(g, '1. FmTr · Meier');
    const z = [x.id];
    const bf = bm.befund(P, m, z)[0];
    const vorgabe = bm.eigenerVorgabe(P, m, 0, x.id);
    const Q = JSON.parse(JSON.stringify(P));
    bm.einspielen(Q, m, [Q.strecken[0].id]);
    const R = JSON.parse(JSON.stringify(P));
    const zr = [R.strecken[0].id]; zr.eigenerAbschnitt = [true];
    const bfEigen = bm.befund(R, m, zr)[0];
    bm.einspielen(R, m, zr);
    window.fbpA = { m, bau: JSON.stringify(x.bau) };
    return JSON.stringify({ moeglich: bf.eigenerAbschnittMoeglich, vorgabe, papier: bf.verloren.papier,
      verlorenPunkte: bf.verloren.punkte,
      ohneHaken: { stand: Q.strecken[0].bau.stand, an: Q.strecken[0].bau.pruefung.uebergabeAn,
        punkte: Q.strecken[0].bau.punkte.length },
      mitHaken: { verlust: bfEigen.verloren.punkte, punkte: R.strecken[0].bau.punkte.length,
        stand: R.strecken[0].bau.stand } });`).then(x => JSON.parse(x));
  b.pruefe(papierO.moeglich && papierO.vorgabe, 'Das Häkchen „als eigenen Bauabschnitt“ wird angeboten und vorbelegt');
  b.gleich(papierO.papier + '/' + papierO.verlorenPunkte, '2/2', 'Als Verlust zählen die zwei abgeschriebenen Punkte');
  b.gleich(papierO.ohneHaken.stand + '|' + papierO.ohneHaken.an, 'uebergeben|FGr N',
    'Stand und Übergabe widersprechen sich nicht: die eingetragene Übergabe hält den Stand');
  b.gleich(papierO.mitHaken.verlust + '/' + papierO.mitHaken.punkte, '0/3',
    'Mit dem Häkchen bleibt die Abschrift stehen, neben dem Punkt des Geräts');
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(window.fbpA.bau); }, 'bau'); return true;`);
  await oeffneA('m');
  b.gleich(await haken(), '1', 'Im Dialog ist „als eigenen Bauabschnitt“ vorbelegt, die Abschrift bleibt');
  b.pruefe(/neben die Abschrift vom Papier|neben der Abschrift vom Papier/.test(await inhaltJetzt()),
    'Und die Folge steht am Häkchen in einem Satz');
  await seite.auswerten(`document.querySelector('.mv-eigener input[data-mv-stelle^="e"]').click(); return true;`);
  await seite.ruhe();
  const textP = await inhaltJetzt();
  b.pruefe(/⚠ Verlust:/.test(textP) && /Abschrift vom Papier/.test(textP) && !/beim Trupp nachfragen/.test(textP),
    'Die Warnung nennt die Abschrift und schickt nicht zum Trupp');
  b.pruefe(await seite.auswerten(`return document.querySelector('.mv-zeile').children[2].classList.contains('mv-verlust')`),
    'Der Verlust steht gleich unter dem Kopf der Zeile');
  b.pruefe(/^\*Verwerfen\|Erst als Datei sichern\|Einspielen$/.test(await fussJetzt()),
    `Ohne Häkchen ist „Verwerfen“ der Hauptknopf, das Sichern steht da (${await fussJetzt()})`);
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(${JSON.stringify(merkA)}); }, 'bau'); return true;`);

  b.abschnitt('Dieselben geplanten Punkte in zwei Abschnitten desselben Trupps werden gemeldet, und der alte lässt sich ersetzen');
  const zweifach = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const x = P.strecken[0];
    const alt = bd.bauabschnittAnlegen(x); alt.name = 'Alt'; alt.trupp = '1. FmTr';
    for (const i of [0, 1]) bd.istPunktSetzen(x, x.punkte[i].lat, x.punkte[i].lng,
      { sollPunkt: x.punkte[i].id, quelle: 'plan', abschnitt: alt.id });
    x.bau.gemeldetVon = '1. FmTr';
    const g = geraet(); const gx = g.strecken[0];
    const neu = bd.bauabschnittAnlegen(gx); neu.name = 'Neu'; neu.trupp = '2. FmTr';
    for (const i of [0, 1]) {
      const pt = bd.istPunktSetzen(gx, gx.punkte[i].lat, gx.punkte[i].lng,
        { sollPunkt: gx.punkte[i].id, quelle: 'plan', abschnitt: neu.id });
      pt.zeit = new Date(2026, 9, 5, 8, 10 * i).toISOString();
    }
    const m = meld(g, '2. FmTr · Schulz');
    const z = [x.id];
    const bf = bm.befund(P, m, z)[0];
    const z2 = [x.id]; z2.ersetzeAlt = [[alt.id]];
    const bf2 = bm.befund(P, m, z2)[0];
    const Q = JSON.parse(JSON.stringify(P));
    bm.einspielen(Q, m, [Q.strecken[0].id]);
    const R = JSON.parse(JSON.stringify(P));
    bm.einspielen(R, m, [R.strecken[0].id].concat([]) && Object.assign([R.strecken[0].id], { ersetzeAlt: [[alt.id]] }));
    window.fbpA = { m, bau: JSON.stringify(x.bau) };
    return JSON.stringify({ verdacht: bf.verdopplung.verdacht, orte: bf.verdopplung.orte,
      ersetzbar: bf.ersetzbar.map(a => a.name), verdacht2: bf2.verdopplung.verdacht,
      ersetzbar2: bf2.ersetzbar.map(a => a.name + ':' + a.gewaehlt),
      ohne: ablauf(Q).punkte.length, mit: ablauf(R).abschnitte.join() + '|' + ablauf(R).punkte.length });`)
    .then(x => JSON.parse(x));
  b.gleich(zweifach.verdacht, 2, 'Beide Punkte stehen doppelt: Die Vorschau zählt sie');
  b.pruefe(zweifach.orte.length === 2, `Und nennt die beiden Abschnitte (${zweifach.orte.join(', ')})`);
  b.gleich(zweifach.ersetzbar.join(), 'Alt', 'Angeboten wird, „Alt“ zu ersetzen');
  b.gleich(zweifach.ohne, 4, 'Ohne die Wahl stünden vier Ist-Punkte bei zwei Soll-Punkten da');
  b.gleich(zweifach.verdacht2 + '|' + zweifach.ersetzbar2.join() + '|' + zweifach.mit, '0|Alt:true|Neu|2',
    'Mit der Wahl bleibt ein Abschnitt, die Punkte stehen einmal da, und das Häkchen bleibt sichtbar');
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(window.fbpA.bau); }, 'bau'); return true;`);
  await oeffneA('m');
  b.pruefe(/doppelt bestätigt/.test(await inhaltJetzt()) &&
    await seite.auswerten(`return !!document.querySelector('.mv-eigener input[data-mv-stelle^="a"]')`),
    'Der Dialog warnt und bietet das Ersetzen an');
  await seite.auswerten(`document.querySelector('.mv-eigener input[data-mv-stelle^="a"]').click(); return true;`);
  await seite.ruhe();
  b.pruefe(!/doppelt bestätigt/.test(await inhaltJetzt()) &&
    await seite.auswerten(`return document.querySelector('.mv-eigener input[data-mv-stelle^="a"]').checked`),
    'Mit der Wahl verschwindet die Warnung, das Häkchen bleibt');
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(${JSON.stringify(merkA)}); }, 'bau'); return true;`);

  b.abschnitt('Abschrift und Gerät am selben Punkt sind kein Verlust, und die verdrängte Zeile wird genannt');
  const gleicherPunkt = await seite.auswerten(E_VORSPANN + `
    const P = geraet(); const x = P.strecken[0];
    const a = bd.bauabschnittAnlegen(x); a.name = 'Nord'; a.trupp = 'Trupp Nord';
    const pt = bd.istPunktSetzen(x, x.punkte[2].lat, x.punkte[2].lng,
      { sollPunkt: x.punkte[2].id, quelle: 'papier', abschnitt: a.id });
    pt.zeit = ''; pt.nachgetragen = new Date().toISOString();
    const g = geraet(); const gx = g.strecken[0];
    const ga = bd.bauabschnittAnlegen(gx); ga.name = 'Nord'; ga.trupp = 'Trupp Nord';
    for (const i of [2]) {
      const q = bd.istPunktSetzen(gx, gx.punkte[i].lat, gx.punkte[i].lng,
        { sollPunkt: gx.punkte[i].id, quelle: 'plan', abschnitt: ga.id });
      q.zeit = new Date(2026, 9, 5, 8, 10 * i).toISOString();
    }
    const m = meld(g, 'Trupp Nord · Huber');
    const bf = bm.befund(P, m, [x.id])[0];
    window.fbpA = { m, bau: JSON.stringify(x.bau) };
    return JSON.stringify({ verlust: bf.verloren.punkte, verdraengt: bf.papierVerdraengt });`)
    .then(r => JSON.parse(r));
  b.gleich(gleicherPunkt.verlust, 0, 'Keine falsche Verlustwarnung für die Abschrift am selben Punkt');
  b.pruefe(gleicherPunkt.verdraengt.length === 1 && gleicherPunkt.verdraengt[0].nr === 3 &&
    gleicherPunkt.verdraengt[0].gewinnt === 'geraet' && gleicherPunkt.verdraengt[0].ohneZeit,
    'Die Abschrift ohne Uhrzeit weicht dem Gerät – und das steht als „Punkt 3“ im Befund');
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(window.fbpA.bau); }, 'bau'); return true;`);
  await oeffneA('m');
  b.pruefe(/Dieselbe Stelle zweimal: Punkt 3: die Aufnahme des Geräts gilt/.test(await inhaltJetzt()),
    'Der Dialog nennt die verdrängte Zeile');
  b.pruefe(/\*Einspielen$/.test(await fussJetzt()), '„Einspielen“ ist der Hauptknopf');
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(${JSON.stringify(merkA)}); }, 'bau'); return true;`);

  b.abschnitt('Der Empfangsdialog hält seine Fußknöpfe auf festen Seiten und trennt Verlust von Rückfrage');
  await stellePlanungEin(`
    const g = geraet(); aufnehmen(g, [0, 1]);
    const P = geraet(); bm.einspielen(P, meld(g, '1. FmTr · Meier'), [P.strecken[0].id]);
    const g1 = geraet(); aufnehmen(g1, [0]);
    window.fbpA = { weniger: meld(g1, '1. FmTr · Meier'), bau: JSON.stringify(P.strecken[0].bau),
      nichts: meld(g, '1. FmTr · Meier') };
    return true;`);
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(window.fbpA.bau); }, 'bau'); return true;`);
  for (const [name, erwartet] of [['weniger', 'Verwerfen vorn'], ['nichts', 'Einspielen vorn']]) {
    await oeffneA(name);
    const lage = await seite.auswerten(`
      const r = k => document.querySelector('#dialog-fuss ' + k).getBoundingClientRect();
      const v = r('.fuss-verwerfen'), e = r('.fuss-einspielen');
      return { links: v.left < e.left, gleicheZeile: Math.abs(v.top - e.top) < 2,
        primaer: document.querySelector('#dialog-fuss .fuss-verwerfen').classList.contains('primaer') };`);
    b.pruefe(lage.links && lage.gleicheZeile,
      `„Verwerfen“ links, „Einspielen“ rechts, eine Zeile (${name})`);
    await taste('#dialog-fuss', 'Verwerfen');
    await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
    await taste('#dialog-fuss', 'Schließen');
  }
  await oeffneA('weniger');
  const textW = await inhaltJetzt();
  b.pruefe(/⚠ Verlust: Diese Meldung kennt 1 aufgenommenen Punkt nicht/.test(textW),
    `Die Grammatik stimmt: „kennt 1 aufgenommenen Punkt nicht“ (${textW.slice(0, 200)})`);
  b.pruefe(await seite.auswerten(`return document.querySelector('.mv-zeile').children[2].classList.contains('mv-verlust')`),
    'Und die Verlustwarnung steht oben');
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  await taste('#dialog-fuss', 'Schließen');
  /* Die Hinweise zu „Link“ und „Datei“: eine Datei liegt auf dem Gerät. */
  await oeffneA('weniger');
  await taste('#dialog-fuss', 'Verwerfen');
  b.pruefe(/dieselbe Datei lässt sich noch einmal laden/.test(await seite.text('#hinweisbox') || ''),
    'Nach „Verwerfen“ einer Datei steht nicht „derselbe Link“');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  await taste('#dialog-fuss', 'Schließen');
  b.pruefe(await seite.auswerten(`const bm = await import('./js/baumeldung.js');
    return bm.gleicherTrupp('1.  FmTr', '1. fmtr') && bm.gleicherAbsender('1. FmTr · Meier', '1.  fmtr · MEIER')`),
    'Trupp-Namen werden ohne Groß-/Kleinschreibung und Leerzeichenfolgen verglichen');
  await seite.auswerten(`const x = window.fbp.store.projekt.strecken[0];
    window.fbp.store.aendern(() => { x.bau = JSON.parse(${JSON.stringify(merkA)}); }, 'bau'); return true;`);

  b.abschnitt('Eine Baumeldung von einer neueren Version wird benannt und nie als Planung geöffnet');
  const neuerAlsWir = await seite.auswerten(`
    const io = await import('./js/io.js');
    const st = await import('./js/state.js');
    const m = { fassung: 3, planung: 'X', von: '1. FmTr',
      strecken: [{ name: 'Strecke 1', bau: { punkte: [] } }] };
    const datei = new File([JSON.stringify(m)], 'meldung2.json', { type: 'application/json' });
    const vorher = window.fbp.store.projekt.id, anzahl = Object.keys(st.ladeAlle()).length;
    let fehler = '';
    try { await io.projektImportieren(datei); } catch (e) { fehler = e.message; }
    return JSON.stringify({ fehler, gleich: window.fbp.store.projekt.id === vorher,
      anzahl: Object.keys(st.ladeAlle()).length - anzahl });`).then(x => JSON.parse(x));
  b.pruefe(/neueren Version/.test(neuerAlsWir.fehler), `Die Datei wird als neuere Fassung benannt (${neuerAlsWir.fehler.slice(0, 60)})`);
  b.pruefe(neuerAlsWir.gleich && neuerAlsWir.anzahl === 0, 'Und die offene Planung bleibt, es entsteht keine „meldung2“');
  await seite.auswerten(`
    const m = { fassung: 3, planung: 'X', von: '1. FmTr', strecken: [{ name: 'Strecke 1', bau: { punkte: [] } }] };
    const strom = new Blob([JSON.stringify(m)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    const roh = new Uint8Array(await new Response(strom).arrayBuffer());
    let bin = ''; for (const c of roh) bin += String.fromCharCode(c);
    location.hash = 'm1.' + btoa(bin).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
    return true;`);
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Baumeldung von einer neueren Version"', 6000);
  b.pruefe(true, 'Der Link öffnet den Hinweis „Baumeldung von einer neueren Version“');
  b.pruefe(!(await seite.auswerten('return !!location.hash')), 'Und die Adresse ist geräumt');
  await taste('#dialog-fuss', 'Verstanden');

  b.abschnitt('Die Messung eines anderen Trupps übernimmt der Planer ausdrücklich');
  await seite.auswerten(E_VORSPANN + `
    const x = window.fbp.store.projekt.strecken[0];
    window.fbpE.merk3 = JSON.stringify(x.bau);
    window.fbp.store.aendern(() => { x.bau = null; }, 'bau');
    const g1 = geraet(), g3 = geraet();
    aufnehmen(g1, [0]); aufnehmen(g3, [anzahl - 1]);
    stamm(g1, 'Stamm 1', false, '2026-10-05T08:00:00.000Z');
    window.fbp.store.aendern(pr => bm.einspielen(pr, meld(g1, '1. FmTr · Meier'), [x.id]), 'meldung');
    stamm(g3, 'Stamm 1', true, '2026-10-05T10:00:00.000Z');
    g3.strecken[0].bau.pruefung.uebergabeAn = 'FGr N'; g3.strecken[0].bau.stand = 'uebergeben';
    window.fbpE.m3 = meld(g3, '3. FmTr · Fremd');
    (await import('./js/ui.js')).baumeldungDialog(window.fbpE.m3, 'Datei'); return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  const messWahl = () => seite.auswerten(`const i = document.querySelector('.mv-eigener input[data-mv-stelle^="m"]');
    return i ? (i.checked ? 'an' : 'aus') : 'keine'`);
  b.gleich(await messWahl(), 'aus', 'Die Wahl „Messung von 3. FmTr übernehmen“ steht da, nicht vorbelegt');
  b.pruefe(/NICHT übernommen, „durchgefallen“ bleibt stehen/.test(await inhaltJetzt()),
    'Und der Satz darüber nennt, dass „durchgefallen“ stehen bleibt');
  await seite.auswerten(`document.querySelector('.mv-eigener input[data-mv-stelle^="m"]').click(); return true;`);
  await seite.ruhe();
  b.gleich(await messWahl(), 'an', 'Das Kästchen bleibt nach dem Neuaufbau gesetzt');
  b.pruefe(/Stamm 1: hier durchgefallen, gemeldet bestanden – übernommen/.test(await inhaltJetzt()),
    'Mit der Wahl heißt es „übernommen“');
  await taste('#dialog-fuss', 'Als eigenen Abschnitt einspielen');
  b.gleich(await seite.auswerten(`return window.fbp.store.projekt.strecken[0].bau.pruefung.staemme
    .map(z => z.stamm + ':' + z.bestanden).join()`), 'Stamm 1:true',
    'Nach dem Einspielen gilt die übernommene Messung');
  await seite.auswerten(`window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau = JSON.parse(window.fbpE.merk3); }, 'bau'); return true;`);

  b.abschnitt('Das Gerät meldet seinen Teil, den der Planer vom Papier abgeschrieben hat');
  /* Fällt das Gerät aus, schreibt der Planer ab; meldet das Gerät später doch
     noch, nahm das Einspielen die Abschrift mit heraus – oder legte bei
     anderem Abschnittsnamen einen dritten Abschnitt desselben Trupps an. */
  const papier = await seite.auswerten(E_VORSPANN + `
    const sauber = geraet();
    const x = plan.strecken[0];
    const a = bd.bauabschnittAnlegen(x); a.name = 'Nord'; a.trupp = 'Trupp Nord'; a.fuehrer = 'Huber';
    a.beginn = '2026-10-01T07:45'; a.ausfallZeit = '2026-10-01T08:50';
    const nachg = new Date().toISOString();
    for (const i of [1, anzahl - 1]) {
      const pt = bd.istPunktSetzen(x, x.punkte[i].lat, x.punkte[i].lng,
        { sollPunkt: x.punkte[i].id, quelle: 'papier', abschnitt: a.id });
      pt.zeit = new Date(2026, 9, 1, 9, 20 + i).toISOString(); pt.nachgetragen = nachg;
    }
    const mp = bd.baumeldungAnlegen(x, 'Papier: Trommel 1 verlegt', a.id);
    mp.zeit = new Date(2026, 9, 1, 9, 5).toISOString(); mp.nachgetragen = nachg;
    bd.materialSetzen(x, 'fkb', a.id, 620);
    const ergebnis = {};
    for (const name of ['Nord', 'Bauabschnitt 1']) {
      const Q = JSON.parse(JSON.stringify(plan));
      const gg = JSON.parse(JSON.stringify(sauber)); const gx = gg.strecken[0];
      const ga = bd.bauabschnittAnlegen(gx); ga.name = name; ga.trupp = 'Trupp Nord'; ga.fuehrer = 'Huber';
      const pt = bd.istPunktSetzen(gx, gx.punkte[0].lat, gx.punkte[0].lng,
        { sollPunkt: gx.punkte[0].id, quelle: 'plan', abschnitt: ga.id });
      pt.zeit = new Date(2026, 9, 1, 8, 32).toISOString();
      const gm = bd.baumeldungAnlegen(gx, 'Bau Nord begonnen', ga.id);
      gm.zeit = new Date(2026, 9, 1, 8, 35).toISOString();
      bd.truppAmGeraetSetzen({ trupp: 'Trupp Nord', fuehrer: 'Huber' });
      const mm = JSON.parse(JSON.stringify(t.alsBaumeldung(gg, gg.strecken, 'Trupp Nord · Huber', bd.eigeneAbschnitte)));
      bd.truppAmGeraetSetzen({ trupp: '', fuehrer: '' });
      const bef = bm.befund(Q, mm, [Q.strecken[0].id])[0];
      bm.einspielen(Q, mm, [Q.strecken[0].id]);
      const y = Q.strecken[0];
      ergebnis[name] = { verloren: bef.verloren.punkte + bef.verloren.meldungen + bef.verloren.material,
        papier: bef.papierBehalten,
        abschnitte: y.bau.abschnitte.map(s => s.name + '/' + s.trupp).join(),
        punkte: y.bau.punkte.map(p => (y.punkte.findIndex(q => q.id === p.sollPunkt) + 1) + ':' + p.quelle).join(),
        meldungen: y.bau.meldungen.map(m => m.text).join('|'),
        material: y.bau.material.map(m => m.artikel + '=' + m.menge).join(),
        ausfall: y.bau.abschnitte[0].ausfallZeit, beginn: y.bau.abschnitte[0].beginn,
        nochmal: bm.befund(Q, mm, [Q.strecken[0].id])[0].schonDa };
    }
    ergebnis.anzahl = anzahl;
    return JSON.stringify(ergebnis);`).then(x => JSON.parse(x));
  for (const name of ['Nord', 'Bauabschnitt 1']) {
    const e = papier[name];
    const wie = name === 'Nord' ? 'gleicher Abschnittsname' : 'abweichender Abschnittsname, gleicher Trupp';
    b.gleich(e.abschnitte, 'Nord/Trupp Nord', `Papier + Gerät (${wie}): ein Abschnitt, kein dritter`);
    b.gleich(e.punkte, `1:plan,2:papier,${papier.anzahl}:papier`,
      `Papier + Gerät (${wie}): die abgeschriebenen Punkte bleiben neben dem des Geräts`);
    b.pruefe(/Papier: Trommel 1 verlegt/.test(e.meldungen) && /Bau Nord begonnen/.test(e.meldungen),
      `Papier + Gerät (${wie}): beide Baumeldungen stehen da`);
    b.gleich(e.material, 'fkb=620', `Papier + Gerät (${wie}): die 620 m Kabel gehen nicht verloren`);
    b.gleich(e.verloren, 0, `Papier + Gerät (${wie}): der Befund zählt nichts als verloren`);
    b.pruefe(e.papier && e.papier.punkte === 2, `Papier + Gerät (${wie}): der Dialog nennt die Abschrift`);
    b.pruefe(e.ausfall === '2026-10-01T08:50' && e.beginn === '2026-10-01T07:45',
      `Papier + Gerät (${wie}): Beginn und Ausfall der Abschrift bleiben`);
    b.pruefe(e.nochmal, `Papier + Gerät (${wie}): dieselbe Meldung ein zweites Mal ändert nichts`);
  }

  /* Die andere Reihenfolge: erst meldet das Gerät, dann schreibt der Planer
     ab, dann kommt eine Folgemeldung des Geräts. */
  const papierUmgekehrt = await seite.auswerten(E_VORSPANN + `
    const sauber = geraet();
    const Q = geraet();
    const mach = (name, meldungText) => {
      const gg = JSON.parse(JSON.stringify(sauber)); const gx = gg.strecken[0];
      const ga = bd.bauabschnittAnlegen(gx); ga.name = name; ga.trupp = 'Trupp Nord'; ga.fuehrer = 'Huber';
      const pt = bd.istPunktSetzen(gx, gx.punkte[0].lat, gx.punkte[0].lng,
        { sollPunkt: gx.punkte[0].id, quelle: 'plan', abschnitt: ga.id });
      pt.zeit = new Date(2026, 9, 1, 8, 32).toISOString();
      for (const [h, text] of meldungText) {
        const gm = bd.baumeldungAnlegen(gx, text, ga.id); gm.zeit = new Date(2026, 9, 1, 8, h).toISOString();
      }
      bd.truppAmGeraetSetzen({ trupp: 'Trupp Nord', fuehrer: 'Huber' });
      const mm = JSON.parse(JSON.stringify(t.alsBaumeldung(gg, gg.strecken, 'Trupp Nord · Huber', bd.eigeneAbschnitte)));
      bd.truppAmGeraetSetzen({ trupp: '', fuehrer: '' });
      return mm;
    };
    bm.einspielen(Q, mach('Bauabschnitt 1', [[35, 'Bau Nord begonnen']]), [Q.strecken[0].id]);
    /* Der Planer schreibt vom Papier ab, in den Abschnitt, den das Gerät angelegt hat. */
    const x = Q.strecken[0];
    const a = x.bau.abschnitte[0];
    const nachg = new Date().toISOString();
    const pt = bd.istPunktSetzen(x, x.punkte[1].lat, x.punkte[1].lng,
      { sollPunkt: x.punkte[1].id, quelle: 'papier', abschnitt: a.id });
    pt.zeit = new Date(2026, 9, 1, 9, 20).toISOString(); pt.nachgetragen = nachg;
    bm.einspielen(Q, mach('Bauabschnitt 1', [[35, 'Bau Nord begonnen'], [50, 'Trommel 1 liegt']]), [Q.strecken[0].id]);
    return JSON.stringify({ abschnitte: x.bau.abschnitte.length,
      punkte: x.bau.punkte.map(p => (x.punkte.findIndex(q => q.id === p.sollPunkt) + 1) + ':' + p.quelle).join(),
      meldungen: x.bau.meldungen.map(m => m.text).join('|') });`).then(x => JSON.parse(x));
  b.gleich(papierUmgekehrt.abschnitte, 1, 'Erst Gerät, dann Papier, dann Folgemeldung: ein Abschnitt');
  b.gleich(papierUmgekehrt.punkte, '1:plan,2:papier', 'Die Abschrift überlebt die Folgemeldung des Geräts');
  b.pruefe(/Trommel 1 liegt/.test(papierUmgekehrt.meldungen) && /Bau Nord begonnen/.test(papierUmgekehrt.meldungen),
    'Und die neue Baumeldung des Geräts kommt dazu');

  b.abschnitt('Eine übernommene Kopie ist nicht das Ziel, wenn das Original im Browser liegt');
  /* Im Audit stand die Meldung in der Probekopie „Übung – S1“, das Original
     „Übung“ lag unberührt im Browser, und „Einspielen“ war der Hauptknopf. */
  await seite.auswerten(`
    const st = await import('./js/state.js');
    const planer = window.fbp.store.projekt.id;
    /* laden(planer) am Ende holt die Planung aus dem Speicher. Der Speicher
       hält, was zuletzt gesichert wurde – ohne dieses Sichern hing es vom
       Zeitpunkt der letzten Ruhe ab, ob der Stand von eben oder ein früherer
       zurückkam, und die folgenden Fälle liefen auf einer Strecke ohne
       Bauabschnitte. */
    window.fbp.store.speichern();
    const mk = (name, herkunft) => {
      const p = JSON.parse(JSON.stringify(window.fbp.store.projekt));
      p.id = st.id(); p.name = name; p.strecken = [p.strecken[0]]; p.strecken[0].name = 'Übungsstrecke';
      p.strecken[0].bau = null; p.geaendert = new Date().toISOString();
      if (herkunft) p.herkunft = { projekt: 'Übung', strecke: 'Übungsstrecke' };
      st.projektAblegen(p);
      return p.id;
    };
    const original = mk('Übung', false), kopie = mk('Übung – Übungsstrecke', true);
    window.fbpK = { planer, original, kopie };
    window.fbp.store.laden(kopie);
    const m = JSON.parse(JSON.stringify(window.fbpVoll));
    m.strecken[0].name = 'Übungsstrecke'; m.planung = 'Übung';
    (await import('./js/ui.js')).baumeldungDialog(m, 'Datei');
    window.fbpK.m = m;
    return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  b.pruefe(/Offen ist „Übung – Übungsstrecke“, eine aus einem Bauauftrag übernommene Kopie/.test(await inhaltJetzt()) &&
    /die Planung „Übung“, die nicht aus einem Bauauftrag stammt/.test(await inhaltJetzt()),
    'Der Dialog nennt die Kopie und das Original im Browser');
  b.pruefe(/Eingespielt wird in die Planung „Übung – Übungsstrecke“/.test(await inhaltJetzt()),
    'Und er nennt, wohin eingespielt würde');
  b.gleich(await sichtbar(), 'Verwerfen|*„Übung“ öffnen|Einspielen',
    `Hauptknopf ist das Öffnen des Originals, „Einspielen“ steht hinten (${await sichtbar()})`);
  await taste('#dialog-fuss', 'öffnen');
  await seite.warteAuf('/Eingespielt wird in die Planung\\s+„Übung“\\./.test(document.getElementById("dialog-inhalt").textContent)', 4000);
  b.pruefe(/\*Einspielen$/.test(await sichtbar()),
    'Im Original ist „Einspielen“ wieder der Hauptknopf, und die Kopfzeile nennt das Ziel');
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`
    window.fbp.store.laden(window.fbpK.planer);
    window.fbp.store.loeschen(window.fbpK.original); window.fbp.store.loeschen(window.fbpK.kopie);
    return true;`);

  b.abschnitt('„Älter“ nennt bei gleicher Minute die Sekunden');
  await seite.auswerten(`
    const s = window.fbp.store.projekt.strecken[0];
    window.fbpE.merk2 = JSON.stringify(s.bau);
    window.fbp.store.aendern(() => {
      s.bau.punkte.forEach(pt => { pt.zeit = '2026-10-05T10:07:30.000Z'; });
      s.bau.meldungen.forEach(m => { m.zeit = '2026-10-05T10:07:30.000Z'; });
      s.bau.pruefung = null; s.bau.gemeldetVon = '1. FmTr';
    }, 'bau');
    const m = JSON.parse(JSON.stringify(window.fbpVoll));
    m.von = '1. FmTr';
    for (const x of m.strecken[0].bau.punkte) x.zeit = '2026-10-05T10:07:26.000Z';
    for (const x of m.strecken[0].bau.meldungen || []) x.zeit = '2026-10-05T10:07:26.000Z';
    (await import('./js/ui.js')).baumeldungDialog(m, 'Datei'); return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  /* Achte Runde: vier Sekunden Abstand sind kein „älter“ – zwei Uhren, die so
     auseinander liegen, sagen nichts über veraltet. */
  b.pruefe(!/älter als der Stand hier/.test(await inhaltJetzt()),
    'Vier Sekunden Abstand ergeben kein „Älter“ (erst ab einer Minute)');
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`
    const m = JSON.parse(JSON.stringify(window.fbpVoll));
    m.von = '1. FmTr';
    for (const x of m.strecken[0].bau.punkte) x.zeit = '2026-10-05T10:04:26.000Z';
    for (const x of m.strecken[0].bau.meldungen || []) x.zeit = '2026-10-05T10:04:26.000Z';
    (await import('./js/ui.js')).baumeldungDialog(m, 'Datei'); return true;`);
  await seite.warteAuf('!!document.querySelector(".meldung-vorschau")', 4000);
  b.pruefe(/3 min älter als der Stand hier|\d min älter als der Stand hier/.test(await inhaltJetzt()),
    `Drei Minuten Abstand sind ein „Älter“ (${(await inhaltJetzt()).match(/Älter:[^.]*/)})`);
  await taste('#dialog-fuss', 'Verwerfen');
  await seite.warteAuf('document.getElementById("dialog-titel").textContent === "Dem Trupp durchgeben"', 3000);
  await taste('#dialog-fuss', 'Schließen');
  await seite.auswerten(`window.fbp.store.aendern(() => {
    window.fbp.store.projekt.strecken[0].bau = JSON.parse(window.fbpE.merk2); }, 'bau'); return true;`);

  b.abschnitt('Der Speicher-Konflikt „Der Stand vom Speicher gilt“ löst sich auf');
  /* Die Nachprüfung vor dem Übernehmen verglich mit dem Stand, den der
     Abgleich zuletzt gesehen hat – im Konfliktfall per Definition ein anderer.
     Jedes „Der Stand vom Speicher gilt“ stellte den Konflikt neu, der eigene
     Stand blieb, und je Durchgang entstand eine weitere Kopie. Ein kleiner
     Speicher im Speicher der Seite ersetzt hier den Anbieter. */
  const speicher = await seite.auswerten(`
    const cl = await import('./js/cloud.js');
    const ab = await import('./js/abgleich.js');
    const st = await import('./js/state.js');
    const dateien = new Map();
    let zaehler = 0;
    const rs = {
      async auflisten(p) {
        const namen = new Set();
        for (const k of dateien.keys()) {
          if (!k.startsWith(p ? p + '/' : '')) continue;
          const rest = k.slice(p ? p.length + 1 : 0);
          if (rest.includes('/')) namen.add(rest.split('/')[0]);
        }
        return [...namen].map(n => ({ name: n, ordner: true }));
      },
      async lesen(p) { return dateien.get(p) || null; },
      async schreiben(p, blob, erwartet) {
        const da = dateien.get(p);
        if (erwartet === null && da) throw new cl.KonfliktFehler();
        if (typeof erwartet === 'string' && (!da || da.marke !== erwartet)) throw new cl.KonfliktFehler();
        const marke = 'm' + (++zaehler);
        dateien.set(p, { blob, marke });
        return marke;
      },
      async loeschen(p) { dateien.delete(p); }
    };
    globalThis.__speicherBauen = () => rs;
    const quelle = 'export function bauen() { return globalThis.__speicherBauen(); }';
    const adresse = URL.createObjectURL(new Blob([quelle], { type: 'text/javascript' }));
    cl.ANBIETER.push({ id: 'probe', name: 'Probe', kurz: '', modul: adresse, verfuegbar: () => true, felder: [] });
    await cl.verbindungSetzen({ anbieter: 'probe', angaben: {}, name: 'Probe', seit: new Date().toISOString() });
    const vorher = JSON.parse(JSON.stringify(window.fbp.store.projekt));
    const zahlVorher = Object.keys(st.ladeAlle()).length;
    await ab.jetztAbgleichen();
    const erster = ab.abgleichLage().stand;
    /* Ein zweites Gerät schreibt einen anderen Stand dieser Planung. */
    const pfad = [...dateien.keys()].find(k => k.endsWith('/planung.json'));
    const fremd = JSON.parse(await dateien.get(pfad).blob.text());
    fremd.name = vorher.name + ' (vom Speicher)';
    fremd.geaendert = new Date(Date.now() + 60000).toISOString();
    dateien.set(pfad, { blob: new Blob([JSON.stringify(fremd)]), marke: 'm' + (++zaehler) });
    /* Und hier ändert sich auch etwas. */
    window.fbp.store.aendern(p => { p.kopf.ort = 'Ort von hier'; }, 'formular');
    window.fbp.store.speichern();
    await ab.jetztAbgleichen();
    const konflikt = ab.abgleichLage().stand;
    await ab.konfliktEntscheiden('fremde');
    const danach = ab.abgleichLage().stand;
    const kopien = Object.values(st.ladeAlle()).filter(p => /\\(dieses Gerät,/.test(p.name));
    const ergebnis = { erster, konflikt, danach, name: window.fbp.store.projekt.name,
      ort: window.fbp.store.projekt.kopf.ort, kopien: kopien.length,
      zahl: Object.keys(st.ladeAlle()).length - zahlVorher };
    /* Aufräumen: Verbindung weg, Kopien weg, der Stand von vorher zurück. */
    await ab.abgleichVergessen();
    await cl.verbindungTrennen();
    for (const k of kopien) window.fbp.store.loeschen(k.id);
    window.fbp.store.uebernehmen(vorher);
    return JSON.stringify(ergebnis);`).then(x => JSON.parse(x));
  b.gleich(speicher.konflikt, 'konflikt', 'Zwei Stände, beide geändert: der Abgleich stellt den Konflikt');
  b.gleich(speicher.danach, 'bereit', '„Der Stand vom Speicher gilt“ löst den Konflikt auf (kein neuer Konflikt)');
  b.pruefe(/\(vom Speicher\)$/.test(speicher.name), 'Der Stand vom Speicher ist danach die offene Planung');
  b.gleich(speicher.kopien, 1, 'Und der eigene Stand liegt genau einmal als Kopie daneben, kein Stapel');

  b.abschnitt('Der Bau-Reiter warnt vor vollem Speicher und bleibt bei einem Fehlschlag dabei');
  /* Die Vorwarnung stand nur im Projekt-Reiter, den am Bauort niemand aufschlägt;
     der rote Hinweis bei einem Fehlschlag ging nach sechs Sekunden, und im
     weiten Fenster blieb ein „nicht gespeichert“ ohne Folge. Der Block steht im
     Reiter, solange etwas zu sagen ist, und nennt „Zurückmelden“ als Ausweg. */
  const speicherWarn = await seite.auswerten(`
    const ui = await import('./js/ui.js');
    const st = window.fbp.store;
    const modusWar = document.body.classList.contains('baumodus');
    if (!modusWar) document.getElementById('btn-modus').click();
    const block = () => document.querySelector('.bau-speicherwarnung');
    const lage = () => { const e = block(); return e ? { text: e.textContent.replace(/\\s+/g, ' '),
      fehler: e.classList.contains('fehler'),
      knoepfe: [...e.querySelectorAll('button')].map(k => k.textContent) } : null; };
    ui.zeichneBauListe();
    const r = { leer: lage() };
    const echt = Storage.prototype.getItem;
    /* Vier Fünftel Belegung vortäuschen: die Zahl kommt aus der Länge des Bestands. */
    Storage.prototype.getItem = function (k) {
      if (this === localStorage && k === 'fbp.projekte.v1') return 'x'.repeat(2200000);
      return echt.call(this, k);
    };
    try {
      ui.speicherfehlerSetzen(null);
      ui.zeichneBauListe();
      r.vorwarnung = lage();
    } finally { Storage.prototype.getItem = echt; }
    /* Die Voraussetzungen stehen hier, nicht in den Fällen davor: Der Stand im
       Speicher ist der von jetzt (sonst zählt „nur im Fenster“ auch, was ein
       früherer Fall unbemerkt offen ließ), und der neue Punkt liegt weit genug
       von jedem bisherigen, um nicht mit einem verschmolzen zu werden – dann
       stünde dort „Die letzten Änderungen“ statt „Die letzte Aufnahme“. */
    st.speichern();
    const setzt = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (this === localStorage && k === 'fbp.projekte.v1') throw new DOMException('voll', 'QuotaExceededError');
      return setzt.call(this, k, v);
    };
    const s = st.projekt.strecken[0];
    const bd = await import('./js/baudoku.js');
    const vorherBau = JSON.stringify(s.bau);
    const fern = n => s.punkte[0].lat + 0.01 + 0.002 * n;
    const pilleBox = document.getElementById('hinweisbox');
    pilleBox.hidden = true; pilleBox.textContent = '';
    try {
      st.aendern(() => bd.istPunktSetzen(s, fern(1), s.punkte[0].lng, { quelle: 'plan' }), 'bau');
      st.speichern();
      await new Promise(f => setTimeout(f, 200));
      r.fehler = lage();
      /* Im Baumodus sagen Block (und schmal das Band) alles, samt den Knöpfen;
         die Pille lag neun Sekunden über „Zurückmelden“ und wiederholte nur. */
      r.pille = pilleBox.hidden ? '' : pilleBox.textContent;
      /* Die Warnung zählt mit: nach der zweiten Aufnahme steht dort „2“. */
      st.aendern(() => bd.istPunktSetzen(s, fern(2), s.punkte[0].lng, { quelle: 'plan' }), 'bau');
      st.speichern();
      await new Promise(f => setTimeout(f, 200));
      r.zweite = lage();
      r.band = document.getElementById('sb-stand').textContent;
      /* Die Form des Fehlers: Rotfläche mit weißer Schrift in Kopf, Band und
         Block – bei Tag wie nachts mindestens 4,5:1 –, dazu „✖“. */
      const rgb = t => (t.match(/[\\d.]+/g) || []).map(Number);
      const lum = c => { const [r, g, b] = c.slice(0, 3).map(v => { v /= 255;
        return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
        return .2126 * r + .7152 * g + .0722 * b; };
      const kontrast = (a, b2) => { const l1 = lum(rgb(a)), l2 = lum(rgb(b2));
        return (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05); };
      const messen = () => {
        const bl = document.querySelector('.bau-speicherwarnung');
        const kopf = document.getElementById('speicherstatus');
        const bd = document.getElementById('speicherband');
        const a = getComputedStyle(bl), k = getComputedStyle(kopf), c = getComputedStyle(bd);
        /* Der Erklärtext ist ein „.klein“-Absatz: der erbte --text-schwach und
           stand grau auf Rot (nachts 2,7:1, bei Tag 1:1). Die Knopfschrift liegt
           auf einem halbtransparenten Grund, der über den Block gerechnet wird. */
        const p = bl.querySelector('p'), ps = getComputedStyle(p);
        const kn = bl.querySelector('button'), kns = getComputedStyle(kn);
        const bg = rgb(a.backgroundColor), ov = (kns.backgroundColor.match(/[\\d.]+/g) || []).map(Number);
        const al = ov.length > 3 ? ov[3] : 1;
        const knGrund = 'rgb(' + [0, 1, 2].map(i => Math.round(ov[i] * al + bg[i] * (1 - al))).join(',') + ')';
        return {
          text: kontrast(ps.color, a.backgroundColor),
          knopf2: kontrast(kns.color, knGrund),
          block: kontrast(a.color, a.backgroundColor), blockBg: a.backgroundColor,
          kopf: kontrast(k.color, k.backgroundColor), kopfBg: k.backgroundColor,
          band: kontrast(c.color, c.backgroundColor)
        };
      };
      r.formTag = messen();
      document.body.classList.add('nacht');
      r.formNacht = messen();
      document.body.classList.remove('nacht');
      r.zeichen = {
        block: getComputedStyle(document.querySelector('.bau-speicherwarnung > p'), '::before').content,
        blockSelbst: getComputedStyle(document.querySelector('.bau-speicherwarnung'), '::before').content,
        kopf: document.getElementById('speicherstatus').textContent,
        bandKlasse: document.getElementById('speicherband').classList.contains('speicherfehler')
      };
      await new Promise(f => setTimeout(f, 6500));
      r.nachSechs = lage();
    } finally { Storage.prototype.setItem = setzt; }
    st.speichern();
    await new Promise(f => setTimeout(f, 200));
    r.erholt = lage();
    st.aendern(() => { s.bau = JSON.parse(vorherBau); }, 'bau');
    st.speichern();
    /* Den Modus zurückstellen, den der Fall eingeschaltet hat: die Fälle danach
       setzen den Planungsmodus voraus (Einfügegriffe gibt es nur dort). */
    if (!modusWar && document.body.classList.contains('baumodus')) document.getElementById('btn-modus').click();
    return JSON.stringify(r);`).then(x => JSON.parse(x));
  b.gleich(speicherWarn.leer, null, 'Bei kleiner Belegung steht keine Warnung da');
  b.pruefe(speicherWarn.vorwarnung && !speicherWarn.vorwarnung.fehler &&
    /zu rund \d+ % belegt/.test(speicherWarn.vorwarnung.text) &&
    speicherWarn.vorwarnung.knoepfe.join() === 'Als Datei sichern',
    `Ab vier Fünfteln Belegung warnt der Bau-Reiter selbst („${speicherWarn.vorwarnung && speicherWarn.vorwarnung.text}“)`);
  b.pruefe(speicherWarn.fehler && speicherWarn.fehler.fehler &&
    /Nicht im Gerät gespeichert/.test(speicherWarn.fehler.text) &&
    /nur auf dem Bildschirm/.test(speicherWarn.fehler.text),
    `Ein Speicherfehler steht als Block im Reiter („${speicherWarn.fehler && speicherWarn.fehler.text}“)`);
  b.pruefe(/Die letzte Aufnahme steht nur auf dem Bildschirm/.test(speicherWarn.fehler && speicherWarn.fehler.text || ''),
    'Er nennt, wie viele Aufnahmen nur auf dem Bildschirm stehen');
  b.pruefe(speicherWarn.zweite && /Die letzten 2 Aufnahmen stehen nur auf dem Bildschirm/.test(speicherWarn.zweite.text),
    `Die Warnung zählt mit: nach der zweiten Aufnahme „${speicherWarn.zweite && speicherWarn.zweite.text}“`);
  b.pruefe(speicherWarn.fehler && speicherWarn.fehler.knoepfe.join() === 'Zurückmelden,Als Datei sichern',
    'Und als Ausweg „Zurückmelden“ vor „Als Datei sichern“');
  b.pruefe(/^✖ Nicht im Gerät gespeichert/.test(speicherWarn.band),
    `Das Band trägt es ebenso („${speicherWarn.band}“)`);
  /* Eine eigene Form statt eines anderen Textes im selben Amber: gefüllte
     Rotfläche mit „✖“ in Kopf, Band und Block, bei Tag wie nachts lesbar. */
  b.pruefe(speicherWarn.zeichen.block.includes('✖') && /^✖/.test(speicherWarn.zeichen.kopf) &&
    speicherWarn.zeichen.bandKlasse,
    `Der Fehler trägt „✖“ in Block, Kopf und Band („${speicherWarn.zeichen.kopf}“)`);
  b.pruefe(speicherWarn.formTag.block >= 4.5 && speicherWarn.formTag.kopf >= 4.5 &&
    speicherWarn.formTag.band >= 4.5,
    `Bei Tag mindestens 4,5:1 (Block ${speicherWarn.formTag.block.toFixed(1)}, ` +
    `Kopf ${speicherWarn.formTag.kopf.toFixed(1)}, Band ${speicherWarn.formTag.band.toFixed(1)})`);
  b.pruefe(speicherWarn.formNacht.block >= 4.5 && speicherWarn.formNacht.kopf >= 4.5 &&
    speicherWarn.formNacht.band >= 4.5,
    `Nachts ebenso (Block ${speicherWarn.formNacht.block.toFixed(1)}, ` +
    `Kopf ${speicherWarn.formNacht.kopf.toFixed(1)}, Band ${speicherWarn.formNacht.band.toFixed(1)})`);
  /* Das „✖“ steht am ersten Satz und nicht allein in einer Zeile über dem Text;
     der Erklärtext und die Knopfschrift sind in beiden Lagen lesbar. */
  b.pruefe(speicherWarn.zeichen.blockSelbst === 'none' || speicherWarn.zeichen.blockSelbst === 'normal',
    `Das „✖“ sitzt nicht am Block selbst („${speicherWarn.zeichen.blockSelbst}“), sondern am ersten Satz`);
  b.pruefe(speicherWarn.formTag.text >= 4.5 && speicherWarn.formNacht.text >= 4.5,
    `Der Erklärtext im Fehlerblock ist lesbar (Tag ${speicherWarn.formTag.text.toFixed(1)}, ` +
    `Nacht ${speicherWarn.formNacht.text.toFixed(1)})`);
  b.pruefe(speicherWarn.formTag.knopf2 >= 4.5 && speicherWarn.formNacht.knopf2 >= 4.5,
    `Die Knopfschrift im Fehlerblock ebenso (Tag ${speicherWarn.formTag.knopf2.toFixed(1)}, ` +
    `Nacht ${speicherWarn.formNacht.knopf2.toFixed(1)})`);
  b.gleich(speicherWarn.pille, '', 'Im Baumodus kommt zum Block keine Pille dazu, die seine Knöpfe verdeckt');
  b.pruefe(speicherWarn.formTag.blockBg !== 'rgba(0, 0, 0, 0)' &&
    speicherWarn.formTag.kopfBg !== 'rgba(0, 0, 0, 0)',
    'Block und Kopffeld sind gefüllt – das Kopffeld verliert im Fehlerfall seine Pille nicht');
  b.pruefe(!!speicherWarn.nachSechs && speicherWarn.nachSechs.fehler,
    'Der Block bleibt, wenn der rote Hinweis längst gegangen ist');
  b.pruefe(!speicherWarn.erholt || !speicherWarn.erholt.fehler,
    'Gelingt das Speichern wieder, geht der Fehlerblock');

  b.abschnitt('Der Cloud-Abgleich hängt nicht ewig, und eine Entscheidung im Funkloch legt keine Kopien an');
  /* Der einzige `fetch` des Abgleichs hatte keine Frist: eine Verbindung, die
     das Netzsymbol hielt und nichts lieferte, ließ den Durchgang bis zum
     Neuladen laufen – „wird übertragen …“, und weder das Netz-Ereignis noch
     „Jetzt abgleichen“ änderte etwas. Und „Beide behalten“ legte die Kopie an,
     bevor übertragen war; jeder Fehlschlag im Funkloch brachte eine weitere. */
  const funkloch = await seite.auswerten(`
    const cl = await import('./js/cloud.js');
    const ab = await import('./js/abgleich.js');
    const st = await import('./js/state.js');
    const dateien = new Map();
    let zaehler = 0;
    let haengt = false;       // die nächste Anfrage antwortet nie
    let ausfall = false;      // Schreiben scheitert an der Frist
    const echterFetch = window.fetch;
    const echteFrist = AbortSignal.timeout;
    AbortSignal.timeout = () => echteFrist.call(AbortSignal, 150);
    window.fetch = (u, o) => new Promise((f, r) => {
      o.signal.addEventListener('abort', () => r(o.signal.reason));
    });
    const rs = {
      async auflisten() { return []; },
      async lesen(p) {
        if (haengt) await cl.anfrage('https://speicher.invalid/x');
        return dateien.get(p) || null;
      },
      async schreiben(p, blob, erwartet) {
        if (ausfall) await cl.anfrage('https://speicher.invalid/y');
        const da = dateien.get(p);
        if (erwartet === null && da) throw new cl.KonfliktFehler();
        if (typeof erwartet === 'string' && (!da || da.marke !== erwartet)) throw new cl.KonfliktFehler();
        const marke = 'n' + (++zaehler);
        dateien.set(p, { blob, marke });
        return marke;
      },
      async loeschen(p) { dateien.delete(p); }
    };
    globalThis.__speicherBauen = () => rs;
    const quelle = 'export function bauen() { return globalThis.__speicherBauen(); }';
    const adresse = URL.createObjectURL(new Blob([quelle], { type: 'text/javascript' }));
    cl.ANBIETER.push({ id: 'probe2', name: 'Probe', kurz: '', modul: adresse, verfuegbar: () => true, felder: [] });
    await cl.verbindungSetzen({ anbieter: 'probe2', angaben: {}, name: 'Probe', seit: new Date().toISOString() });
    const vorher = JSON.parse(JSON.stringify(window.fbp.store.projekt));
    const r = {};
    try {
      await ab.jetztAbgleichen();
      r.erster = ab.abgleichLage().stand;
      /* 1. Eine Anfrage ohne Antwort endet mit der Frist: „ausstehend“, nicht
         „wird übertragen“, und der nächste Durchgang darf neu beginnen. */
      haengt = true;
      window.fbp.store.aendern(p => { p.kopf.ort = 'Ort 1'; }, 'formular');
      window.fbp.store.speichern();
      const t0 = Date.now();
      await ab.jetztAbgleichen();
      r.haengDauer = Date.now() - t0;
      r.haengStand = ab.abgleichLage().stand;
      r.haengMeldung = ab.abgleichLage().meldung;
      haengt = false;
      await ab.jetztAbgleichen();
      r.danach = ab.abgleichLage().stand;
      /* 2. Ein Konflikt, dessen Entscheidung im Funkloch scheitert. */
      const pfad = [...dateien.keys()].find(k => k.endsWith('/planung.json'));
      const fremd = JSON.parse(await dateien.get(pfad).blob.text());
      fremd.name = vorher.name + ' (Gegenstand)';
      fremd.geaendert = new Date(Date.now() + 60000).toISOString();
      dateien.set(pfad, { blob: new Blob([JSON.stringify(fremd)]), marke: 'n' + (++zaehler) });
      window.fbp.store.aendern(p => { p.kopf.ort = 'Ort 2'; }, 'formular');
      window.fbp.store.speichern();
      await ab.jetztAbgleichen();
      r.konflikt = ab.abgleichLage().stand;
      ausfall = true;
      const kopien = () => Object.values(st.ladeAlle()).filter(p => /\\((anderes Gerät|dieses Gerät),/.test(p.name)).length;
      for (let i = 0; i < 3; i++) { try { await ab.konfliktEntscheiden('beide'); } catch (e) { r.fehlerText = e.message; } }
      r.beideKopienOhneNetz = kopien();
      r.beideStand = ab.abgleichLage().stand;
      r.beideKonfliktBleibt = !!ab.abgleichLage().konflikt;
      ausfall = false;
      await ab.konfliktEntscheiden('beide');
      r.beideKopienDanach = kopien();
      r.beideEnde = ab.abgleichLage().stand;
    } finally {
      window.fetch = echterFetch;
      AbortSignal.timeout = echteFrist;
      await ab.abgleichVergessen();
      await cl.verbindungTrennen();
      for (const k of Object.values(st.ladeAlle()).filter(p => /\\((anderes Gerät|dieses Gerät),/.test(p.name))) {
        window.fbp.store.loeschen(k.id);
      }
      window.fbp.store.uebernehmen(vorher);
    }
    return JSON.stringify(r);`).then(x => JSON.parse(x));
  b.gleich(funkloch.haengStand, 'ausstehend', 'Eine Anfrage ohne Antwort endet als „ausstehend“, nicht als Dauerzustand „läuft“');
  b.pruefe(funkloch.haengDauer < 3000 && /antwortet nicht/.test(funkloch.haengMeldung),
    `Nach der Frist (${funkloch.haengDauer} ms) und mit Satz („${funkloch.haengMeldung}“)`);
  b.gleich(funkloch.danach, 'bereit', 'Der nächste Durchgang darf neu beginnen und gelingt');
  b.gleich(funkloch.konflikt, 'konflikt', 'Zwei Stände: der Konflikt steht');
  b.gleich(funkloch.beideKopienOhneNetz, 0, 'Dreimal „Beide behalten“ im Funkloch legt keine Kopie an');
  b.pruefe(funkloch.beideStand === 'ausstehend' && funkloch.beideKonfliktBleibt,
    `Die Entscheidung steht als „ausstehend“, der Konflikt bleibt (${funkloch.beideStand})`);
  b.gleich(funkloch.beideKopienDanach, 1, 'Gelingt sie, entsteht genau eine Kopie');
  b.gleich(funkloch.beideEnde, 'bereit', 'Und der Abgleich ist wieder bereit');

  b.abschnitt('Die Cloud-Anzeige sagt, wie lange es dauert, und der Konflikt bleibt erreichbar');
  /* Bis zu 45 s stand „wird übertragen …“ ohne Hinweis und ohne den letzten
     sicheren Stand; „Später entscheiden“ nahm den Konflikt aus der Lage (der
     Knopf „Konflikt klären“ verschwand, der nächste Durchgang warf den Dialog
     neu auf); eine Änderung während des hängenden Durchgangs setzte die Pause
     von 60 s auf die 12 s der Ruhezeit zurück; und „Dieses Gerät gilt“
     überschrieb den Stand der Cloud mit einem Tipp. Ein Speicher im Speicher
     der Seite ersetzt den Anbieter; die Pause misst ein mitgeschnittener
     `setTimeout`. */
  const wolke = await seite.auswerten(`
    const cl = await import('./js/cloud.js');
    const ab = await import('./js/abgleich.js');
    const st = await import('./js/state.js');
    const ui = await import('./js/ui.js');
    const dateien = new Map();
    let zaehler = 0;
    let haengt = null;        // ein Versprechen: die Anfrage wartet darauf
    const rs = {
      async auflisten() { return []; },
      async lesen(p) { if (haengt) await haengt; return dateien.get(p) || null; },
      async schreiben(p, blob, erwartet) {
        const da = dateien.get(p);
        if (erwartet === null && da) throw new cl.KonfliktFehler();
        if (typeof erwartet === 'string' && (!da || da.marke !== erwartet)) throw new cl.KonfliktFehler();
        const marke = 'w' + (++zaehler);
        dateien.set(p, { blob, marke });
        return marke;
      },
      async loeschen(p) { dateien.delete(p); }
    };
    globalThis.__speicherBauen = () => rs;
    const quelle = 'export function bauen() { return globalThis.__speicherBauen(); }';
    const adresse = URL.createObjectURL(new Blob([quelle], { type: 'text/javascript' }));
    cl.ANBIETER.push({ id: 'probe3', name: 'Probe', kurz: '', modul: adresse, verfuegbar: () => true, felder: [] });
    await cl.verbindungSetzen({ anbieter: 'probe3', angaben: {}, name: 'Probe', seit: new Date().toISOString() });
    const vorher = JSON.parse(JSON.stringify(window.fbp.store.projekt));
    const warten = ms => new Promise(f => setTimeout(f, ms));
    const band = () => document.getElementById('sb-cloud');
    const r = {};
    const echtSetTimeout = window.setTimeout;
    const verzoegerungen = [];
    const echteFrist = AbortSignal.timeout;
    const echterFetch = window.fetch;
    try {
      await ab.jetztAbgleichen();
      r.bereit = band().textContent;

      /* 1. Ein Durchgang, der hängt: nach etwa zehn Sekunden der Zusatz. */
      let los; haengt = new Promise(f => { los = f; });
      window.fbp.store.aendern(p => { p.kopf.ort = 'Ort A'; }, 'formular');
      window.fbp.store.speichern();
      const lauf = ab.jetztAbgleichen();
      await warten(300);
      r.kurz = band().textContent;
      await warten(10400);
      r.lang = band().textContent;
      r.langMahnung = band().classList.contains('mahnung');
      los(); haengt = null;
      await lauf;
      r.nachLauf = band().textContent;

      /* 2. Die Pause nach einer Anfrage ohne Antwort wird nicht verkürzt. */
      AbortSignal.timeout = () => echteFrist.call(AbortSignal, 150);
      window.fetch = (u, o) => new Promise((f, rej) => {
        o.signal.addEventListener('abort', () => rej(o.signal.reason));
      });
      haengt = (async () => { await cl.anfrage('https://speicher.invalid/x'); })();
      haengt.catch(() => {});
      window.setTimeout = function (fn, ms, ...rest) {
        if (ms >= 11000 && ms <= 61000) verzoegerungen.push(ms);
        return echtSetTimeout.call(window, fn, ms, ...rest);
      };
      window.fbp.store.aendern(p => { p.kopf.ort = 'Ort B'; }, 'formular');
      window.fbp.store.speichern();
      const zweiter = ab.jetztAbgleichen();           // der Durchgang, der hängt
      await warten(40);
      ab.jetztAbgleichen().catch(() => {});             // und die Anfrage während des Laufs
      window.fbp.store.aendern(p => { p.kopf.ort = 'Ort C'; }, 'formular');
      window.fbp.store.speichern();
      await zweiter.catch(() => {});
      await warten(100);
      window.fbp.store.aendern(p => { p.kopf.ort = 'Ort D'; }, 'formular');
      window.fbp.store.speichern();
      await warten(100);
      r.verzoegerungen = verzoegerungen.slice();
      r.pauseMeldung = ab.abgleichLage().meldung;
      r.pauseStand = ab.abgleichLage().stand;
      r.pauseBand = band().textContent;
      haengt = null;
      window.setTimeout = echtSetTimeout;
      window.fetch = echterFetch;
      AbortSignal.timeout = echteFrist;
      await ab.jetztAbgleichen();
      r.nachPause = ab.abgleichLage().stand;

      /* 3. Ein Konflikt: Dialog, Wege, Rückfrage, Vertagen. */
      const pfad = [...dateien.keys()].find(k => k.endsWith('/planung.json'));
      const fremd = JSON.parse(await dateien.get(pfad).blob.text());
      fremd.name = vorher.name + ' (Gegenstand)';
      fremd.geaendert = new Date(Date.now() + 60000).toISOString();
      fremd.strecken[0].bau = fremd.strecken[0].bau || {};
      fremd.strecken[0].bau.abschnitte = [{ id: 'fremd-a', name: 'Abschnitt 2', trupp: '2. FmTr' }];
      dateien.set(pfad, { blob: new Blob([JSON.stringify(fremd)]), marke: 'w' + (++zaehler) });
      window.fbp.store.aendern(p => { p.kopf.ort = 'Ort E'; }, 'formular');
      window.fbp.store.speichern();
      await ab.jetztAbgleichen();
      await warten(400);
      r.konflikt = ab.abgleichLage().stand;
      const fuss = () => [...document.querySelectorAll('#dialog-fuss button')].map(k => k.textContent);
      const inhalt = () => document.getElementById('dialog-inhalt');
      r.titel1 = document.getElementById('dialog-titel').textContent;
      r.fuss1 = fuss();
      const text1 = inhalt().textContent.replace(/\\s+/g, ' ');
      r.erklaerung = [...inhalt().querySelectorAll('.konflikt-folgen b')].map(x => x.textContent);
      r.gefahrImInhalt = [...inhalt().querySelectorAll('.konflikt-gefahr button')].map(k => k.textContent);
      r.gefahrImFuss = fuss().some(t => /Dieses Gerät gilt/.test(t));
      r.datumBeide = (text1.match(/\\d\\d\\.\\d\\d\\.\\d{4}, \\d\\d:\\d\\d Uhr/g) || []).length;
      r.truppFremd = /Cloud-Stand[^]*Trupps?: [^|]*2\\. FmTr/.test(text1);
      r.keinTrupp = (text1.match(/Trupps?: |Kein Trupp eingetragen/g) || []).length >= 2;
      r.wortSpeicher = /Am Speicher|Speicher gilt/.test(text1);
      /* Abstand zwischen dem Weg ohne Rückweg und den Fußknöpfen. */
      const gk = inhalt().querySelector('.konflikt-gefahr button').getBoundingClientRect();
      const fk = document.querySelector('#dialog-fuss button.primaer').getBoundingClientRect();
      r.abstand = Math.round(fk.top - gk.bottom);
      /* Der Tipp auf den Weg ohne Rückweg überschreibt nichts, sondern fragt. */
      inhalt().querySelector('.konflikt-gefahr button').click();
      await warten(200);
      r.titel2 = document.getElementById('dialog-titel').textContent;
      r.fuss2 = fuss();
      const text2 = inhalt().textContent.replace(/\\s+/g, ' ');
      r.frageDatum = (text2.match(/\\d\\d\\.\\d\\d\\.\\d{4}, \\d\\d:\\d\\d Uhr/g) || []).length;
      r.frageHinweis = /Beide behalten/.test(text2) && /keine Kopie/.test(text2);
      r.fokus = document.activeElement && document.activeElement.textContent;
      r.nochKonflikt = !!ab.abgleichLage().konflikt;
      r.cloudVorher = (await dateien.get(pfad).blob.text()).includes('Gegenstand');
      /* Zurück führt in den ersten Dialog, ohne etwas zu ändern. */
      [...document.querySelectorAll('#dialog-fuss button')].find(k => k.textContent === 'Zurück').click();
      await warten(200);
      r.zurueck = document.getElementById('dialog-titel').textContent;
      /* Später entscheiden: der Konflikt bleibt in der Lage und erreichbar. */
      [...document.querySelectorAll('#dialog-fuss button')].find(k => k.textContent === 'Später entscheiden').click();
      await warten(200);
      const l = ab.abgleichLage();
      r.vertagtStand = l.stand; r.vertagtKonflikt = !!l.konflikt; r.vertagtFlag = l.vertagt;
      r.vertagtBand = band().textContent;
      r.vertagtDialogZu = document.getElementById('dialog').hidden;
      /* Scheitert die Entscheidung („Cloud-Stand überschreiben“ ohne Server),
         steht die Lage auf „Fehler“ – die Zeile muss den offenen Konflikt
         trotzdem nennen, samt dem Weg zurück, und nicht „Cloud: Fehler“. */
      const echtSchreiben = rs.schreiben;
      rs.schreiben = async () => { throw new cl.CloudFehler('Cloud nicht erreichbar – Probe'); };
      await ab.konfliktEntscheiden('meine').catch(() => {});
      rs.schreiben = echtSchreiben;
      r.gescheitertStand = ab.abgleichLage().stand;
      r.gescheitertBand = band().textContent;
      await ab.jetztAbgleichen();
      await warten(300);
      r.nachDurchgang = ab.abgleichLage().stand;
      r.dialogNeu = !document.getElementById('dialog').hidden;
      (await import('./js/cloud-ui.js')).speicherDialog();
      await warten(200);
      r.klaeren = [...document.querySelectorAll('#dialog-inhalt button')].map(k => k.textContent);
      ui.schliesseDialog();
    } finally {
      window.setTimeout = echtSetTimeout;
      window.fetch = echterFetch;
      AbortSignal.timeout = echteFrist;
      ui.schliesseDialog();
      await ab.abgleichVergessen();
      await cl.verbindungTrennen();
      window.fbp.store.uebernehmen(vorher);
    }
    return JSON.stringify(r);`).then(x => JSON.parse(x));
  b.pruefe(/^Cloud: \d\d:\d\d$/.test(wolke.bereit) || /^Cloud: \d\d\.\d\d\./.test(wolke.bereit),
    `Die Zeile heißt „Cloud“, nicht „Speicher“ („${wolke.bereit}“)`);
  b.pruefe(/wird übertragen/.test(wolke.kurz) && !/dauert/.test(wolke.kurz),
    `Zu Beginn steht „wird übertragen“ („${wolke.kurz}“)`);
  b.pruefe(/dauert länger – zuletzt gesichert \d\d:\d\d/.test(wolke.lang) && wolke.langMahnung,
    `Nach zehn Sekunden steht „dauert länger“ mit dem letzten sicheren Stand, im Mahnton („${wolke.lang}“)`);
  b.pruefe(/^Cloud: \d\d:\d\d/.test(wolke.nachLauf) || /^Cloud: \d\d\./.test(wolke.nachLauf),
    `Und nach dem Lauf wieder der Stand („${wolke.nachLauf}“)`);
  b.pruefe(wolke.pauseStand === 'ausstehend' && /antwortet nicht/.test(wolke.pauseMeldung),
    `Nach der Frist steht „ausstehend“ mit Grund („${wolke.pauseMeldung}“)`);
  b.pruefe(wolke.verzoegerungen.length > 0 && wolke.verzoegerungen.every(ms => ms >= 59000),
    `Eine Änderung während des hängenden Durchgangs verkürzt die Pause nicht (${wolke.verzoegerungen.join(', ')} ms)`);
  b.pruefe(/^Cloud: wird in 1\u00a0min wiederholt/.test(wolke.pauseBand),
    `Während der Pause sagt die Zeile selbst, wann es weitergeht („${wolke.pauseBand}“)`);
  b.pruefe(wolke.gescheitertStand === 'fehler' && /Konflikt offen – antippen zum Entscheiden/.test(wolke.gescheitertBand),
    `Eine gescheiterte Entscheidung lässt die Zeile den Konflikt nennen („${wolke.gescheitertBand}“, Lage ${wolke.gescheitertStand})`);
  b.gleich(wolke.nachPause, 'bereit', 'Und ein Griff des Nutzers setzt sich über die Pause hinweg');
  b.gleich(wolke.konflikt, 'konflikt', 'Zwei Stände: der Konflikt steht');
  b.gleich(wolke.fuss1.join(' | '), 'Später entscheiden | Cloud-Stand gilt | Beide behalten',
    'Der Fuß nennt die Wege in der Reihenfolge der Erklärung, ohne den, der überschreibt');
  b.gleich(wolke.erklaerung.join(' | '), 'Später entscheiden: | Cloud-Stand gilt: | Beide behalten:',
    'Die Erklärung steht in derselben Reihenfolge');
  b.pruefe(wolke.gefahrImInhalt.join() === 'Dieses Gerät gilt …' && !wolke.gefahrImFuss,
    'Der Weg, der überschreibt, steht abgesetzt im Inhalt und nicht im Fuß');
  b.pruefe(wolke.abstand >= 24, `Und mindestens 24 px über den Fußknöpfen (${wolke.abstand} px)`);
  b.gleich(wolke.datumBeide, 2, 'Beide Stände nennen Datum und Uhrzeit');
  b.pruefe(wolke.truppFremd && wolke.keinTrupp, 'Und den Trupp – oder dass keiner eingetragen ist');
  b.pruefe(!wolke.wortSpeicher, 'Die Cloud heißt „Cloud-Stand“ und nicht „Speicher“');
  b.gleich(wolke.titel2, 'Cloud-Stand überschreiben?', 'Der Tipp auf „Dieses Gerät gilt“ fragt nach');
  b.gleich(wolke.fuss2.join(' | '), 'Zurück | Cloud-Stand überschreiben', 'Mit „Zurück“ vorn');
  b.pruefe(wolke.frageDatum === 2 && wolke.frageHinweis,
    'Die Rückfrage legt beide Stände mit Datum nebeneinander und nennt „Beide behalten“ als Ausweg');
  b.gleich(wolke.fokus, 'Zurück', 'Der Fokus liegt auf „Zurück“, nicht auf dem Überschreiben');
  b.pruefe(wolke.nochKonflikt && wolke.cloudVorher, 'Bis zur Bestätigung ist nichts überschrieben');
  b.gleich(wolke.zurueck, 'Zwei Stände derselben Planung', '„Zurück“ führt in den Konfliktdialog');
  b.pruefe(wolke.vertagtStand === 'konflikt' && wolke.vertagtKonflikt && wolke.vertagtFlag,
    `„Später entscheiden“ lässt den Konflikt stehen (${wolke.vertagtStand})`);
  b.pruefe(/Konflikt offen/.test(wolke.vertagtBand), `Die Zeile sagt es („${wolke.vertagtBand}“)`);
  b.pruefe(wolke.vertagtDialogZu && !wolke.dialogNeu && wolke.nachDurchgang === 'konflikt',
    'Der nächste Durchgang wirft den Dialog nicht neu auf');
  b.pruefe(wolke.klaeren.includes('Konflikt klären'), 'Und „Konflikt klären“ bleibt im Dialog „Eigener Speicher“');

  b.abschnitt('Eine präparierte Datei bricht nicht aus');
  const gehaertet = await seite.auswerten(`
    const st = await import('./js/state.js');
    const boese = st.migrieren({
      name: 'Angriff', strecken: [{
        name: 'S', punkte: [{ lat: 51, lng: 10 }],
        bau: {
          stand: '"><script>', abweichung: 'x',
          abschnitte: [{ name: 'A', farbe: 'red" onmouseover="alert(1)' }],
          punkte: [{ lat: 51, lng: 10, art: 'art-boese"><img src=x>', quelle: 'erfunden' }],
          material: [
            { artikel: 'gibt-es-nicht', menge: 'viel', bemerkung: '<img src=x onerror=1>' },
            { artikel: 'fkb', menge: -5 }
          ],
          meldungen: [{ text: 'x', zeit: { boese: true } }],
          pruefung: { staemme: [{ art: 'erfunden', bestanden: 'ja' }],
                      uebergabeAn: { boese: true } }
        }
      }]
    });
    const bau = boese.strecken[0].bau;
    return { stand: bau.stand, farbe: bau.abschnitte[0].farbe,
             art: bau.punkte[0].art, quelle: bau.punkte[0].quelle,
             artikel: bau.material[0].artikel,
             mengeText: bau.material[0].menge,
             mengeNegativ: bau.material[1].menge,
             bemerkungTyp: typeof bau.material[0].bemerkung,
             meldungszeitTyp: typeof bau.meldungen[0].zeit,
             pruefart: bau.pruefung.staemme[0].art,
             bestanden: bau.pruefung.staemme[0].bestanden,
             uebergabeTyp: typeof bau.pruefung.uebergabeAn };`);
  b.gleich(gehaertet.stand, 'offen', 'Ein unbekannter Baustand fällt auf „offen“ zurück');
  b.pruefe(/^#[0-9a-f]{3,8}$/i.test(gehaertet.farbe),
    'Eine präparierte Farbe wird durch eine echte ersetzt');
  /* Seit Schema 16 fällt eine unbekannte Art auf „offen“ zurück und nicht auf
     „Trassenpunkt“: was nicht lesbar ankommt, ist keine Aussage des Trupps. */
  b.gleich(gehaertet.art, 'offen', 'Eine präparierte Punktart wird zurückgeschnitten');
  b.gleich(gehaertet.quelle, 'karte', 'Eine unbekannte Herkunft fällt auf die Vorgabe zurück');
  b.gleich(gehaertet.artikel, 'sonstiges',
    'Ein Artikel, den der Katalog nicht kennt, fällt auf „Sonstiges“ zurück');
  b.gleich(gehaertet.mengeText, null, 'Eine Menge, die keine Zahl ist, wird zu „nichts eingetragen“');
  /* Eine negative Menge ist keine Menge. Sie faellt nicht auf 0, denn 0 hiesse
     „nachweislich nichts verbraucht“ – sie faellt auf „nichts eingetragen“. */
  b.gleich(gehaertet.mengeNegativ, null, 'Und eine negative Menge ebenso');
  b.gleich(gehaertet.bemerkungTyp, 'string', 'Die Bemerkung ist in jedem Fall eine Zeichenkette');
  b.gleich(gehaertet.meldungszeitTyp, 'string', 'Die Zeit einer Meldung ebenso');
  b.gleich(gehaertet.pruefart, 'messung', 'Eine unbekannte Prüfart fällt auf die Vorgabe zurück');
  b.gleich(gehaertet.bestanden, null,
    'Ein Ergebnis, das weder wahr noch falsch ist, wird zu „noch offen“');
  b.gleich(gehaertet.uebergabeTyp, 'string', 'Der Empfänger der Übergabe ist eine Zeichenkette');

  // ------------------------------------------------------------ Einsortieren

  /* Der Fall, für den die Einsortierung da ist: ein Mast, den der Plan nicht
     kennt und der auf halbem Weg gestellt werden musste. Ans Listenende
     gehängt liefe die gebaute Trasse hin und wieder zurück, und die gerechnete
     Länge wäre doppelt so groß wie die gebaute – eine Zahl, die der Planer für
     bare Münze nähme.

     Geprüft wird an einer eigenen, geraden Strecke: die Trasse der übrigen
     Fälle ist mit der Maus über halb Deutschland geklickt, dort sagt eine
     Längenrechnung nichts. */
  b.abschnitt('Ein Punkt ohne Bezug zum Plan hängt sich neben seinen Nachbarn');
  const eingereiht = await seite.auswerten(`
    const st = await import('./js/baudoku.js');
    const zu = await import('./js/state.js');
    const store = window.fbp.store;
    let sid = null;
    store.aendern(p => {
      const s = zu.neueStrecke(p);
      sid = s.id;
      /* Drei Punkte auf einer Geraden, je rund 700 m auseinander */
      for (const lat of [51.800, 51.806, 51.812]) s.punkte.push(zu.neuerPunkt(lat, 10.600));
      p.strecken.push(s);
    }, 'strecke');
    const s = store.strecke(sid);
    store.aendern(() => {
      for (const pt of s.punkte) {
        st.istPunktSetzen(s, pt.lat, pt.lng, { sollPunkt: pt.id, quelle: 'plan' });
      }
    }, 'bau');
    const vorher = Math.round(st.baukennzahlen(s).laenge);
    store.aendern(() => {
      // ein Mast zwischen Punkt 1 und 2, 30 m neben der Trasse
      st.istPunktSetzen(s, 51.803, 10.6004, { quelle: 'karte', art: 'mast' });
    }, 'bau');
    const nachher = Math.round(st.baukennzahlen(s).laenge);
    const stelle = s.bau.punkte.findIndex(pt => !pt.sollPunkt);
    store.aendern(p => { p.strecken = p.strecken.filter(x => x.id !== sid); }, 'strecke');
    return { vorher, nachher, stelle, punkte: s.bau.punkte.length };`);
  b.gleich(eingereiht.stelle, 1, 'Der Mast steht zwischen Punkt 1 und Punkt 2');
  b.pruefe(eingereiht.nachher < eingereiht.vorher * 1.2,
    'Die gebaute Länge wächst nur um den Umweg, nicht um das Doppelte ' +
    `(${eingereiht.vorher} m → ${eingereiht.nachher} m)`);

  // ------------------------------------------------------------ Lücken im Bau

  /* Zwei Trupps bauen von beiden Enden, und in der Mitte ist noch nichts
     aufgenommen. Vorher lief die kräftige Ist-Linie über die offenen Punkte
     durch, und die gebaute Länge zählte das Stück mit – „gebaut 1,56 km“ bei
     1,57 km geplant, wo ein Drittel fehlte. Geprüft an einer eigenen,
     geraden Strecke wie beim Einsortieren. */
  b.abschnitt('Eine Lücke zwischen zwei Bauabschnitten ist keine Trasse');
  const luecke = await seite.auswerten(`
    const st = await import('./js/baudoku.js');
    const zu = await import('./js/state.js');
    const geo = await import('./js/geo.js');
    const store = window.fbp.store;
    const zaehl = sel => document.querySelectorAll(sel).length;
    const linienVorher = zaehl('#karte path.fbp-ist-linie');
    let sid = null;
    store.aendern(p => {
      const s = zu.neueStrecke(p);
      sid = s.id;
      s.name = 'Lückenprobe';
      /* Sechs Punkte auf einer Geraden, je rund 330 m auseinander */
      for (let i = 0; i < 6; i++) s.punkte.push(zu.neuerPunkt(51.700 + i * 0.003, 10.500));
      p.strecken.push(s);
    }, 'strecke');
    const s = store.strecke(sid);
    store.aendern(() => {
      const a = st.bauabschnittAnlegen(s), c = st.bauabschnittAnlegen(s);
      for (const i of [0, 1]) st.istPunktSetzen(s, s.punkte[i].lat, s.punkte[i].lng,
        { sollPunkt: s.punkte[i].id, quelle: 'plan', abschnitt: a.id });
      for (const i of [4, 5]) st.istPunktSetzen(s, s.punkte[i].lat, s.punkte[i].lng,
        { sollPunkt: s.punkte[i].id, quelle: 'plan', abschnitt: c.id });
    }, 'bau');
    await new Promise(r => setTimeout(r, 100));
    const k = st.baukennzahlen(s);
    const v = st.istVerlauf(s);
    const ergebnis = {
      laenge: Math.round(k.laenge), luecke: Math.round(k.lueckeLaenge),
      alleAbstaende: Math.round(geo.streckenlaenge(s.bau.punkte)),
      stuecke: v.stuecke.length, luecken: v.luecken.length,
      linien: zaehl('#karte path.fbp-ist-linie') - linienVorher,
      lueckenlinien: zaehl('#karte path.fbp-ist-luecke'),
      /* Die Bauzeile der Streckenliste nennt die Lücke wie der Bau-Reiter */
      bauzeileText: st.bauzeile(s).text, bauzeileWarn: st.bauzeile(s).warnungen.join(', ')
    };

    /* Bestätigen beide Trupps denselben Treffpunkt, ist das die Naht und keine
       Lücke – und ein Trupp allein mit einem Zusatzpunkt bleibt eine Linie. */
    store.aendern(() => {
      const [a, c] = s.bau.abschnitte;
      for (const i of [2, 3]) st.istPunktSetzen(s, s.punkte[i].lat, s.punkte[i].lng,
        { sollPunkt: s.punkte[i].id, quelle: 'plan', abschnitt: a.id });
      /* Der Treffpunkt: Trupp 2 bestätigt Punkt 4 noch einmal, als eigener
         Punkt seines Abschnitts – so kommt er beim Planer aus zwei Meldungen an */
      const treff = zu.neuerIstPunkt(s.punkte[3].lat, s.punkte[3].lng,
        { sollPunkt: s.punkte[3].id, quelle: 'plan', abschnitt: c.id });
      s.bau.punkte.splice(4, 0, treff);
    }, 'bau');
    ergebnis.treffStuecke = st.istVerlauf(s).stuecke.length;
    store.aendern(() => {
      s.bau.abschnitte = [];
      for (const pt of s.bau.punkte) pt.abschnitt = null;
      s.bau.punkte.splice(4, 1);
      st.istPunktSetzen(s, 51.7045, 10.5003, { quelle: 'karte', art: 'mast' });
    }, 'bau');
    ergebnis.einTruppStuecke = st.istVerlauf(s).stuecke.length;
    ergebnis.einTruppLuecke = st.baukennzahlen(s).lueckeLaenge;

    /* Dieselbe Strecke als „gebaut“ mit durchgefallener Prüfung: sie darf im
       Lageüberblick nicht als grünes „gebaut“ untergehen. */
    store.aendern(() => {
      s.bau.stand = 'gebaut';
      const pr = st.pruefungSichern(s);
      pr.staemme.push(zu.neuePruefzeile({ stamm: '1' }));
      pr.staemme[0].bestanden = false;
    }, 'bau');
    const ui = await import('./js/ui.js');
    ui.zeichneStreckenListe();
    await new Promise(r => setTimeout(r, 100));
    const bz = st.bauzeile(s);
    ergebnis.warnung = bz.warnungen[0] || '';
    ergebnis.zeile = document.querySelector(
      '#strecken-liste article.eintrag[data-sid="' + sid + '"] .bau-zeile')?.textContent || '';
    ergebnis.summe = document.getElementById('strecken-summe').textContent;
    ergebnis.summeWarn = [...document.querySelectorAll('#strecken-summe .summe-warn')]
      .map(x => x.textContent);
    ergebnis.summeBau = (document.querySelector('#strecken-summe .summe-bau') || {}).textContent || '';
    /* Vor jeder Strecke ohne Handlungsbedarf, auch wenn der Name hinten steht */
    const karten = [...document.querySelectorAll('#strecken-liste article.eintrag[data-sid]')];
    const ohneBedarf = karten.filter(x => {
      const t = store.strecke(x.dataset.sid);
      return !(st.bauzeile(t) || { warnungen: [] }).warnungen.length;
    });
    ergebnis.vorn = karten.findIndex(x => x.dataset.sid === sid) <
      (ohneBedarf.length ? karten.indexOf(ohneBedarf[0]) : Infinity);
    ergebnis.standmarke = [...document.querySelectorAll('#karte .strecken-mass')]
      .find(x => x.textContent.includes('Lückenprobe'))?.textContent || '';
    /* Die durchgefallene Prüfung trägt eine eigene Form, nicht die Pille der
       Abweichung: gefüllt statt doppelt umrandet, „✖“ statt „⚠“. */
    const schildL = [...document.querySelectorAll('#karte .strecken-mass')]
      .find(x => x.textContent.includes('Lückenprobe'));
    const pille = t => [...(schildL ? schildL.querySelectorAll('.bz-warn') : [])]
      .find(x => x.textContent.includes(t));
    const stil = e => e ? { text: e.textContent.trim(), klasse: e.className,
      fuell: getComputedStyle(e).backgroundColor, rand: getComputedStyle(e).borderTopStyle } : null;
    ergebnis.fehlPille = stil(pille('Prüfung'));
    ergebnis.abwPille = stil(pille('Abw'));

    /* „neu“ steht auch an der Standmarke auf der Karte, nicht nur in der Liste */
    const neuVorher = localStorage.getItem('fbp.neu.v1');
    localStorage.setItem('fbp.neu.v1', JSON.stringify({ [sid]: new Date().toISOString() }));
    window.fbp.sl.zeichne();
    ergebnis.neuAufKarte = [...document.querySelectorAll('#karte .strecken-mass')]
      .some(x => x.textContent.includes('Lückenprobe') && x.querySelector('.bz-neu'));
    if (neuVorher === null) localStorage.removeItem('fbp.neu.v1');
    else localStorage.setItem('fbp.neu.v1', neuVorher);
    window.fbp.sl.zeichne();

    /* Eine zweite Strecke, deren Schild genau auf das der ersten fiele: beide
       Anker liegen 40 m auseinander. Und der Einfügegriff der gewählten
       Strecke liegt nicht auf ihrer Teillänge. */
    let nid = null;
    store.aendern(p => {
      const n = zu.neueStrecke(p);
      nid = n.id; n.name = 'Nachbarprobe';
      for (let i = 0; i < 3; i++) n.punkte.push(zu.neuerPunkt(51.7072 + i * 0.001, 10.5006 + i * 0.002));
      p.strecken.push(n);
    }, 'strecke');
    const karte = window.fbp.karte;
    karte.setView([51.7075, 10.5005], 15, { animate: false });
    window.fbp.sl.waehle(sid);
    /* Die Griffe entstehen erst nach dem Zeichnen der gewählten Strecke; ein
       fester Abstand von 400 ms zählte unter Last zu früh (0 statt 5). */
    for (let i = 0; i < 30 && document.querySelectorAll('#karte .fbp-einfuegen').length < 5; i++) {
      await new Promise(r => setTimeout(r, 100));
    }
    const kasten = name => [...document.querySelectorAll('#karte .strecken-mass')]
      .find(x => x.textContent.includes(name))?.getBoundingClientRect();
    const a1 = kasten('Lückenprobe'), a2 = kasten('Nachbarprobe');
    const deckt = (a, c) => a && c && a.left < c.right && c.left < a.right &&
      a.top < c.bottom && c.top < a.bottom;
    ergebnis.schilderGetrennt = !!(a1 && a2) && !deckt(a1, a2);
    const masse = [...document.querySelectorAll('#karte .seg-mass')].map(x => x.getBoundingClientRect());
    const griffe = [...document.querySelectorAll('#karte .fbp-einfuegen')].map(x => x.getBoundingClientRect());
    ergebnis.griffe = griffe.length;
    ergebnis.griffAufMass = griffe.filter(g => masse.some(m => deckt(g, m))).length;
    window.fbp.sl.waehle(null);
    store.aendern(p => { p.strecken = p.strecken.filter(x => x.id !== sid && x.id !== nid); }, 'strecke');
    return ergebnis;`);
  b.pruefe(luecke.laenge > 0 && luecke.laenge < luecke.alleAbstaende - 900,
    `Die gebaute Länge zählt die Lücke nicht mit (${luecke.laenge} m statt ` +
    `${luecke.alleAbstaende} m über alle Punkte)`);
  b.pruefe(Math.abs(luecke.luecke - 1000) < 60,
    `Die Lücke läuft über die drei offenen Abschnitte der Planung (${luecke.luecke} m)`);
  b.gleich(luecke.stuecke, 2, 'Zwei gebaute Stücke');
  b.gleich(luecke.linien, 2, 'Auf der Karte zwei Ist-Linien statt einer durchgezogenen');
  b.pruefe(luecke.lueckenlinien >= 1, 'Die Lücke ist als eigene, gestrichelte Linie gezeichnet');
  b.pruefe(/Lücke [\d.,]+ k?m/.test(luecke.bauzeileText) && !/Lücke/.test(luecke.bauzeileWarn),
    `Die Streckenliste nennt die Lücke, ohne zu warnen (${luecke.bauzeileText})`);
  b.gleich(luecke.treffStuecke, 1,
    'Ein Treffpunkt, den beide Trupps bestätigen, verbindet die beiden Stücke');
  b.gleich(luecke.einTruppStuecke, 1, 'Ein Trupp mit Zusatzpunkt baut eine durchgehende Linie');
  b.gleich(luecke.einTruppLuecke, 0, 'Ohne offenen Planpunkt keine Lücke');

  b.abschnitt('Ein Treffpunkt beider Trupps, der Geräteausfall und die Rücknahme der Übergabe');
  /* Ein Planpunkt, den beide Trupps bestätigen, schließt die Lücke zwischen
     ihnen – auch wenn beide Bestätigungen in der Liste hintereinander stehen
     und auch auf einem Gerät, das beide Abschriften aufnimmt (die zweite
     ersetzte die erste still). Ein Gerät, das ausgefallen ist, schweigt
     planmäßig: es ist nicht „überfällig“. Und eine aufgehobene Übergabe steht
     an der Strecke, solange die Meldung als neu gilt. */
  const treff = await seite.auswerten(`
    const zu = await import('./js/state.js');
    const bd = await import('./js/baudoku.js');
    const sl = await import('./js/strecken.js');
    const bm = await import('./js/baumeldung.js');
    const t = await import('./js/teilen.js');
    const ui = await import('./js/ui.js');
    const store = window.fbp.store;
    const vor = min => new Date(Date.now() - min * 60000).toISOString();
    let sid = null;
    store.aendern(p => {
      const s = zu.neueStrecke(p); sid = s.id; s.name = 'Treffprobe';
      for (let i = 0; i < 8; i++) s.punkte.push(zu.neuerPunkt(51.60 + i * 0.002, 10.40 + i * 0.002));
      p.strecken.push(s);
    }, 'strecke');
    const s = store.strecke(sid);
    const fall = (a1bis, b1von) => {
      let r;
      store.aendern(() => {
        s.bau = zu.neuerBau();
        const a = bd.bauabschnittAnlegen(s), c = bd.bauabschnittAnlegen(s);
        const setz = (ab, von, bis) => s.punkte.slice(von, bis).forEach(pt =>
          bd.istPunktSetzen(s, pt.lat, pt.lng, { sollPunkt: pt.id, quelle: 'plan', abschnitt: ab.id }));
        setz(a, 0, a1bis); setz(c, b1von, 8);
        const k = bd.baukennzahlen(s);
        r = { luecke: Math.round(k.lueckeLaenge), n: k.bauluecken.length, ist: s.bau.punkte.length };
      }, 'bau');
      return r;
    };
    const ergebnis = { treff: fall(5, 4), ohne: fall(4, 4) };

    /* Geräteausfall: der Trupp schweigt seit fünf Stunden */
    store.aendern(() => {
      s.bau = zu.neuerBau();
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng, { sollPunkt: s.punkte[0].id, quelle: 'plan', zeit: vor(300) });
    }, 'bau');
    ergebnis.spaet = Math.round(sl.ueberfaelligSeit(s));
    store.aendern(() => { s.bau.ausfallZeit = vor(280); }, 'bau');
    ergebnis.spaetMitAusfall = Math.round(sl.ueberfaelligSeit(s));
    ergebnis.ausfall = bd.bauzeile(s).ausfall;
    ui.zeichneStreckenListe();
    ergebnis.listeAusfall = document.querySelector('#strecken-liste article.eintrag[data-sid="' + sid + '"] .bau-zeile')?.textContent || '';
    window.fbp.sl.zeichne();
    ergebnis.schildAusfall = [...document.querySelectorAll('#karte .strecken-mass')]
      .some(x => x.textContent.includes('Treffprobe') && /Gerät ausgefallen – Papier/.test(x.textContent));

    /* Eine Meldung mit durchgefallenem Stamm hebt die Übergabe auf */
    store.aendern(() => {
      s.bau = zu.neuerBau();
      bd.istPunktSetzen(s, s.punkte[0].lat, s.punkte[0].lng, { sollPunkt: s.punkte[0].id, quelle: 'plan' });
      s.bau.stand = 'uebergeben';
      const pr = bd.pruefungSichern(s);
      pr.staemme.push(zu.neuePruefzeile({ stamm: 'Pegel' }));
      pr.staemme[0].bestanden = true; pr.staemme[0].zeit = vor(60);
    }, 'bau');
    const kopie = JSON.parse(JSON.stringify(store.projekt));
    const ks = kopie.strecken.find(x => x.id === sid);
    ks.bau.pruefung.staemme[0].bestanden = false; ks.bau.pruefung.staemme[0].zeit = vor(5);
    const meldung = JSON.parse(JSON.stringify(t.alsBaumeldung(kopie, [ks], '2. FmTr', bd.eigeneAbschnitte)));
    store.aendern(p => { bm.einspielen(p, meldung, [sid]); }, 'meldung');
    const nachher = bd.bauzeile(s);
    ergebnis.stand = s.bau.stand;
    ergebnis.zurueck = nachher.zurueck ? nachher.zurueck.staemme.join(',') : null;
    const neuVorher = localStorage.getItem('fbp.neu.v1');
    localStorage.setItem('fbp.neu.v1', JSON.stringify({ [sid]: new Date().toISOString() }));
    ui.zeichneStreckenListe();
    ergebnis.listeZurueck = document.querySelector('#strecken-liste article.eintrag[data-sid="' + sid + '"] .bau-zeile')?.textContent || '';
    ergebnis.summeNeu = [...document.querySelectorAll('#strecken-summe .bz-neu')].map(x => x.textContent.trim());
    ergebnis.summeBau = (document.querySelector('#strecken-summe .summe-bau') || {}).textContent || '';
    ergebnis.summeWarn = [...document.querySelectorAll('#strecken-summe .summe-warn')].map(x => x.textContent);
    /* Neunte Runde: eine abgewiesene Meldung nennt die Liste („nachfragen“), und
       ein Eintrag von gestern trägt sein Datum – „zuletzt 17:16“ ließ offen, an
       welchem Tag. Das Feld liefert baumeldung.js; hier wird es gesetzt, wie es
       dort entsteht. */
    s.bau.letzteMeldungNichtUebernommen = { code: 'ABC1', zeit: new Date().toISOString(), von: '2. FmTr · Haas' };
    s.bau.punkte.forEach(q => { q.zeit = new Date(Date.now() - 30 * 3600e3).toISOString(); });
    s.bau.meldungen = [];
    ui.zeichneStreckenListe();
    ergebnis.listeAbgewiesen = document.querySelector('#strecken-liste article.eintrag[data-sid="' + sid + '"] .bau-zeile')?.textContent || '';
    delete s.bau.letzteMeldungNichtUebernommen;
    localStorage.setItem('fbp.neu.v1', JSON.stringify({}));
    ui.zeichneStreckenListe();
    ergebnis.listeGesehen = document.querySelector('#strecken-liste article.eintrag[data-sid="' + sid + '"] .bau-zeile')?.textContent || '';
    if (neuVorher === null) localStorage.removeItem('fbp.neu.v1'); else localStorage.setItem('fbp.neu.v1', neuVorher);
    store.aendern(p => { p.strecken = p.strecken.filter(x => x.id !== sid); }, 'strecke');
    ui.zeichneStreckenListe();
    return JSON.stringify(ergebnis);`).then(x => JSON.parse(x));
  b.gleich(treff.treff.luecke, 0, 'Ein Planpunkt, den beide Trupps bestätigen, schließt die Lücke (kein Unterschied)');
  b.gleich(treff.treff.ist, 9, 'Beide Bestätigungen des Treffpunkts bleiben stehen, die zweite ersetzt die erste nicht');
  b.gleich(treff.ohne.n, 1, 'Ohne gemeinsamen Punkt bleibt es bei einer Lücke');
  b.pruefe(treff.spaet > 120, `Ohne Ausfall ist der schweigende Trupp überfällig (${treff.spaet} min)`);
  b.gleich(treff.spaetMitAusfall, 0, 'Mit eingetragenem Ausfall ist er es nicht');
  b.pruefe(/Gerät ausgefallen ab \d\d:\d\d – Papier/.test(treff.ausfall || ''),
    `Die Bauzeile nennt den Ausfall (${treff.ausfall})`);
  b.pruefe(/Gerät ausgefallen/.test(treff.listeAusfall) && !/ohne Meldung/.test(treff.listeAusfall),
    'Die Liste nennt den Ausfall statt der Überfälligkeit');
  b.pruefe(treff.schildAusfall, 'Das Schild auf der Karte nennt „Gerät ausgefallen – Papier“');
  b.gleich(treff.stand, 'gebaut', 'Die durchgefallene Prüfung hebt die Übergabe auf');
  b.gleich(treff.zurueck, 'Pegel', 'Die Strecke hält die Rücknahme fest, mit dem Stamm');
  b.pruefe(/Übergabe zurückgenommen \d\d:\d\d \(Pegel\)/.test(treff.listeZurueck),
    `Die Liste nennt die Rücknahme, solange die Meldung neu ist (${treff.listeZurueck.replace(/\s+/g, ' ').trim()})`);
  b.pruefe(!/zurückgenommen/.test(treff.listeGesehen), 'Mit „gesehen“ geht sie aus der Liste');
  b.pruefe(/⚠ Meldung nicht übernommen – nachfragen \(2\. FmTr, Code ABC1, \d\d:\d\d\)/.test(treff.listeAbgewiesen.replace(/\s+/g, ' ')),
    `Die Liste nennt die abgewiesene Meldung (${treff.listeAbgewiesen.replace(/\s+/g, ' ').trim()})`);
  b.pruefe(/zuletzt \d\d\.\d\d\.\s\d\d:\d\d/.test(treff.listeAbgewiesen.replace(/\s+/g, ' ')),
    'Ein Eintrag von gestern trägt in der Liste sein Datum');
  b.pruefe(treff.summeNeu.length === 1 && !/neu/.test(treff.summeBau),
    `„neu“ steht als Marke und nicht unter den Baustandszählern (${treff.summeNeu.join(',')} / ${treff.summeBau})`);
  b.pruefe(treff.summeWarn.some(w => /1 Übergabe zurückgenommen/.test(w)),
    `Das Summenband nennt die zurückgenommene Übergabe (${treff.summeWarn.join(' | ')})`);

  b.abschnitt('Eine durchgefallene Prüfung steht im Lageüberblick');
  b.gleich(luecke.warnung, 'Prüfung nicht bestanden', 'Die Streckenzeile nennt sie zuerst');
  b.pruefe(/Prüfung nicht bestanden \([^)]+\)/.test(luecke.zeile),
    `Die Liste nennt den durchgefallenen Stamm (${luecke.zeile.replace(/\s+/g, ' ').trim()})`);
  b.pruefe(/⚠ Prüfung nicht bestanden/.test(luecke.zeile),
    `In der Liste mit Warnzeichen neben „gebaut“ (${luecke.zeile.replace(/\s+/g, ' ').trim()})`);
  b.pruefe(/⚠ 1 Prüfung nicht bestanden/.test(luecke.summe), 'Das Summenband zählt sie');
  /* Warnungen sind keine Baustände: im Review standen sie im selben Blau und
     Fettdruck wie „4 im Bau“ in einer Zeile, und „2 h“ brach in zwei. */
  b.pruefe(luecke.summeWarn.includes('⚠ 1 Prüfung nicht bestanden') && !/⚠/.test(luecke.summeBau),
    `Im Summenband stehen die Warnungen als eigene Marken, nicht im Zähler (${luecke.summeWarn.join(' | ')})`);
  b.pruefe(luecke.vorn, 'Die Strecke steht vor allen ohne Handlungsbedarf');
  b.pruefe(/Prüfung nicht bestanden/.test(luecke.standmarke),
    'Die Standmarke auf der Karte trägt sie');
  b.pruefe(luecke.neuAufKarte, '„neu“ steht auch an der Standmarke auf der Karte');
  b.pruefe(luecke.fehlPille && /^✖ Prüfung nicht bestanden$/.test(luecke.fehlPille.text) &&
    luecke.fehlPille.klasse.includes('bz-fehl'),
    `Die durchgefallene Prüfung trägt „✖“ und die Klasse bz-fehl (${JSON.stringify(luecke.fehlPille)})`);
  b.pruefe(!luecke.abwPille || (!luecke.abwPille.klasse.includes('bz-fehl') &&
      luecke.abwPille.text.startsWith('⚠') && luecke.abwPille.rand !== luecke.fehlPille.rand &&
      luecke.abwPille.fuell !== luecke.fehlPille.fuell),
    `Die Abweichung daneben bleibt „⚠“, doppelt umrandet und hell – eine andere Form, nicht nur Farbe (${JSON.stringify(luecke.abwPille)})`);

  b.abschnitt('Schilder und Griffe decken einander nicht zu');
  b.pruefe(luecke.schilderGetrennt,
    'Zwei Streckenschilder, die aufeinanderfielen, stehen getrennt');
  b.pruefe(luecke.griffe >= 5, `Die gewählte Strecke trägt ihre Einfügegriffe (${luecke.griffe})`);
  b.gleich(luecke.griffAufMass, 0, 'Kein Einfügegriff liegt auf einer Teillänge');
  const palette = await seite.auswerten(`
    const zu = await import('./js/state.js');
    const lum = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255)
      .map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
      .reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0);
    const f = zu.FARBEN;
    return Math.min(...f.map((x, i) => { const a = lum(x), c = lum(f[(i + 1) % f.length]);
      return (Math.max(a, c) + .05) / (Math.min(a, c) + .05); }));`);
  b.pruefe(palette >= 1.4,
    `Aufeinanderfolgende Streckenfarben trennen sich auch in der Helligkeit (mindestens ${palette.toFixed(2)}:1)`);

  // ------------------------------------------------------------ Lage der Führungsstelle

  /* Das Szenario der fünften Runde: neun Strecken an der Elbe, eine
     übergeben, eine mit durchgefallener Prüfung, eine mit zwei Trupps und
     Lücke, eine mit Abweichung und Meldung an den S 6. Sie stehen in einem
     eigenen Einsatzabschnitt, damit die Lagekarte nur sie zeigt – die übrigen
     Strecken dieses Laufs liegen über halb Deutschland verteilt. */
  const lage = await seite.auswerten(`
    const zu = await import('./js/state.js');
    const bd = await import('./js/baudoku.js');
    const store = window.fbp.store;
    const vor = min => new Date(Date.now() - min * 60000).toISOString();
    let aid = null;
    const sids = [];
    store.aendern(p => {
      const ea = zu.neuerEinsatzabschnitt(p); ea.name = 'Lageprobe Elbe'; p.einsatzabschnitte.push(ea);
      aid = ea.id;
      const strecke = (name, trupp, lat, lng, n = 5, dlat = 0.0025, dlng = 0.003) => {
        const s = zu.neueStrecke(p); s.name = name; s.abschnitt = aid; s.trupp = trupp;
        for (let i = 0; i < n; i++) s.punkte.push(zu.neuerPunkt(lat + i * dlat, lng + i * dlng + (i % 2) * 0.0008));
        p.strecken.push(s); sids.push(s.id); return s;
      };
      const alle = (s, ab, bis = s.punkte.length) => s.punkte.slice(0, bis).forEach((pt, i) =>
        bd.istPunktSetzen(s, pt.lat + 0.00003, pt.lng, { sollPunkt: pt.id, quelle: 'plan', zeit: vor(ab - i * 10) }));
      const a = strecke('Deichwache – Sandsackplatz', '1. FmTr', 52.030, 11.700);
      alle(a, 300); a.bau.stand = 'uebergeben';
      bd.pruefzeileAnlegen(a); a.bau.pruefung.staemme[0].bestanden = true;
      const b2 = strecke('Deichwache – Pegel Nord', '2. FmTr', 52.036, 11.716);
      alle(b2, 280); b2.bau.stand = 'gebaut';
      bd.pruefzeileAnlegen(b2); b2.bau.pruefung.staemme[0].bestanden = false;
      const c = strecke('Deichwache – EA-Leitung 1', '1. FmTr, 3. FmTr', 52.012, 11.690, 7, 0.0022, 0.0035);
      alle(c, 90, 2);
      const d = strecke('Pumpwerk – Trafostation', '4. FmTr', 51.995, 11.740);
      alle(d, 200, 2);
      const e = strecke('Pumpwerk – EA 2 Leitung', '5. FmTr', 51.990, 11.760);
      alle(e, 50, 2);
      e.punkte.slice(2, 4).forEach(pt => bd.istPunktSetzen(e, pt.lat + 0.0006, pt.lng + 0.0004,
        { sollPunkt: pt.id, quelle: 'standort', genauigkeit: 8 }));
      e.bau.abweichung = 'Straße an der Schleuse gesperrt, Trasse über Feldweg nach Osten verlegt';
      strecke('EA 2 Leitung – Notstrom', '6. FmTr', 51.985, 11.775, 4);
      const g = strecke('FüSt – EA 1', '7. FmTr', 52.005, 11.720, 6);
      alle(g, 120); g.bau.stand = 'gebaut';
      strecke('FüSt – EA 2', '', 52.000, 11.735, 4);
      strecke('Reserveleitung Fähre', '', 52.020, 11.760, 3);
    }, 'strecke');
    return { aid, sids };`);

  b.abschnitt('„gesehen“ und „erledigt“ wirken ohne Neuladen');
  /* Beides steht im Gerät und nicht in der Planung, und die Liste verglich
     ihre Karten nur mit der Strecke: der Tipp war gespeichert, zu sehen war er
     erst nach dem Neuladen. */
  const quittung = await seite.auswerten(`
    const ui = await import('./js/ui.js');
    const sid = ${JSON.stringify(lage.sids[4])};
    const neuVorher = localStorage.getItem('fbp.neu.v1');
    localStorage.setItem('fbp.neu.v1', JSON.stringify({ [sid]: new Date().toISOString() }));
    ui.zeichneStreckenListe();
    window.fbp.sl.zeichne();
    const karte = () => document.querySelector('#strecken-liste article.eintrag[data-sid="' + sid + '"]');
    const schild = () => [...document.querySelectorAll('#karte .strecken-mass')]
      .find(x => x.textContent.includes('Pumpwerk – EA 2 Leitung'));
    const r = { neuVorher: !!karte()?.querySelector('.bz-neu') };
    [...karte().querySelectorAll('.bz-gesehen')].find(x => /gesehen/.test(x.textContent)).click();
    await new Promise(z => setTimeout(z, 50));
    r.neuNachher = !!karte()?.querySelector('.bz-neu');
    r.s6Vorher = !!schild()?.querySelector('.bz-s6');
    karte().querySelector('.bz-meldung .bz-gesehen').click();
    await new Promise(z => setTimeout(z, 50));
    r.erledigt = !!karte()?.querySelector('.bz-meldung.erledigt');
    r.knopf = karte()?.querySelector('.bz-meldung .bz-gesehen')?.textContent || '';
    r.s6Nachher = !!schild()?.querySelector('.bz-s6');
    karte().querySelector('.bz-meldung .bz-gesehen').click();
    await new Promise(z => setTimeout(z, 50));
    r.wiederOffen = !karte()?.querySelector('.bz-meldung.erledigt');
    if (neuVorher === null) localStorage.removeItem('fbp.neu.v1');
    else localStorage.setItem('fbp.neu.v1', neuVorher);
    return r;`);
  b.pruefe(quittung.neuVorher && !quittung.neuNachher, '„✓ gesehen“ nimmt „neu“ sofort aus der Zeile');
  b.pruefe(quittung.erledigt && /wieder offen/.test(quittung.knopf),
    `„✓ erledigt“ hakt die Meldung an den S 6 sofort ab (Knopf jetzt „${quittung.knopf}“)`);
  b.pruefe(quittung.wiederOffen, 'Und „wieder offen“ nimmt das zurück');
  b.pruefe(quittung.s6Vorher && !quittung.s6Nachher,
    'Die Arbeitskarte trägt „✉ S 6“, bis die Meldung erledigt ist');

  b.abschnitt('Die Liste stuft nach Schwere, und „Alle gesehen“ quittiert den Abschnitt');
  /* Im Review standen alle mit „Bedarf“ alphabetisch in einem Topf, die
     durchgefallene Prüfung hinter einer nur neuen Meldung. Und jede neue
     Meldung war einzeln abzuhaken. */
  const stufung = await seite.auswerten(`
    const ui = await import('./js/ui.js');
    const neuVorher = localStorage.getItem('fbp.neu.v1');
    const sid = n => window.fbp.store.projekt.strecken.find(s => s.name === n).id;
    const jetzt = new Date().toISOString();
    localStorage.setItem('fbp.neu.v1', JSON.stringify({
      [sid('Deichwache – Sandsackplatz')]: jetzt, [sid('FüSt – EA 1')]: jetzt }));
    ui.zeichneStreckenListe();
    const gruppe = () => [...document.querySelectorAll('#strecken-liste .ea-gruppe')]
      .find(g => g.querySelector('.ea-name').textContent.includes('Lageprobe'));
    const namen = [...gruppe().querySelectorAll('article.eintrag .eintrag-name')].map(x => x.textContent);
    const knopf = gruppe().querySelector('.bz-alle-gesehen button');
    const r = { namen, knopf: knopf ? knopf.textContent.trim() : '' };
    if (knopf) knopf.click();
    await new Promise(z => setTimeout(z, 80));
    r.neuDanach = gruppe().querySelectorAll('article.eintrag .bz-neu').length;
    r.knopfDanach = !!gruppe().querySelector('.bz-alle-gesehen');
    r.gespeichert = Object.keys(JSON.parse(localStorage.getItem('fbp.neu.v1') || '{}')).length;
    if (neuVorher === null) localStorage.removeItem('fbp.neu.v1');
    else localStorage.setItem('fbp.neu.v1', neuVorher);
    ui.zeichneStreckenListe();
    return r;`);
  const ix = n => stufung.namen.indexOf(n);
  b.pruefe(ix('Deichwache – Pegel Nord') === 0 &&
    ix('Deichwache – Pegel Nord') < ix('Pumpwerk – Trafostation') &&
    ix('Pumpwerk – Trafostation') < ix('Pumpwerk – EA 2 Leitung') &&
    ix('Pumpwerk – EA 2 Leitung') < Math.min(ix('Deichwache – Sandsackplatz'), ix('FüSt – EA 1')),
    `Prüfung nicht bestanden, dann überfällig, dann Abweichung, dann nur neu (${stufung.namen.join(' > ')})`);
  b.pruefe(/Alle gesehen \(2\)/.test(stufung.knopf), `Zwei neue Meldungen: „${stufung.knopf}“ über dem Abschnitt`);
  b.gleich(stufung.neuDanach, 0, '„Alle gesehen“ nimmt „neu“ sofort aus allen Karten');
  b.pruefe(!stufung.knopfDanach && stufung.gespeichert === 0,
    'Und der Knopf geht mit, gemerkt im Gerät');

  b.abschnitt('Die Standmarke sagt in Worten, was los ist');
  const marken = await seite.auswerten(`
    window.fbp.sl.zeichne();
    const schild = name => [...document.querySelectorAll('#karte .strecken-mass')]
      .find(x => x.textContent.includes(name));
    const s = schild('Pumpwerk – EA 2 Leitung');
    const m = s && s.querySelector('.bz-warn');
    const pane = n => Number(getComputedStyle(window.fbp.karte.getPane(n)).zIndex);
    return {
      warn: [...(s ? s.querySelectorAll('.bz-warn') : [])].map(x => x.textContent.trim()),
      groesse: m ? parseFloat(getComputedStyle(m).fontSize) : 0,
      ebene: s ? s.closest('.leaflet-pane').classList.contains('leaflet-fbp-schilder-pane') : false,
      ueberGriffen: pane('fbp-schilder') > Math.max(pane('fbp-griffe'), 631)
    };`);
  b.pruefe(marken.warn.includes('⚠ 2 Abw.'),
    `Abweichungen stehen als Kurzwort an der Marke, nicht als nacktes ⚠ (${marken.warn.join(', ')})`);
  b.pruefe(marken.groesse >= 11, `Die Marke ist mindestens 11 px groß (${marken.groesse} px)`);
  b.pruefe(marken.ebene && marken.ueberGriffen,
    'Streckenschilder liegen über den Punktmarken, auch wenn die Griffe nach vorn rücken');

  b.abschnitt('Kein Streckenschild liegt unter einem Aufsatz der Arbeitskarte');
  /* Die Platzsuche kannte nur Trassen, Marken und andere Schilder: im Review
     stand „im Bau“ halb unter der MGRS-Leiste und „⚠ 1 Abw.“ unter dem Kasten
     der Kartenoptionen. Zoom, Maßstab, Kartenoptionen, Werkzeuge und
     Statusleiste sind jetzt Sperrflächen. Geprüft in einem niedrigen Fenster,
     wo die Aufsätze am meisten von der Karte nehmen. */
  await seite.breit(1000, 520);
  await seite.auswerten(`
    const g = L.featureGroup(window.fbp.store.projekt.strecken
      .filter(s => ${JSON.stringify(lage.sids)}.includes(s.id)).map(s => L.polyline(s.punkte.map(p => [p.lat, p.lng]))));
    window.fbp.karte.invalidateSize();
    window.fbp.karte.fitBounds(g.getBounds(), { animate: false }); return true;`);
  await new Promise(r => setTimeout(r, 1200));
  const unterAufsatz = await seite.auswerten(`
    const sperr = [...document.querySelectorAll('.kartenoptionen, .statusleiste, .werkzeuge, ' +
      '.leaflet-control-zoom, .leaflet-control-scale')]
      .map(e => [e.className.split(' ')[0], e.getBoundingClientRect()]).filter(([, r]) => r.width > 2);
    const treffer = [];
    for (const e of document.querySelectorAll('#karte .strecken-mass')) {
      const r = e.getBoundingClientRect();
      for (const [k, q] of sperr) {
        const w = Math.min(r.right, q.right) - Math.max(r.left, q.left);
        const h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
        if (w > 2 && h > 2) treffer.push(e.querySelector('b').textContent + ' unter ' + k);
      }
    }
    return { n: document.querySelectorAll('#karte .strecken-mass').length, treffer };`);
  b.pruefe(unterAufsatz.n >= 5, `Die Schilder stehen auf der Karte (${unterAufsatz.n})`);
  b.gleich(unterAufsatz.treffer.length, 0,
    `Kein Schild liegt unter Zoom, Optionen, Werkzeugen oder Statusleiste (${unterAufsatz.treffer.join('; ') || 'keins'})`);
  /* Neunte Runde: auf dem Tablet hochkant (Karte 448 px) standen die Schilder in
     Desktopgröße über den Punkten. Im Baumodus werden sie dort verkürzt – nur
     verkürzt, nicht verschoben (Festlegung der achten Runde); in der Planung
     bleibt die Länge im Schild. */
  await seite.breit(820, 1180);
  await seite.auswerten(`window.fbp.sl.zeichne(); return true;`);
  await new Promise(r => setTimeout(r, 800));
  const planSchmal = await seite.auswerten(`return document.querySelectorAll('#karte .strecken-mass.kompakt').length;`);
  const modusWar2 = await seite.auswerten(`return document.body.classList.contains('baumodus');`);
  if (!modusWar2) await seite.auswerten(`document.getElementById('btn-modus').click(); return true;`);
  await new Promise(r => setTimeout(r, 1200));
  const bauSchmal = await seite.auswerten(`return JSON.stringify({ w: document.getElementById('karte').offsetWidth,
    alle: document.querySelectorAll('#karte .strecken-mass').length,
    kompakt: document.querySelectorAll('#karte .strecken-mass.kompakt').length });`).then(JSON.parse);
  if (!modusWar2) await seite.auswerten(`document.getElementById('btn-modus').click(); return true;`);
  b.gleich(planSchmal, 0, 'In der Planung bleibt das Schild auch auf schmaler Karte voll (Länge steht darin)');
  b.pruefe(bauSchmal.w < 600 && bauSchmal.alle >= 5 && bauSchmal.kompakt === bauSchmal.alle,
    `Im Baumodus ist das Schild auf schmaler Karte verkürzt (${bauSchmal.kompakt} von ${bauSchmal.alle}, Karte ${bauSchmal.w} px)`);
  await seite.breit(1440, 900);

  /* Die Leitstriche der abgerückten Schilder, gegen fremde Schilder gemessen.
     Im Review liefen sie bei 36 Strecken quer über fremde Schilderschrift, und
     die Prüfung meldete 0, weil sie nur Schild gegen Schild maß. Der Strich
     beginnt am Kopf der Hülle (`.strecken-fahne`), geht um `--laenge` in
     Richtung `--winkel` und ist wie die Karte verkleinert eingesetzt. */
  const STIELE_MESSEN = `
    const lc = document.querySelector('#druck .leaflet-container');
    const R = lc.getBoundingClientRect(), mass = R.width / (lc.offsetWidth || R.width);
    const ks = [...document.querySelectorAll('#druck .strecken-mass')].map(e => ({
      e, r: e.getBoundingClientRect(), t: (e.querySelector('b') || {}).textContent || '' }));
    const draussen = ks.filter(k => k.r.left < R.left - 1 || k.r.top < R.top - 1 ||
      k.r.right > R.right + 1 || k.r.bottom > R.bottom + 1).map(k => k.t);
    const trifft = (p, q, r) => {
      let t0 = 0, t1 = 1; const dx = q.x - p.x, dy = q.y - p.y;
      for (const [pp, qq] of [[-dx, p.x - r.left], [dx, r.right - p.x], [-dy, p.y - r.top], [dy, r.bottom - p.y]]) {
        if (pp === 0) { if (qq < 0) return false; continue; }
        const t = qq / pp;
        if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
        else { if (t < t0) return false; if (t < t1) t1 = t; }
      }
      return true;
    };
    const quert = [];
    for (const k of ks) {
      const f = k.e.closest('.strecken-fahne');
      if (!f || !f.classList.contains('abgesetzt')) continue;
      const o = f.getBoundingClientRect(), cs = getComputedStyle(f);
      const l = parseFloat(cs.getPropertyValue('--laenge')) * mass;
      const w = parseFloat(cs.getPropertyValue('--winkel')) * Math.PI / 180;
      const p = { x: o.left, y: o.top }, q = { x: o.left + Math.cos(w) * l, y: o.top + Math.sin(w) * l };
      const fremd = ks.filter(x => x !== k && trifft(p, q, { left: x.r.left + 1, right: x.r.right - 1,
        top: x.r.top + 1, bottom: x.r.bottom - 1 }));
      if (fremd.length) quert.push(k.t + ' → ' + fremd.map(x => x.t).join('+'));
    }
    return { draussen, quert };`;
  b.abschnitt('Die Schilder der Lagekarte decken einander in keinem Format');
  /* Im Review lag „⚠ Prüfung nicht bestanden“ in allen vier Formaten unter
     dem Schild der Nachbarstrecke, und ein Schild stand über der Oberkante des
     Rahmens. Gemessen wird am Kasten selbst, nicht am Leitstrich. */
  await seite.auswerten(`const m = await import('./js/bauauftrag.js');
    m.oeffneLagekarte(${JSON.stringify(lage.aid)}); return true;`);
  await seite.warteAuf('!!document.querySelector("#druck .leaflet-container")', 20000);
  const lageText = (await seite.text('#druck') || '').replace(/\s+/g, ' ');
  b.pruefe(/Baustand.*Prüfung nicht bestanden/.test(lageText),
    'Die Kennzahl „Baustand“ nennt die durchgefallene Prüfung');
  b.pruefe(/Abw\. ?Punkte abweichend vom Plan gebaut/.test(lageText) && /S 6 \(1\) ?Meldung des Trupps/.test(lageText),
    'Die Zeichenerklärung erklärt „Abw.“ und „✉ S 6“');
  for (const [format, ausrichtung] of [['A4', 'Quer'], ['A4', 'Hoch'], ['A3', 'Quer'], ['A3', 'Hoch']]) {
    await seite.auswerten(`
      const sel = [...document.querySelectorAll('.druck-steuerung select, #druck select, select')];
      const f = sel.find(s => [...s.options].some(o => o.textContent === 'A4') &&
        [...s.options].some(o => o.textContent === 'A3'));
      const a = sel.find(s => [...s.options].some(o => o.textContent === 'Quer') &&
        [...s.options].some(o => o.textContent === 'Hoch'));
      f.value = [...f.options].find(o => o.textContent === ${JSON.stringify(format)}).value;
      f.dispatchEvent(new Event('change', { bubbles: true }));
      a.value = [...a.options].find(o => o.textContent === ${JSON.stringify(ausrichtung)}).value;
      a.dispatchEvent(new Event('change', { bubbles: true }));
      return true;`);
    await seite.warteAuf('!!document.querySelector("#druck .leaflet-container .strecken-mass")', 20000);
    await new Promise(r => setTimeout(r, 2500));
    const befund = await seite.auswerten(`
      const rahmen = document.querySelector('#druck .leaflet-container').getBoundingClientRect();
      const r = [...document.querySelectorAll('#druck .strecken-mass')].map(x => ({
        n: x.querySelector('b')?.textContent || '', b: x.getBoundingClientRect(),
        warn: !!x.querySelector('.bz-warn') }));
      const paare = [];
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
        const a = r[i].b, c = r[j].b;
        const w = Math.min(a.right, c.right) - Math.max(a.left, c.left);
        const h = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
        if (w > 1 && h > 1) paare.push(r[i].n + ' × ' + r[j].n);
      }
      const draussen = r.filter(x => x.b.top < rahmen.top - 1 || x.b.left < rahmen.left - 1 ||
        x.b.bottom > rahmen.bottom + 1 || x.b.right > rahmen.right + 1).map(x => x.n);
      /* Wie viel vom Rahmen die Trassen nutzen: die größere der beiden Seiten.
         Auf A4 quer standen sie im Review bei 1 : 89.000 in einem Drittel der
         Breite, wo der Rahmen mehr hergab. */
      const linien = [...document.querySelectorAll('#druck path.fbp-linie')]
        .map(p => p.getBoundingClientRect()).filter(q => q.width || q.height);
      const nutz = linien.length ? Math.max(
        (Math.max(...linien.map(q => q.right)) - Math.min(...linien.map(q => q.left))) / rahmen.width,
        (Math.max(...linien.map(q => q.bottom)) - Math.min(...linien.map(q => q.top))) / rahmen.height) : 0;
      /* Was über der Karte liegt, deckt kein Schild zu: Gitterangabe, Nordpfeil,
         Maßstab und Namensnennung (die Platzsuche kannte sie auf dem Blatt
         nicht), und keine Nummernmarke einer Linie liegt über Schildtext. Und
         kein Schild liegt auf einer Trasse – gemessen an Punkten, die auf dem
         Pfad der Linie im Abstand von 3 px abgetastet werden. */
      const schnitt = (a, c) => Math.min(a.right, c.right) - Math.max(a.left, c.left) > 0.5 &&
        Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 0.5;
      const sperr = [...document.querySelectorAll('#druck .gitter-info, #druck .karten-nord, ' +
        '#druck .karten-massstab, #druck .karten-quelle')]
        .map(e => [e.className.split(' ')[0], e.getBoundingClientRect()]);
      const unterSperre = [];
      for (const x of r) for (const [k, q] of sperr) if (schnitt(x.b, q)) unterSperre.push(x.n + ' unter ' + k);
      const nummern = [...document.querySelectorAll('#druck .linien-nr')].map(e => e.getBoundingClientRect());
      const nummerUeber = r.filter(x => nummern.some(q => schnitt(x.b, q))).map(x => x.n);
      const pfade = [...document.querySelectorAll('#druck path.fbp-linie')];
      const ueberTrasse = [];
      for (const x of r) {
        const treffer = pfade.some(p => {
          const ctm = p.getScreenCTM(), laenge = p.getTotalLength();
          for (let t = 0; t <= laenge; t += 3) {
            const q = p.getPointAtLength(t), pt = new DOMPoint(q.x, q.y).matrixTransform(ctm);
            if (pt.x > x.b.left + 1 && pt.x < x.b.right - 1 && pt.y > x.b.top + 1 && pt.y < x.b.bottom - 1) return true;
          }
          return false;
        });
        if (treffer) ueberTrasse.push(x.n);
      }
      const bauUeber = [...document.querySelectorAll('#druck .schild-bau')]
        .filter(e => e.scrollWidth > e.clientWidth + 1).length;
      const stiele = (() => { ${STIELE_MESSEN} })();
      return JSON.stringify({ schilder: r.length, paare, draussen, unterSperre, nummerUeber,
        ueberTrasse, bauUeber, stielQuert: stiele.quert,
        warn: r.filter(x => x.warn).length, nutz: +nutz.toFixed(2),
        zweiteZeile: document.querySelectorAll('#druck .strecken-mass .schild-bau').length,
        gitter: (document.querySelector('#druck .gitter-info') || {}).textContent || '' });`);
    const ergebnis = JSON.parse(befund);
    b.pruefe(ergebnis.schilder >= 9, `${format} ${ausrichtung}: alle Schilder stehen da (${ergebnis.schilder})`);
    b.gleich(ergebnis.paare.length, 0,
      `${format} ${ausrichtung}: kein Schild deckt ein anderes (${ergebnis.paare.join('; ') || 'keins'})`);
    b.gleich(ergebnis.draussen.length, 0,
      `${format} ${ausrichtung}: jedes Schild steht im Rahmen (${ergebnis.draussen.join('; ') || 'alle'})`);
    b.gleich(ergebnis.stielQuert.length, 0,
      `${format} ${ausrichtung}: kein Leitstrich quert ein fremdes Schild (${ergebnis.stielQuert.join('; ') || 'keiner'})`);
    b.gleich(ergebnis.unterSperre.length, 0,
      `${format} ${ausrichtung}: kein Schild liegt unter Gitterangabe, Nordpfeil oder Maßstab (${ergebnis.unterSperre.join('; ') || 'keins'})`);
    b.gleich(ergebnis.ueberTrasse.length, 0,
      `${format} ${ausrichtung}: kein Schild liegt auf einer Trasse (${ergebnis.ueberTrasse.join('; ') || 'keins'})`);
    b.gleich(ergebnis.nummerUeber.length, 0,
      `${format} ${ausrichtung}: keine Nummernmarke liegt über einem Schild (${ergebnis.nummerUeber.join('; ') || 'keine'})`);
    b.gleich(ergebnis.bauUeber, 0,
      `${format} ${ausrichtung}: Trupp und Uhrzeit bleiben im Schild (${ergebnis.bauUeber} laufen über)`);
    b.pruefe(ergebnis.nutz >= 0.6,
      `${format} ${ausrichtung}: die Trassen nutzen mindestens 60 % einer Rahmenseite (${Math.round(ergebnis.nutz * 100)} %)`);
    b.pruefe(ergebnis.zweiteZeile >= 3,
      `${format} ${ausrichtung}: das Schild trägt Trupp und Zeit des letzten Eintrags (${ergebnis.zweiteZeile})`);
    b.pruefe(/1-km-Gitter/.test(ergebnis.gitter),
      `${format} ${ausrichtung}: das Gitter ist so fein, dass es abzulesen ist (${ergebnis.gitter})`);
  }
  /* Auf Papier gibt es keinen Zähler, der „ohne Meldung“ nachführt: die
     Überfälligkeit steht als Wort im Schild, und die Meldung an den S 6 als
     Fußnote unter der Karte, mit derselben Nummer wie im Schild. */
  const lagePapier = await seite.auswerten(`
    const t = s => (s || '').replace(/\\s+/g, ' ');
    return { seit: [...document.querySelectorAll('#druck .strecken-mass .bz-warn')].map(x => t(x.textContent)),
      s6Schild: [...document.querySelectorAll('#druck .strecken-mass .bz-s6')].map(x => t(x.textContent)),
      fussnote: t((document.querySelector('#druck .bl-s6') || {}).textContent) };`);
  b.pruefe(lagePapier.seit.some(x => /⚠ seit \d+ h ohne Meldung/.test(x)),
    `Die Überfälligkeit steht als Wort im Schild (${lagePapier.seit.join(' | ')})`);
  b.pruefe(lagePapier.s6Schild.some(x => /S 6 \(1\)/.test(x)) &&
    /Meldungen an den S 6.*S 6 \(1\)/.test(lagePapier.fussnote),
    `Das Schild trägt die Nummer, die Fußnote den Wortlaut (${lagePapier.s6Schild.join(' | ')} / ${lagePapier.fussnote.slice(0, 80)})`);
  /* Schwarz-Weiß: alle Trassen sind schwarz, also unterscheidet das Strichmuster –
     und die Nummer im Schild und an der Linie hält auseinander, was nach sechs
     Mustern von vorn beginnt. */
  await seite.auswerten(`
    const c = [...document.querySelectorAll('.druck-steuerung select, #druck select, select')]
      .find(s => [...s.options].some(o => /Schwarz/.test(o.textContent)));
    c.value = [...c.options].find(o => /Schwarz/.test(o.textContent)).value;
    c.dispatchEvent(new Event('change', { bubbles: true })); return true;`);
  await seite.warteAuf('!!document.querySelector("#druck .leaflet-container .schild-nr")', 20000);
  await new Promise(r => setTimeout(r, 2000));
  const lageSw = await seite.auswerten(`
    return { muster: new Set([...document.querySelectorAll('#druck path.fbp-linie')]
        .map(p => (p.getAttribute('stroke-dasharray') || 'voll').replace(/,/g, ' '))).size,
      schild: document.querySelectorAll('#druck .strecken-mass .schild-nr').length,
      linie: document.querySelectorAll('#druck .linien-nr').length,
      legende: document.querySelectorAll('#druck .bl-legende .lg-muster').length,
      /* Die Nummernmarken der Linien liegen auf keinem Schild, und die beiden
         Strichmuster mit Punkt (Strecke 5 und 6) sind keine langen Striche mit
         Lücke: ein Strich der Länge 0,1 mit stumpfer Kappe war unsichtbar. */
      nummerUeber: [...document.querySelectorAll('#druck .strecken-mass')].filter(x => {
        const r = x.getBoundingClientRect();
        return [...document.querySelectorAll('#druck .linien-nr')].some(e => {
          const q = e.getBoundingClientRect();
          return Math.min(r.right, q.right) - Math.max(r.left, q.left) > 0.5 &&
            Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 0.5;
        });
      }).length,
      kurzeStriche: [...document.querySelectorAll('#druck path.fbp-linie')]
        .map(p => (p.getAttribute('stroke-dasharray') || '').replace(/,/g, ' ').split(/\s+/).map(Number))
        .filter(m => m.length >= 4).every(m => Math.min(...m.filter((_, i) => i % 2 === 0)) >= 2) };`);
  b.pruefe(lageSw.muster >= 4, `Schwarz-Weiß: die Trassen tragen verschiedene Strichmuster (${lageSw.muster})`);
  b.pruefe(lageSw.schild >= 9 && lageSw.linie >= 9,
    `Schwarz-Weiß: Nummer im Schild (${lageSw.schild}) und mehrfach an der Linie (${lageSw.linie})`);
  b.pruefe(lageSw.legende >= 9, `Schwarz-Weiß: die Zeichenerklärung zeigt jedes Muster (${lageSw.legende})`);
  b.gleich(lageSw.nummerUeber, 0, 'Schwarz-Weiß: keine Nummernmarke liegt über einem Schild');
  b.pruefe(lageSw.kurzeStriche, 'Schwarz-Weiß: jeder Strich der Muster mit Punkt ist sichtbar lang');
  const swMuster12 = await seite.auswerten(`
    const m = await import('./js/strecken.js');
    return { n: new Set(m.SW_MUSTER.map(x => x.strich || 'voll')).size,
      zwoelftes: m.swMuster(12).strich, dreizehntes: m.swMuster(13).strich === m.swMuster(1).strich,
      lang: m.SW_MUSTER.every(x => !x.strich || x.strich.split(' ').filter((_, i) => i % 2 === 0)
        .every(v => v === '0.1' || Number(v) >= 6)) };`);
  b.gleich(swMuster12.n, 12, 'Schwarz-Weiß: zwölf Strecken tragen zwölf verschiedene Strichmuster');
  b.pruefe(swMuster12.dreizehntes && swMuster12.lang, 'Schwarz-Weiß: erst die dreizehnte beginnt von vorn, jeder Strich ist sichtbar lang');
  await seite.auswerten(`
    const c = [...document.querySelectorAll('.druck-steuerung select, #druck select, select')]
      .find(s => [...s.options].some(o => /Schwarz/.test(o.textContent)));
    c.value = [...c.options].find(o => !/Schwarz/.test(o.textContent)).value;
    c.dispatchEvent(new Event('change', { bubbles: true })); return true;`);
  b.abschnitt('Die Lagekarte nennt Rücknahme, Lücke und Papier ohne Meldung');
  /* Achte Runde: die Liste nannte „⚠ 1 Übergabe zurückgenommen 20:00 (Stamm 1)“
     und „Lücke 691 m“, die Wand der Führungsstelle nur „gebaut“ und „im Bau“ –
     und „0 von 9 übergeben“, als stünde bloß noch nichts. Ein Trupp, dessen
     Gerät ausfällt, wurde nie überfällig: nach vier Stunden Schweigen stand dort
     unverändert „Gerät ausgefallen – Papier“. */
  await seite.auswerten(`
    const bd = await import('./js/baudoku.js');
    const sids = ${JSON.stringify(lage.sids)};
    const vor = min => new Date(Date.now() - min * 60000).toISOString();
    window.fbp.store.aendern(p => {
      const s = id => p.strecken.find(x => x.id === id);
      const pegel = s(sids[1]);
      pegel.bau.uebergabeZurueckZeit = vor(60); pegel.bau.uebergabeZurueckStaemme = 'Stamm 1';
      const c = s(sids[2]);
      const alfa = bd.bauabschnittAnlegen(c); alfa.name = 'Alfa'; alfa.trupp = '1. FmTr';
      const bravo = bd.bauabschnittAnlegen(c); bravo.name = 'Bravo'; bravo.trupp = '3. FmTr';
      c.bau.punkte.forEach(q => { q.abschnitt = alfa.id; });
      c.punkte.slice(5, 7).forEach(pt => bd.istPunktSetzen(c, pt.lat, pt.lng,
        { sollPunkt: pt.id, quelle: 'plan', abschnitt: bravo.id, zeit: vor(20) }));
      s(sids[3]).bau.ausfallZeit = vor(215);
    }, 'bau');
    return true;`);
  await seite.auswerten(`
    localStorage.setItem('fbp.lagekarte.v1', JSON.stringify({ format: 'a4', ausrichtung: 'quer', farbe: 'farbe' }));
    const m = await import('./js/bauauftrag.js');
    m.schliesseBauauftrag(); m.oeffneLagekarte(${JSON.stringify(lage.aid)}); return true;`);
  await seite.warteAuf('!!document.querySelector("#druck .leaflet-container .strecken-mass")', 20000);
  await new Promise(r => setTimeout(r, 2500));
  const lageNeu = await seite.auswerten(`
    const t = e => ((e && e.textContent) || '').replace(/\\s+/g, ' ');
    const schilder = [...document.querySelectorAll('#druck .strecken-mass')];
    const von = name => t(schilder.find(x => t(x).includes(name)));
    const r = schilder.map(x => x.getBoundingClientRect());
    let paare = 0;
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
      if (Math.min(r[i].right, r[j].right) - Math.max(r[i].left, r[j].left) > 1 &&
          Math.min(r[i].bottom, r[j].bottom) - Math.max(r[i].top, r[j].top) > 1) paare++;
    }
    return { pegel: von('Pegel Nord'), luecke: von('EA-Leitung 1'), papier: von('Trafostation'),
      fuss: [...document.querySelectorAll('#druck .bl-s6')].map(t).join(' | '),
      kachel: t([...document.querySelectorAll('#druck .kz')].find(x => /Baustand/.test(x.textContent))),
      legende: [...document.querySelectorAll('#druck .bl-legende')].map(t).join(' | '),
      luckenLinien: document.querySelectorAll('#druck .fbp-ist-luecke').length,
      format: (document.querySelector('.druck-steuerung select') || {}).value, paare,
      summe: t(document.getElementById('strecken-summe')) };`);
  b.pruefe(/↩ zurückgen\. \d\d:\d\d/.test(lageNeu.pegel),
    `Das Schild nennt die zurückgenommene Übergabe mit Uhrzeit (${lageNeu.pegel})`);
  b.pruefe(/Übergabe zurückgenommen \d\d:\d\d \(Stamm 1\)/.test(lageNeu.fuss),
    `Die Fußnote nennt Uhrzeit und Stamm (${lageNeu.fuss.slice(0, 120)})`);
  b.pruefe(/Baustand.*↩ 1 Übergabe zurückgenommen/.test(lageNeu.kachel),
    `Die Kennzahl „Baustand“ zählt sie mit (${lageNeu.kachel})`);
  b.pruefe(/Lücke [\d,.]+ k?m/.test(lageNeu.luecke) && lageNeu.luckenLinien >= 1,
    `Die Lücke steht im Schild und gestrichelt auf der Karte (${lageNeu.luecke.slice(-30)}, ${lageNeu.luckenLinien} Linie)`);
  b.pruefe(/Papier nachfragen \(seit [34] h\)/.test(lageNeu.papier) && /1 Papier nachfragen/.test(lageNeu.kachel),
    `Ein Trupp auf Papier wird nach Stunden zur Nachfrage (${lageNeu.papier.slice(-60)})`);
  b.pruefe(/Papier nachfragen \(z\. B\. seit/.test(lageNeu.legende) && /zurückgen\. hh:mm/.test(lageNeu.legende) &&
      /Lücke …/.test(lageNeu.legende),
    'Die Zeichenerklärung erklärt alle drei Marken');
  b.gleich(lageNeu.paare, 0, 'Mit den neuen Marken deckt kein Schild ein anderes');
  b.pruefe(/Papier nachfragen seit 3 h/.test(lageNeu.summe),
    `Das Summenband der Liste zählt die Nachfrage (${lageNeu.summe.slice(-90)})`);
  /* Ohne eigene Wahl richtet sich das Format nach der Lage: neun Strecken auf
     rund neun Kilometern sind A3, kein A1 – nach einer Wahl bleibt es dabei. */
  await seite.auswerten(`
    localStorage.removeItem('fbp.lagekarte.v1');
    const m = await import('./js/bauauftrag.js');
    m.schliesseBauauftrag(); m.oeffneLagekarte(${JSON.stringify(lage.aid)}); return true;`);
  await seite.warteAuf('!!document.querySelector("#druck .leaflet-container")', 20000);
  const vorschlag = await seite.auswerten(`
    return (document.querySelector('.druck-steuerung select') || {}).value;`);
  b.gleich(vorschlag, 'a3', 'Ohne eigene Wahl schlägt die Lagekarte nach der Lage A3 vor und nicht A1');
  await seite.auswerten(`localStorage.setItem('fbp.lagekarte.v1', JSON.stringify({ format: 'a1' }));
    const m = await import('./js/bauauftrag.js');
    m.schliesseBauauftrag(); m.oeffneLagekarte(${JSON.stringify(lage.aid)}); return true;`);
  await seite.warteAuf('!!document.querySelector("#druck .leaflet-container")', 20000);
  b.gleich(await seite.auswerten(`return (document.querySelector('.druck-steuerung select') || {}).value;`),
    'a1', 'Ein gewähltes Format bleibt, wie es gewählt wurde');
  await seite.auswerten(`localStorage.setItem('fbp.lagekarte.v1', JSON.stringify({ format: 'a4', ausrichtung: 'quer', farbe: 'farbe' }));
    return true;`);

  b.abschnitt('Eine dichte Lagekarte verkürzt Schilder, statt sie zu stapeln');
  /* Im Review standen auf A4 quer bei 36 Strecken Schilder übereinander, und
     die Messung meldete trotzdem 0 Überdeckungen: sie fragte die
     `.leaflet-marker-icon` ab, die als Hülle ohne Ausdehnung dastehen – das
     Schild hängt als Überlauf daran. Gemessen wird hier am Kasten selbst. Der
     Hinweis „Kartengrund fehlt“ (hier fehlen die Kacheln) liegt über der Karte
     und gilt als Sperrfläche; das verkürzte Schild nennt die Zeichenerklärung. */
  const dicht = await seite.auswerten(`
    const zu = await import('./js/state.js'); const bd = await import('./js/baudoku.js');
    let aid = null;
    window.fbp.store.aendern(p => {
      const ea = zu.neuerEinsatzabschnitt(p); ea.name = 'Dichteprobe'; p.einsatzabschnitte.push(ea); aid = ea.id;
      for (let i = 0; i < 30; i++) {
        const s = zu.neueStrecke(p); s.name = 'Dicht ' + (i + 1); s.abschnitt = aid;
        const x0 = (i % 6) * 0.004, y0 = Math.floor(i / 6) * 0.003;
        for (let k = 0; k < 4; k++) s.punkte.push(zu.neuerPunkt(50.10 + y0 + k * 0.0004, 8.60 + x0 + k * 0.0008));
        p.strecken.push(s);
        const a = bd.bauabschnittAnlegen(s); a.name = 'T' + (i % 12 + 1); a.trupp = (i % 12 + 1) + '. FmTr';
        s.punkte.slice(0, 2).forEach(pt => bd.istPunktSetzen(s, pt.lat, pt.lng,
          { sollPunkt: pt.id, quelle: 'plan', abschnitt: a.id }));
        s.bau.gemeldetVon = a.trupp;
      }
    }, 'bau');
    return aid;`);
  await seite.auswerten(`
    const m = await import('./js/bauauftrag.js');
    m.schliesseBauauftrag(); m.oeffneLagekarte(${JSON.stringify(dicht)}); return true;`);
  await seite.warteAuf('document.querySelectorAll("#druck .leaflet-container .strecken-mass").length >= 30', 30000);
  await new Promise(r => setTimeout(r, 6000));
  const dichtBefund = await seite.auswerten(`
    const r = [...document.querySelectorAll('#druck .strecken-mass')].map(x => x.getBoundingClientRect());
    let paare = 0;
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
      if (Math.min(r[i].right, r[j].right) - Math.max(r[i].left, r[j].left) > 1 &&
          Math.min(r[i].bottom, r[j].bottom) - Math.max(r[i].top, r[j].top) > 1) paare++;
    }
    const sperre = [...document.querySelectorAll('#druck .gitter-info, #druck .karten-nord, ' +
      '#druck .karten-massstab, #druck .karten-fehlt')].map(e => e.getBoundingClientRect());
    const unter = r.filter(x => sperre.some(q => Math.min(x.right, q.right) - Math.max(x.left, q.left) > 0.5 &&
      Math.min(x.bottom, q.bottom) - Math.max(x.top, q.top) > 0.5)).length;
    const stiele = (() => { ${STIELE_MESSEN} })();
    return { schilder: r.length, paare, unter, draussen: stiele.draussen, stielQuert: stiele.quert,
      kompakt: document.querySelectorAll('#druck .strecken-mass.kompakt').length,
      hinweis: ((document.querySelector('#druck .lg-kompakt') || {}).textContent || '') };`);
  b.pruefe(dichtBefund.schilder >= 30, `Alle Schilder stehen da (${dichtBefund.schilder})`);
  b.gleich(dichtBefund.paare, 0, 'Bei 30 Strecken auf A4 quer deckt kein Schild ein anderes');
  b.gleich(dichtBefund.unter, 0, 'Kein Schild liegt unter Gitterangabe, Nordpfeil, Maßstab oder dem Hinweis zum Kartengrund');
  b.gleich(dichtBefund.draussen.length, 0,
    `Bei 30 Strecken steht jedes Schild ganz im Rahmen (${dichtBefund.draussen.join('; ') || 'alle'})`);
  b.pruefe(dichtBefund.stielQuert.length <= 3,
    `Bei 30 Strecken queren höchstens drei Leitstriche ein fremdes Schild (${dichtBefund.stielQuert.join('; ') || 'keiner'})`);
  b.pruefe(dichtBefund.kompakt === 0 || /verkürzt/.test(dichtBefund.hinweis),
    `Verkürzte Schilder (${dichtBefund.kompakt}) nennt die Zeichenerklärung (${dichtBefund.hinweis.slice(0, 40)})`);
  await seite.auswerten(`
    const m = await import('./js/bauauftrag.js'); m.schliesseBauauftrag();
    window.fbp.store.aendern(p => {
      p.strecken = p.strecken.filter(s => s.abschnitt !== ${JSON.stringify(dicht)});
      p.einsatzabschnitte = p.einsatzabschnitte.filter(a => a.id !== ${JSON.stringify(dicht)});
    }, 'strecke'); return true;`);
  await seite.ruhe();
  await seite.auswerten(
    `const m = await import('./js/bauauftrag.js'); m.schliesseBauauftrag(); return true;`);
  await seite.auswerten(`
    const ids = new Set(${JSON.stringify(lage.sids)});
    window.fbp.store.aendern(p => {
      p.strecken = p.strecken.filter(s => !ids.has(s.id));
      p.einsatzabschnitte = p.einsatzabschnitte.filter(a => a.id !== ${JSON.stringify(lage.aid)});
    }, 'strecke');
    return true;`);
  await seite.ruhe();

  // ------------------------------------------------------------ Der Druck

  /* Das gedruckte Blatt ist das Erzeugnis dieser Anwendung, und die drei
     bestehenden zeigen den AUFTRAG. Eine zweite Linie darin hätte weder einen
     Eintrag in der Zeichenerklärung noch ein eigenes Strichmuster für den
     Schwarz-Weiß-Druck – das Blatt der Baudokumentation ist ein eigenes und
     kommt später. Die Ist-Ebene hängt deshalb an der Option `mitIst`, die nur
     die Arbeitskarte setzt; dass das wirklich trägt, wird hier geprüft und
     nicht geglaubt. */
  b.abschnitt('Die Ist-Trasse bleibt aus den drei Druckerzeugnissen heraus');
  for (const [name, ruf] of [
    ['Bauauftrag', 'oeffneBauauftrag(window.fbp.store.projekt.strecken[0].id)'],
    ['Sammel-Bauauftrag', 'oeffneSammeldruck()'],
    ['Lagekarte', 'oeffneLagekarte()']
  ]) {
    await seite.auswerten(`const m = await import('./js/bauauftrag.js'); m.${ruf}; return true;`);
    await seite.warteAuf('!!document.querySelector("#druck")', 20000);
    await seite.warteAuf('document.querySelectorAll("#druck .leaflet-container").length >= 1', 20000);
    b.gleich(await seite.auswerten('document.querySelectorAll("#druck .fbp-istpunkt").length'), 0,
      `Keine Ist-Marke auf dem Blatt „${name}“`);
    b.gleich(await seite.auswerten('document.querySelectorAll("#druck path.fbp-ist-linie").length'), 0,
      `Keine Ist-Linie auf dem Blatt „${name}“`);
    /* Die geplante Trasse tritt neben einer gebauten zur feinen Punktreihe
       zurück – auf der Arbeitskarte. Im Auftrag wäre sie damit kaum noch zu
       sehen, und der Auftrag ist gerade das, was sie zeigt. */
    b.pruefe(!(await seite.auswerten(`
      return [...document.querySelectorAll('#druck path')]
        .some(p => (p.getAttribute('stroke-dasharray') || '').replace(/,/g, ' ').trim() === '1 7');`)),
      `Die geplante Trasse steht auf „${name}“ nicht zurückgenommen da`);
    await seite.auswerten(
      `const m = await import('./js/bauauftrag.js'); m.schliesseBauauftrag(); return true;`);
    await seite.ruhe();
  }

  b.abschnitt('Die Baudokumentation trägt beide Trassen');
  /* Das vierte Erzeugnis ist das Gegenstück zu den dreien darüber: dort darf
     die gebaute Trasse NICHT stehen, hier muss sie. Geprüft wird beides, denn
     eine Option, die überall gleich wirkt, wäre genau der Fehler. */
  await seite.auswerten(`
    const m = await import('./js/bauauftrag.js');
    m.oeffneBaudoku(window.fbp.store.projekt.strecken[0].id); return true;`);
  await seite.warteAuf('!!document.querySelector("#druck")', 20000);
  await seite.warteAuf('document.querySelectorAll("#druck .leaflet-container").length >= 1', 20000);
  b.pruefe(await seite.auswerten('document.querySelectorAll("#druck .fbp-istpunkt").length') > 0,
    'Die aufgenommenen Punkte stehen auf dem Blatt');
  b.pruefe(await seite.auswerten('document.querySelectorAll("#druck path.fbp-ist-linie").length') > 0,
    'Und die gebaute Trasse als durchgezogene Linie');
  /* Gemessen wird das VERHÄLTNIS und nicht die Zeichenkette. Genau daran ist
     die erste Fassung gescheitert: das Muster stand roh als „1 7“ im Attribut,
     während die Linie im Druck auf das Doppelte skaliert wurde – die Punkte
     liefen ineinander und druckten als durchgezogene Linie, und die Prüfung sah
     das Attribut und war zufrieden. Eine Punktreihe ist eine Punktreihe, wenn
     die Lücke breiter bleibt als die Linie dick ist. */
  const gestrichelt = (await seite.auswerten(`
    return [...document.querySelectorAll('#druck path')]
      .map(x => ({ muster: (x.getAttribute('stroke-dasharray') || '').trim(),
                   breite: parseFloat(x.getAttribute('stroke-width')) || 0,
                   kappe: getComputedStyle(x).strokeLinecap }))
      .filter(x => x.muster);`))
    /* Zerlegt wird hier und nicht in der Seite: über das DevTools-Protokoll
       kommen Zahlen aus verschachtelten Objekten nicht verlässlich zurück –
       eine Zeichenkette dagegen schon. */
    .map(x => {
      const teile = x.muster.replace(/,/g, ' ').split(/\s+/).map(Number);
      return { ...x, strich: teile[0], luecke: teile.length > 1 ? teile[1] : teile[0] };
    });
  b.pruefe(gestrichelt.length > 0, `Gestrichelte Linien auf dem Blatt (${gestrichelt.length})`);
  /* Für JEDE gestrichelte Linie, nicht nur für die geplante Trasse: dieselbe
     Rechnung entscheidet auch über die Abweichungslinie, und beide werden mit
     demselben Faktor skaliert. */
  const zugelaufen = gestrichelt.filter(x =>
    !(x.luecke - (x.kappe === 'round' ? x.breite : 0) > 0));
  b.gleich(zugelaufen.length, 0,
    `Keine gestrichelte Linie läuft im Druck zu (${gestrichelt.map(x =>
      x.muster + ' bei ' + x.breite + ' ' + x.kappe).join(', ')})`);
  const sollLinie = gestrichelt.slice().sort((a, c) => c.breite - a.breite)[0];
  b.pruefe(sollLinie && sollLinie.kappe === 'butt',
    'Die geplante Trasse trägt eine stumpfe Kappe – eine runde fräße ihre Lücke');
  b.pruefe(sollLinie && sollLinie.strich < sollLinie.luecke,
    `Und ihr Strich ist kürzer als die Lücke – eine Punktreihe, keine Strichlinie ` +
    `(${sollLinie && sollLinie.muster} bei ${sollLinie && sollLinie.breite} Breite)`);
  const blatttext = (await seite.text('#druck') || '').replace(/\s+/g, ' ');
  b.pruefe(/Baudokumentation Fernmeldebau/.test(blatttext), 'Der Kopf nennt das Erzeugnis');
  b.pruefe(/Zeichenerklärung/.test(blatttext) && /gebaute Trasse/.test(blatttext) &&
    /geplante Trasse/.test(blatttext),
    'Die Zeichenerklärung erklärt beide Linien');
  b.pruefe(/Aufgenommene Punkte/.test(blatttext), 'Die Punkttabelle steht da');
  b.pruefe(/Materialnachweis/.test(blatttext), 'Der Materialnachweis ebenso');
  b.pruefe(/Prüfung und Übergabe/.test(blatttext), 'Prüfung und Übergabe ebenso');
  b.pruefe(/Bestätigungen/.test(blatttext), 'Und die Unterschriften');
  /* MGRS und nicht das am Bildschirm gewählte Format: auf dem Blatt wird die
     Koordinate vorgelesen, und dafür gilt im THW MGRS. */
  b.pruefe(/\b\d{1,2}[A-Z] [A-Z]{2} \d+ \d+/.test(blatttext),
    'Die Koordinaten stehen als MGRS auf dem Blatt');

  b.abschnitt('Die Baudokumentation schaltet alle vier Formate');
  for (const [format, ausrichtung] of [['a4', 'hoch'], ['a4', 'quer'], ['a3', 'hoch'], ['a3', 'quer']]) {
    const mass = await seite.auswerten(`
      const w = document.querySelectorAll('#druck .ds-felder select');
      const setz = (stelle, wert) => {
        const e = w[stelle];
        e.value = wert;
        e.dispatchEvent(new Event('change', { bubbles: true }));
      };
      setz(0, ${JSON.stringify(format)});
      setz(1, ${JSON.stringify(ausrichtung)});
      await new Promise(f => setTimeout(f, 600));
      const doku = document.querySelector('.druck-doku');
      const blatt = document.querySelector('#druck .blatt');
      return { klasse: doku.className,
               breit: Math.round(blatt.getBoundingClientRect().width),
               hoch: Math.round(blatt.getBoundingClientRect().height) };`);
    b.pruefe(mass.klasse.includes(format) && mass.klasse.includes(ausrichtung),
      `${format.toUpperCase()} ${ausrichtung}: das Blatt trägt sein Formatkennwort`);
    const quer = mass.breit > mass.hoch;
    b.gleich(quer, ausrichtung === 'quer',
      `${format.toUpperCase()} ${ausrichtung}: das Blatt liegt richtig herum (${mass.breit}×${mass.hoch})`);
  }
  b.pruefe(await seite.auswerten(`
    const d = document.querySelector('#druck .druck-doku');
    d.classList.add('sw');
    const linien = [...document.querySelectorAll('#druck path.fbp-ist-linie')];
    return linien.length > 0;`), 'Im Schwarz-Weiß-Satz bleibt die gebaute Trasse eine eigene Linie');

  /* Das Feld unter „Abweichungen vom Auftrag“ stand bei 16 mm: die Regel für
     das hohe Feld verlor gegen die allgemeine, die später kam. Gemessen wird
     die Höhe am Element (offsetHeight kennt die Vorschauskalierung nicht). */
  const bdFreitext = await seite.auswerten(`
    const f = document.querySelector('#druck .bl-freitext-hoch');
    return f ? f.offsetHeight / (96 / 25.4) : 0;`);
  b.pruefe(bdFreitext >= 33,
    `Das Feld für die Abweichungen ist hoch genug zum Schreiben (${bdFreitext.toFixed(1)} mm)`);
  /* Der Kopf nennt, was bekannt ist, statt „2 Abschnitte“ in jedes Feld zu
     schreiben – und eine Zeit, die aus den Aufnahmen kommt, sagt das. */
  const bdKopf = await seite.auswerten(`
    const felder = {};
    document.querySelectorAll('#druck .blatt .bl-stamm .st-feld').forEach(f => {
      felder[f.querySelector('.st-titel').textContent.trim()] = f.querySelector('.st-wert').textContent.trim();
    });
    return JSON.stringify(felder);`).then(JSON.parse);
  b.pruefe(!Object.values(bdKopf).some(w => /^\d+ Abschnitte$/.test(w)),
    `Kein Kopffeld sagt nur „N Abschnitte“ (${bdKopf.Trupp} · ${bdKopf.Baubeginn} · ${bdKopf.Bauende})`);
  b.pruefe(/\d{6}[A-Z]{3}\d{2}/.test(bdKopf.Baubeginn || ''),
    'Baubeginn steht als Datum-Zeit-Gruppe da, auch ohne erklärten Beginn');
  /* Solange gebaut wird, heißt das abgeleitete Ende „letzter Eintrag“ und
     nicht „Bauende“ – die Führungsstelle las sonst das Ende eines Baus, der
     noch läuft. */
  const bdEnde = bdKopf.Bauende || bdKopf['letzter Eintrag'] || '';
  b.pruefe(/\d{6}[A-Z]{3}\d{2}/.test(bdEnde) || /beendet/.test(bdEnde),
    'Bauende ebenso – oder wie viele Abschnitte beendet sind');
  const bdStand = await bau('bau.stand');
  b.pruefe(['gebaut', 'uebergeben'].includes(bdStand) || !('Bauende' in bdKopf) ||
    /beendet/.test(bdKopf.Bauende) || !/\(/.test(bdKopf.Bauende),
    `Im laufenden Bau heißt ein abgeleitetes Ende nicht „Bauende“ (${bdStand}: ` +
    `${Object.keys(bdKopf).filter(t => /ende|Eintrag/.test(t)).join(', ')})`);
  b.pruefe((bdKopf.Trupp || '').trim().length > 0 && bdKopf.Trupp !== '–',
    'Der Trupp steht im Kopf');
  await seite.auswerten(
    `const m = await import('./js/bauauftrag.js'); m.schliesseBauauftrag(); return true;`);
  await seite.ruhe();

  b.abschnitt('Die Baudokumentation rechnet zwei Trupps auseinander');
  /* Der Materialnachweis summierte über alle Abschnitte, der Kopf nannte nicht,
     wer das Bauende schuldig ist, „Unterschied −374 m“ las sich neben der Lücke
     als Minderlänge, der Absender „1. FmTr (Truppführer Lang)“ stand ganz im
     Feld „Trupp“, und der Auftragsfuß zählte die abgetrennten Bögen mit. */
  const dokuIds = await seite.auswerten(`
    const st = await import('./js/state.js');
    const bd = await import('./js/baudoku.js');
    const vs = await import('./js/vorschrift.js');
    const f = window.fbp;
    let sid = null, a1 = null, a2 = null;
    const artikel = vs.MATERIALKATALOG.filter(m => !m.mehrfach).slice(0, 2).map(m => m.id);
    f.store.aendern(p => {
      const s = st.neueStrecke(p); s.name = 'Dokuprobe'; s.trupp = '1. FmTr, 2. FmTr';
      const o = p.strecken[0].punkte[0];
      for (let i = 0; i < 5; i++) s.punkte.push(st.neuerPunkt(o.lat + 0.08 + i * 0.002, o.lng + 0.08));
      p.strecken.push(s); sid = s.id;
      const x = bd.bauabschnittAnlegen(s); x.name = '1. FmTr'; x.trupp = '1. FmTr'; a1 = x.id;
      x.ende = new Date().toISOString();
      const y = bd.bauabschnittAnlegen(s); y.name = '2. FmTr'; y.trupp = '2. FmTr'; a2 = y.id;
      for (const [i, ab] of [[0, x.id], [1, x.id], [4, y.id]]) {
        bd.istPunktSetzen(s, s.punkte[i].lat, s.punkte[i].lng,
          { sollPunkt: s.punkte[i].id, quelle: 'plan', abschnitt: ab });
      }
      bd.materialSetzen(s, artikel[0], x.id, 12);
      bd.materialSetzen(s, artikel[0], y.id, 8);
    }, 'bau');
    return { sid, a1, a2 };`);
  const dokuLesen = async () => JSON.parse(await seite.auswerten(`
    const m = await import('./js/bauauftrag.js');
    m.schliesseBauauftrag();
    m.oeffneBaudoku(${JSON.stringify(dokuIds.sid)});
    for (let i = 0; i < 100 && !document.querySelector('#druck .tab-bogen'); i++) {
      await new Promise(r => setTimeout(r, 100));
    }
    const felder = {};
    document.querySelectorAll('#druck .blatt .bl-stamm .st-feld').forEach(f => {
      felder[f.querySelector('.st-titel').textContent.trim()] = f.querySelector('.st-wert').textContent.trim();
    });
    return JSON.stringify({ felder,
      unter: document.querySelectorAll('#druck .tab-bogen tr.mat-unter').length,
      unterText: [...document.querySelectorAll('#druck .tab-bogen tr.mat-unter')]
        .map(r => r.textContent.replace(/\\s+/g, ' ').trim()).join(' | '),
      luecke: (document.querySelector('#druck .bl-luecke') || {}).textContent || '' });`));
  const dokuZwei = await dokuLesen();
  b.pruefe(/offen: 2\. FmTr/.test(dokuZwei.felder.Bauende || ''),
    `Der Kopf nennt, wer das Bauende schuldet (${dokuZwei.felder.Bauende})`);
  b.pruefe(dokuZwei.unter >= 2 && /1\. FmTr/.test(dokuZwei.unterText) && /2\. FmTr/.test(dokuZwei.unterText),
    `Der Materialnachweis teilt die Summe nach Abschnitt auf (${dokuZwei.unterText})`);
  b.pruefe(/zwischen den Abschnitten 1\. FmTr und 2\. FmTr/.test(dokuZwei.luecke),
    `Die Lücke steht als Satz da und nicht als Minderlänge (${dokuZwei.luecke.slice(0, 90)})`);
  /* Treffpunkt und Zuordnung stehen auf dem Blatt (achte Runde): Alfa und
     Bravo waren in Schwarz-Weiß eine einzige Linie, und von einem Treffpunkt
     erfuhr das Papier nichts. „Unterschied −0 m“ trug ein Vorzeichen vor der
     Rundungsnull. */
  await seite.auswerten(`
    const s = window.fbp.store.strecke(${JSON.stringify(dokuIds.sid)});
    const bd = await import('./js/baudoku.js');
    window.fbp.store.aendern(() => {
      bd.istPunktSetzen(s, s.punkte[1].lat, s.punkte[1].lng,
        { sollPunkt: s.punkte[1].id, quelle: 'plan', abschnitt: ${JSON.stringify(dokuIds.a2)} });
      bd.istPunktSetzen(s, s.punkte[3].lat, s.punkte[3].lng,
        { sollPunkt: s.punkte[3].id, quelle: 'plan', abschnitt: ${JSON.stringify(dokuIds.a2)} });
    }, 'bau'); return true;`);
  await seite.auswerten(`
    const m = await import('./js/bauauftrag.js');
    m.schliesseBauauftrag(); m.oeffneBaudoku(${JSON.stringify(dokuIds.sid)});
    for (let i = 0; i < 100 && !document.querySelector('#druck .tab-bogen'); i++) {
      await new Promise(r => setTimeout(r, 100));
    }
    await new Promise(r => setTimeout(r, 1500));
    return true;`);
  const treffDoku = await seite.auswerten(`
    const t = e => ((e && e.textContent) || '').replace(/\\s+/g, ' ');
    return { zeile: t(document.querySelector('#druck .bl-truppzeile')),
      kuerzel: [...document.querySelectorAll('#druck .leaflet-container .ist-abschnitt')].map(t),
      legende: t(document.querySelector('#druck .bl-legende')),
      ringe: document.querySelectorAll('#druck .leaflet-container .fbp-istpunkt.treffpunkt').length,
      fuehrer: t([...document.querySelectorAll('#druck .st-feld')].find(x => /Truppführer/.test(x.textContent))),
      beginn: t([...document.querySelectorAll('#druck .st-feld')].find(x => /Baubeginn/.test(x.textContent))),
      ausfallSatz: /Nach einem Geräteausfall/.test(document.querySelector('#druck').textContent),
      unterschied: t([...document.querySelectorAll('#druck .kz')].find(x => /Unterschied/.test(x.textContent))) };`);
  b.pruefe(/Gebaut von: 1\. FmTr \(Pkt\. 1[–, ]+2\), 2\. FmTr/.test(treffDoku.zeile) &&
      /Treffpunkt: 1\. FmTr und 2\. FmTr treffen sich bei Pkt\. 2/.test(treffDoku.zeile),
    `Die Baudokumentation nennt Zuordnung und Treffpunkt (${treffDoku.zeile})`);
  b.pruefe(treffDoku.kuerzel.length === 2 && /Kürzel an der gebauten Trasse/.test(treffDoku.legende),
    `Das Kürzel jedes Trupps steht an der Linie und in der Legende (${treffDoku.kuerzel.join(', ')})`);
  b.pruefe(!/[+−]0 m/.test(treffDoku.unterschied), `Kein Vorzeichen vor einer Rundungsnull (${treffDoku.unterschied})`);
  /* Neunte Runde: der Treffpunkt trägt auf der Karte eine eigene Form (Doppelring,
     nicht Farbe) und steht in der Legende; ein Satz statt zwei Angaben; die DTG
     hat ihren Klartext daneben; „Nach einem Geräteausfall …“ nur bei Ausfall;
     bei zwei Trupps ohne Führer steht nicht „–“. */
  b.pruefe(treffDoku.ringe >= 1, `Der Treffpunkt trägt auf der Karte einen Doppelring (${treffDoku.ringe} Marken)`);
  b.pruefe(/Treffpunkt: beide Trupps haben diesen Punkt bestätigt/.test(treffDoku.legende),
    'Die Legende erklärt den Doppelring');
  b.pruefe(/\d{6}[A-ZÄÖÜ]{3}\d\d \(\d\d\.\d\d\. \d\d:\d\d\)/.test(treffDoku.beginn),
    `Der Baubeginn nennt die Datum-Zeit-Gruppe samt Klartext (${treffDoku.beginn})`);
  b.pruefe(!/Truppführer –$/.test(treffDoku.fuehrer) && /Bauabschnitte|[A-Za-z]{3}/.test(treffDoku.fuehrer),
    `Bei zwei Trupps steht im Feld Truppführer kein bloßer Strich (${treffDoku.fuehrer})`);
  b.pruefe(!treffDoku.ausfallSatz, 'Ohne Geräteausfall steht der Satz „Nach einem Geräteausfall …“ nicht auf dem Blatt');
  /* Ohne Abschnitte nennt der Absender der Meldung den Trupp – und dessen Führer */
  await seite.auswerten(`
    const s = window.fbp.store.strecke(${JSON.stringify(dokuIds.sid)});
    const gt = (await import('./js/baudoku.js')).truppAmGeraet().trupp || '1. FmTr';
    window.fbp.store.aendern(() => {
      s.bau.abschnitte = []; s.bau.punkte.forEach(pt => { pt.abschnitt = null; });
      s.bau.material.forEach(z => { z.abschnitt = null; });
      s.bau.gemeldetVon = gt + ' (Truppführer Lang)';
    }, 'bau'); return true;`);
  const dokuEin = await dokuLesen();
  b.pruefe(!/Truppführer/.test(dokuEin.felder.Trupp || '') && /Lang/.test(dokuEin.felder.Truppführer || ''),
    `Trupp und Truppführer stehen in getrennten Feldern (${dokuEin.felder.Trupp} / ${dokuEin.felder.Truppführer})`);
  b.gleich(dokuEin.unter, 0, 'Ohne mehrere Abschnitte mit Material bleibt die Summe allein');
  /* Der Auftrag zählt sich selbst, die Bögen zählen sich selbst */
  await seite.auswerten(`
    const s = window.fbp.store.strecke(${JSON.stringify(dokuIds.sid)});
    const bd = await import('./js/baudoku.js');
    window.fbp.store.aendern(() => { s.bau.abschnitte = []; s.bau.material = []; s.bau.gemeldetVon = ''; }, 'bau');
    const m = await import('./js/bauauftrag.js');
    m.schliesseBauauftrag(); m.oeffneBauauftrag(s.id);
    for (let i = 0; i < 100 && !document.querySelector('#druck .bl-kopf[data-bogen]'); i++) {
      await new Promise(r => setTimeout(r, 100));
    }
    return true;`);
  const auftragsfuss = await seite.auswerten(`
    const alle = [...document.querySelectorAll('#druck .blatt')];
    const auftrag = alle.filter(x => !x.querySelector('.bl-kopf[data-bogen]'));
    return JSON.stringify({ bogen: alle.length - auftrag.length, auftrag: auftrag.length,
      nummern: auftrag.map(x => (x.querySelector('.bl-blattnr') || {}).textContent) });`).then(JSON.parse);
  b.pruefe(auftragsfuss.bogen > 0 && auftragsfuss.nummern.every((t, i) => t === `${i + 1} von ${auftragsfuss.auftrag}`),
    `Der Auftrag zählt sich selbst, ohne die ${auftragsfuss.bogen} Bögen (${auftragsfuss.nummern.join(' | ')})`);
  await seite.auswerten(`
    const m = await import('./js/bauauftrag.js'); m.schliesseBauauftrag();
    window.fbp.store.aendern(p => { p.strecken = p.strecken.filter(s => s.id !== ${JSON.stringify(dokuIds.sid)}); }, 'strecke');
    return true;`);
  await seite.ruhe();

  b.abschnitt('Der Baumodus stylt die übrigen Blätter nicht um');
  /* Der Bauauftrag haengt als `#druck` in DASSELBE Dokument wie die
     Seitenleiste, und `css/app.css` gilt fuer beide. Ein Klassenname, den der
     Baumodus neu vergibt und den es dort schon gibt, aendert also stillschweigend
     ein gedrucktes Blatt. Genau das ist passiert: `.mat-frei` traegt seit je der
     Kasten fuer handschriftliche Nachtraege im Bauauftrag. Geprueft wird deshalb
     am gerechneten Stil und nicht am Quelltext. */
  await seite.auswerten(`
    const m = await import('./js/bauauftrag.js');
    m.oeffneBauauftrag(window.fbp.store.projekt.strecken[0].id); return true;`);
  await seite.warteAuf('!!document.querySelector("#druck .mat-frei")', 20000);
  const druckstil = await seite.auswerten(`
    const k = document.querySelector('#druck .mat-frei');
    const st = getComputedStyle(k);
    const linien = k.querySelector('.mf-linien');
    return { anzeige: st.display,
             linienBreit: linien ? linien.getBoundingClientRect().width : 0,
             kastenBreit: k.getBoundingClientRect().width };`);
  b.gleich(druckstil.anzeige, 'block',
    'Der Kasten für handschriftliche Nachträge bleibt ein Block');
  b.pruefe(druckstil.linienBreit > druckstil.kastenBreit * 0.7,
    `Die Schreiblinien laufen über die volle Breite (${Math.round(druckstil.linienBreit)} ` +
    `von ${Math.round(druckstil.kastenBreit)} px)`);
  await seite.auswerten(
    `const m = await import('./js/bauauftrag.js'); m.schliesseBauauftrag(); return true;`);
  await seite.ruhe();

  /* Was vom Papier kam, sagt die Baudokumentation: Herkunft „Papier“, der
     Vermerk der Abschrift, von–bis Punkt und der Geräteausfall. In allen vier
     Formaten, Farbe und Schwarz-Weiß – die Tabelle der Bauabschnitte ist um
     zwei Spalten breiter geworden. */
  b.abschnitt('Die Baudokumentation nennt Abschrift und Geräteausfall');
  await seite.auswerten(`window.fbp.store.aendern(() => {
    const s = window.fbp.store.projekt.strecken[0];
    const b = s.bau;
    b.punkte[0].quelle = 'papier';
    b.punkte[0].nachgetragen = new Date().toISOString();
    if (b.meldungen[0]) b.meldungen[0].nachgetragen = new Date().toISOString();
    const a = b.abschnitte[0];
    a.vonPunkt = s.punkte[0].id; a.bisPunkt = s.punkte[s.punkte.length - 1].id;
    a.ausfallZeit = new Date().toISOString(); a.ausfallNach = s.punkte[1].id;
  }, 'bau'); return true;`);
  for (const [format, ausrichtung, farbe] of [
    ['a4', 'hoch', 'farbe'], ['a4', 'quer', 'sw'], ['a3', 'hoch', 'sw'], ['a3', 'quer', 'farbe']
  ]) {
    const doku = await seite.auswerten(`
      localStorage.setItem('fbp.baudoku.v1', JSON.stringify({
        ...JSON.parse(localStorage.getItem('fbp.baudoku.v1') || '{}'),
        format: ${JSON.stringify(format)}, ausrichtung: ${JSON.stringify(ausrichtung)},
        farbe: ${JSON.stringify(farbe)} }));
      const m = await import('./js/bauauftrag.js');
      m.schliesseBauauftrag();
      m.oeffneBaudoku(window.fbp.store.projekt.strecken[0].id);
      for (let i = 0; i < 100 && !document.querySelector('#druck .tab-ist'); i++) {
        await new Promise(r => setTimeout(r, 100));
      }
      const blaetter = [...document.querySelectorAll('#druck .blatt')];
      const ueber = blaetter.map((b, i) => {
        const inh = b.querySelector('.bl-inhalt');
        return inh && inh.scrollHeight > inh.clientHeight + 1 ? i + 1 : 0;
      }).filter(Boolean);
      const tabellen = [...document.querySelectorAll('#druck table')]
        .filter(t => t.scrollWidth > t.parentElement.clientWidth + 1).map(t => t.className);
      const gekappt = [...document.querySelectorAll('#druck .st-wert')]
        .filter(w => w.scrollWidth > w.clientWidth + 1).map(w => w.textContent.trim());
      const ab = document.querySelector('#druck .tab-bauabschnitte');
      return JSON.stringify({
        ueber, tabellen, gekappt,
        sw: document.querySelector('.druck-doku').classList.contains('sw'),
        herkunft: [...document.querySelectorAll('#druck .tab-ist tbody tr')]
          .map(z => z.cells[4]?.textContent.replace(/\\s+/g, ' ').trim()).join(' | '),
        meldung: !!document.querySelector('#druck .tab-meldung .bd-nachtrag'),
        abschnitte: ab ? ab.textContent.replace(/\\s+/g, ' ') : '' });`).then(JSON.parse);
    const name = `${format.toUpperCase()} ${ausrichtung} ${farbe}`;
    b.gleich(doku.sw, farbe === 'sw', `${name}: im richtigen Satz`);
    b.gleich(doku.ueber.join(', '), '', `${name}: kein Blatt der Baudokumentation läuft über`);
    b.gleich(doku.tabellen.join(', '), '', `${name}: keine Tabelle ragt aus dem Satzspiegel`);
    b.gleich(doku.gekappt.join(' | '), '', `${name}: im Kopf wird nichts abgeschnitten`);
    if (format === 'a4' && ausrichtung === 'hoch') {
      b.pruefe(/Papier/.test(doku.herkunft) && /nachgetragen/.test(doku.herkunft),
        `Die Herkunft nennt „Papier“ und die Abschrift (${doku.herkunft.slice(0, 80)})`);
      b.pruefe(doku.meldung, 'Eine abgeschriebene Meldung trägt den Vermerk ebenso');
      b.pruefe(/Pkt\. 1–\d/.test(doku.abschnitte) && /nach Pkt\. 2/.test(doku.abschnitte),
        `Die Bauabschnitte nennen von–bis Punkt und den Geräteausfall (${doku.abschnitte.slice(0, 160)})`);
      b.pruefe(/\(aus Aufnahmen\)/.test(doku.abschnitte),
        'Ohne erklärte Zeit stehen Beginn und Ende aus den Aufnahmen da, gekennzeichnet');
    }
  }
  await seite.auswerten(`const m = await import('./js/bauauftrag.js'); m.schliesseBauauftrag();
    window.fbp.store.undo(); return true;`);
  await seite.ruhe();

  b.abschnitt('Der Baunachweis bildet den Bau-Reiter ab, je Trupp ein Bogen');
  /* Zwei Trupps im Auftrag: jeder bekommt seinen Bogen, weil beide zur selben
     Zeit an verschiedenen Enden der Trasse stehen. Danach wird der Auftrag
     zurückgesetzt – die Prüfungen weiter unten kennen ihn ohne Komma. */
  await seite.auswerten(`window.fbp.store.aendern(p => { p.strecken[0].trupp = 'Trupp Nord, Trupp Süd'; },
    'strecke'); return true;`);
  const nachweisDruck = async (format, ausrichtung, farbe = 'farbe') => {
    await seite.auswerten(`
      localStorage.setItem('fbp.druck.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('fbp.druck.v1') || '{}'),
        format: ${JSON.stringify(format)}, ausrichtung: ${JSON.stringify(ausrichtung)},
        farbe: ${JSON.stringify(farbe)}, baunachweis: true }));
      const m = await import('./js/bauauftrag.js');
      m.oeffneBauauftrag(window.fbp.store.projekt.strecken[0].id); return true;`);
    await seite.warteAuf('!!document.querySelector("#druck .bl-katalog")', 20000);
  };
  const nachweisZu = async () => {
    await seite.auswerten(
      `const m = await import('./js/bauauftrag.js'); m.schliesseBauauftrag(); return true;`);
    await seite.ruhe();
  };
  await nachweisDruck('a4', 'hoch');
  const nw = await seite.auswerten(`
    const v = await import('./js/vorschrift.js');
    const st = await import('./js/state.js');
    const s = window.fbp.store.projekt.strecken[0];
    const blaetter = [...document.querySelectorAll('#druck .blatt')];
    const erstes = blaetter.findIndex(b => b.querySelector('.bl-nachweis-kopf'));
    const katalog = document.querySelector('#druck .bl-katalog');
    const zeilen = [...katalog.querySelectorAll('tbody tr:not(.gruppenzeile)')]
      .map(z => z.cells[0].textContent.trim()).filter(Boolean);
    const gruppen = [...katalog.querySelectorAll('.gruppenzeile')].map(z => z.textContent.trim());
    const eigen = st.kabelById(s.kabeltyp).id;
    const erwartet = v.MATERIALKATALOG.filter(m => !m.mehrfach && m.kabel !== eigen).map(m => m.name);
    const erwarteteGruppen = v.MATERIALGRUPPEN.map(g => g.name)
      .filter(n => n !== 'Sonstiges');
    const pruef = document.querySelector('#druck .tab-nachweis-pruefung');
    const freitext = [...document.querySelectorAll('#druck .bl-baunachweis .bl-freitext-hoch')];
    const kopftext = document.querySelector('#druck .bl-nachweis-kopf').textContent.replace(/\\s+/g, ' ');
    return JSON.stringify({
      kopfe: document.querySelectorAll('#druck .bl-nachweis-kopf').length,
      vorgedruckt: [...document.querySelectorAll('#druck .bl-nachweis-kopf td.vorgedruckt')].map(t => t.textContent),
      folgekoepfe: blaetter.slice(erstes).map(b => b.querySelector('.bl-doktyp').textContent),
      zeilen: zeilen.join('|'), erwartet: erwartet.join('|'),
      gruppen: gruppen.filter(g => !/^Sonstiges/.test(g)).join('|'), erwarteteGruppen: erwarteteGruppen.join('|'),
      sonstiges: gruppen.some(g => /^Sonstiges/.test(g)),
      einheiten: [...katalog.querySelectorAll('td.einheit')].filter(t => t.textContent.trim()).length,
      mengenspalten: katalog.querySelector('thead tr').cells.length,
      pruefKopf: [...pruef.querySelectorAll('th')].map(t => t.textContent.trim()).join('|'),
      kaestenJeStamm: [...pruef.querySelectorAll('tbody tr')].map(z => z.querySelectorAll('.kasten').length),
      freitextMM: freitext.map(f => f.offsetHeight / (96 / 25.4)),
      /* Jede Schreibzeile mit zwei Feldern nebeneinander trägt den Strich
         dazwischen – im Review fehlte er überall außer unter „Sonstiges“. */
      ohneTrenner: [...document.querySelectorAll('#druck .tab-ausfuellen td.ausfuellen + td.ausfuellen')]
        .filter(t => parseFloat(getComputedStyle(t).borderLeftWidth) < 0.5).length,
      kopfSpalten: [...document.querySelector('#druck .tab-nachweis-kopf').querySelectorAll('th')]
        .map(t => t.textContent.trim()).join('|'),
      punktSpalten: [...[...document.querySelectorAll('#druck .bl-baunachweis table')]
        .find(t => /wie geplant/.test(t.textContent)).querySelectorAll('th')].map(t => t.textContent.trim()).join('|'),
      meldSpalten: [...document.querySelector('#druck .tab-nachweis-meldungen').querySelectorAll('th')]
        .map(t => t.textContent.trim()).join('|'),
      blattnr: blaetter.slice(erstes).map(b => b.querySelector('.bl-blattnr').textContent.trim()),
      nachtragText: [...document.querySelectorAll('#druck .bl-baunachweis .tab-fussnote')]
        .map(f => f.textContent).join(' ').replace(/\\s+/g, ' '),
      kopftext });`).then(JSON.parse);
  b.gleich(nw.ohneTrenner, 0, 'Zwei Schreibfelder nebeneinander trennt ein Strich');
  b.pruefe(/\|Baudatum\|/.test(nw.kopfSpalten) && !/\|Datum\|/.test(nw.kopfSpalten),
    `Der Trupp trägt das Baudatum ein, nicht „Datum“ wie im Blattkopf (${nw.kopfSpalten})`);
  b.pruefe(/\|Datum\|Uhrzeit$/.test(nw.punktSpalten),
    `Abweichende und zusätzliche Punkte haben eine Datumsspalte (${nw.punktSpalten})`);
  b.pruefe(/^Datum\|Uhrzeit\|/.test(nw.meldSpalten), `Die Meldungen ebenso (${nw.meldSpalten})`);
  b.pruefe(/\|Datum\|Uhrzeit\|Prüfer$/.test(nw.pruefKopf), `Die Prüfung ebenso (${nw.pruefKopf})`);
  const bogenNord = nw.blattnr.filter(t => /Trupp Nord/.test(t));
  const bogenSued = nw.blattnr.filter(t => /Trupp Süd/.test(t));
  b.pruefe(bogenNord.length > 0 && bogenNord.length + bogenSued.length === nw.blattnr.length &&
    bogenNord.every((t, i) => t.endsWith(`${i + 1}/${bogenNord.length}`)) &&
    bogenSued.every((t, i) => t.endsWith(`${i + 1}/${bogenSued.length}`)),
    `Jeder Bogen zählt seine Blätter selbst (${nw.blattnr.join(' · ')})`);
  b.pruefe(/Vom Baunachweis nachtragen/.test(nw.nachtragText) && /⌖ Koordinate/.test(nw.nachtragText),
    'Die Fußnoten verweisen auf die Griffe, die es im Baumodus gibt');
  b.gleich(nw.kopfe, 2, 'Zwei Trupps im Auftrag, zwei Bögen');
  b.gleich(nw.vorgedruckt.join(', '), 'Trupp Nord, Trupp Süd', 'Jeder Bogen trägt seinen Trupp vorgedruckt');
  b.pruefe(nw.folgekoepfe.length > 1 && nw.folgekoepfe.every(t => t === 'Baunachweis Fernmeldebau'),
    `Jedes Blatt des Nachweises nennt sich Baunachweis, auch die Folgeblätter (${nw.folgekoepfe.length})`);
  b.pruefe(/Bauabschnitt von Punkt/.test(nw.kopftext) && /bis Punkt/.test(nw.kopftext) &&
    /Bau beendet/.test(nw.kopftext),
    'Der Kopf fragt nach Bauabschnitt und Bauende');
  b.pruefe(/Gerät ausgefallen um/.test(nw.kopftext) && /nach Punkt/.test(nw.kopftext),
    'Und nach dem Ausfall des Geräts – ab da gilt das Papier');
  b.gleich(nw.zeilen, nw.erwartet,
    'Der Materialkatalog steht vorgedruckt, in der Reihenfolge des Reiters, ohne die Kabelart der Strecke');
  b.gleich(nw.gruppen, nw.erwarteteGruppen, 'Gruppiert wie im Reiter');
  b.pruefe(nw.sonstiges, 'Darunter freie Zeilen für „Sonstiges“');
  b.gleich(nw.einheiten, nw.erwartet.split('|').length, 'Jede Katalogzeile trägt ihre Einheit');
  b.gleich(nw.mengenspalten, 3, 'Eine Mengenspalte, nicht drei wie auf dem Papierbogen');
  b.pruefe(/\|bestanden\|nicht bestanden\|/.test(nw.pruefKopf) &&
    nw.kaestenJeStamm.length > 0 && nw.kaestenJeStamm.every(n => n === 2),
    `Je Stamm „bestanden“ und „nicht bestanden“ zum Ankreuzen (${nw.kaestenJeStamm.join(', ')})`);
  b.pruefe(nw.freitextMM.length === 2 && nw.freitextMM.every(h => h >= 33),
    `Das Feld „Meldung an den S 6“ ist 34 mm hoch und nicht 16 ` +
    `(${nw.freitextMM.map(h => h.toFixed(1)).join(', ')} mm)`);
  await nachweisZu();

  /* Inhalte sind im Querformat schon vom Blatt gefallen (`CLAUDE.md`): in
     jedem Format darf kein Inhaltsbereich überlaufen, und im Kopf wird nichts
     abgeschnitten – auf A3 hoch stand dort „Feldfernkabel (FFK, au…“. Dazu
     die Zahl der Blätter, die der Nachweis braucht: quer standen es vier je
     Trupp, zwei davon halb leer. */
  for (const [format, ausrichtung, farbe, hoechstens] of [
    ['a4', 'hoch', 'farbe', 2], ['a4', 'quer', 'sw', 3], ['a3', 'hoch', 'sw', 2], ['a3', 'quer', 'farbe', 2]
  ]) {
    await nachweisDruck(format, ausrichtung, farbe);
    const satz = await seite.auswerten(`
      const blaetter = [...document.querySelectorAll('#druck .blatt')];
      const ueber = blaetter.map((b, i) => {
        const inh = b.querySelector('.bl-inhalt');
        return inh && inh.scrollHeight > inh.clientHeight + 1 ? i + 1 : 0;
      }).filter(Boolean);
      const gekappt = [...document.querySelectorAll('#druck .st-wert')]
        .filter(w => w.scrollWidth > w.clientWidth + 1).map(w => w.textContent.trim());
      const nachweis = blaetter.filter(b =>
        b.querySelector('.bl-doktyp')?.textContent === 'Baunachweis Fernmeldebau').length;
      return JSON.stringify({ ueber, gekappt, nachweis });`).then(JSON.parse);
    const name = `${format.toUpperCase()} ${ausrichtung}`;
    b.gleich(satz.ueber.join(', '), '', `${name}: kein Blatt läuft über`);
    b.gleich(satz.gekappt.join(' | '), '', `${name}: im Kopf wird nichts abgeschnitten`);
    b.pruefe(satz.nachweis <= 2 * hoechstens,
      `${name}: der Nachweis braucht höchstens ${hoechstens} Blätter je Trupp (${satz.nachweis} für zwei)`);
    await nachweisZu();
  }
  await seite.auswerten(`window.fbp.store.undo(); return true;`);
  await seite.ruhe();

  b.abschnitt('Aus der Nachtdarstellung gedruckt, bleibt das Blatt hell');
  /* Die Nachtdarstellung legt die Oberflächenvariablen ohne Medienbedingung
     dunkel aus, und die Gitterangabe auf der Druckkarte stand damit hellblau
     auf weißem Papier (1,49:1). Verglichen wird jede gerechnete Farbe im Blatt
     mit derselben am Tag – nicht eine Liste von Klassen, denn die nächste
     Stelle, die eine Variable liest, stünde nicht darin. */
  await nachweisDruck('a4', 'hoch');
  await seite.warteAuf('!!document.querySelector("#druck .gitter-info")', 20000);
  const farben = `
    return [...document.querySelectorAll('#druck .blatt *')].map(e => {
      const st = getComputedStyle(e);
      return st.color + '/' + st.backgroundColor + '/' + st.borderTopColor;
    }).join(';');`;
  const tagFarben = await seite.auswerten(farben);
  await seite.auswerten(`document.body.classList.add('nacht'); return true;`);
  const nachtFarben = await seite.auswerten(farben);
  const kontrast = await seite.auswerten(`
    const lum = c => {
      const [r, g, b] = c.match(/\\d+(\\.\\d+)?/g).slice(0, 3).map(Number).map(v => {
        v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const info = document.querySelector('#druck .gitter-info');
    return String(1.05 / (lum(getComputedStyle(info).color) + .05));`).then(Number);
  /* Die Fassung unter den Linien wird nachts dunkel – aber nur auf der
     Arbeitskarte. Die Druckkarte liegt außerhalb von #karte und bleibt weiß. */
  const fassung = await seite.auswerten(`
    const strich = sel => { const e = document.querySelector(sel);
      return e ? getComputedStyle(e).stroke : ''; };
    return { druck: strich('#druck path.fbp-fassung'), karte: strich('#karte path.fbp-fassung') };`);
  await seite.auswerten(`document.body.classList.remove('nacht'); return true;`);
  const fassungTag = await seite.auswerten(`
    const e = document.querySelector('#karte path.fbp-fassung');
    return e ? getComputedStyle(e).stroke : '';`);
  const tagListe = tagFarben.split(';'), nachtListe = nachtFarben.split(';');
  const anders = tagListe.filter((f, i) => f !== nachtListe[i]).length;
  b.pruefe(tagListe.length > 100, `Das Blatt ist aufgebaut (${tagListe.length} Elemente)`);
  b.gleich(anders, 0, 'Nachts gedruckt trägt das Blatt dieselben Farben wie am Tag');
  b.pruefe(kontrast >= 4.5,
    `Die Gitterangabe hält auf weißem Papier ${kontrast.toFixed(1)}:1 (gefordert 4,5:1)`);
  b.gleich(fassung.druck, 'rgb(255, 255, 255)', 'Die Fassung der Linien bleibt auf dem Blatt weiß');
  /* Die Tagstufe der Streckenfarbe gilt nur an der Arbeitskarte: das Blatt
     zeichnet, was gespeichert ist. */
  const blattLinien = await seite.auswerten(`
    const rgbVon = h => 'rgb(' + [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(', ') + ')';
    const pfade = [...document.querySelectorAll('#druck path.fbp-linie')];
    return JSON.stringify({ n: pfade.length,
      falsch: pfade.filter(p => /^#[0-9a-f]{6}$/i.test(p.getAttribute('stroke') || '')
        && getComputedStyle(p).stroke !== rgbVon(p.getAttribute('stroke'))).length });`).then(JSON.parse);
  b.pruefe(blattLinien.n > 0 && blattLinien.falsch === 0,
    `Auf dem Blatt tragen alle ${blattLinien.n} Linien ihre gespeicherte Farbe`);
  b.gleich(fassung.karte, 'rgb(13, 18, 24)', 'Auf der Arbeitskarte wird sie nachts dunkel');
  b.gleich(fassungTag, 'rgb(255, 255, 255)', 'Bei Tag ist sie dort weiß');
  /* Das Blatt selbst war hell, aber um es herum stand im Chromium-PDF eine
     schwarze Fläche: `html:has(body.nacht)` und `body.nacht` schlugen die
     Druckregel `html, body { background: #fff }`. Gemessen wird unter den
     Druckregeln, nicht am Bildschirm. */
  await seite.auswerten(`document.body.classList.add('nacht'); return true;`);
  await seite.medium('print');
  const druckGrund = await seite.auswerten(`return {
    html: getComputedStyle(document.documentElement).backgroundColor,
    body: getComputedStyle(document.body).backgroundColor };`);
  await seite.medium('');
  await seite.auswerten(`document.body.classList.remove('nacht'); return true;`);
  b.gleich(druckGrund.html, 'rgb(255, 255, 255)', 'Aus der Nacht gedruckt ist die Seite um das Blatt weiß');
  b.gleich(druckGrund.body, 'rgb(255, 255, 255)', 'Und ebenso der Grund darunter');
  await nachweisZu();

  b.abschnitt('Schild und Hauptknopf halten ihren Kontrast in jeder Streckenfarbe');
  /* Die Länge im Streckenschild stand in Streckenfarbe – Oliv auf Weiß 2,24:1,
     Braun auf dem Nachtschild 1,84:1. Gemessen wird jede Farbe der Palette,
     hell und dunkel, an einem Schild, wie die Karte es baut. Dazu der
     Hauptknopf nachts: #0b2e7a auf der Fläche war 1,38:1. */
  const schildKontrast = await seite.auswerten(`
    const zu = await import('./js/state.js');
    const lum = c => {
      const [r, g, b] = c.match(/\\d+(\\.\\d+)?/g).slice(0, 3).map(Number).map(v => {
        v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const verh = (a, b) => { const x = lum(a), y = lum(b);
      return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    /* Der Grund des Schildes ist durchscheinend; gerechnet wird gegen die
       Farbe, die es im Mittel deckt – nachts den dunklen Grund. */
    const deckend = (bg, unter) => {
      const t = bg.match(/[\\d.]+/g).map(Number); const a = t.length > 3 ? t[3] : 1;
      const u = unter.match(/[\\d.]+/g).map(Number);
      return 'rgb(' + [0, 1, 2].map(i => Math.round(t[i] * a + u[i] * (1 - a))).join(',') + ')';
    };
    const pane = document.querySelector('#karte .leaflet-marker-pane') || document.getElementById('karte');
    const schlechteste = {};
    for (const nacht of [false, true]) {
      document.body.classList.toggle('nacht', nacht);
      let min = Infinity;
      for (const f of zu.FARBEN) {
        const h = document.createElement('span');
        h.className = 'strecken-mass';
        h.style.setProperty('--farbe', f);
        h.innerHTML = '<b>Probe</b><span class="wert">1,57 km</span>';
        pane.appendChild(h);
        const grund = deckend(getComputedStyle(h).backgroundColor, nacht ? 'rgb(13,18,24)' : 'rgb(255,255,255)');
        min = Math.min(min, verh(getComputedStyle(h.querySelector('.wert')).color, grund));
        h.remove();
      }
      schlechteste[nacht ? 'nacht' : 'tag'] = min;
    }
    const k = document.createElement('button');
    k.className = 'knopf primaer'; k.textContent = 'Fertig';
    document.body.appendChild(k);
    const flaeche = getComputedStyle(document.body).getPropertyValue('--flaeche').trim();
    const probe = document.createElement('div'); probe.style.background = flaeche;
    document.body.appendChild(probe);
    const knopf = { umriss: verh(getComputedStyle(k).backgroundColor, getComputedStyle(probe).backgroundColor),
      schrift: verh(getComputedStyle(k).backgroundColor, getComputedStyle(k).color) };
    k.remove(); probe.remove();
    document.body.classList.remove('nacht');
    return JSON.stringify({ ...schlechteste, knopf });`).then(JSON.parse);
  b.pruefe(schildKontrast.tag >= 4.5,
    `Bei Tag hält die Länge im Schild in jeder Farbe ${schildKontrast.tag.toFixed(1)}:1`);
  b.pruefe(schildKontrast.nacht >= 4.5,
    `Nachts hält sie ${schildKontrast.nacht.toFixed(1)}:1`);
  b.pruefe(schildKontrast.knopf.umriss >= 3,
    `Der Hauptknopf steht nachts mit ${schildKontrast.knopf.umriss.toFixed(2)}:1 auf der Fläche`);
  b.pruefe(schildKontrast.knopf.schrift >= 4.5,
    `Seine Schrift hält ${schildKontrast.knopf.schrift.toFixed(1)}:1`);

  b.abschnitt('Nachts trägt jede Streckenfarbe auf der dunklen Karte');
  /* Die Farbfolge der vierten Runde brachte Lila (2,29:1) und Braun (2,02:1)
     an die zweite und fünfte Stelle – gegen die dunkle Fassung der
     Nachtdarstellung fast unsichtbar. Durchgespielt wird jede Farbe der
     Palette an einer echten Strecke: Linien und Farbbalken des Schildes,
     gegen den Grund und gegen die Fassung über der hellsten abgedunkelten
     Kachel. Am Tag bleibt die gespeicherte Farbe stehen. */
  const nachtLinien = await seite.auswerten(`
    const zu = await import('./js/state.js');
    const store = window.fbp.store;
    const vorher = store.projekt.strecken[0].farbe;
    const lum = c => {
      const [r, g, b] = c.match(/\\d+(\\.\\d+)?/g).slice(0, 3).map(Number).map(v => {
        v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const verh = (a, b) => { const x = lum(a), y = lum(b);
      return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const rgb = h => 'rgb(' + [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(', ') + ')';
    /* Die Fassung deckt zu 85 %; darunter liegt die Kachel, die
       brightness(.45) contrast(1.15) aus Weiß zu #717171 macht. */
    const grund = 'rgb(13, 18, 24)', fassung = 'rgb(28, 32, 37)';
    const bild = () => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
    const r = { grund: Infinity, fassung: Infinity, schild: Infinity, linien: 0, schilder: 0,
                schlechteste: '', tagFalsch: [], tagWeiss: Infinity, tagGrund: Infinity,
                tagSchlechteste: '', tagBalken: Infinity, tagPunkt: Infinity };
    for (const f of zu.FARBEN) {
      store.aendern(p => { p.strecken[0].farbe = f; }, 'strecke');
      await bild();
      const pfade = () => [...document.querySelectorAll('#karte path')]
        .filter(p => p.getAttribute('stroke') === f);
      /* Bei Tag trägt die Linie ihre Tagstufe: mindestens 3:1 gegen die
         weiße Fassung und gegen den hellen Kartengrund der TopPlusOpen
         (#e6e6e0 – gemessen am Orange, das mit 2,1:1 darauf verschwand). Das
         Attribut, das Leaflet schreibt und die Druckkarte liest, bleibt die
         gespeicherte Farbe. */
      for (const p of pfade()) {
        const c = getComputedStyle(p).stroke;
        const w = verh(c, 'rgb(255, 255, 255)'), k = verh(c, 'rgb(223, 229, 236)');
        if (Math.min(w, k) < Math.min(r.tagWeiss, r.tagGrund)) r.tagSchlechteste = f + ' → ' + c;
        r.tagWeiss = Math.min(r.tagWeiss, w); r.tagGrund = Math.min(r.tagGrund, k);
        if (p.getAttribute('stroke') !== f) r.tagFalsch.push(f);
      }
      for (const m of document.querySelectorAll('#karte .strecken-fahne')) {
        if (!m.style.getPropertyValue('--farbe').includes(f)) continue;
        const sm = m.querySelector('.strecken-mass');
        r.tagBalken = Math.min(r.tagBalken, verh(getComputedStyle(sm).borderLeftColor, 'rgb(255, 255, 255)'));
      }
      for (const m of document.querySelectorAll('#karte .fbp-istpunkt')) {
        if (!m.style.getPropertyValue('--farbe').includes(f)) continue;
        r.tagPunkt = Math.min(r.tagPunkt, verh(getComputedStyle(m).backgroundColor, 'rgb(255, 255, 255)'));
      }
      document.body.classList.add('nacht');
      for (const p of pfade()) {
        const c = getComputedStyle(p).stroke;
        r.linien++;
        const g = verh(c, grund), h = verh(c, fassung);
        if (Math.min(g, h) < Math.min(r.grund, r.fassung)) r.schlechteste = f + ' → ' + c;
        r.grund = Math.min(r.grund, g); r.fassung = Math.min(r.fassung, h);
      }
      for (const m of document.querySelectorAll('#karte .strecken-fahne')) {
        if (!m.style.getPropertyValue('--farbe').includes(f)) continue;
        r.schilder++;
        const balken = getComputedStyle(m.querySelector('.strecken-mass')).borderLeftColor;
        r.schild = Math.min(r.schild, verh(balken, getComputedStyle(m.querySelector('.strecken-mass')).backgroundColor));
      }
      document.body.classList.remove('nacht');
    }
    store.aendern(p => { p.strecken[0].farbe = vorher; }, 'strecke');
    await bild();
    return JSON.stringify(r);`).then(JSON.parse);
  b.pruefe(nachtLinien.linien >= 10, `Gemessen an ${nachtLinien.linien} Linien und ${nachtLinien.schilder} Schildern`);
  b.pruefe(nachtLinien.grund >= 3,
    `Jede Palettenfarbe hält nachts ${nachtLinien.grund.toFixed(2)}:1 gegen den Grund (schwächste ${nachtLinien.schlechteste})`);
  b.pruefe(nachtLinien.fassung >= 3,
    `Und ${nachtLinien.fassung.toFixed(2)}:1 gegen die Fassung`);
  b.pruefe(nachtLinien.schilder === 0 || nachtLinien.schild >= 3,
    `Der Farbbalken im Schild hält nachts ${nachtLinien.schild.toFixed(2)}:1`);
  b.gleich(nachtLinien.tagFalsch.join(', '), '', 'Gespeichert bleibt die Farbe: das Attribut der Linie ändert sich nicht');
  b.pruefe(nachtLinien.tagWeiss >= 3,
    `Bei Tag hält jede Palettenfarbe ${nachtLinien.tagWeiss.toFixed(2)}:1 gegen die weiße Fassung`);
  b.pruefe(nachtLinien.tagGrund >= 3.3,
    `Und ${nachtLinien.tagGrund.toFixed(2)}:1 gegen den gemessenen Kartengrund (223, 229, 236) mit Reserve (schwächste ${nachtLinien.tagSchlechteste})`);
  b.pruefe(nachtLinien.schilder === 0 || nachtLinien.tagBalken >= 3,
    `Der Farbbalken im Schild hält bei Tag ${nachtLinien.tagBalken.toFixed(2)}:1`);

  b.abschnitt('Fehler- und Warnpille sind bei Tag und Nacht lesbar');
  /* Weiß auf dem Nachtrot hielt 2,51:1, auf dem Nachtorange 2,23:1, und tags
     Weiß auf dem Mahnton 4,24:1. */
  const pillen = await seite.auswerten(`
    const ui = await import('./js/ui.js');
    const lum = c => {
      const [r, g, b] = c.match(/\\d+(\\.\\d+)?/g).slice(0, 3).map(Number).map(v => {
        v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const verh = (a, b) => { const x = lum(a), y = lum(b);
      return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const box = document.getElementById('hinweisbox');
    const r = {};
    for (const nacht of [false, true]) {
      document.body.classList.toggle('nacht', nacht);
      for (const art of ['fehler', 'warnung']) {
        ui.hinweis('Probe', art);
        const st = getComputedStyle(box);
        r[(nacht ? 'nacht-' : 'tag-') + art] = verh(st.color, st.backgroundColor);
      }
    }
    document.body.classList.remove('nacht');
    ui.hinweisAus();
    return JSON.stringify(r);`).then(JSON.parse);
  for (const [fall, wert] of Object.entries(pillen)) {
    b.pruefe(wert >= 4.5, `${fall}: die Schrift hält ${wert.toFixed(2)}:1`);
  }

  b.abschnitt('Die Farbpunkte der Liste tragen dieselbe Stufe wie die Karte');
  /* Nachts standen Lila bei 1,8:1 und Braun bei 1,5:1 gegen die Fläche der
     Liste, weil der Punkt die gespeicherte Farbe trug; tags zeigte die Liste
     Orange (#f57c00), wo die Karte #bd6000 zeichnet. */
  const listenPunkte = await seite.auswerten(`
    const zu = await import('./js/state.js');
    const store = window.fbp.store;
    const vorher = store.projekt.strecken[0].farbe;
    const lum = c => {
      const [r, g, b] = c.match(/\\d+(\\.\\d+)?/g).slice(0, 3).map(Number).map(v => {
        v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const verh = (a, c) => { const x = lum(a), y = lum(c);
      return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const bild = () => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
    const r = { n: 0, nacht: Infinity, schlecht: '', tag: Infinity, tagSchlecht: '', gleichKarte: true };
    for (const f of zu.FARBEN) {
      store.aendern(p => { p.strecken[0].farbe = f; }, 'strecke');
      await bild();
      const punkt = document.querySelector('#strecken-liste article.eintrag .farbpunkt');
      if (!punkt) continue;
      r.n++;
      const tag = getComputedStyle(punkt).backgroundColor;
      const kt = verh(tag, 'rgb(223, 229, 236)');
      if (kt < r.tag) { r.tag = kt; r.tagSchlecht = f + ' → ' + tag; }
      document.body.classList.add('nacht');
      const nacht = getComputedStyle(punkt).backgroundColor;
      const kn = verh(nacht, 'rgb(21, 28, 37)');
      if (kn < r.nacht) { r.nacht = kn; r.schlecht = f + ' → ' + nacht; }
      document.body.classList.remove('nacht');
    }
    store.aendern(p => { p.strecken[0].farbe = vorher; }, 'strecke');
    await bild();
    return JSON.stringify(r);`).then(JSON.parse);
  b.pruefe(listenPunkte.n >= 8, `Gemessen an ${listenPunkte.n} Farben der Palette`);
  b.pruefe(listenPunkte.nacht >= 3,
    `Der Farbpunkt hält nachts ${listenPunkte.nacht.toFixed(2)}:1 gegen die Fläche (schwächste ${listenPunkte.schlecht})`);
  b.pruefe(listenPunkte.tag >= 3.3,
    `Bei Tag ${listenPunkte.tag.toFixed(2)}:1 gegen den Kartengrund – dieselbe Stufe wie die Linie (schwächste ${listenPunkte.tagSchlecht})`);

  b.abschnitt('Der Haltering ist nachts zu sehen');
  /* Der Ring stand nachts im dunklen THW-Blau, 1,32:1 gegen die Karte – wer
     eine Marke hielt, sah nicht, dass sie gegriffen war. */
  const ring = await seite.auswerten(`
    const lum = c => {
      const [r, g, b] = c.match(/\\d+(\\.\\d+)?/g).slice(0, 3).map(Number).map(v => {
        v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const verh = (a, b) => { const x = lum(a), y = lum(b);
      return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const m = [...document.querySelectorAll('#karte .leaflet-marker-icon')]
      .find(x => x.querySelector(':scope > .fbp-punkt:not(.art-start):not(.art-ziel)'));
    if (!m) return JSON.stringify({ gefunden: false });
    document.body.classList.add('nacht');
    m.classList.add('gehalten');
    /* Der Ring ist seit der fünften Runde ein eigenes Element am Kasten der
       Marke (72 px statt einer Kontur von außen 38 px), sein Hof ein Schatten
       zu beiden Seiten. */
    const st = getComputedStyle(m, '::after');
    const kind = getComputedStyle(m.firstElementChild);
    const hof = (st.boxShadow.match(/rgba?\\([^)]*\\)/) || [''])[0];
    const breiten = [...st.boxShadow.matchAll(/0px 0px 0px ([\\d.]+)px/g)].map(x => parseFloat(x[1]));
    const r = { gefunden: true, grund: verh(st.borderTopColor, 'rgb(13, 18, 24)'),
                hof: hof ? verh(st.borderTopColor, hof) : 0,
                marke: verh(st.borderTopColor, kind.backgroundColor),
                durchmesser: parseFloat(st.width),
                /* Start und Ende tragen die Streckenfarbe als Fläche – gegen
                   jede davon hält kein einzelner Ton. Der Hof muss deshalb
                   den Ring zu beiden Seiten säumen, damit er nie an eine Marke
                   oder Kachel stößt, sondern immer an Dunkel. */
                hofReicht: breiten.length === 2 && /inset/.test(st.boxShadow) &&
                  Math.min(...breiten) >= 3 };
    m.classList.remove('gehalten');
    document.body.classList.remove('nacht');
    return JSON.stringify(r);`).then(JSON.parse);
  b.pruefe(ring.gefunden, 'Eine geplante Marke ist auf der Karte');
  b.pruefe(ring.grund >= 3, `Der Ring hält nachts ${(ring.grund || 0).toFixed(2)}:1 gegen den Grund`);
  b.pruefe(ring.hof >= 3, `Und ${(ring.hof || 0).toFixed(2)}:1 gegen seinen dunklen Hof`);
  b.pruefe(ring.marke >= 3, `Und ${(ring.marke || 0).toFixed(2)}:1 gegen die Marke`);
  b.pruefe(ring.hofReicht, 'Der Hof säumt den Ring zu beiden Seiten – auch an Start und Ende steht er auf Dunkel');
  b.pruefe(ring.durchmesser >= 64,
    `Der Ring misst ${ring.durchmesser} px und steht damit um die Handschuhkuppe herum, nicht unter ihr`);

  b.abschnitt('Gewählt und aktiv sind nachts zu sehen, gebaute Punkte tragen die Nachtstufe');
  /* Der Hof um den gewählten Punkt war ein festes, blasses THW-Blau
     (1,3:1 gegen den Nachtgrund), der aktive Strich des quergestellten
     Umschalters das dunkle (1,15:1), und die gebauten Punkte kannten keine
     Nachtstufe. Gemessen wird, was die Karte rechnet – nicht die Variable. */
  const nachtMarken = await seite.auswerten(`
    const lum = c => {
      const [r, g, b] = c.match(/\\d+(\\.\\d+)?/g).slice(0, 3).map(Number).map(v => {
        v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const verh = (a, b) => { const x = lum(a), y = lum(b);
      return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const farben = t => [...t.matchAll(/rgba?\\([^)]*\\)/g)].map(x => x[0]);
    const r = {};
    document.body.classList.add('nacht');
    const m = document.querySelector('#karte .fbp-punkt:not(.art-start):not(.art-ziel)');
    if (m) {
      r.gefunden = true;
      for (const art of ['gewaehlt', 'aktiv']) {
        m.classList.add(art);
        const f = farben(getComputedStyle(m).boxShadow);
        r[art] = verh(f[1], 'rgb(26, 32, 40)');
        r[art + 'Saum'] = f[0];
        m.classList.remove(art);
      }
    }
    const aw = document.querySelector('.ansicht-wechsel .aw.aktiv');
    r.strich = aw ? verh(getComputedStyle(aw).borderLeftColor, 'rgb(13, 18, 24)') : 0;
    const probe = document.createElement('span');
    probe.className = 'bz-marke bz-offen'; probe.textContent = 'offen';
    document.body.appendChild(probe);
    r.marke = parseFloat(getComputedStyle(probe).fontSize);
    probe.remove();
    const ist = document.querySelector('#karte .fbp-istpunkt');
    if (ist) {
      const st = getComputedStyle(ist);
      r.ist = { fuellung: verh(st.backgroundColor, 'rgb(13, 18, 24)'),
                schrift: verh(st.color, st.backgroundColor), groesse: parseFloat(st.fontSize),
                nachtstufe: /--farbe-nacht/.test(ist.getAttribute('style') || '') };
    }
    document.body.classList.remove('nacht');
    return JSON.stringify(r);`).then(JSON.parse);
  b.pruefe(nachtMarken.gefunden, 'Eine geplante Marke ist auf der Karte');
  b.pruefe(nachtMarken.gewaehlt >= 3,
    `Der Hof des gewählten Punkts hält nachts ${(nachtMarken.gewaehlt || 0).toFixed(2)}:1`);
  b.pruefe(nachtMarken.aktiv >= 3,
    `Der des aktiven ${(nachtMarken.aktiv || 0).toFixed(2)}:1`);
  b.pruefe(nachtMarken.strich >= 3,
    `Der aktive Strich des Umschalters (quer: links) hält nachts ${(nachtMarken.strich || 0).toFixed(2)}:1`);
  b.pruefe(nachtMarken.marke >= 11, `Die Baustandsmarke misst ${nachtMarken.marke} px (mindestens 11)`);
  b.pruefe(!!nachtMarken.ist, 'Ein gebauter Punkt ist auf der Karte');
  if (nachtMarken.ist) {
    b.pruefe(nachtMarken.ist.nachtstufe, 'Er trägt die Nachtstufe seiner Farbe');
    b.pruefe(nachtMarken.ist.fuellung >= 3,
      `Seine Füllung hält nachts ${nachtMarken.ist.fuellung.toFixed(2)}:1 gegen den Grund`);
    b.pruefe(nachtMarken.ist.schrift >= 4.5,
      `Und das Kürzel darin ${nachtMarken.ist.schrift.toFixed(2)}:1 auf der Füllung`);
    b.pruefe(nachtMarken.ist.groesse >= 11, `Es misst ${nachtMarken.ist.groesse} px (mindestens 11)`);
  }

  b.abschnitt('Die Lagekarte nennt den Lagestand mit Uhrzeit');
  /* Zwei Lagekarten desselben Tages waren an der Wand nicht zu unterscheiden:
     der Kopf trug nur das Datum. */
  await seite.auswerten(`const m = await import('./js/bauauftrag.js'); m.oeffneLagekarte(); return true;`);
  await seite.warteAuf('!!document.querySelector("#druck .blatt")', 20000);
  const lagestand = await seite.auswerten(
    `return document.querySelector('#druck .bl-lagestand')?.textContent || '';`);
  b.pruefe(/^\d{6}[A-Z]{3}\d{2}$/.test(lagestand),
    `Der Kopf trägt den Lagestand als Datum-Zeit-Gruppe (${lagestand || 'fehlt'})`);
  await nachweisZu();

  b.abschnitt('Die übrigen Ausgabewege laufen weiter');
  for (const [name, ruf] of [
    ['GeoJSON', 'geoJSONExportieren()'], ['GPX', 'gpxExportieren()'],
    ['KML', 'kmlExportieren()'],
    ['CSV', 'csvExportieren(window.fbp.store.projekt.strecken[0].id)']
  ]) {
    const ergebnis = await seite.auswerten(`
      const io = await import('./js/io.js');
      try { await io.${ruf}; return 'ok'; } catch (e) { return e.message; }`);
    b.gleich(ergebnis, 'ok', `${name} lässt sich ausgeben`);
  }

  // ------------------------------------------------------------ Konsole

  b.abschnitt('Die Konsole bleibt still');
  /* Die Fälle zum vollen Speicher lassen setItem absichtlich scheitern; die
     Anwendung meldet das auf der Konsole, und das ist hier der erwartete Weg. */
  const fehler = seite.fehlermeldungen().filter(f => !/QuotaExceededError: voll/.test(f.text));
  b.pruefe(fehler.length === 0,
    fehler.length ? `Fehler in der Konsole: ${fehler.map(f => f.text).join(' | ')}`
                  : 'Kein Fehler und keine Ausnahme');
} catch (e) {
  /* Ein abgebrochener Lauf ist ein durchgefallener: ohne diese Zeile stünde
     am Ende „Prüfung bestanden“, obwohl die Hälfte nie gelaufen ist. */
  b.pruefe(false, 'Lauf abgebrochen: ' + e.message);
  console.error('\nLauf abgebrochen:', e.message);
  await seite.bildschirmfoto(join(WURZEL, 'pruefung-abbruch.png')).catch(() => {});
  process.exitCode = 1;
} finally {
  b.abschluss();
  await browser.beenden();
  await server.schliessen();
}
