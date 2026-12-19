# Prüfbericht: gewerbliche Dienstleistungen

Repository: FMBauplaner (fmbauplaner.app). Stand: 2026-12-19. Dieser Bericht ist ein Arbeitspapier für die Durchsicht und wird nicht mit der Website ausgeliefert. Er ersetzt keine Rechtsberatung.

Ziel der Änderung: Die Anwendung bleibt freie Software und kostenlos. Daneben bietet Johannes Rudolph Dienstleistungen gewerblich an. Aussagen, die dem widersprachen, sind berichtigt; an Lizenz, Funktionsumfang und Datenflüssen der Anwendung hat sich nichts geändert.

## Festgestellte Lizenz

EUPL-1.2 (`LICENSE`), Copyright © 2026 Johannes Rudolph laut README. `LICENSE` und `LIZENZEN.md` unverändert. Keine Lizenzhinweise Dritter geändert, keine Abhängigkeit hinzugefügt, keine Lizenzschlüssel, Bezahlschranken, Werbung, Anmeldung oder Telemetrie eingeführt.

## Geänderte Dateien

- README.md
- dienstleistungen.html (neu)
- impressum.html
- datenschutz.html
- autor/index.html
- css/seite.css
- sitemap.xml

## Frühere widersprüchliche Aussagen

- `impressum.html`: „privates, nicht gewerbliches Projekt“.
- `autor/index.html`: „ohne kommerzielles Interesse“, „privates, nicht gewerbliches Projekt“, in JSON-LD und FAQ „privates Projekt“.
- Fußzeilen der Textseiten: „unabhängiges, privates Projekt“.

## Umgesetzte Änderungen

- Seite `dienstleistungen.html` im Aufbau der übrigen Textseiten, in `sitemap.xml` eingetragen.
- Fußzeilen von Impressum, Datenschutz, Autor und der neuen Seite: Verweis „Dienstleistungen“; Wortlaut „unabhängiges Projekt von Johannes Rudolph“.
- Autorenseite: Text, FAQ und strukturierte Daten berichtigt, ein Absatz zum Angebot.
- Impressum und Datenschutzerklärung (neuer Abschnitt 8 „Kontakt per E-Mail“).
- Die Anwendung selbst (`index.html`, alles unter `js/`, `sw.js`) ist unverändert. Ein Eintrag im Dateimenü wurde versucht und wieder entfernt, weil er die Geräteprüfung verschlechterte. Folge: Die neue Seite steht nicht in der Vorhalteliste des Offline-Wächters und ist ohne Netz nur erreichbar, wenn sie schon einmal geladen wurde.
- Die Seite nennt keine Preise, keine zugesagten Reaktionszeiten oder Verfügbarkeiten und keine Zertifikate. Sie trennt Lizenzrechte von vertraglich vereinbarten Leistungen und enthält den Unabhängigkeitshinweis (kein Angebot des THW, des BBK oder anderer genannter Stellen).
- Kontakt ausschließlich über einen mailto-Verweis; die Website erhebt dadurch keine neuen Daten.

## Fehlende Geschäftsangaben

Nichts davon wurde erfunden oder als Platzhalter veröffentlicht. Vor dem Start des Angebots zu klären und danach im Impressum nachzutragen:

