# Kabäuske · Tischplaner

Stand 26. Dezember 2026 · Theaterkreis -KABÄUSKE- e. V. · Pastor-Bouwmans-Haus, Neuss-Reuschenberg

Dieses Projekt bereitet den Theaterabend vor: Gäste auf Tische verteilen, Einlassliste und Tischkarten ausgeben. Die Buchungen kommen aus der [Reservierung](https://github.com/AlexanderLeusch/kabaeuske), einem eigenen Projekt, oder aus einer Excel-Liste. Beide Bereiche nutzen dieselben Tischnummern. Die Tischplanung findet auf dem Gerät des Teams statt.

| Einstieg | Zweck |
| --- | --- |
| [Tischplanung](https://alexanderleusch.github.io/kabaeuske-tischplaner/) | Excel-Import, Anleitung, Buchungen, Gästeliste, Tische und Saalplan |
| [Quellcode](https://github.com/AlexanderLeusch/kabaeuske-tischplaner) | Oberfläche des Tischplaners |
| [Reservierung](https://alexanderleusch.github.io/kabaeuske/) · [Quellcode](https://github.com/AlexanderLeusch/kabaeuske) | Buchungsseite, Buchungsdienst und Mailversand |

## 1. Was heute gilt

Die 15 [Vereinstermine der Saison 2026](https://www.kabaeuske.de/termine) vom 25. September bis 18. Oktober sind vorbei. Die Anwendung läuft im Testbetrieb. Nur erfundene Namen und Wünsche verwenden. Die Regeln für Preis, Zahlung, No-Show und Stornierung stehen im [Projektwissen der Reservierung](https://github.com/AlexanderLeusch/kabaeuske/blob/main/PROJEKTWISSEN.md). Die Software erfasst No-Shows noch nicht, das Team vermerkt sie bis dahin auf der Einlassliste.

## 2. So arbeitet das Team

Der Teamlink startet auf „Wer sitzt wo?“ mit dem Excel-Import. Daneben steht die Anleitung. Die Startseite ist sichtbar, geschützte Funktionen und Namenslisten erfordern den Masterschlüssel. Diesen privat verwahren. Vor einem Schlüsselwechsel den lokalen Plan exportieren.

- **Excel.** Eine Vorlage aus dem Ordner `vorlage/` verwenden oder das Beispiel mit 132 fiktiven Gästen öffnen. Excel, CSV und ODS werden im Browser verarbeitet. Gruppen und Sitzwünsche nach dem Import kontrollieren.
- **Online.** Im Saalplan die richtige Vorstellung wählen und „Laden & verteilen“ drücken. Wer bei der Reservierung das Parkett oder eine Empore gewählt hat, bekommt dort einen Tisch. Tickets ohne Bereich verteilt der Planer frei. „Als Excel speichern“ erzeugt dieselben Reservierungen als Gästeliste mit Namen, Gruppen, Wünschen und festem Bereich. Diese Datei öffnet der Excel-Import ohne Nacharbeit. Importe ersetzen den bisherigen Stand. Excel und Onlinebestand werden dabei nicht automatisch zusammengeführt.
- **Prüfung.** Zuerst fehlende Gäste, Überbelegung und Konflikte prüfen, dann offene Wünsche. Im Plan Gäste verschieben und gegebenenfalls Gruppen mitnehmen. Eine manuelle Fixierung bindet an einen Tisch. Vor einer neuen Variante die gewünschte Fassung exportieren.
- **Einlass.** Excel enthält Tischplan, alphabetische Liste und Wunschprüfung. Der Druck liefert Plan, Einlassliste und Tischkarten mit Logo und Namen im Fensterrahmen. Vor dem Drucken lädt die Anwendung Bilder und Schriftarten. Exporte und Ausdrucke geschützt verwahren und nach Gebrauch löschen.

Die Planung schreibt manuelle Änderungen nicht in das öffentliche Kontingent zurück. Nach neuen Buchungen oder Stornierungen den bestehenden Plan sichern, neu importieren und Änderungen prüfen. „Neu starten“ im Planer entfernt keine Online-Reservierungen.

### Warum trotz null Konflikten Wünsche offen sein können

Die Konfliktzahl erfasst unerwünschte Tischgemeinschaften unerfüllte Anforderungen an Barrierefreiheit und Gäste außerhalb ihres gebuchten Bereichs. Wünsche wie „mit Familie Hoffmann“ oder „Tisch 99“ können offen bleiben, ohne einen solchen Konflikt auszulösen. Auch eine Gruppe mit elf Personen passt nicht an einen einzelnen Tisch. Die automatische Verteilung probiert Verschiebungen und Tausche aus und behält die beste gefundene Lösung. Das Team entscheidet über verbleibende Wünsche.

## 3. Saal und Gestaltung

| Bereich | Tische | Plätze pro Tisch | Gesamt |
| --- | --- | ---: | ---: |
| Parkett | 1–5 | 8 | 40 |
| Empore 1 | 6–10 | 8 | 40 |
| Empore 2 | 11–14 | 7 | 28 |
| Empore 3 | 15–18 | 7 | 28 |
| **Saal** | **18 Tische** | | **136** |

Die Übersicht blickt von der Bühne in den Saal. Links hinter der Doppeltür springt die Wand ein. Dort liegt die Kellnertheke mit Rollladen. Auf beiden Seiten führt eine glatte Holzfläche ohne Stufen zum ebenen Gang hinter Empore 3. Links vorn hat Empore 1 eine kleine Treppe, rechts hat jede Empore einen Aufgang mit Stufen. Dach und Holzbinder sind nur im Bühnenblick zu sehen, damit die Übersicht frei bleibt. Eine Tischnummer öffnet die Stühle. „Alle Tische“ führt zurück. „Bühnenblick“ dreht die Perspektive um. Ist ein Tisch geöffnet oder ein Stuhl gewählt, zeigt er die Sicht von diesem Platz. Die Nummern im Bild wechseln den Platz am Tisch, ohne die Auswahl zu ändern. Ein Hinweis kennzeichnet das Demo-Bild. Maße sind geschätzt und Personen davor nicht dargestellt. Die Stockwerke, Gänge, Türen, Geländer und Stuhlprofile orientieren sich an Fotos. Die Maße sind geschätzt. Für die tatsächliche Bestuhlung und Zugänglichkeit ist eine Prüfung vor Ort nötig. Die Kulisse im Bühnenblick ist ein eigenes 3D-Modell (`js/stage.js`) nach dem Foto. Tapete, Gemälde und Vorhang stammen aus dem Bild, alles andere sind räumliche Körper. So stimmt die Ansicht von jedem Platz.

Ohne WebGL steht der zweidimensionale Plan bereit. Original-Logo, Violetttöne, warme Holztöne und Fensterrahmen verbinden Website, Tab-Symbol, Tischkarten und Bestätigungen.

## 4. Technik und Verantwortung

| Dateien | Aufgabe |
| --- | --- |
| `index.html`, `js/app.js`, `js/planner.js`, `js/guide.js` | Teamzugang, lokale Planung, Anleitung, Druck und Export |
| `js/season.js` | Spielplan und Verbindung zum Buchungsdienst |
| `js/gaesteliste.js` | Verknüpfung: Wünsche ins Hinweisfeld schreiben und daraus die Excel-Gästeliste erzeugen |
| `js/parse.js`, `js/allocate.js` | Listen einlesen, Wünsche erkennen und Gruppen verteilen |
| `js/auditorium.js`, `js/viewer.js`, `js/hall.js`, `js/furniture.js` | 3D-Geometrie, Kamera, Auswahl und Plan |
| `css/`, `images/` | Gestaltung, Logo und Bildvorlagen |

GitHub Pages liefert die Oberfläche aus dem Hauptzweig main. Einen eigenen Server gibt es nicht. Niemals Schlüssel, echte Listen oder Kennwörter veröffentlichen.

**Datenschutz.** Der lokale Plan ist mit dem Masterschlüssel geschützt. Für Downloads und Ausdrucke gelten eigene Löschwege. Siehe [Datenschutz](https://alexanderleusch.github.io/kabaeuske/datenschutz.html) und [Impressum](https://alexanderleusch.github.io/kabaeuske/impressum.html).

**Buchungsübersicht.** `js/dashboard.js` zeigt im Tischplaner unter **Buchungen** Kennzahlen, Auslastung, Saalbelegung und Reservierungen aller Termine. Sie liest nur über den Masterschlüssel und speichert nichts auf dem Gerät.

### Zusammenspiel mit der Reservierung

Reservierung und Tischplaner sind zwei getrennte Projekte mit eigenem Repository. Sie berühren sich an zwei Stellen:

- **Teamabruf.** Der Tischplaner liest die Buchungen über `GET /admin` mit dem Masterschlüssel. Das Muster dieser Antwort liegt in beiden Projekten unter `tools/testdaten/reservierungen.json`. Im Reservierungsprojekt prüft ein Test den Buchungsdienst dagegen, im Tischplaner den Weg bis zur Verteilung.
- **Gemeinsame Dateien.** Saal, Möbel, Termine, Gestaltung und die Übersetzung der Wünsche (`js/gaesteliste.js`) liegen in beiden Projekten als Kopie. `node tools/gemeinsam.mjs` vergleicht sie, wenn beide Ordner nebeneinander liegen. Mit `--uebernehmen` holt es die Fassung des Nachbarprojekts.

Bis zum 24. Dezember 2026 lag beides in einem Repository. Der gesamte frühere Verlauf steckt in beiden Projekten, der letzte gemeinsame Stand trägt die Marke [`vor-der-trennung`](https://github.com/AlexanderLeusch/kabaeuske-tischplaner/tree/vor-der-trennung).

### Erklärvideo

In der Anleitung und im README steht der Film Automatische Tischzuteilung. Bei sichtbaren Änderungen am Tischplaner muss er neu erstellt werden. Der Weg steht in der [Projektanleitung der Reservierung](https://github.com/AlexanderLeusch/kabaeuske/blob/main/docs/WALKTHROUGH.md#erklärvideos-neu-erstellen).

## 5. Prüfen und weiterentwickeln

- `npm test` ausführen. Die Tests prüfen Erkennung, Verteilung und den Weg vom Teamabruf bis zum fertigen Plan. Mit `node tools/serve.mjs --test` startet der Planer lokal mit Beispielbuchungen für den 10. Oktober 2026 (Schlüssel: test).
- Im Browser kleine Bildschirme, Bühnenblick, Excel-Startseite und Druck prüfen. Im Beispiel mit 132 Gästen entstanden 22 Druckseiten mit 18 Tischkarten.
- Bei jeder fachlichen Änderung dieses Dokument, [Regelbuch](RULES.md), [Walkthrough](docs/WALKTHROUGH.md) und die Anleitung im Planer abgleichen. Der Kontakt für Rückfragen in der Anleitung ist bisher „TBD“.
