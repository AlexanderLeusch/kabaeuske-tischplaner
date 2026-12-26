# Kabäuske | Regelbuch des Tischplaners

Stand 26. Dezember 2026 · [Anleitung und Technik](docs/WALKTHROUGH.md) · [Tischplaner](https://alexanderleusch.github.io/kabaeuske-tischplaner/)

Dieses Regelbuch beschreibt das Verhalten der Software. Die Regeln für Buchung, Preis und Stornierung stehen im [Regelbuch der Reservierung](https://github.com/AlexanderLeusch/kabaeuske/blob/main/RULES.md).

## 1. Zugang

Der Tischplaner ist für das Team gedacht. „Laden & verteilen“ übernimmt eine Vorstellung und verteilt die flexiblen Tickets automatisch. Namenslisten, Import, Verteilung, Export und Druck erfordern den Masterschlüssel. Der Buchungsdienst prüft ihn vor der Ausgabe personenbezogener Daten. Der Schlüssel gehört weder in das Repository noch in Screenshots oder Nachrichten. Nach der Arbeit abmelden.

## 2. Was aus der Buchung ankommt

**Angaben für die Tischplanung.** Diese Daten fragt die Reservierung ab, weil die Gästeliste sie braucht.

| Angabe | Pflicht | Spalte in der Excel-Liste |
|---|---|---|
| Vor- und Nachname jeder Person | Ja | Vorname, Nachname |
| Gemeinsame Reservierung | Automatisch | Gruppe / Buchung |
| Gerne am selben Tisch mit (bis zu 3 Namen) | Nein | Präferenzen · „mit …“ |
| Lieber nicht am selben Tisch mit (bis zu 3 Namen) | Nein | Präferenzen · „nicht mit …“ |
| Bevorzugter Bereich, Tisch am Rand | Nein | Präferenzen · „vorne“, „hinten“, „Empore“, „Randplatz“ |
| Platz ohne Stufen | Nein | Präferenzen · „barrierefrei“ |
| Verein, Firma oder Freundeskreis | Nein | Verein. Reservierungen mit gleichem Namen werden gegenseitig als „mit …“ eingetragen |
| Selbst gewählter Bereich (Parkett, Empore 1 bis 3) | Je nach Weg | Fester Bereich. Verbindlich, der Tisch wird nur dort gesucht |
| Besonderer Hinweis | Nein | Bemerkung. Wird angezeigt, aber nicht automatisch ausgewertet |

Wer den Bereich selbst wählt, kann trotzdem Tischnachbarn, Verein und Randplatz angeben. Nur der Wunsch „Bevorzugter Bereich“ entfällt dann. Bereich, Wünsche und Hinweis dürfen zusammen 180 Zeichen lang sein. Im Test nur fiktive Namen und Wünsche verwenden, keine Gründe oder Diagnosen. Ein Wunsch reserviert keinen Platz. Das Team prüft ihn bei der Planung.

**Für das Team** bleiben bereits importierte Pläne und Ausdrucke unverändert. Vor der Ausgabe den bisherigen Plan sichern, die Vorstellung erneut über „Laden & verteilen“ abrufen und die Zuteilung prüfen. Das Entfernen eines Gastes in einer lokalen Liste storniert keine Onlinebuchung.

## 3. Standardbestuhlung

Die Bühne liegt unten. Die Zuordnung zum [Zuschauerraum](https://www.kabaeuske.de/zuschauerraum) beruht auf dem Plan des Projekts. Das Foto zeigt ungefähre Positionen.

| Bereich | Tische | Plätze pro Tisch | Gesamt |
|---|---|---:|---:|
| Parkett | 1–5 | 8 | 40 |
| Empore 1 | 6–10 | 8 | 40 |
| Empore 2 | 11–14 | 7 | 28 |
| Empore 3 | 15–18 | 7 | 28 |
| **Saal** | **18** | | **136** |

Die Nummerierung beginnt pro Tisch bei 1. Von der Bühne aus gesehen stehen 1–3 hinten. Links steht 4, bei acht Plätzen rechts 5. Vorne stehen 5–7 oder 6–8. Im öffentlichen System gilt stets dieser Standard. Lokal geänderte Tische ändern das Onlinekontingent nicht.

## 4. Platzvergabe

- **Gebuchter Bereich** bedeutet, dass die Reservierung für das Parkett oder eine bestimmte Empore gilt. Die automatische Verteilung bleibt in diesem Bereich. Wer von Hand in einen anderen Bereich gesetzt wird, erscheint als Konflikt.
- **Reserviert** bedeutet, dass Tisch und Stuhl feststehen, zum Beispiel aus einer Excel-Liste. Der Planer schützt diese Plätze vor Verschieben und dem Lösen manueller Fixierungen.
- **Manuell fixiert** bedeutet, dass der Gast bei weiteren automatischen Läufen an diesem Tisch bleibt. Die Fixierung lässt sich lösen. Die genaue Stuhlnummer kann sich ändern.
- **Gruppen** werden möglichst zusammen verteilt. Bei zu großen Gruppen sortiert die Software nach Nachnamen und teilt die Gruppe auf. Passt eine Gruppe an keinen Tisch mehr, weil alle nur noch einzelne Plätze frei haben, sitzt sie an zwei Tischen. Der Planer nennt sie dann unter den Hinweisen. Einzelne Fixierungen können die Gruppe trennen.
- **Tischwünsche** gelten nach den Fixierungen. Bei widersprüchlichen Tischwünschen in derselben Gruppe verwendet das Programm den ersten gültigen. Unbekannte Tischnummern erscheinen als Hinweis.
- **Sitzwünsche** nach Nähe, Abstand und Bereich fließen in die Bewertung ein. „Nicht neben“ bezieht sich auf den ganzen Tisch. Die Software berechnet keine Abstände zwischen einzelnen Stühlen.
- **Überbelegung** wird bei importierten Onlinebuchungen verhindert. In einer freien Excel-Planung sind Überbelegungen möglich und müssen vor der Ausgabe geprüft werden.

## 5. Vor der Ausgabe

Die Verwaltung prüft zuerst die aktuelle Vorstellung, dann die Zahl platzierter Gäste, überbelegte Tische, Konflikte, Barrierefreiheit und offene Wünsche. Ein Wert von 100 % kann auch bedeuten, dass keine auswertbaren Wünsche vorliegen. Vor einem erneuten Import oder einem Wechsel der Vorstellung den aktuellen Plan exportieren.