- Bezeichnung, unter der das Gewerbe geführt wird. Die Seiten nennen nur „Johannes Rudolph“. Ob das angemeldete Gewerbe einen anderen Namen trägt oder über eine Gesellschaft läuft (und dann mit Rechtsform, Vertretungsberechtigten und Registereintrag zu nennen wäre), ist aus den Repositories nicht zu erkennen. „WattnPapa“ wird nirgends als Unternehmen bezeichnet.
- Umsatzsteuer-Identifikationsnummer nach § 27a UStG oder Wirtschafts-Identifikationsnummer, falls vorhanden (§ 5 Abs. 1 Nr. 6 DDG). Bei Kleinunternehmerregelung entfällt die Angabe; welcher Fall gilt, ist nicht bekannt. Die persönliche Steuernummer gehört nicht ins Impressum.
- Handelsregister oder anderes Register samt Nummer, falls eingetragen (§ 5 Abs. 1 Nr. 4 DDG).
- Zweiter Weg für eine schnelle Kontaktaufnahme neben der E-Mail-Adresse (§ 5 Abs. 1 Nr. 2 DDG, üblich: Telefonnummer). Heute steht nur die E-Mail-Adresse dort.
- Ladungsfähige Geschäftsanschrift. Veröffentlicht ist die bestehende Anschrift; ob sie die des Gewerbes ist, wurde nicht geprüft.
- Geschäftliche E-Mail-Adresse. Auf ausdrückliche Entscheidung bleibt `johannes.rudolph@thw-oldenburg.de` auch für Anfragen zu Dienstleistungen stehen, siehe „Rechtlich zu prüfen“.
- Hinweis nach § 36 VSBG zur Verbraucherschlichtung, falls sich das Angebot auch an Verbraucher richtet. Die Seite spricht Behörden, Organisationen und Unternehmen an; ein Hinweis fehlt.
- Angaben zu einer Berufs- oder Betriebshaftpflicht werden nicht gemacht und sind für diese Tätigkeit nach DDG nicht vorgeschrieben.

## Mögliche Lizenzfragen

- `vendor/libheif` steht unter LGPL-3.0-or-later und bringt libde265 (HEVC) mit. Die LGPL erlaubt gewerbliche Nutzung; zu beachten bleiben die Pflichten bei Weitergabe (Quelltextangebot, Austauschbarkeit) und die Patentlage von HEVC, sobald die Anwendung im Auftrag bei Kunden bereitgestellt wird.
- Leaflet (BSD-2-Clause), mgrs (MIT), qrcode-generator (MIT), Roboto Slab (Apache-2.0), Taktische Zeichen (CC0-1.0 bzw. CC BY 4.0 für die Quellen): keine Einschränkung gewerblicher Nutzung.
- Kartendienste werden vom Browser des Anwenders abgerufen. Esri World Topographic Map und World Imagery: Nutzungsbedingungen von Esri sehen für gewerbliche Verwendung in der Regel ein Konto oder eine Lizenz vor. OpenStreetMap- und OpenTopoMap-Kachelserver, Overpass und Nominatim haben Nutzungsrichtlinien, die starke oder gewerbliche Last ausschließen können. Für eine Bereitstellung bei Kunden einzeln prüfen; BKG-Dienste (dl-de/by-2-0) und Copernicus-Daten sind bei Namensnennung frei.
- GoatCounter (gehostete Zählung unter `*.goatcounter.com`): Der Quellcode steht unter EUPL-1.2, der gehostete Dienst ist aber laut seinen Bedingungen in der kostenlosen Stufe für nicht kommerzielle Nutzung gedacht. Seit die Website ein gewerbliches Angebot bewirbt, ist zu prüfen, ob ein bezahlter Tarif oder eine eigene Instanz nötig ist. Die Bedingungen wurden hier nicht abgerufen.

## Rechtlich zu prüfen

