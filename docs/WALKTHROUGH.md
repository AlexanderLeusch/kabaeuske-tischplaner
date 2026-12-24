# Kabäuske | Tischplanung von der Gästeliste bis zum Einlass

Stand 24. Dezember 2026 · [Tischplaner](https://alexanderleusch.github.io/kabaeuske-tischplaner/) · [Regelbuch](../RULES.md) · [Erklärung als PDF](Tischplaner_Funktionsweise.pdf)

Die Verwaltung kann hier die Buchungen aus der [Reservierung](https://github.com/AlexanderLeusch/kabaeuske) oder eine Excel-Liste im Saalplan prüfen, verteilen und für den Einlass ausgeben. Verwende im Testbetrieb fiktive Namen. Wie Gäste buchen, steht in der [Anleitung der Reservierung](https://github.com/AlexanderLeusch/kabaeuske/blob/main/docs/WALKTHROUGH.md).

## 1. Als Master arbeiten

Öffne den [Tischplaner](https://alexanderleusch.github.io/kabaeuske-tischplaner/), dort siehst du **Wer sitzt wo?** und kannst eine Datei auswählen. Erst beim Einlesen oder für geschützte Arbeitsschritte brauchst du den Masterschlüssel. Über „Team anmelden“ startest du im **Excel-Import**, auch nach der Anmeldung über einen alten Saalplan-Link. Der zweite Reiter öffnet die **Anleitung**. Danach folgen **Gästeliste**, **Tische** und **Saalplan**. Ein Klick auf das Logo führt zum Import zurück und behält deine Planung bei. Die Anleitung im Planer erklärt die Tischplanung. Die öffentliche Seite zeigt nur Reservierung und Besucheranleitung. Die Anmeldung endet beim Neuladen und nach 15 Minuten Inaktivität. Melde dich auf gemeinsam genutzten Geräten nach der Arbeit ab.

### Mit Onlinebuchungen starten

Unter **Buchungen** siehst du vorab Auslastung, Saalbelegung und alle Reservierungen je Vorstellung. **Alle Buchungen als Excel** speichert den aktuellen Stand mit einem Blatt je Vorstellung.

1. Im **Saalplan** wählst du die Vorstellung. Ihre Buchungen werden geladen und verteilt, ein früherer Plan dieser Vorstellung erscheint wieder. **Laden & verteilen** übernimmt neue Buchungen. Bei einem leeren Termin bleibt der bisherige Plan erhalten.
2. Prüfe vor dem Bestätigen, ob ein vorhandener Plan noch gebraucht wird. Sichere ihn über **Excel**. Der Import ersetzt die lokale Planung einschließlich Tischkonfiguration.
3. Kontrolliere in der Gästeliste Termin, Anzahl und feste Plätze. Flexible Tickets werden beim Laden automatisch verteilt.
4. Prüfe im **Saalplan** das Ergebnis. Mit **Automatisch verteilen** kannst du erneut rechnen lassen. Feste Plätze bleiben erhalten. Prüfe nach dem Lauf insbesondere „Ohne Tisch“ und „Offene Wünsche“.

Die Onlinebuchungen werden als Momentaufnahme geladen. Die lokale Platzverteilung wird nicht an den Buchungsdienst zurückgeschrieben. Wenn weitere Buchungen eingehen, können Gäste online noch einen Stuhl wählen, den du lokal bereits einem flexiblen Ticket zugeordnet hast. Deshalb den endgültigen Plan erst nach Ende der Buchungsannahme aus dem neuesten Stand erstellen. Eine automatische Reservierungssperre zum Vorstellungsbeginn ist derzeit nicht eingerichtet.

### Reservierungen als Excel ausgeben

1. Im **Saalplan** die Vorstellung wählen und auf **Als Excel speichern** klicken. Der lokale Plan bleibt unverändert.
2. Die Datei enthält die Blätter „Gäste“, „Tische“ und „Hinweise“. Namen, Gruppen, Wünsche und feste Plätze stehen in den Spalten, die der Import liest. Welche Angabe wohin gehört, steht im [Regelbuch](../RULES.md#2-was-aus-der-buchung-ankommt).
3. Bei Bedarf in Excel ergänzen, zum Beispiel telefonische Reservierungen. Danach unter **Excel-Import** öffnen und den **Saalplan** aufrufen. Selbst gewählte Stühle bleiben gesperrt, alle anderen Gäste werden verteilt.

„Laden & verteilen“ nutzt dieselbe Umwandlung ohne Umweg über eine Datei.

### Buchungsliste, die sich selbst füllt

Eine Google Tabelle kann alle Buchungen alle zehn Minuten selbst abholen, auch wenn kein Rechner läuft. Skript und Einrichtung stehen in der [Anleitung der Reservierung](https://github.com/AlexanderLeusch/kabaeuske/blob/main/docs/WALKTHROUGH.md#buchungsliste-die-sich-selbst-füllt).

### Mit einer Excel-Liste starten

1. Öffne **Excel-Import**. Für einen Probelauf wähle **Beispiel ausprobieren** mit 132 fiktiven Gästen. Für eigene Daten nutze die [leere Vorlage](../vorlage/Kabaeuske_Gaesteliste_Vorlage.xlsx). Der Excel-Import ist ein alternativer Start und führt keine Listen zusammen.
2. Verwende eine Zeile pro Gast und die Spalten Vorname, Nachname, Gruppe / Buchung, Präferenzen und Bemerkung. Gleiche Gruppenbezeichnungen verbinden Gäste.
3. Kontrolliere die erkannten Angaben. Beispiele sind „mit Familie Becker“, „nicht neben Uwe Brandt“, „barrierefrei“ und „Tisch 12“. Mit den Filtern findest du Hinweise und Wünsche. Korrigiere den Text direkt in der Liste.
4. Prüfe unter **Tische** die Nummern, Bereiche, Kapazitäten und Merkmale. Das Blatt „Tische“ einer Arbeitsmappe kann eine eigene Bestuhlung mitbringen.
5. Öffne **Saalplan**. Bei einer neuen Excel-Liste startet die automatische Verteilung, sofern noch kein Plan vorliegt.

## 2. Saalplan lesen und korrigieren

[hall.js](../js/hall.js) verbindet die bestehende Sitzplatzwahl mit [viewer.js](../js/viewer.js). [auditorium.js](../js/auditorium.js) baut den Raum mit der lokal eingebundenen Three.js-Bibliothek auf.

![Blick von der Bühne auf die drei Emporen](../images/zuschauerraum.png)

Im Standardsaal öffnet sich bei WebGL-Unterstützung die **3D-Ansicht**. Ein Klick auf die Tischnummer zeigt die Stühle. Besucher wählen dort ihre Platznummer, das Team sieht die Belegung und die zugehörige Liste. **Alle Tische** führt zurück. Bei geöffnetem Tisch zeigt **Bühnenblick** die Sicht von diesem Platz, über die Nummern im Bild wechselst du den Stuhl. Aus der Übersicht ohne gewählten Stuhl gilt die Sicht aus der Saalmitte. **Bühnenblick** zeigt aus dem Saal die Bühne mit einer Beispielkulisse, gekennzeichnet als Demo-Bild. Die Maße sind aus dem Foto geschätzt. **Plan** zeigt die Übersicht für das Verschieben von Gästen und steht auch ohne 3D zur Verfügung. Beim Drucken stehen die Namen und Platznummern im Fensterrahmen neben der Tischnummer.

Im Plan liegt die Bühne unten. Von dort folgen Parkett und drei Emporen. Die Fotoansicht legt geschätzte Positionen über das Saalfoto und ist bei mehr als vier Bereichen oder mehr als fünf Tischen in einer Reihe nicht verfügbar. Lokale Änderungen am Saal verändern die öffentliche Buchungsansicht nicht.

- Klicke auf einen Tisch, um Belegung, freie Plätze, Merkmale und die Gästeliste zu sehen. Auf dem Handy stehen die Details unter dem Plan.
- Klicke auf einen Namen, um Wünsche und Gruppenzugehörigkeit zu prüfen. Ändere bei Bedarf den Tisch im Detailfenster. Am Computer kannst du den Namen auch auf den Zieltisch ziehen.
- Prüfe vorher „Gruppe beim Verschieben mitnehmen“. Eine Verschiebung fixiert den Tisch für weitere Berechnungen. „Fixierungen lösen“ gibt manuelle Zuordnungen frei. Fest reservierte Stühle bleiben geschützt.
- Mit **Neue Variante** probierst du eine andere Verteilung. Vergleiche die folgenden Werte und prüfe danach die einzelnen Hinweise.

| Anzeige | So liest du sie |
|---|---|
| Gäste platziert | Zugeordnete Gäste im Verhältnis zur gesamten Gästeliste |
| Personenwünsche erfüllt | Zusammen- und Getrenntsitze, bei Gruppen teilweise anteilig |
| Bereichswünsche erfüllt | Wie viele erkannte Bereichswünsche zum gewählten Tisch passen |
| Konflikte | Verletzte Trennungswünsche und unerfüllte Wünsche nach Barrierefreiheit |

Ohne auswertbare Wünsche zeigt die jeweilige Quote 100 %. Prüfe die Tischkapazitäten separat. Eine konfliktfreie Anzeige allein genügt nicht für die Freigabe.

## 3. Einlass vorbereiten

**Excel** erstellt eine Arbeitsmappe mit Tischplan, alphabetischer Übersicht, Wunschprüfung und Tischen. **Drucken** erzeugt Tischübersichten, Einlassliste und Tischkarten. Prüfe im Druckdialog den Seitenbereich. Die Karten nehmen jeweils eine eigene Seite ein. Sichere die exportierte Datei unter einem eindeutigen Namen mit Vorstellungsdatum.

Der Browser speichert den aktuellen Plan verschlüsselt auf dem Gerät. Der Masterschlüssel wird zum Entschlüsseln benötigt. Ein lokaler Neustart oder das Löschen der Browserdaten entfernt den lokalen Stand. Die zentralen Buchungen bleiben bestehen. Sichere lokale Änderungen vor Geräte- oder Schlüsselwechsel.

## 4. Technischer Aufbau

```text
Tischplaner auf GitHub Pages
  ├─ Geschützter Abruf beim Buchungsdienst → lokale Kopie der Buchungen
  └─ Alternativ Excel → Wünsche → Verteilung → Plan → Excel / Druck
```

| Datei | Aufgabe |
|---|---|
| [index.html](../index.html) und [css](../css) | Reiter, Dialoge, responsive Darstellung und Druck |
| [planner.js](../js/planner.js) | Masteranmeldung, Import, automatische Verteilung und verschlüsselter lokaler Speicher |
| [dashboard.js](../js/dashboard.js) | Buchungsübersicht |
| [guide.js](../js/guide.js) | Anleitung für die Verwaltung |
| [season.js](../js/season.js) | Gemeinsame Termine und Verbindung zum Reservierungsdienst |
| [furniture.js](../js/furniture.js) und [photo.js](../js/photo.js) | Gemeinsame SVG-Möbel und Umschaltung auf das Saalfoto |
| [gaesteliste.js](../js/gaesteliste.js) | Verknüpfung zwischen Reservierung und Tischplaner, Excel-Gästeliste |
| [parse.js](../js/parse.js) | Standardtische, Excel-Einlesen, Namensabgleich und Wunschinterpretation |
| [allocate.js](../js/allocate.js) | Gruppenbildung, erste Verteilung, Optimierung und Auswertung |
| [app.js](../js/app.js) | Lokaler Plan, reservierte Stühle, manuelle Eingriffe, Export und Druck |

**Verteilung** · Die Software bündelt Gruppen, berücksichtigt feste Tische und baut eine erste Belegung auf. Danach verschiebt oder tauscht sie Gruppen in mehreren Durchläufen. Das Verfahren heißt Simulated Annealing. Es kann vorübergehend schlechtere Zwischenstände zulassen, um weitere Kombinationen zu finden. Die beste gefundene Lösung ist keine Garantie für das mathematische Optimum. Die [Regeln](../RULES.md) erklären die Prioritäten.

## Zusammenspiel mit der Reservierung

Reservierung und Tischplaner sind zwei getrennte Projekte mit eigenem Repository. Sie berühren sich an zwei Stellen:

- **Teamabruf.** Der Tischplaner liest die Buchungen über `GET /admin` mit dem Masterschlüssel. Das Muster dieser Antwort liegt in beiden Projekten unter `tools/testdaten/reservierungen.json`. Im Reservierungsprojekt prüft ein Test den Buchungsdienst dagegen, im Tischplaner den Weg bis zur Verteilung.
- **Gemeinsame Dateien.** Saal, Möbel, Termine, Gestaltung und die Übersetzung der Wünsche (`js/gaesteliste.js`) liegen in beiden Projekten als Kopie. `node tools/gemeinsam.mjs` vergleicht sie, wenn beide Ordner nebeneinander liegen. Mit `--uebernehmen` holt es die Fassung des Nachbarprojekts.

Bis zum 24. Dezember 2026 lag beides in einem Repository. Der gesamte frühere Verlauf steckt in beiden Projekten, der letzte gemeinsame Stand trägt die Marke [`vor-der-trennung`](https://github.com/AlexanderLeusch/kabaeuske-tischplaner/tree/vor-der-trennung).

## Prüfung und Veröffentlichung

1. Installiere mit npm install die Entwicklungsabhängigkeiten.
2. Führe npm test aus. Geprüft werden Erkennung der Wünsche, Verteilung, der Weg vom Teamabruf bis zum Plan und die gemeinsamen Dateien.
3. Starte die Oberfläche bei Bedarf mit node tools/serve.mjs. Mit --test stehen Beispielbuchungen für den 10. Oktober 2026 bereit, der Masterschlüssel lautet test.
4. Prüfe am Desktop und auf dem Handy Excel-Import, Verteilung, Saalplan, Export und Druck. Verwende ausschließlich fiktive Testdaten.
5. GitHub Pages veröffentlicht die Oberfläche aus main.
6. Bei Änderungen an Rollen, Terminen, Abläufen oder Schnittstellen auch Regelbuch, diese Anleitung und den visuellen Reiter prüfen.

## Datenschutz und Testbetrieb

[Impressum](https://alexanderleusch.github.io/kabaeuske/impressum.html) und [Datenschutzhinweise](https://alexanderleusch.github.io/kabaeuske/datenschutz.html) stehen im Seitenfuß. Die Verwaltung muss lokale Kopien und Exporte selbst löschen. Die Druck- und Exportfunktionen sind nur für die interne Arbeit vorgesehen.

**Bei Rückfragen melde dich per E-Mail an TBD.** Die Adresse wird noch ergänzt.
