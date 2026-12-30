# Strategie

## Training

Ziel: wieder Muskelmasse aufbauen und fitter werden, mit Körpergewicht, Hanteln und Kettlebells zu Hause.

- **Drei Ganzkörper-Einheiten pro Woche, je etwa 26 bis 30 Minuten.** Sie laufen reihum (A, B, C), mit mindestens einem Tag Pause. Fällt eine aus, geht es einfach mit der nächsten weiter.
- **Dazwischen Snacks:** ein einzelner Satz, wann es passt. Die App schlägt die Übung vor, die am längsten zurückliegt: Drücken, Rücken, Bauch, Rudern, Rumpf.
- **Zielmenge rund 10 Sätze pro Muskelgruppe und Woche** (Schultern, Beine und Bauch 8). Hilfsmuskeln zählen halb. Die ersten Wochen dürfen darunter liegen.
- **Rücken bekommt mindestens so viele Sätze wie die Brust.** Rudern für den oberen Rücken, Swings und Kreuzheben für die hintere Kette, Superman, Bird Dog und Dead Bug für die Stabilität. Eine Klimmzugstange ist nicht nötig.
- **Doppelte Steigerung:** erst mehr Wiederholungen bis zum oberen Ende des Bereichs, dann das nächste Gewicht und wieder unten anfangen. Ein bis zwei saubere Wiederholungen bleiben übrig.

| Einheit | Übungen (Sätze) |
|---|---|
| A Drücken & Rudern | Liegestütze 3, Einarmiges Rudern 3, Goblet Squat 3, Bizeps-Curls 2, Trizeps über Kopf 2, Plank 2 |
| B Kettlebell & Rücken | Swings 4, Kettlebell Schulterdrücken 3, Vorgebeugtes Rudern 3, Liegestütze 2, Superman 2, Dead Bug 2 |
| C Brust, Arme & Rumpf | Bodendrücken 3, Renegade Row 3, Rumänisches Kreuzheben 3, Diamant-Liegestütze 2, Reverse Fly 2, Seitstütz 2 |

### Worauf sich das stützt

- Die [ACSM-Empfehlung von 2026](https://acsm.org/resistance-training-guidelines-update-2026/) nennt etwa 10 Sätze pro Muskelgruppe und Woche für Muskelaufbau und jede große Muskelgruppe mindestens zweimal pro Woche. Training bis zum Versagen bringt demnach im Schnitt keinen verlässlichen Vorteil. Gelesen wurde die Zusammenfassung, nicht die ganze Arbeit.
- Snacks: In einer [Kniebeugen-Studie](https://www.sciencealert.com/squat-snacking-can-build-similar-strength-to-one-big-training-session-study-finds) brachten über den Tag verteilte Sätze ähnlich viel Kraft wie dieselbe Menge am Stück. Eine [Übersicht von 2024](https://link.springer.com/article/10.1007/s40279-024-02009-0) nennt das vielversprechend, aber noch dünn belegt. Zum Muskelwachstum selbst fand sich kein direkter Vergleich.
- Daraus folgt: Entscheidend ist die Wochenmenge. Uhrzeiten werden trotzdem gespeichert, weil sie zeigen, ob Sätze als Training oder als Snack zustande kamen.
- Die Zuordnung von Übungen zu Muskeln, der Faktor ein halb und die Zielwerte 8 und 10 sind praktische Setzungen, keine Messwerte.

## Produkt

- **Die App rechnet und zeichnet, Claude deutet.** Diagramme und Steigerungen entstehen auf dem Gerät, kostenlos und offline. Claude bekommt nur Summen und Bestwerte, schreibt die Einschätzung und wählt dazu passende Diagramme aus.
- **Claude trägt nichts ungefragt ein.** Erkannte Sätze und Planvorschläge werden erst nach Bestätigung übernommen.
- **Wochenserie statt Tagesserie,** denn Ruhetage gehören zum Plan.
- **Steigerung** heißt: Schnitt der zweiten Hälfte der Trainingstage gegen Schnitt der ersten. Mit Gewicht zählt die geschätzte Maximalkraft (Epley), sonst der beste Satz. Unter vier Trainingstagen gibt es keine Aussage.

## Daten

Alles liegt in IndexedDB auf dem Gerät. Es gibt kein Konto und keinen Server.

| Speicher | Inhalt |
|---|---|
| `sets` | ein Eintrag pro Satz: `id, ts, exact, date, ex, reps, secs, kg, src`, dazu `session` und `item` im geführten Training. `exact: false` heißt, die Uhrzeit ist nur geschätzt |
| `sessions` | abgeschlossene Einheiten |
| `runs` | Läufe mit GPS-Punkten `{lat, lon, t, acc, brk}`, `brk` markiert den ersten Punkt nach einer Pause |
| `activities`, `checkins` | sonstige Aktivitäten, Wochen-Check-ins |
| `kv` | Plan, eigene Übungen, Einstellungen, laufendes Training, laufender Lauf |

- Blöcke (Training oder Snack) werden aus den Zeitstempeln berechnet, nicht gespeichert: höchstens 20 Minuten Abstand, ab 6 Sätzen Training.
- **Alte Daten:** Beim ersten Start wird `konsistenz_v2` aus localStorage übernommen und dort nicht verändert. Die IDs sind fest, mehrfaches Einlesen erzeugt keine Dubletten. Nicht übernommen werden die Geschichte und die alten Trainingsvorlagen.

## Android

Ein Widget kommt nicht an Daten heran, die im Browser liegen. Deshalb gibt es unter `android/` eine kleine App, die dieselbe Web-App von GitHub Pages zeigt und das Widget mitbringt.

- Das Widget speichert Sätze in der Android-App. Beim nächsten Öffnen holt die Web-App sie ab und bestätigt sie. Erst dann löscht das Widget sie. Jeder Satz hat eine feste ID und kann nicht doppelt landen.
- Läufe zeichnet ein Android-Dienst auf, auch bei ausgeschaltetem Bildschirm.
- Änderungen an der Web-App kommen über GitHub Pages von selbst an. Nur Änderungen an `android/` brauchen eine neue APK.
- Die APK ist mit dem Android-Schlüssel dieses Rechners signiert (`~/.android/debug.keystore`). Geht er verloren, muss die App neu installiert werden, vorher also eine Sicherung speichern.
