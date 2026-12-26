# Kabäuske · Tischplaner

Theaterkreis -KABÄUSKE- e. V. · Neuss-Reuschenberg

**[Tischplanung öffnen →](https://alexanderleusch.github.io/kabaeuske-tischplaner/)** · [Projektanleitung](docs/WALKTHROUGH.md) · [Regelbuch](RULES.md) · [Erklärung als PDF](docs/Tischplaner_Funktionsweise.pdf) · [Projektwissen](PROJEKTWISSEN.md)

Das Team verteilt hier die Gäste auf 18 Tische mit 136 Plätzen. Es übernimmt die Buchungen aus der [Reservierung](https://github.com/AlexanderLeusch/kabaeuske) oder liest eine Excel-Liste mit Sitzwünschen ein. Am Ende stehen Tischplan, Einlassliste und Tischkarten.

> **Testbetrieb:** Alle Termine 2026 sind vorbei. Bitte nur erfundene Namen verwenden.

## Kurzes Erklärvideo

[![Video: Automatische Tischzuteilung](videos/tischzuteilung.jpg)](https://alexanderleusch.github.io/kabaeuske-tischplaner/videos/tischzuteilung.mp4)

Wie der Planer Wünsche liest, bewertet und verteilt · 1,5 Minuten, ohne Ton mit Text im Bild. Die Filme zur Buchung stehen bei der [Reservierung](https://github.com/AlexanderLeusch/kabaeuske#kurze-erklärvideos).

## Tischplanung für das Team

Die Startseite **Wer sitzt wo?** zeigt **Excel-Import** und Vorlagen sofort. Erst zum Einlesen oder Bearbeiten meldest du dich an. Direkt daneben findest du die **Anleitung**. Über **Gästeliste**, **Tische** und **Saalplan** bearbeitest du die Verteilung.

Im [Tischplaner](https://alexanderleusch.github.io/kabaeuske-tischplaner/) mit dem Masterschlüssel anmelden. Im Saalplan die Vorstellung auswählen. Das lädt deren Reservierungen und verteilt flexible Tickets automatisch. Jede Vorstellung behält auf diesem Gerät ihren eigenen Plan. **Laden & verteilen** übernimmt neue Buchungen, darauf weist der Saalplan hin. Mit **Als Excel speichern** entsteht aus denselben Reservierungen eine Gästeliste, die der Excel-Import direkt öffnet. Bestehende Pläne werden erst nach Rückfrage ersetzt. Feste Plätze bleiben erhalten. Die Zuordnung flexibler Tickets bleibt im lokalen Plan. Neue Buchungen oder Stornierungen erfordern einen erneuten Import. Vorher den bisherigen Stand exportieren. Ein lokaler Neustart löscht keine Onlinebuchungen.

### Übersicht der Buchungen

Der Bereich **Buchungen** im Tischplaner zeigt nach der Anmeldung gebuchte Tickets, Reservierungen, Auslastung und den erwarteten Eintritt. Ein Klick auf eine Vorstellung öffnet die Saalbelegung mit Namen je Tisch und die durchsuchbare Liste aller Reservierungen. Die Zahlen erneuern sich bei offener Ansicht etwa jede Minute. **Alle Buchungen als Excel** speichert den aktuellen Stand in einer Datei: ein Blatt mit der Übersicht und je Vorstellung ein eigenes Blatt mit Buchungsdatum, Uhrzeit, buchender Person, Gästen, Plätzen und Wünschen. Die Übersicht ändert keine Buchung.

**Automatisch:** Eine [Google Tabelle](https://github.com/AlexanderLeusch/kabaeuske/blob/main/docs/WALKTHROUGH.md#buchungsliste-die-sich-selbst-füllt) kann dieselbe Liste alle zehn Minuten selbst abholen, auch bei ausgeschaltetem Rechner.

### Von der Excel-Datei zur Tischkarte

1. **Excel-Import** · Excel-Datei hereinziehen oder das Beispiel mit 132 fiktiven Gästen laden. Neben jedem Präferenz-Text steht, was erkannt wurde. Hinweise zeigen unklare oder unbekannte Namen. Der Text lässt sich direkt korrigieren.
2. **Tische:** Bereiche (Parkett, Empore 1–3), Platzzahl und Merkmale (vorne, hinten, Empore, barrierefrei, Rand) je Tisch. Voreingestellt sind 18 Tische mit 136 Plätzen. Bitte an den echten Saal anpassen.
3. **Saalplan:** automatische Verteilung, Darstellung wie im Zuschauerraum (Bühne, Parkett, drei Emporen). In der Ansicht „Plan“ lassen sich Gäste per Drag & Drop verschieben und werden dabei fixiert. Danach Export als Excel (Tischplan, Gäste A–Z, Wunsch-Check) oder Druck (Tischplan, Einlassliste, Tischkarten).

**Startseite und Neu starten:** Das Logo und „Excel-Import“ öffnen die Startseite. Dort steht die aktuelle Planung mit „Weiter bearbeiten“. „⟲ Neu starten“ löscht nach einer Rückfrage Gästeliste, Tischplan, Fixierungen und geänderte Tische vollständig.

### Excel-Format

| Spalte | Pflicht | Bedeutung |
|---|---|---|
| Vorname, Nachname | ja | eine Zeile pro Person |
| Gruppe / Buchung | nein | gleicher Eintrag = sitzt am selben Tisch, solange dort genug Plätze frei sind |
| Präferenzen | nein | Freitext, z. B. `mit Familie Becker; vorne`, `nicht neben Uwe Brandt`, `barrierefrei`, `Tisch 12` |
| Bemerkung | nein | wird nur angezeigt und exportiert |
| Fester Bereich | nein | bei der Reservierung gewählt: `Parkett`, `Empore 1`, `Empore 2` oder `Empore 3`. Der Tisch wird nur dort gesucht |
| Fester Tisch, Fester Platz | nein | fest vergebener Stuhl, bleibt gesperrt |
| Verein | nein | Information aus der Reservierung |

Vorlagen: [leere Vorlage](vorlage/Kabaeuske_Gaesteliste_Vorlage.xlsx) · [Beispiel mit fiktiven Gästen](vorlage/Kabaeuske_Gaesteliste_Beispiel.xlsx). Das Blatt „Anleitung“ erklärt alle erkannten Formulierungen.

## So hängt alles zusammen

```mermaid
flowchart LR
  S[Buchungsdienst der Reservierung] -->|Masterschlüssel| T[Tischplaner]
  E[Excel-Liste] --> T
  T --> A[Tischplan, Einlassliste,<br>Tischkarten]
```

## Zusammenspiel mit der Reservierung

Reservierung und Tischplaner sind zwei getrennte Projekte mit eigenem Repository. Sie berühren sich an zwei Stellen:

- **Teamabruf.** Der Tischplaner liest die Buchungen über `GET /admin` mit dem Masterschlüssel. Das Muster dieser Antwort liegt in beiden Projekten unter `tools/testdaten/reservierungen.json`. Im Reservierungsprojekt prüft ein Test den Buchungsdienst dagegen, im Tischplaner den Weg bis zur Verteilung.
- **Gemeinsame Dateien.** Saal, Möbel, Termine, Gestaltung und die Übersetzung der Wünsche (`js/gaesteliste.js`) liegen in beiden Projekten als Kopie. `node tools/gemeinsam.mjs` vergleicht sie, wenn beide Ordner nebeneinander liegen. Mit `--uebernehmen` holt es die Fassung des Nachbarprojekts.

Bis zum 24. Dezember 2026 lag beides in einem Repository. Der gesamte frühere Verlauf steckt in beiden Projekten, der letzte gemeinsame Stand trägt die Marke [`vor-der-trennung`](https://github.com/AlexanderLeusch/kabaeuske-tischplaner/tree/vor-der-trennung).

## Betrieb

Ein Push auf GitHub aktualisiert die Webseite. Einen eigenen Server hat der Tischplaner nicht. Den Buchungsdienst und den Masterschlüssel verwaltet das Projekt [Reservierung](https://github.com/AlexanderLeusch/kabaeuske#betrieb).

**Schlüssel.** Der Masterschlüssel verschlüsselt auch den lokalen Plan. Vor einem Wechsel deshalb lokale Pläne exportieren.

**Vor der nächsten Saison** Termine in `js/season.js` aktualisieren und den Standardplan mit der tatsächlichen Bestuhlung abgleichen. Beide Dateien, `js/season.js` und `js/parse.js`, gehören zu den gemeinsamen Dateien.

## Datenschutz

Excel-Dateien werden im Browser verarbeitet. Der Plan liegt verschlüsselt nur auf diesem Gerät. Die Masteranmeldung endet nach 15 Minuten Inaktivität. Keine echten Gästelisten oder Schlüssel ins Repository einchecken. [Datenschutzhinweise](https://alexanderleusch.github.io/kabaeuske/datenschutz.html) und [Impressum](https://alexanderleusch.github.io/kabaeuske/impressum.html) gelten für beide Projekte und stehen bei der Reservierung.

## Projektstruktur

```
index.html                 Tischplaner
css/                       Gestaltung (Lila wie kabaeuske.de)
js/planner.js              Anmeldung, Laden der Buchungen, verschlüsselter Speicher
js/dashboard.js            Buchungsübersicht für das Team
js/gaesteliste.js          Verknüpfung Reservierung → Excel-Gästeliste
js/parse.js                Excel einlesen, Präferenzen erkennen, Namen zuordnen
js/allocate.js             Verteilung (gierige Startlösung + Simulated Annealing), Bewertung
js/app.js                  Bedienung, Saalplan, Drag & Drop, Export, Druck
js/hall.js, viewer.js      Saalansicht mit Tischen und Plätzen
js/auditorium.js, stage.js 3D-Modell von Saal und Bühne
vendor/xlsx.full.min.js    SheetJS 0.20.3 (Excel lesen/schreiben)
fonts/                     Raleway und Lato (SIL Open Font License)
vorlage/                   Excel-Vorlage und Beispiel
docs/                      Projektanleitung und Erklärung als PDF
tools/                     Beispiel erzeugen, Tests, lokaler Server
```

## Entwicklung

Voraussetzung: Node.js.

```bash
npm install                # nur für Beispiel-Erzeugung und Tests
npm test                   # alle Prüfungen: Erkennung, Verteilung, Verknüpfung
npm run sample             # erzeugt die Excel-Dateien in vorlage/ neu
node tools/serve.mjs       # lokal starten: http://localhost:5173
node tools/serve.mjs --test  # mit Beispielbuchungen für den 10.10.2026 (Schlüssel: test)
```

Die PDF-Erklärung wird aus `docs/Funktionsweise.html` erzeugt, z. B. mit
`msedge --headless --no-pdf-header-footer --print-to-pdf=docs/Tischplaner_Funktionsweise.pdf docs/Funktionsweise.html`.