- Impressum insgesamt gegen § 5 DDG und § 18 Abs. 2 MStV, sobald die fehlenden Angaben vorliegen.
- E-Mail-Adresse `johannes.rudolph@thw-oldenburg.de`: Sie liegt auf einer Domain des THW-Ortsverbands und dient jetzt auch gewerblichen Anfragen. Das läuft der Trennung von Ehrenamt und Gewerbe entgegen, die die Seiten zusagen, kann als Nähe zum THW gelesen werden und berührt möglicherweise Vorgaben des THW zur Nutzung dienstlicher Postfächer. Wer das Postfach betreibt und ob es dafür einen Auftragsverarbeitungsvertrag braucht, ist offen. Empfehlung: eigene geschäftliche Adresse; sie steht je Repository an wenigen Stellen (Suche nach `thw-oldenburg.de`).
- Abschnitt „Kontakt per E-Mail“ der Datenschutzerklärung (Art. 6 Abs. 1 lit. f und lit. b DSGVO, Löschung nach Erledigung): Aufbewahrungsfristen für Geschäftspost nach § 147 AO und § 257 HGB sind nur allgemein als „Aufbewahrungspflicht“ erwähnt.
- Verhältnis zur Nebentätigkeit: ob Arbeitgeber oder THW die gewerbliche Tätigkeit genehmigen oder angezeigt bekommen müssen, liegt außerhalb der Repositories.
- EUPL-1.2 und beauftragte Erweiterungen: Die Seite sagt, über das Einfließen in die freie Fassung werde „im Einzelfall vereinbart“. Wird eine Erweiterung an den Auftraggeber weitergegeben, gilt für das abgeleitete Werk die Copyleft-Klausel der EUPL (Art. 5); als alleiniger Rechteinhaber kann Johannes Rudolph daneben anders lizenzieren. Das setzt voraus, dass fremde Beiträge (Pull Requests) keine eigenen Rechte Dritter im Code hinterlassen haben. Eine Beitragsvereinbarung (CLA/DCO) gibt es nicht.
- Vertragsmuster (AGB, EVB-IT-Tauglichkeit, Haftung, Auftragsverarbeitung bei Betrieb für Kunden) existieren nicht und waren nicht Teil dieser Arbeit.
- Unabhängigkeitshinweis und Nennung von THW, BBK und anderen Organisationen: Formulierung vorhanden, markenrechtliche Bewertung der Namensnennung (§ 23 MarkenG) steht aus.
- Esri-Kacheln und OSM-Dienste im Rahmen bezahlter Bereitstellung oder Schulung.
- Die Anwendung zitiert KatS-Dv 861, THW-Ausbildungshandbuch Kabelbau und das Handbuch Feldfernkabelbau mit Fundstellen; der Materialkatalog stammt aus einem Bogen im THW-Extranet. Zitate von Werten und Regeln sind unkritisch, die Übernahme des Katalogs aus einer nicht öffentlichen Quelle sollte mit dem THW geklärt sein.

## Testergebnisse

- Keine Testsuite im Repository.
- `node scripts/geraete-pruefen.mjs`: Ausgangsstand 17 Befunde (überwiegend „freie Kartenfläche“, laut CLAUDE.md derzeit zulässig). Mit dem zwischenzeitlichen Menüeintrag kam ein Befund dazu, deshalb wurde er entfernt. Auf dem Endstand, in dem keine von der Prüfung gemessene Datei mehr vom Ausgangsstand abweicht, ist die Prüfung nicht erneut gelaufen.
- `node scripts/offline-pruefen.mjs`: dieselben Fehlschläge mit und ohne die Änderungen (Kachel- und Statusleistenfälle, in der Prüfumgebung ohne Zugang zu den Kachelservern).
- Sichtprüfung von `dienstleistungen.html` und `autor/` im Chromium, keine Konsolenfehler. Nicht in Firefox geprüft.
- Nicht gelaufen: `baumodus-pruefen.mjs`, `zeichen-pruefen.mjs` (unberührte Bereiche).
- Dieser Bericht liegt unter `.github/`, weil der Workflow das Wurzelverzeichnis veröffentlicht und `upload-pages-artifact` nur `.git` und `.github` auslässt. Auf GitHub selbst ist er wie jede Datei des öffentlichen Repositorys lesbar.
- `LICENSE` laut `git diff` unverändert.
- Nichts wurde veröffentlicht: kein Merge nach `main`, kein Release, kein Deployment. Die Änderungen liegen auf dem Branch `claude/practical-shannon-t3rxa6`.
