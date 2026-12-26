# FMBauplaner

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-wattnpapa-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/wattnpapa)

**[fmbauplaner.app](https://fmbauplaner.app)**

GIS-Planungswerkzeug für den **Fernmeldebau**, ausgelegt auf die Arbeitsweise des THW.
Strecken werden auf der Karte geplant, die Längen stehen direkt an der Trasse, und
für jede Strecke lässt sich ein druckfertiger **Bauauftrag** für den Fernmeldebautrupp
ausgeben – A4 oder A3, hoch oder quer, in Farbe oder Schwarz-Weiß. Für die
Führungsstelle gibt es dieselbe Lage als **Lagekarte** auf einem einzelnen Blatt
bis A0 oder in freiem Maß. Was der Trupp draußen daraus gemacht hat, hält er im
Baumodus fest und bringt es als **Baudokumentation** zurück – als viertes Blatt
und als Meldung an den Planer.

Die Anwendung läuft vollständig im Browser. Es gibt keinen Server, keine Anmeldung
und kein Benutzerkonto: alle Planungen liegen im lokalen Speicher des Browsers und
verlassen das Gerät nicht. Nach außen gehen nur die Kartenkacheln, die der Browser bei
den Kartenanbietern abruft, und ein anonymer Zählimpuls beim Start – siehe
[Datenschutz](#datenschutz).

---

## Funktionsumfang

**Strecken planen**
- Beliebig viele benannte Strecken, jede mit eigener Farbe
- Teillängen an jedem Abschnitt und Name samt Gesamtlänge an der Strecke – dauerhaft sichtbar
- Das Schild mit Name und Länge lässt sich von der Trasse abrücken: es sucht sich dann einen
  freien Platz neben dem Verlauf, weicht den Nachbartrassen und den übrigen Schildern aus und
  zeigt mit einem Pfeil zurück auf seine eigene Trasse (Kartenoptionen und Druckdialog der
  Lagekarte)
- Punktarten: Anfangspunkt, Trassenpunkt, Muffe, Verteiler, Querung, Mast, Kabelreserve, Endpunkt
- Die Bezeichnung eines Punktes steht als Schild unter seiner Marke – auf der Karte, im
  Bauauftrag und auf der Lagekarte; abschaltbar über die Kartenoptionen und im Druckdialog
- Kabelreserve mit Länge am Punkt (Vorgabe 10 m, je Punkt anpassbar) – sie geht in
  Kabelbedarf und Trommelzahl ein; die Vorschrift verlangt an Anfangs- und Endstelle
  20 bis 30 m (KatS-Dv 861, 6.5.1)
- Querungen mit Art (Straße, Bahn, Gewässer, Freileitung …) und Bauweise am Hindernis:
  Überbau (Ü), Unterbau (U) oder an einem Bauwerk entlang – auf der Karte als Buchstabe
  in der Raute, mit Zeitansatz je Querung
- Querungsprüfung gegen OpenStreetMap: auf Knopfdruck sucht die Anwendung entlang der
  Trasse nach Freileitungen, Bahnstrecken und Umspannwerken. Jede gefundene Kreuzung
  lässt sich als Querungspunkt mit vorbelegter Art übernehmen; wo der Mindestabstand
  zu einem Hochspannungsmast (20 m) oder einem Umspannwerk (300 m) unterschritten
  wird, steht ein Hinweis. Der Befund ist ein Vorschlag: Hochspannungsleitungen sind
  in OpenStreetMap weitgehend vollständig verzeichnet, Ortsnetz-Freileitungen nicht,
  und die Höhe einer Leitung über Grund steht in keiner Quelle
- Punkte verschieben, Zwischenpunkte über Griffe einfügen, Richtung umkehren
- Leitungsart (Feldkabel, Feldfernkabel, LWL, Netzwerk, Koax, Strom), Verlegeart,
  Bauzuschlag, Trommellänge und Verlegeleistung je Strecke
- Trommelzahl abweichend von der Rechnung eintragbar, wenn mehr Material gebraucht
  wird, als aus der Trasse folgt; Seitenleiste und Bauauftrag nennen dann beide Zahlen
- WLAN-Richtfunk als gestrichelte Funkstrecke – ohne Trommeln und Bauansatz
- Für die Funkstrecke die Angaben des Vordrucks „Einzelauftrag Richtfunkstrecke WLAN“:
  je Aufbauplatz Einheit mit Ansprechpartner, Erreichbarkeit und Rufname, Adresse,
  Geländehöhe (auf Knopfdruck aus der Karte) und Antennenhöhe; für die Strecke
  Access Point, Antenne, Frequenzband, Bandbreite, Kanal, MIMO, Polarisation und
  Modulation. Koordinate, Distanz, Abstrahlrichtung und die Bruttodatenrate der
  Funkschnittstelle rechnet das Programm
- Zu jeder Funkstrecke ein Geländeschnitt mit Sichtlinie, erster Fresnelzone und
  Freihaltemaß – und darin nicht nur das Gelände, sondern auch, was darauf steht:
  Bewuchs und Bebauung aus dem Copernicus-Oberflächenmodell (rund 30 m), aus
  OpenStreetMap-Gebäuden mit eingetragener Höhe oder Geschosszahl und aus Wald- und
  Gehölzflächen mit angenommener Bestandshöhe. Geprüft wird gegen diese Oberfläche,
  gezeichnet werden beide Verläufe getrennt. Was angenommen und nicht gemessen ist,
  steht im Urteil dabei; Freileitungen, Masten und einzelne Bäume stehen in keiner
  dieser Quellen und bleiben Sache der Erkundung
- **Funksicht** von jedem Aufbauplatz aus als Fläche auf der Karte, in drei Stufen:
  frei (Sichtlinie und 60 % der ersten Fresnelzone über dem Gelände), eingeschränkt
  (nur die Sichtlinie frei – dort hilft ein höherer Mast) und verdeckt. Dazu
  **Masthöhe bis hierhin**: einen Ort antippen und ablesen, ab welcher Antennenhöhe
  er mit dem Freiraum der Richtfunkplanung frei wird – oder dass kein Mast reicht
- **Zwischenstandort suchen**, wenn das Gelände die direkte Strecke verdeckt: die
  Funksicht wird von beiden Aufbauplätzen gerechnet, die Schnittmenge liegt als
  Fläche auf der Karte, und je zusammenhängendem Bereich steht ein nummerierter
  Kandidat mit den Längen beider Teilstrecken. Ein gewählter Kandidat lässt sich
  als zwei Funkstrecken A–R und R–B anlegen; die Angaben der Enden wandern mit,
  der Zwischenstandort bekommt die angenommene Masthöhe. Gerechnet wird über
  nacktem Gelände – der Kandidat ist ein technischer Vorschlag, keine Standortwahl;
  erst der Geländeschnitt der Teilstrecken prüft gegen Bewuchs und Bebauung

**Relaisstellen des Sprechfunks planen**
- Standorte des BOS-Sprechfunks als eigene Planungsobjekte: 4-m-Band und 2-m-Band
  (analog FM) sowie TETRA DMO für den netzunabhängigen Digitalfunk
- Je Relaisstelle Kanal, Antennenhöhe über Grund, Mast, Trupp und das taktische Zeichen;
  die Geländehöhe holt das Programm aus dem Höhenmodell
- **Ausbreitung und Funkschatten** als Fläche auf der Karte, in drei Zonen: freie Sicht
  (unter 6 dB), Randbereich (6 bis 15 dB) und Funkschatten. Gerechnet wird die Sichtlinie
  mit Erdkrümmung (k = 4/3) und dazu die Beugungsdämpfung an der verdeckenden Kante nach
  ITU-R P.526 – Geometrie, keine Sendeleistung und keine Empfängerschwelle
- **Bewuchs und Bebauung verdecken mit** (abschaltbar): die Kante ist die Oberfläche aus
  dem Copernicus-Modell, nicht der nackte Boden – im 2-m- und 4-m-Band ist der Wald kein
  Nebenumstand. Der Boden, auf dem die Gegenstelle steht, bleibt das Gelände: wer im Wald
  funkt, steht unter den Bäumen und nicht auf ihnen. Steht der Mast selbst im Bestand,
  sagt das Programm es, statt eine schwarze Karte ohne Erklärung zu zeigen
- Die Höhe der Gegenstelle ist wählbar: Handfunkgerät am Mann (1,5 m), Fahrzeugantenne
  (2,5 m) oder eine zweite Relais- bzw. Feststation. Sie ist nach der eigenen Masthöhe
  die stärkste Stellschraube der Fläche
- **Masthöhe rückwärts:** einen Ort auf der Karte anklicken und ablesen, ab welcher
  Antennenhöhe er in der freien Zone liegt – oder dass dafür kein Mast mehr reicht
- **Überdeckung** aller Relaisstellen gemeinsam, mit dem versorgten Flächenanteil in km²
- Maße des λ/4-Rundstrahlers zum Ablängen: Länge zur Bandmitte und die Spanne über das
  ganze Band, dazu der Hinweis auf die nötige Gegengewichtsfläche
- Funkhorizont aus eigener Masthöhe und Gegenstelle – eine obere Schranke ohne
  eine einzige Höhenkachel
- Relaisstellen und ihre Flächen kommen auf die Lagekarte, in GeoJSON, KML und GPX
  und in den geteilten Link

**Einsatzabschnitte** (freiwillig)
- Strecken und taktische Zeichen zu benannten Einsatzabschnitten mit Leitung und
  eigener Farbe zusammenfassen
- Bis zu vier Ebenen tief gliedern – Einsatzabschnitt, Unterabschnitt und so fort,
  wie die Führungsorganisation des Einsatzes; Sammelauftrag, Lagekarte und Datei
  eines Abschnitts nehmen seine Unterabschnitte mit
- Nicht zugeteilte Zeichen gehören allen: sie erscheinen in jedem Abschnitt, auf
  dessen Karten und in dessen Datei – das gemeinsame Lagebild bleibt überall stehen
- Ganze Abschnitte auf der Karte ein- und ausblenden; der Schalter jedes einzelnen
  Elements bleibt davon unberührt
- Einen Abschnitt als eigene Planungsdatei sichern: der Empfänger lädt nur seinen
  Ausschnitt und arbeitet darin weiter
- Auflösen entfernt nur die Gliederung – Strecken und Zeichen bleiben erhalten

**Rechengrößen**
- Trassenlänge als geodätische Direktstrecke (Vincenty auf WGS84) zwischen den Punkten
- Kabelbedarf = Trassenlänge + Bauzuschlag + Kabelreserven
- Anzahl benötigter Trommeln, Muffen, Querungen und ein Richtwert für die Bauzeit:
  Kabelbedarf durch Verlegeleistung plus Zeitansatz der Querungen (Überbau 45 min,
  Unterbau 60 min, Bauwerk 20 min, sonst 10 min – je Punkt anpassbar)
- Bei Stromleitungen: Leiterquerschnitt aus angeschlossener Last (kW oder A), Netzform
  (230 V 1~, 400 V 3~, 24 V, 12 V), Leistungsfaktor und zulässigem Spannungsfall

**Taktische Zeichen**
- 894 Zeichen aus der Sammlung [jonas-koeritz/Taktische-Zeichen](https://github.com/jonas-koeritz/Taktische-Zeichen)
  in 36 Kategorien — darunter 108 allein für das Fernmeldewesen: Feldkabel, Kabelbau,
  Richtfunk, Fernsprechvermittlungen, die FuG-Reihe, Netztechnik
- Auswahl nach Kategorie oder über die Suche im gesamten Bestand
- Drehung, Größe und freie Beschriftung je Zeichen
- SVG: scharf in jeder Zoomstufe; für den Schwarz-Weiß-Druck bringt die Sammlung
  eine eigene Druckfassung mit

**Flächen und Aufbauplatz**
- Grundrisse maßstäblich auf der Karte: FüKomKW und Anhänger FüLa jeweils aufgebaut,
  Zelt SG 300, der Aufbauplatz der Führungsstelle (ca. 25 × 15 m) und freie Flächen
  mit eigenen Maßen – die Maße nach dem Erkundungsblatt „Aufbauplatz THW-FüSt“
- Dazu Container mit 10, 20 und 40 Fuß (ISO 668), Toilettenkabinen und Bauzaun,
  umlaufend oder als gerade Reihe, die Füße im Abstand der 3,50-m-Felder
- Anschlüsse als Symbol in fester Größe: Abholpunkte für Strom und Wasser,
  Einleitpunkte für Abwasser, jeweils mit Anschlussart (CEE, Hydrant, Kupplung …)
  und frei beschriebener Kapazität; in GeoJSON und KML als Punkt
- Baustromverteiler als eigener Anschluss; beim Zeichnen einer Strecke rastet der
  Trassenpunkt auf einem angetippten Anschluss ein und trägt ihn als „von“ und „nach“
  ein – so entsteht die Stromleitung vom Abholpunkt zum Verteiler
- Die beiden Aufstellungen des Blatts (Fahrzeug, ein oder zwei Anhänger, Zelt) mit
  einem Klick Kante an Kante; sie bleiben beim Verschieben und Drehen zusammen
- Stilisierte Draufsicht je Art, Drehen am Griff auf der Karte, Maße und Farbe je Fläche
- Herausgezoomt bleibt eine kleine Marke – gezeichnet wird nie größer als wirklich
- Erscheinen im Bauauftrag, auf der Lagekarte und als Polygon in GeoJSON und KML

**Bilder vom Bauort**
- Lichtbilder vom Telefon setzen sich an ihren Aufnahmeort: Ortsangabe, Aufnahmezeit
  und Blickrichtung kommen aus dem EXIF-Block der Datei
- Auf der Karte ein kleiner Punkt; beim Überfahren geht die Aufnahme auf, ein Klick
  zeigt sie groß
- Das Auge am Bild nimmt es einzeln von der Karte; der Haken „Bildmarken“ in den
  Kartenoptionen alle auf einmal, ohne die Augen zu verstellen
- Auswählen über den Reiter „Bilder“ – am Telefon öffnet das unmittelbar die
  Fotoauswahl – oder aus einem Ordner auf die Karte ziehen
- **HEIC** wird gelesen, auch aus dem Dateisystem eines Rechners: dafür liegt
  libheif als WebAssembly unter `vendor/libheif/` und wird nachgeladen, sobald
  eine HEIC-Datei ankommt (siehe `LIZENZEN.md`)
- Bilder ohne Ortsangabe der Kamera bleiben erhalten und lassen sich von Hand auf
  der Karte setzen
- Ein von der Kamera aufgezeichneter Ort ist gegen Verschieben gesichert – er ist
  eine Messung; geändert wird er nur ausdrücklich über „Ort von Hand setzen“.
  Von Hand gesetzte Orte lassen sich auf der Karte weiter verschieben
- Blickrichtung der Aufnahme als kleine Spitze am Kartenpunkt, wenn die Kamera
  sie mitgeschrieben hat
- Beim Hinzufügen auf die lange Kante 1600 px gebracht und im Bildspeicher des
  Browsers (IndexedDB) abgelegt, nicht im `localStorage` – die Sicherungsdatei
  nimmt sie mit auf
- Nicht Bestandteil von Bauauftrag, Lagekarte, GeoJSON, GPX und KML

**Eigener Speicher** (freiwillig, Datei → Eigener Speicher)
- Planungen zusätzlich in einem Ablageort ablegen, der dem Nutzer gehört: ein Ordner
  auf dem Gerät, Dropbox, OneDrive, Nextcloud oder anderes WebDAV, ein S3-kompatibler
  Speicher oder Google Drive
- Der Gerätespeicher bleibt die Wahrheit: gearbeitet wird immer lokal, hochgeladen
  wird, wenn Netz da ist. Am Bauort gibt es keines – dort muss die Anwendung
  vollständig arbeiten
- Ein Ordner je Planung mit `planung.json` und den Lichtbildern einzeln daneben, im
  Ordner `fmbauplaner.app`. Der Ordnername trägt Namen und Kennung; wer ihn umbenennt,
  verliert die Planung nicht
- Geschrieben wird nur gegen die zuletzt gesehene Marke der Datei. Hat ein zweites
  Gerät dazwischen geschrieben, wird nicht zusammengeführt, sondern gefragt – und
  keiner der beiden Stände geht dabei verloren
- Ein sichtbarer Stand in der Kopfzeile: gesichert mit Uhrzeit, ausstehend, Fehler
- Solange keine Verbindung eingerichtet ist, wird kein Modul eines Anbieters geladen
  und nichts übertragen. Was übertragen wird und wer darüber entscheidet, steht im
  Einrichtungsgang und in `datenschutz.html`; die Überlegungen dahinter in
  [`CLOUD.md`](CLOUD.md)

**Zeichengruppen** (freiwillig)
- Taktische Zeichen zu benannten Gruppen mit eigener Farbe zusammenfassen –
  „Gefahrenstellen“, „Kräfte“, „Fernmeldemittel“
- Ganze Gruppen auf der Karte und im Bauauftrag ein- und ausblenden; der Schalter
  jedes einzelnen Zeichens bleibt davon unberührt
- Sie liegen quer zum Einsatzabschnitt: der sagt, wer zuständig ist, die Gruppe,
  was zusammengehört – ein Zeichen kann beides tragen
- Im KML-Export wird jede Gruppe ein eigener Ordner, in Google Earth ebenso schaltbar
- Auflösen entfernt nur die Gliederung – die Zeichen bleiben erhalten

**Koordinaten in MGRS und GPS**
- Laufende Anzeige von MGRS und GPS unter der Karte
- Je Punkt abrufbar: MGRS (1 m und 10 m), UTM, Grad/Dezimalminuten, Grad/Minuten/Sekunden,
  Dezimalgrad – zum Kopieren
- Eingabefeld erkennt alle diese Formate und springt die Koordinate an
- Zuschaltbares UTM-Kilometergitter (UTMREF/MGRS) mit Randzahlen – auf der
  Arbeitskarte wie auf dem gedruckten Bauauftrag; Maschenweite je nach Maßstab
  100 m bis 100 km, 100-km-Quadrat und Weite stehen in der Kartenecke

**Bauauftrag als PDF**
- Blatt 1: Kopf- und Stammdaten, Karte mit hervorgehobener Trasse, Nordpfeil,
  Maßstabsleiste mit Maßstabsangabe, Übersichtskarte, Zeichenerklärung, Kennzahlenband
- Blatt 2: Punkttabelle mit MGRS, GPS, Teilstrecke, Summe und Richtung;
  Materialbedarf; Merksätze zum Bau mit Quelle und Gliederungsnummer;
  Auftragstext; Unterschriftenfelder
- Fachliche Grundlage sind die KatS-Dv 861 Feldkabelbau (1990) und das
  THW-Ausbildungshandbuch „Übertragung/Transport von Daten – Kabelbau“ (2026)
  samt Merkblatt „Sicherheitsbestimmungen bei Kabelbau“; jede Auflage im
  Ausdruck nennt, aus welchem der Hefte sie stammt
- Bei einer Funkstrecke steht davor der ausgefüllte Vordruck „Einzelauftrag
  Richtfunkstrecke WLAN“ – ein eigenes Blatt gleich hinter der Karte
- A4/A3, hoch/quer, Farbe oder Schwarz-Weiß; im S/W-Druck unterscheiden Strichmuster
  statt Farben, die Karte wird auf die amtliche Graustufenkarte umgestellt
- Die **Strichstärke** der Karteninhalte stellt ein Schieberegler von 30 bis 200 %
  ein: dünner, wenn zwei Trassen dieselbe Straße entlanglaufen, kräftiger für den
  nassen Ausdruck im Halbdunkel – sie gilt für Strecken, Flächenumrisse und
  Koordinatengitter
- Die Druckkarte wird in doppelter Auflösung gerendert (≈ 190 dpi statt 96 dpi)

**Sammel-Bauauftrag als PDF**
- Ein Dokument über alle Strecken eines Einsatzabschnitts oder der ganzen Planung
- Deckblatt mit Übersichtskarte über alle Strecken, Zeichenerklärung und Summenband
- Streckenverzeichnis mit einer Zeile je Strecke, bei der ganzen Planung nach
  Einsatzabschnitten gegliedert samt Teilsummen; dazu der Materialbedarf nach Leitungsarten
- Danach je Strecke die gewohnten Blätter; welche Blattarten entstehen, ist wählbar

**Baudokumentation als PDF**
- Das vierte Erzeugnis, und das einzige, das nicht den Auftrag zeigt, sondern die
  Ausführung. Es ersetzt die Technische Fernmeldeskizze für den Kabelbau und verbleibt
  beim Trupp
- Kopf mit Auftrag, Einheit, Trupp, Truppführer, Baubeginn und Bauende als
  Datum-Zeit-Gruppe; bauen mehrere Trupps an einer Strecke, folgt die Aufstellung nach
  Bauabschnitten
- Die Karte trägt **beide Trassen**: die gebaute durchgezogen und kräftig, die geplante
  als feine Punktreihe, dazu die Verbindungslinie überall dort, wo ein Punkt um mehr als
  25 m abweicht. Der Ausschnitt umfasst beide – nur auf die geplante zu passen schnitte
  gerade die Stelle ab, an der der Trupp ausgewichen ist
- Darunter: die aufgenommenen Punkte mit MGRS, Herkunft der Koordinate, Uhrzeit und
  Abweichung; der Materialnachweis verbraucht gegen Bedarf; die Baumeldungen mit
  Uhrzeit; Messungen und Sprechproben je Leitungsstamm samt Übergabe; die Abweichungen
  im Klartext mit Schreiblinien; die Lichtbilder; die Bestätigungen
- **Lichtbilder:** jedes Bild, das bis 100 m neben der geplanten oder der gebauten
  Trasse aufgenommen wurde, mit Beschriftung, Aufnahmezeit, MGRS, Ort zum nächsten
  Punkt („40 m NO von Punkt 7“), Blickrichtung und Bemerkung. Auf der Karte steht an
  seinem Aufnahmeort dieselbe Nummer (B1, B2 …). Bilder ohne Ort oder mit
  geschlossenem Auge bleiben weg; der Haken „Lichtbilder“ nimmt den ganzen Bogen vom
  Blatt
- **A4 und A3, hoch und quer, Farbe und Schwarz-Weiß.** Im Schwarz-Weiß-Druck
  unterscheiden Strichmuster die beiden Trassen, nicht Farben
- Das Papier wird getrennt vom Bauauftrag gemerkt: die Baudokumentation wird am Bauort
  ausgefüllt, der Bauauftrag geht an die Führung – wer beides druckt, will dafür nicht
  dasselbe Format

**Lagekarte als PDF**
- Ein einzelnes Blatt für die Führungsstelle, auf dem die Karte fast alles ist:
  alle Strecken mit Namen und Länge, die taktischen Zeichen, das Koordinatengitter
- **A4 bis A0** und ein freies Maß von 100 bis 1200 mm je Kante – für Plotterrollen
- Schrift, Kartenbeschriftung und Strichstärken wachsen mit dem Blatt: eine A0-Karte
  wird an der Wand aus zwei Metern gelesen, nicht in der Hand aus vierzig Zentimetern
- Darüber hinaus stellt ein Schieberegler die **Strichstärke** frei ein, unabhängig
  vom Format – für das Blatt an der Wand oder für eine dicht belegte Lage
- Am Rand Titelzeile, Kopfdaten, Zeichenerklärung, Kennzahlen und Fußzeile – jeder
  Streifen einzeln abschaltbar; alle fünf aus ergibt das nackte Kartenblatt. Auch
  die Streckenbeschriftung lässt sich von der Karte nehmen, wenn nur die Lage zählt
- Welche **Einsatzabschnitte** auf das Blatt kommen, steht als Haken je Abschnitt in
  der Druckleiste, dazu **Ohne Abschnitt** für alles, was keinem zugeteilt ist. Damit
  ist jede Zusammenstellung druckbar; bleibt genau ein Abschnitt übrig, wird das Blatt
  seine Lagekarte, und Titel, Kopfdaten, Zeichenerklärung und Kennzahlen folgen.
  Maßgeblich sind allein diese Haken – die Augen der Abschnitte auf der Arbeitskarte
  wirken im Ausdruck nicht mit
- **Eingemittet auf** engt Blattmitte und Maßstab auf einen der gewählten Abschnitte
  ein, ohne etwas von der Karte zu nehmen: die Nachbarschaft bleibt ringsum sichtbar.
  So entsteht aus einer Planung je Abschnitt ein eigenes Blatt; der Abschnitt steht
  dann in den Kopfdaten unter „Eingemittet auf“
- Auch die **Strecken** selbst lassen sich abschalten – für das Blatt eines
  Aufbauplatzes, auf dem nur Zeichen und Flächen stehen. Der Ausschnitt bleibt
  dabei derselbe wie mit Strecken: er umfasst immer die ganze Auswahl, damit die
  Blätter einer Lage deckungsgleich übereinander liegen
- Zwei Angaben bleiben: die Einstufung, die auf jedes Blatt gehört, und die Nennung
  der Kartengrundlage – ohne Fußzeile rückt sie in die Kartenecke, weil
  `dl-de/by-2-0` und ODbL sie verlangen
- Für die ganze Planung oder einen Einsatzabschnitt; sie darf auch aus taktischen
  Zeichen allein bestehen, wenn die Trassen erst noch geplant werden
- Die Auflösung der Druckkarte richtet sich nach dem Format: bei A4 und A3 bleibt es
  bei der doppelten (≈ 190 dpi), auf A0 werden es gut 100 dpi – mehr zeichnet kein
  Browser mehr in einem Bild

**Baumodus: festhalten, was gebaut wurde**
- Umschalter in der Kopfzeile zwischen Planung und Baudokumentation. Im Baumodus stehen
  nur die drei Reiter, die am Bauort gebraucht werden; die Zeichenwerkzeuge gehen vom
  Schirm, Koordinate und Standort bleiben
- Zu jedem geplanten Trassenpunkt drei Griffe: **wie geplant** bestätigen, **hier**
  aus dem Standort des Geräts übernehmen oder **auf der Karte** antippen, wo er wirklich liegt.
  An jedem aufgenommenen Punkt steht, woher seine Koordinate stammt und wie genau sie ist
- **Auf der Karte selbst:** die Bauleiste unten trägt **Punkt hier** und **Auf Karte**;
  ein Tipp auf eine geplante Marke bietet die drei Griffe an, ein Tipp auf eine gebaute
  fragt, was dort ist. Die **Punktkarte** benennt den Punkt mit einem Tipp – Trassenpunkt,
  Muffe, Reserve, Mast, Querung (mit Überbau, Unterbau, an Brücke), Verteiler, Sonstiges –
  und nimmt die Bemerkung auf. Im Baumodus werden geplante Punkte angetippt, nicht
  gezogen: der Plan bleibt, wie er ist
- Zusätzliche Punkte, die der Plan nicht kennt – ein Mast, der gestellt werden musste,
  eine Muffe, die dazukam
- **Bauabschnitte:** bauen zwei Trupps aufeinander zu, bekommt jeder seinen Abschnitt mit
  Trupp, Truppführer, Baubeginn und Bauende; an jedem aufgenommenen Punkt steht dann, wer
  ihn gebaut hat
- Die gebaute Trasse liegt auf der Karte neben der geplanten: durchgezogen und kräftig,
  während die Planung zur Punktreihe zurücktritt. Weicht ein Punkt um mehr als 25 m
  ab, zieht eine Linie zum geplanten Ort. Was zwischen zwei Bauabschnitten noch offen
  ist, steht gestrichelt als Lücke da und zählt nicht zur gebauten Länge
- **Punkt hier** schlägt einen offenen Planpunkt vor, wenn genau einer näher als 25 m
  liegt; die Bauleiste nennt die Strecke, an der gebaut wird, und das Gerät merkt sie
  sich über das Neuladen. Im Baumodus nimmt „↶“ nur Schritte des Baus zurück – was die
  Planung betrifft, wird im Planungsmodus geändert
- **Materialnachweis** nach festem Katalog – Kabel, Anschluss, Hochbau, Blitzschutz,
  Erdung, dazu freie Zeilen für das, was der Katalog nicht kennt. Gebucht wird auf den
  Bauabschnitt, der gerade aufnimmt, und über alle Abschnitte wird addiert. An der
  Kabelzeile steht der Bedarf aus der Planung daneben – daneben und nicht darin: eine
  vorausgefüllte Menge, die niemand ändert, wäre eine Abschrift des Plans
- **Baumeldungen** auf Knopfdruck mit der Uhrzeit, die sich selbst einträgt. Nach jeder
  Kabellänge oder nach befohlener Zeit ist eine Meldung an die Anfangsstelle
  durchzugeben; mitgeschrieben ergeben sie die Bauzeiten
- **Prüfung und Übergabe:** je Leitungsstamm eine Zeile mit Prüfart, Ergebnis und Prüfer,
  dazu Schleifenwiderstand (Ω), Isolationswiderstand (MΩ) und Dämpfung (dB), soweit
  gemessen. „von Punkt“ und „bis Punkt“ grenzen die Messung auf eine Teilstrecke ein.
  Darunter an wen, wann und durch wen übergeben wurde. Ein nicht bestandener
  oder noch offener Stamm hebt die Übergabe auf – übergeben ist die Leitung erst, wenn
  die befohlenen Übernahmemessungen abgeschlossen sind
- **Entstörung:** nach der Übergabe legt „Störung: nachmessen“ an der Prüfzeile eine
  eigene Zeile an, mit dem Übergabewert daneben. Der bleibt stehen, und eine nicht
  bestandene Nachmessung hebt die Übergabe nicht auf; die Strecke trägt dann „Störung
  nicht behoben“, bis dieselbe Teilstrecke wieder bestanden ist
- Baustand je Strecke (noch nicht begonnen, im Bau, gebaut, übergeben), geplante gegen
  gebaute Länge und ein Feld für die Meldung an den S 6
- **Baudokumentation als viertes Druckblatt:** was gebaut wurde, in A4 und A3, hoch und
  quer, Farbe und Schwarz-Weiß. Kopf mit Trupp, Truppführer, Baubeginn und Bauende als
  Datum-Zeit-Gruppe; die Karte mit der gebauten Trasse kräftig und der geplanten als
  feiner Punktreihe; die aufgenommenen Punkte mit MGRS, Herkunft und Uhrzeit; Material
  verbraucht gegen Bedarf; Baumeldungen; Messungen und Sprechproben je Stamm;
  Abweichungen; Unterschriften. Sie ersetzt die Technische Fernmeldeskizze und verbleibt
  beim Trupp
- **Die Planung bleibt unangetastet.** Das Ist liegt daneben, nicht an seiner Stelle –
  nur so bleibt die Abweichung nachweisbar. Die drei Auftragsblätter zeigen
  weiterhin den Auftrag
- **Baunachweis zum Ausfüllen:** ein eigenes, abschaltbares Blatt im Bauauftrag mit
  denselben Feldern wie der Baumodus – Trupp, Punkte abhaken, Baumeldungen mit Uhrzeit,
  der Materialkatalog vorgedruckt, Abweichungen und Meldung an den S 6, Prüfung je Stamm
  mit „bestanden“ und „nicht bestanden“ und Übergabe; dazu Bauabschnitt, Bauende und der
  Zeitpunkt, zu dem das Gerät ausfiel. Stehen mehrere Trupps im Auftrag, bekommt jeder
  seinen Bogen. Fällt das Telefon aus, wird dort mitgeschrieben und später unter „Vom
  Baunachweis nachtragen“ abgeschrieben: mit dem Baudatum vom Blatt, der Uhrzeit je
  Zeile und, wo die Lage abwich, der Koordinate vom Blatt; die Baudokumentation nennt
  solche Einträge „Papier“. Ein QR-Code auf dem Blatt öffnet den Auftrag im FMBauplaner,
  und jeder Blattkopf trägt die Plan-Nr., die auch im Bau-Reiter steht
- **Bau beginnen aus dem Link:** ein Link mit einer einzelnen Strecke öffnet den
  Baumodus auf dieser Strecke, fragt einmal nach Trupp und Truppführer und erinnert
  daran, die Karte mitzunehmen. Hat der Planer unter „Auftrag an (Trupp)“ mehrere
  Trupps eingetragen, wählt jeder seinen Namen und baut in einem eigenen
  Bauabschnitt – ihre Meldungen ersetzen sich dann nicht
- **Nachtdarstellung:** dunkle Oberfläche und abgedunkelte Arbeitskarte, nach der
  Einstellung des Geräts oder über „Datei → Nachtdarstellung“ (und von dort zurück zur
  Einstellung des Geräts); der Druck bleibt hell
- **Für die Führungsstelle:** die Streckenliste zeigt je Strecke Baustand, Trupp und
  das Alter der letzten Meldung, markiert neu eingegangene Meldungen bis „gesehen“ und
  hebt Strecken hervor, von denen seit zwei Stunden nichts kam. Der Baustand steht auch
  im Schild der Strecke auf Arbeitskarte und Lagekarte

**Ohne Netz**
- Die Anwendung startet ohne Verbindung. Nach dem ersten Aufruf mit Netz liegt sie im
  Gerät und lässt sich am Bauort öffnen, als wäre sie installiert – ohne Installation
- **Karte mitnehmen:** Im Baumodus holt „Karte holen“ vor dem Ausrücken die Kacheln
  entlang der Trasse ins Gerät. Eine 5 km lange Trasse kostet rund 270 Kacheln, gut
  5 MB; der Umfang steht vor dem Knopfdruck da, der Vorrat lässt sich wieder löschen
- Geholt wird nur der Korridor der Trasse, gedeckelt und gedrosselt: die
  Nutzungsbedingungen der Kartenanbieter untersagen massenhaftes Vorabladen. Was der
  Anbieter dabei sieht, steht im Klartext über dem Knopf und in `datenschutz.html`
- Planungen, Bilder und Baudokumentation liegen ohnehin im Gerät – ohne Netz fehlt
  nur, was von außen kommt: neue Kartenkacheln, Höhendaten, Querungsprüfung

**Austausch mit anderen Werkzeugen**
- Planung als `.json` sichern und laden
- **Planung als Link teilen:** ein Link, der die Planung selbst enthält – gepackt im
  Fragment der Adresse, ohne Server und ohne Konto. Wahlweise die ganze Planung, eine
  einzelne Strecke, ein einzelner Einsatzabschnitt oder nur der Kartenausschnitt. Eine
  Längenampel warnt, bevor ein Link so lang wird, dass Mailprogramme ihn umbrechen;
  Lichtbilder reisen nicht mit. Der Empfänger sieht erst, was ankommt, und entscheidet dann
- **Link an den Bautrupp:** In der geöffneten Strecke steht „Link an den Bautrupp“.
  Er trägt genau diese Trasse, den Einsatzabschnitt, in dem sie liegt, und das
  gemeinsame Lagebild – die Baustelle des Nachbartrupps bleibt zurück. Der Trupp öffnet
  ihn, schaltet in den Baumodus und baut danach; zurück kommt seine Baumeldung
- Die Baudokumentation reist auf allen Wegen mit – Datei, Link und eigener Speicher.
  So schickt der Zugführer dem Truppführer dessen Einsatzabschnitt und bekommt zurück,
  was daraus geworden ist
- **Baumeldung zurück:** Der Truppführer schickt aus dem Baumodus einen Link oder eine
  Datei mit dem, was gebaut wurde – ohne die Planung, die der Planer schon hat. Eine
  Strecke mit Bauabschnitt, Punkt, Materialbogen und Prüfzeile wiegt darin rund 400
  Zeichen
- Beim Planer wird sie **mit Vorschau eingespielt**: welche Strecke, welcher
  Bauabschnitt, von welchem Trupp, und was dabei weicht. Zusammengeführt wird nichts –
  eine Meldung ersetzt genau die Bauabschnitte, die sie nennt, und rührt die geplante
  Trasse nicht an. Zwei Trupps an einer Strecke nehmen einander deshalb nichts weg
- KML und KMZ aus Google Earth laden: Pfade werden Strecken, Ortsmarken taktische Zeichen
- Zurück nach Google Earth als KML (ganze Planung oder eine Strecke), gegliedert
  nach Einsatzabschnitten
- GeoJSON (auch je Strecke), GPX für Hand-GPS-Geräte, CSV-Punktliste für Excel

**Kartengrundlagen**
TopPlusOpen des BKG (farbig, grau, hell), basemap.de (farbig, grau), OpenStreetMap
(Standard und Humanitär), OpenTopoMap, Esri topografisch, Luftbild von Esri und die
Orthophotos der Landesvermessungen (DOP 20 cm, alle 16 Länder).

---

## Bedienung

**Einfache und erweiterte Ansicht.** Beim ersten Start auf einem Gerät zeigt
die Anwendung die einfache Ansicht: Strecken zeichnen, die Leitungsart aus
vier Kacheln wählen (Feldkabel, Feldfernkabel, WLAN-Richtfunk, Sonstiges),
Bauauftrag mitnehmen, Baumodus. Zwei Reiter, drei Werkzeuge, ein kurzes
Dateimenü – das ist, was ein Trupp unterwegs braucht, auch am Telefon. Die
erweiterte Ansicht bringt das Lagebild dazu (taktische Zeichen, Flächen,
Relaisstellen, Bilder), alle Bauansatzwerte je Strecke (Verlegeart,
Bauzuschlag, Trommellänge, Verlegeleistung), Einsatzabschnitte, Lagekarte und
Sammeldruck, die Rohdatenausgabe und den eigenen Speicher. Umgeschaltet wird
oben in der linken Leiste; die Wahl bleibt auf dem Gerät. Die Planung ist in beiden
Ansichten dieselbe: was in der einfachen angelegt wird, trägt dieselben
Vorgabewerte und ergibt denselben Bauauftrag. Wer die Anwendung schon benutzt
hat, behält nach der Aktualisierung die erweiterte Ansicht.

| Taste | Wirkung |
|---|---|
| `S` | Neue Strecke zeichnen |
| `T` | Taktisches Zeichen setzen |
| `F` | Fläche einzeichnen |
| `R` | Relaisstelle setzen |
| `K` | Ort oder Koordinate anspringen |
| `Enter` | Zeichnen abschließen |
| `Rücktaste` | Letzten Punkt zurücknehmen |
| `Esc` | Abbrechen / Dialog schließen |
| `Strg`+`Z` | Rückgängig |
| `Strg`+`Umschalt`+`Z` | Wiederholen |
| `Strg`+`S` | Speichern |
| `Strg`+`P` | Bauauftrag der gewählten Strecke |

**Strecke zeichnen:** „Neue Strecke zeichnen“ wählen, dann die Trasse Punkt für Punkt
anklicken, mit Doppelklick oder `Enter` abschließen. Punkte lassen sich anschließend
verschieben; die gestrichelten Griffe zwischen zwei Punkten fügen beim Ziehen einen
Zwischenpunkt ein. Am Finger folgt eine Marke erst nach kurzem Halten – ein Wisch
verschiebt die Karte, nicht den Punkt.

**Baudokumentation drucken:** Im Baumodus ganz unten unter „Baumeldung an den
Planer“ steht „▤ Baudokumentation (PDF)“. Sie gilt der oben gewählten Strecke –
ein Blatt je Trasse, wie beim Bauauftrag – und merkt sich ihr Papier getrennt
von ihm: sie wird am Bauort ausgefüllt, der Bauauftrag geht an die Führung.

**Baumeldung zurückschicken:** Im Baumodus ganz unten unter „Baumeldung an den
Planer“ – als Link oder als Datei. Sie geht über alle Strecken, an denen dieser
Trupp gearbeitet hat, nicht nur über die gerade gewählte; kennt das Gerät seinen Trupp,
trägt sie nur dessen Bauabschnitte. Der Planer öffnet sie
wie einen geteilten Link oder über „Datei → Planung oder KML laden“ und bekommt
die Vorschau: die neuen Baumeldungen im Wortlaut, was sich am Stand ändert, und was
dabei verloren ginge – dann steht „Verwerfen“ vorn. Eine durchgefallene Prüfung geht
dabei nie verloren: je Stamm gewinnt „durchgefallen“, und eine Übergabe fällt zurück.
Beide Seiten zeigen einen vierstelligen Rückgabe-Code, der sich über Funk als Quittung
zurückgeben lässt; der Trupp sieht auch den zuletzt verschickten, der Planer den
zuletzt eingespielten an der Strecke.
Wer einen Bauauftrag ein zweites Mal öffnet, baut in der vorhandenen Aufnahme weiter
statt in einer leeren Kopie.

**Baudokumentation:** In der Kopfzeile auf „Baumodus“ schalten. Am Bauort geht es über
die Karte: unten **Punkt hier** (Standort des Geräts) oder **Auf Karte** antippen, oder
eine geplante Marke tippen und **Wie geplant** wählen. Die Punktkarte, die daraufhin
aufschlägt, fragt „Was ist hier?“ – ein Tipp auf Muffe, Reserve, Mast, Querung,
Verteiler oder Sonstiges genügt, an der Querung noch einer auf die Bauweise. Im Reiter
„Bau“ steht dasselbe als Liste: oben die Strecke wählen, an der gebaut wird; darunter
jeder geplante Punkt mit seinen drei Griffen, ein Sprungstreifen führt zu Meldungen,
Material und Übergabe. Weiter unten stehen Materialnachweis, Baumeldungen, die Meldung
an den S 6 und die Übergabe, ganz am Ende „Vor dem Ausrücken“: die Karte zum Mitnehmen
und der Bauauftrag mit dem Baunachweis zum Ausdrucken. Der Modus bleibt über das Neuladen erhalten – am Bauort bricht
die Verbindung ab, und wer danach wieder in der Planung landete, sucht erst einmal.
Welcher Bauabschnitt gerade aufnimmt, überlebt das Neuladen dagegen bewusst nicht:
nach dem Neustart gelten Eintragungen wieder für die ganze Strecke, und der Bogen sagt
das auch – die Bauleiste nennt dann „kein Bauabschnitt gewählt“. Zurück geht es über
denselben Knopf, der dann „Planung“ heißt; klein darunter steht, wohin er führt.

**Einsatzabschnitte:** Im Reiter „Strecken“ über „+ Einsatzabschnitt“ einen anlegen.
Die Zuteilung steht in jeder geöffneten Strecke, in jedem geöffneten taktischen Zeichen
und gesammelt im Abschnitt selbst (Knopf `⋯` an der Abschnittszeile); dort liegen auch
Sammel-Bauauftrag und Teilexport. Das Auge an der Abschnittszeile blendet alle seine
Strecken und Zeichen zusammen aus. Im geöffneten Abschnitt legt „+ Unterabschnitt“
eine Ebene darunter an, „Gehört zu“ hängt ihn um – bis zu vier Ebenen; ein aufgelöster
Abschnitt gibt Strecken und Unterabschnitte an den Abschnitt darüber.

**Zeichengruppen:** Im Reiter „Taktische Zeichen“ über „+ Zeichengruppe“ eine anlegen.
Die Zuteilung steht in jedem geöffneten Zeichen und gesammelt in der Gruppe selbst
(Knopf `⋯` an der Gruppenzeile). Das Auge an der Gruppenzeile nimmt alle ihre Zeichen
von der Karte und aus dem Bauauftrag. Bestehen Gruppen und Einsatzabschnitte, wählt
„Gliedern nach“ über der Liste, welche der beiden sie zeigt.

**Aus Google Earth übernehmen:** Dort die Vorplanung als Datei sichern – in Google Earth
Pro über „Ort speichern unter …“ am Ordner oder Pfad, in Google Earth im Browser über
„Als KML-Datei exportieren“ –, hier **Datei → Planung oder KML laden**. Jeder Pfad wird
eine Strecke mit Anfangs- und Endpunkt, jede Ortsmarke ein taktisches Zeichen („Stelle“,
in der Zeichenliste austauschbar). Name, Beschreibung und die Linienfarbe kommen mit;
Höhen, Zeitstempel und Bildüberlagerungen bleiben außen vor. Das Geladene tritt zur
geöffneten Planung hinzu, `Strg`+`Z` nimmt es wieder zurück.

**Nach Google Earth zurückgeben:** **Datei → Alles als KML (Google Earth)**, für eine
einzelne Trasse der Knopf „KML“ in der geöffneten Strecke unter „Daten für andere
Programme“. Jede Strecke wird ein Pfad in ihrer Farbe, dazu Ortsmarken für Anfang, Ende
und jede bauliche Besonderheit – reine Stützpunkte der Linie bleiben weg, sonst stünde
ein Nadelwald über der Trasse. Kabelart, Trassenlänge, Bedarf und Trommeln stehen in der
Sprechblase des Pfades. Die Einsatzabschnitte werden Ordner, ein ausgeblendeter Abschnitt
kommt ausgeschaltet an. Taktische Zeichen werden Ortsmarken mit ihrem Namen; ihr Bild
bleibt im Planer, Google Earth kennt die THW-Zeichen nicht.

**Bauauftrag drucken:** Strecke in der Seitenleiste öffnen → „Bauauftrag (PDF)“.
Format und Farbe einstellen, dann „Drucken / Als PDF speichern“. Im Druckdialog des
Browsers dasselbe Papierformat wählen und die Ränder auf „Standard“ oder „Keine“ lassen –
das Blatt bringt seine Ränder selbst mit.

**Link an den Bautrupp:** Strecke in der Seitenleiste öffnen → „Link an den Bautrupp“.
Der Teilen-Dialog steht dann schon auf dieser Strecke; über „Datei → Planung als Link
teilen“ ist dieselbe Wahl zu treffen, dort nur aus der Liste aller Strecken. Was der
Link enthält, steht unter dem Auswahlfeld, darunter die Längenampel.

**Sammel-Bauauftrag:** Für einen Einsatzabschnitt über dessen `⋯`, für die ganze Planung
über „Sammel-PDF (alle Strecken)“ im Reiter „Strecken“ oder über das Menü „Datei“.

**Lagekarte drucken:** „Lagekarte (PDF)“ im Reiter „Strecken“, im Menü „Datei“ oder für
einen Einsatzabschnitt über dessen `⋯`. Format bis A0 oder ein freies Maß in Millimetern
wählen, dann „Drucken / Als PDF speichern“. Formate über A3 kennt kein Druckdialog von
sich aus: dort ein eigenes Papierformat mit den Kantenlängen anlegen, die der Hinweis am
Druckknopf nennt. In aller Regel wird die Lagekarte als PDF gespeichert und beim Plotter
ausgegeben. Große Blätter ziehen mehrere hundert Kartenkacheln – der Aufbau dauert
entsprechend, und wenn der Kartendienst dabei einzelne Kacheln abweist, hilft ein
erneutes Umschalten des Formats.

---

## Veröffentlichen auf GitHub Pages

Die Anwendung ist eine reine statische Seite ohne Build-Schritt. Alle Pfade sind relativ,
sie funktioniert deshalb auch in einem Unterverzeichnis wie
`https://<benutzer>.github.io/fernmeldebauplaner/`.

```bash
git init -b main
git add .
git commit -m "Fernmeldebauplaner"
git remote add origin git@github.com:<benutzer>/fernmeldebauplaner.git
git push -u origin main
```

Danach im Repository unter **Settings → Pages** als Quelle **GitHub Actions** wählen.
Der mitgelieferte Workflow `.github/workflows/release.yml` veröffentlicht bei jedem Push
auf `main`.

### Versionen

Jede Veröffentlichung bekommt eine Nummer im Format **`YYYY.MMDD.HHMM`** in deutscher
Ortszeit (`Europe/Berlin`, mit Sommer- und Winterzeit) – etwa `2026.829.1119` für den
29. August 2026 um 11:19 Uhr MESZ. Sie ist minutengenau, steigt über Tages- und
Jahresgrenzen hinweg monoton und ist zugleich gültiges SemVer. Einzige Ausnahme ist die
Stunde der Rückstellung im Oktober, die doppelt läuft; eine Veröffentlichung in diesem
Fenster bricht ab, wenn sie auf eine bereits vergebene Minute trifft. Dieselbe Nummer
trägt der Git-Tag und das GitHub-Release; sie steht neben der Wortmarke in der Kopfzeile,
im Blattfuß jedes gedruckten Bauauftrags und unter **Planung → Über FMBauplaner**. Eine
Rückfrage zu einem Ausdruck lässt sich damit einem Stand zuordnen. Auf schmalen Geräten
weicht die Nummer aus der Kopfzeile – dort geht der Name der Planung vor –, die beiden
anderen Stellen bleiben.

Erzeugt wird die Nummer im Workflow. `js/version.js` trägt im Repository bewusst
`Entwicklungsstand`; erst beim Veröffentlichen wird die Zeile ersetzt – zurückgeschrieben
wird nichts. Wer den Quelltext auscheckt und lokal ausliefert, sieht deshalb
`Entwicklungsstand` statt einer erfundenen Nummer.

### Eigene Domain

Die Datei `CNAME` im Wurzelverzeichnis hält die Domain `fmbauplaner.app`. Dazu gehören
im DNS des Domainanbieters vier A- und vier AAAA-Einträge auf die GitHub-Pages-Adressen
(siehe `DNS.md`). Weil `.app` eine HSTS-Preload-Domain ist, funktioniert die Seite
ausschließlich über HTTPS – GitHub stellt das Zertifikat automatisch aus, sobald die
DNS-Einträge aufgelöst werden.

Alternativ ohne Actions: unter **Settings → Pages** die Quelle **Deploy from a branch**
mit Branch `main` und Ordner `/ (root)` wählen. Die Datei `.nojekyll` sorgt dafür,
dass GitHub die Dateien unverändert ausliefert. Auf diesem Weg entstehen allerdings
weder Version noch Tag noch Release – die Seite weist sich dann als
`Entwicklungsstand` aus, und in der Sitemap gelten die im Repository
eingetragenen Änderungsdaten statt der aus der Git-Historie ermittelten.

### Lokal ausprobieren

Wegen der ES-Module muss die Seite über HTTP ausgeliefert werden – ein Doppelklick auf
`index.html` genügt nicht.

```bash
python3 -m http.server 8899
```

Dann `http://localhost:8899` öffnen.

---

## Aufbau

```
CNAME                 Domain für GitHub Pages
robots.txt            Freigabe für Suchmaschinen, Verweis auf die Sitemap
sitemap.xml           Die fünf Adressen der Seite (lastmod setzt der Workflow)
index.html            Grundgerüst der Oberfläche
autor/index.html      Über den Autor (statische Seite)
impressum.html        Anbieterkennzeichnung nach § 5 DDG
dienstleistungen.html Gewerbliche Dienstleistungen rund um die Anwendung
datenschutz.html      Datenschutzerklärung
cloud-rueckweg.html   Rückweg der Anmeldung an einem eigenen Speicher
css/app.css           Oberfläche
css/print.css         Bauauftrag und Lagekarte: Vorschau und Ausdruck
css/seite.css         Statische Seiten außerhalb der Anwendung
js/app.js             Zusammenbau, Bedienung, Tastatur
js/state.js           Datenmodell, Projektverwaltung, LocalStorage, Undo
js/geo.js             Entfernungen (Vincenty), MGRS/UTM/GPS, Eingabe-Parser
js/strom.js           Querschnitt von Stromleitungen aus Last und Länge
js/map.js             Leaflet-Karte und Basiskarten
js/gitter.js          UTM-Kilometergitter (UTMREF/MGRS) auf Karte und Bauauftrag
js/strecken.js        Strecken zeichnen, bearbeiten, beschriften
js/baudoku.js         Baudokumentation: Ist-Trasse, Bauabschnitte, Material,
                      Baumeldungen, Prüfung und Übergabe, Abweichung
js/baukarte.js        Baumodus auf der Karte: Bauleiste, Punktkarte, Ortung
js/baumeldung.js      Der Rückweg vom Bauort: eine fremde Meldung einordnen
                      und abschnittsweise einspielen
js/kacheln.js         Kartenkacheln für den Bauort mitnehmen (IndexedDB)
js/symbols.js         Taktische Zeichen: Auswahl und SVG-Ausgabe
js/zeichen-daten.js   Die Zeichen selbst (erzeugt, nicht von Hand ändern)
js/zeichen.js         Taktische Zeichen auf der Karte
js/flaechen.js        Flächen mit festen Maßen: Fahrzeuge, Zelt, Aufbauplatz
js/flaechen-vorlagen.js  Maße der Flächenvorlagen und Aufstellungen der Führungsstelle
js/bilder.js          Lichtbilder aufnehmen, verkleinern, auf der Karte zeigen
js/heic.js            HEIC entschlüsseln (lädt vendor/libheif bei Bedarf nach)
js/bildspeicher.js    Bilddaten im Gerätespeicher (IndexedDB)
js/exif.js            Ort, Aufnahmezeit und Blickrichtung aus dem Lichtbild
js/hoehe.js           Geländehöhen aus Höhenkacheln (DGM), Punkt, Profil, Raster
js/oberflaeche.js     Oberflächenhöhen: Bewuchs und Bebauung über dem Gelände
js/cog.js             Einzelne Kacheln aus einem Cloud-Optimized GeoTIFF lesen
js/funkrechnung.js    Geometrie der Funkstrecke: Fresnelzone, Erdstich, Masthöhe
js/funksicht.js       Fläche mit freier Funksicht für die WLAN-Richtfunkstrecke
js/richtfunkrelais.js Zwischenstandort: Schnittmenge zweier Funksichtflächen, Kandidaten
js/ortssuche.js       Adresse oder Ortsname in eine Koordinate wandeln (Nominatim)
js/relais.js          Relaisstellen des Sprechfunks auf der Karte, Flächen und Befunde
js/bosfunk.js         Bänder des BOS-Sprechfunks, λ/4-Rundstrahler, Funkhorizont
js/ausbreitung.js     Ausbreitung und Funkschatten: Sichtlinie und Beugung, drei Zonen
js/bauauftrag.js      Druckdokumente: Bauauftrag und Lagekarte
js/ui.js              Seitenleiste, Formulare, Dialoge
js/io.js              Sichern und Laden, GeoJSON, GPX, CSV, KML
js/kml.js             KML und KMZ mit Google Earth austauschen
js/cloud.js           Eigener Speicher: Schnittstelle, Anbieter, Anmeldung
js/abgleich.js        Abgleich mit dem eigenen Speicher: Marken, Warteschlange, Konflikte
js/cloud-ui.js        Einrichten, Standanzeige, Konfliktdialog
js/cloud-ordner.js    Rückseite: ein Ordner auf diesem Gerät
js/cloud-dropbox.js   Rückseite: Dropbox
js/cloud-onedrive.js  Rückseite: OneDrive über Microsoft Graph
js/cloud-webdav.js    Rückseite: Nextcloud und anderes WebDAV
js/cloud-s3.js        Rückseite: S3-kompatibler Speicher (Signatur von Hand)
js/cloud-gdrive.js    Rückseite: Google Drive
js/version.js         Stand der Anwendung (beim Veröffentlichen gesetzt)
sw.js                 Offline-Wächter: legt ab, was die Anwendung lädt
bilder/               Bilder der statischen Seiten
fonts/                Roboto Slab Bold, die Beschriftungsschrift der Zeichen
scripts/              Zeichen holen und prüfen; Baumodus und Offline-Betrieb im Browser
                      durchspielen (pruefstand.mjs, baumodus-pruefen.mjs,
                      offline-pruefen.mjs)
vendor/               Leaflet 1.9.4, mgrs 2.1.0, libheif 1.19.8 (siehe LIZENZEN.md)
LICENSE               EUPL-1.2
```

Der Datenbestand liegt unter dem LocalStorage-Schlüssel `fbp.projekte.v1`, das zuletzt
geöffnete Projekt unter `fbp.aktiv.v1`, der zuletzt gewählte Modus unter `fbp.modus.v1`.
`js/state.js` hebt ältere Dateien beim Laden über `migrieren()` auf das aktuelle Schema.
Die Lichtbilder liegen in der IndexedDB `fbp.bilder`, die mitgenommenen Kartenkacheln
in `fbp.kacheln`, die Dateien der Anwendung selbst im Cache Storage unter `fbp-<Stand>`.

Wer einen eigenen Speicher einrichtet, bekommt eine dritte Ablage dazu: die
IndexedDB-Datenbank `fbp.cloud`. Darin stehen der Zugang zum Speicher und zu jeder
abgelegten Datei die Marke, unter der sie zuletzt gesehen wurde. Ohne eingerichtete
Verbindung gibt es sie nicht.

Außerhalb des `localStorage` liegen drei Bestände. Die **Bilddaten** in der
IndexedDB-Datenbank `fbp.bilder` – im Projekt steht zu jedem Bild nur der Eintrag mit
Ort, Zeit und Maßen; der Grund steht im Kopf von `js/bildspeicher.js`: ein Lichtbild
sprengt das 5-MB-Kontingent des `localStorage`, und der Undo-Stapel legt bis zu 60
Abzüge der Planung ab. Bilddaten ohne Planung räumt der nächste Start weg. Die
**mitgenommenen Kartenkacheln** in `fbp.kacheln`, aus demselben Grund und mit einem
eigenen Knopf zum Wegräumen. Und die **Dateien der Anwendung selbst** im Cache Storage
unter `fbp-<Stand>`, damit sie am Bauort ohne Netz startet; Planungsdaten stehen darin
nicht.

### Taktische Zeichen auffrischen

`js/zeichen-daten.js` und `fonts/roboto-slab-bold.woff` werden nicht von Hand
gepflegt, sondern aus dem Release-Archiv der Sammlung erzeugt:

```bash
python3 scripts/taktische-zeichen-holen.py
```

Ohne Argument wird die im Skript festgeschriebene Version geholt, mit Argument
eine bestimmte (`python3 scripts/taktische-zeichen-holen.py v2.1.0`). Danach
prüfen, ob der Bestand vollständig ist und sich jedes Zeichen rendern lässt:

```bash
node scripts/zeichen-pruefen.mjs
```

`.github/workflows/taktische-zeichen.yml` erledigt beides montags von selbst,
committet nur bei grüner Prüfung und stößt anschließend ein Release an.

### Den Baumodus durchspielen

Die Baudokumentation entsteht am Bauort, auf einem Gerät, das beim Entwickeln
niemand in der Hand hat. Was dort schiefgeht, merkt sonst erst der Trupp – und
der hat die Aufnahme dann schon verloren. Für diesen Teil gibt es deshalb eine
Prüfung, die die Anwendung wirklich bedient:

```bash
node scripts/baumodus-pruefen.mjs
```

Sie startet einen Webserver und einen Chromium, legt eine Strecke an, schaltet
in den Baumodus, nimmt Punkte auf allen drei Wegen auf – samt vorgetäuschtem
Gerätestandort –, füllt den Materialnachweis, setzt eine Baumeldung, prüft die
Leitungsstämme und übergibt, lädt die Seite neu, schickt die Planung durch den
Link und zurück, lässt zwei Trupps getrennt zurückmelden und einspielen und
prüft, dass die gebaute Trasse auf keinem der drei Auftragsblätter landet – wohl aber auf
dem vierten, der Baudokumentation, dort in allen vier Formaten. Eine präparierte Datei läuft dabei gegen die Weißliste
in `migrieren()` – ein erfundener Artikel, eine negative Menge, eine Prüfart,
die es nicht gibt.

Und ob die Anwendung wirklich ohne Netz läuft:

```bash
node scripts/offline-pruefen.mjs
```

Dieser Lauf schaltet das Netz im Browser ab – nicht den Server –, lädt neu und
prüft, dass die Anwendung startet, dass sich eine Strecke anlegen lässt und dass
eine abgelegte Kachel aus dem Vorrat zurückkommt.

Beide kommen ohne Fremdpaket aus: Node bringt seit Fassung 22 einen
`WebSocket` mit, und damit lässt sich das DevTools-Protokoll des Browsers
unmittelbar sprechen. Der Prüfstand steht in `scripts/pruefstand.mjs`; einen
anderen Browser nimmt er über `CHROMIUM=/pfad/zum/chromium` entgegen.

---

## Hinweise zur Genauigkeit

Die Längen sind **geodätische Direktstrecken zwischen den gesetzten Trassenpunkten**,
nicht die tatsächliche Kabellänge im Gelände. Geländeverlauf und Umgehungen deckt der
**Bauzuschlag** ab (Vorgabe 15 %, bei LWL 20 %); **Kabelreserven** kommen als feste Länge
an ihrem Punkt hinzu und werden nicht bezuschlagt.
Wer genauer plant, setzt mehr Trassenpunkte. Der Richtwert für die Bauzeit ist eine
grobe Planungsgröße aus Bedarfslänge geteilt durch die eingestellte Verlegeleistung.

Der **Leiterquerschnitt** von Stromleitungen ist ein Planungsrichtwert: gerechnet für
Kupfer über die Leitungslänge einschließlich Bauzuschlag und Kabelreserve, maßgebend ist der zulässige
Spannungsfall oder die Strombelastbarkeit – je nachdem, was den größeren Querschnitt
verlangt. Die Belastbarkeit gilt für drei belastete Adern frei in Luft bei 30 °C;
aufgerollte Leitungsroller tragen deutlich weniger. Die verbindliche Auslegung und die
Prüfung der Anlage obliegen einer Elektrofachkraft.

Die **Ausbreitungsfläche einer Relaisstelle** ist die günstigste Annahme und kein
Empfangsnachweis. Das Höhenraster stammt aus dem EU-DEM (rund 25 m Rasterweite); als
verdeckende Kante zählt wahlweise das nackte Gelände oder die **Oberfläche** aus dem
Copernicus-Modell GLO-30, das Wald und geschlossene Bebauung sieht, das einzelne Haus
aber nicht. Anders als beim Höhenprofil einer Richtfunkstrecke werden keine
OpenStreetMap-Gebäude geprüft: eine Fläche von 1.250 km² gegen zehntausende Vielecke zu
prüfen ist keine Frage der Geduld, sondern der Größenordnung. Freileitungen fehlen in
beiden Fällen, und wo das Oberflächenmodell ausfällt, sagt der Befund es ausdrücklich –
eine Fläche ohne Wald sieht sonst aus wie eine mit wenig Wald. Gerechnet wird die
Sichtlinie mit einem um k = 4/3 vergrößerten Erdradius und dazu die Beugungsdämpfung an
der maßgebenden Geländekante nach ITU-R P.526; die Zonengrenzen liegen bei 6 dB und
15 dB. Sendeleistung, Antennengewinn und Empfängerschwelle gehen **nicht** ein – eine
Feldstärke in dBm sähe aus wie eine Messung und wäre geraten. Im Digitalfunk ist auf den
Randbereich weniger Verlass als im Analogbetrieb: TETRA bricht ab, wo ein analoger Kanal
noch rauscht und trägt.

Die **Maße des λ/4-Rundstrahlers** sind Ablängmaße mit einem Verkürzungsfaktor von 0,95,
nicht das Ergebnis eines Abgleichs; ohne den zugeteilten Kanal gilt die Bandmitte,
deshalb steht die Spanne über das Band daneben. Der **Funkhorizont** ist eine obere
Schranke über glatter Kugel. Welcher Kanal und welche Bandhälfte einer Relaisstelle
zustehen, steht in der Frequenzzuteilung der zuständigen Stelle und wird hier nicht
abgeleitet.

Die taktischen Zeichen stammen aus der Sammlung jonas-koeritz/Taktische-Zeichen
(Release-Exporte unter CC0-1.0). Für förmliche Lagedarstellungen ist die jeweils
gültige Dienstvorschrift maßgeblich.

---

## Datenschutz

Planungsdaten bleiben auf dem Gerät: Sie liegen im `localStorage` des Browsers
(`fbp.projekte.v1`, `fbp.aktiv.v1`, `fbp.dateisicherung.v1`, `fbp.druck.v1`,
`fbp.modus.v1`), die Lichtbilder in der IndexedDB-Datenbank `fbp.bilder`, die
mitgenommenen Kartenkacheln in `fbp.kacheln`. Nichts davon wird übertragen –
auch nicht der Aufnahmeort in den Bildern. Es gibt keinen Server, kein Konto und keine
Cookies.

Wer einen **eigenen Speicher** einrichtet, verschiebt diese Grenze bewusst und für
sich allein: Von da an gehen Planung und Lichtbilder an den Anbieter, bei dem er selbst
das Konto hat – unmittelbar aus seinem Browser dorthin, an diesem Angebot vorbei. Ohne
eingerichtete Verbindung wird dafür weder ein Modul eines Anbieters geladen noch etwas
übertragen. Die Entscheidung, ob dienstliche Planungen dort liegen dürfen, liegt beim
Nutzer und seinem Ortsverband; der Einrichtungsgang sagt das, bevor etwas eingerichtet
wird.

Fünf Verbindungen gehen nach außen; zwei davon ohne Planungsinhalte, die anderen
mit dem Verlauf einer Strecke oder dem Text einer Ortssuche:

- **Kartenkacheln** holt der Browser unmittelbar bei den Anbietern (BKG, OpenStreetMap,
  OpenTopoMap, Esri, Landesvermessungen). Sie sehen dabei IP-Adresse und angeforderten
  Kartenausschnitt – also die Gegend, in der geplant wird. Voreingestellt sind die Ebenen
  des BKG; die Ebenen von Esri (USA) und die Orthophotos der Länder werden nur auf
  ausdrückliche Auswahl geladen.
- **Höhenkacheln** für die Geländehöhe, das Höhenprofil einer Funkstrecke und die
  Funksichtfläche holt der Browser bei AWS Open Data (USA). Eine Kachel deckt auf
  unserer Breite rund 6 km ab – der Anbieter sieht damit einen gröberen Ausschnitt,
  als die Karte darüber ohnehin verrät, nicht die abgefragte Stelle. Das
  Oberflächenmodell (Copernicus DEM GLO-30 über den Microsoft Planetary Computer)
  kommt in Kacheln von einem Breiten- mal einem Längengrad, also noch gröber.
- **Hindernisse entlang einer Funkstrecke** – Gebäude sowie Wald- und Gehölzflächen –
  holt der Browser bei der Overpass-API (OpenStreetMap). Dafür geht der **Verlauf der
  Strecke** hinaus, nicht nur ein Ausschnitt: ein schmaler Streifen um die Verbindung
  der beiden Aufbauplätze. Ohne zweiten Aufbauplatz unterbleibt sie.
- **Querungen entlang einer Kabeltrasse** – Freileitungen, Bahnstrecken und
  Umspannwerke – holt derselbe Dienst, aber erst auf ausdrücklichen Knopfdruck. Auch
  dabei geht der Verlauf der Trasse hinaus, als Folge umschließender Rechtecke.
- **Karte für den Bauort mitnehmen** – auf Knopfdruck im Baumodus. Die Kacheln entlang
  der Trasse kommen in einem Zug und liegen in einem schmalen Band; daraus ist ihr Weg
  beim Kartenanbieter auf einige hundert Meter genau abzulesen. Übertragen werden dabei
  nur Kachelnummern, nicht die Planung. Mitnehmen lassen sich deshalb auch nur die
  Karten des BKG, deren Lizenz das Vervielfältigen erlaubt.
- **Ortssuche** – „Adresse suchen“ im Koordinatendialog oder „Adresse suchen, Platz
  setzen“ am Aufbauplatz einer Funkstrecke schickt den Suchtext an Nominatim
  (OpenStreetMap Foundation). Nur auf Knopfdruck, nie beim Tippen.
  Diese vier Anfragen sind die einzigen, die etwas über die geplanten Orte verraten;
  `datenschutz.html` sagt das ausdrücklich.

- **Reichweitenmessung** mit [GoatCounter](https://www.goatcounter.com/): ein anonymer
  Zählimpuls beim Aufruf der Anwendung, ohne Cookie und ohne geräteübergreifende
  Kennung. Widerspruch über *Nicht mitzählen* auf `datenschutz.html`; das setzt
  `skipgc` im `localStorage`, worauf GoatCounter nicht mehr zählt.

Wer eine Planung **als Link teilt**, verschiebt diese Grenze bewusst: Der Link trägt die
Planung im Fragment der Adresse, das kein Server zu sehen bekommt – weder fmbauplaner.app
noch GitHub Pages, und auch der Zählimpuls nimmt es nicht mit (er meldet ausdrücklich nur
Pfad und Abfrageteil). Übertragen wird erst der Versand: Wer den Link hat, hat die Planung,
und der Dienst, über den er verschickt wird, hat sie ebenfalls. Ein Kürzungsdienst wird
darum nicht eingesetzt – er bekäme die vollständige Planung zu sehen. Die Überlegungen
dahinter stehen in [`TEILEN.md`](TEILEN.md).

Der vollständige Text steht in [`datenschutz.html`](datenschutz.html), die
Anbieterkennzeichnung in [`impressum.html`](impressum.html). Beide sind in der
Anwendung über **Datei → Impressum / Datenschutz** erreichbar.

---

## Kommerzielle Dienstleistungen

Die Software steht unter der EUPL-1.2 und darf im Rahmen dieser Lizenz frei genutzt,
verändert und weitergegeben werden. Unabhängig davon bietet Johannes Rudolph Behörden,
Organisationen und Unternehmen gewerbliche Dienstleistungen rund um die Anwendung an:
Einführung und Beratung, Softwarepflege, individuelle Weiterentwicklung, Schulung,
Bereitstellung und Dokumentation. Sie werden einzeln vereinbart und ändern nichts an den
Rechten aus der Lizenz. Die Nutzung der frei verfügbaren Software setzt keinen
Dienstleistungsvertrag voraus.

Einzelheiten und Kontakt:
[fmbauplaner.app/dienstleistungen.html](https://fmbauplaner.app/dienstleistungen.html)

Davon zu trennen ist die freiwillige Unterstützung über
[Buy Me a Coffee](https://buymeacoffee.com/wattnpapa): Sie ist eine Zuwendung ohne
Gegenleistung und begründet keinen Anspruch auf Unterstützung oder Fristen.

## Lizenz

```
Copyright © 2026 Johannes Rudolph
Licensed under the EUPL
```

FMBauplaner steht unter der **[European Union Public Licence v. 1.2](LICENSE)**
(EUPL-1.2) – der Lizenz, die die EU-Kommission für Software der öffentlichen Verwaltung
vorsieht und die in allen Amtssprachen gleichermaßen verbindlich ist. Sie erlaubt
Nutzung, Weitergabe und Veränderung und verlangt, dass abgeleitete Werke bei Weitergabe
wieder unter der EUPL (oder einer der in ihrem Anhang genannten verträglichen Lizenzen)
stehen.

Die mitgelieferten Fremdbibliotheken behalten ihre eigenen Lizenzen – siehe
[LIZENZEN.md](LIZENZEN.md). Für die Kartendienste gelten deren Nutzungsbedingungen.
