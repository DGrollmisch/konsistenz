# Strategie

## Training

Ziel: wieder Muskelmasse aufbauen und fitter werden, mit Körpergewicht, Hanteln und Kettlebells zu Hause.

- **Drei Ganzkörper-Einheiten pro Woche, reihum,** mit mindestens einem Tag Pause.
- **Einstieg mit zwei Sätzen pro Übung und wenig Gewicht,** rund 20 Minuten. Nach jeder vollständigen Einheit, die nicht überwiegend zu schwer war, kommt ein Satz dazu, dort wo ein Muskel sein Wochenziel am weitesten verfehlt. Obergrenze sind 34 Minuten.
- **Rückmeldung pro Übung:** zu leicht, genau richtig, zu schwer. Sie bestimmt die nächste Vorgabe.
  - genau richtig: eine Wiederholung mehr, am oberen Ende mehr Gewicht oder eine schwerere Variante
  - zu leicht: deutlich mehr Wiederholungen oder gleich mehr Gewicht
  - zu schwer: gleich bleiben, unterhalb des Bereichs weniger Gewicht oder eine leichtere Variante
- **Die Übungen bleiben mehrere Wochen gleich.** Nicht jeden Tag ein neuer Plan, sonst ist Fortschritt nicht messbar.
- **Ziele pro Muskel und Woche** stehen in `js/catalog.js`: 10 Sätze für Brust und oberen Rücken, 4 bis 8 für die übrigen.
- **Snacks:** ein einzelner Satz zwischendurch, die Übung, die am längsten zurückliegt.
- **Der Coach schaut zurück** (`js/coach.js`), auch ohne KI:
  - Erholung: Muskeln mit mindestens drei Sätzen gestern oder heute gelten als müde. Trifft das den nächsten Plan, rät er zu einer Pause.
  - Pause: ab 10 Tagen werden die Vorgaben leichter, ab 21 Tagen deutlich.
  - Plateau: in den letzten drei Wochen nicht besser als in den sechs Wochen davor, bei mindestens drei Trainingstagen in beiden Abschnitten. Der Rat hängt von der wahrscheinlichen Ursache ab: Rückgang, zu schwer, Schlaf, zu wenig Sätze, sonst ein neuer Reiz.
  - Leichte Woche: nach drei überwiegend zu schweren Trainings oder wenn mehrere Übungen schwächer werden.
  - Warnung bei einem Sprung von über 60 Prozent in der Wochenmenge und bei schnellem Gewichtsverlust.
  - Diese Schwellen sind praktische Setzungen, keine Studienwerte.
- **Was die Rückmeldung bedeutet:** zu leicht heißt, noch vier oder mehr saubere Wiederholungen wären gegangen, genau richtig noch zwei bis drei, zu schwer höchstens eine. Die App vergleicht Vorgabe und Ergebnis und schlägt eine Antwort vor, entscheidet aber nicht. Schmerz ist eine eigene Angabe. Die Grenzen sind praktische Setzungen.
- **Technik ist eine eigene Angabe,** unabhängig von leicht oder schwer. Bei unsauberer Ausführung bleibt die Vorgabe gleich, auch wenn es leicht war.
- **Scheibenrechner** (`js/plates.js`): Aus leeren Stangen und Scheiben ergeben sich die steckbaren Gewichte, für eine Hantel, zwei gleiche Hanteln und die Langhantel getrennt. Beide Seiten sind immer gleich beladen. Voreingestellt sind je vier Scheiben mit 1,25, 1,5, 2 und 2,5 kg, die Stangen zählen nicht mit. Ohne Scheiben gilt die Gewichtsliste aus den Einstellungen.
- **Langhantel:** aus zwei Hanteln verschraubt, freizuschalten unter Geräte. Kurzhanteln haben Vorrang, weil der Umbau mühsam ist: Die automatische Auswertung nimmt von selbst keine neue Langhantel-Übung auf, und in einer Einheit stehen sie als ein Block. Es gibt nur Rudern, Rumänisches Kreuzheben, Beckenheben und Curls. Drücken über Kopf oder Brust fehlt bewusst, weil sich die Verbindung lösen könnte.
- **Gewichte gelten immer je Hantel oder Kettlebell.** `n` im Katalog sagt, wie viele man braucht. Vorgaben, Steigerung und Maximalkraft rechnen mit dem Einzelgewicht. Nur das insgesamt bewegte Gewicht nach dem Training zählt beide Hanteln und beide Seiten.
- **Profil:** Geburtsjahr, Größe, Erfahrung, Beschwerden und Ziel sind freiwillig. Das Alter allein ändert keine Regel. Gewicht und Größe ergeben den Eiweißrichtwert von 1,6 g je kg, höchstens für das Gewicht bei BMI 27.
- **Keine Fotos.** Niemand wertet sie aus. Der Bauchumfang ist freiwillig und wird alle vier Wochen gemessen. Erst Änderungen ab 2 cm zählen, weil das Maßband streut.
- **Gerät:** Hanteln und Kettlebell reichen zum Start. Rudern heißt eine Hantel zum Körper ziehen, ein Rudergerät ist nicht nötig. Bänder lohnen sich vor allem für den Zug von oben und lassen sich später freischalten.

| Einheit | Übungen |
|---|---|
| Brust und Rücken | Liegestütze, Rudern mit einer Hantel, Goblet Squat, Bizeps-Curls, Trizepsstrecken über Kopf, Unterarmstütz |
| Schultern und Rückseite | Kettlebell Kreuzheben, Schulterdrücken, Rudern vorgebeugt, Enge Liegestütze, Superman, Seitstütz |
| Ganzer Körper | Bodendrücken, Rudern mit Kettlebell, Ausfallschritte, Reverse Fly, Hammercurls, Dead Bug |

### Worauf sich das stützt

- Die [ACSM-Empfehlung von 2026](https://acsm.org/resistance-training-guidelines-update-2026/) nennt etwa 10 Sätze pro Muskelgruppe und Woche für Muskelaufbau und jede große Muskelgruppe mindestens zweimal pro Woche. Training bis zum Versagen bringt demnach im Schnitt keinen verlässlichen Vorteil. Gelesen wurde die Zusammenfassung, nicht die ganze Arbeit.
- Snacks: In einer [Kniebeugen-Studie](https://www.sciencealert.com/squat-snacking-can-build-similar-strength-to-one-big-training-session-study-finds) brachten über den Tag verteilte Sätze ähnlich viel Kraft wie dieselbe Menge am Stück. Eine [Übersicht von 2024](https://link.springer.com/article/10.1007/s40279-024-02009-0) nennt das vielversprechend, aber noch dünn belegt. Zum Muskelwachstum selbst fand sich kein direkter Vergleich.
- Daraus folgt: Entscheidend ist die Wochenmenge. Uhrzeiten werden trotzdem gespeichert, weil sie zeigen, ob Sätze als Training oder als Snack zustande kamen.
- Die Zuordnung von Übungen zu Muskeln, die Anteile (1, 0,5 und 0,25), die Zielwerte und die Anrechnung von Laufen auf die Beine sind praktische Setzungen, keine Messwerte.

- Tempo, Trainingslast, Bänder und Liegestütz-Varianten: Die Quellen stehen bei den Lektionen in `js/guide.js`. Gelesen wurden Zusammenfassungen, nicht die ganzen Arbeiten.

## Produkt

- **Muskelfigur:** blass heißt kein Training, rot heißt Wochenziel erreicht. Sie zeigt den Trainingsumfang, nicht das Wachstum. Im Verlauf lässt sie sich für jeden Zeitraum ansehen, dann als Schnitt pro Woche.
- **Rückmeldung mit Grund:** pro Übung und für die ganze Einheit, dazu eine freie Notiz. Gemeldeter Schmerz steht im Coach an erster Stelle.
- **Notizen je Übung:** Beobachtungen und Fragen stehen direkt unter der Übung im Training und in ihrer Anleitung. Beim nächsten Mal erscheint oben ein kurzer Hinweis, der darauf eingeht.
- **Automatische Auswertung nach jedem Training** (`js/review.js`): ein Aufruf pro Einheit, sobald die Zusammenfassung verlassen wird. Claude beantwortet Fragen, schreibt je Übung den Hinweis fürs nächste Mal und passt kommende Einheiten ohne Rückfrage an.
  - Auf Wunsch sofort: Der Knopf am Gesamtkommentar startet dieselbe Auswertung und zeigt die Antwort direkt. Eine Ergänzung danach rechnet vom Stand vor der ersten Auswertung aus, es wird also nichts doppelt gesteigert.
  - An jeder Übung lässt sich der Coach auch mitten im Training fragen. Das ändert den Plan nicht.
  - Enge Grenzen (`guardPlan`): höchstens ein Gewichtsschritt und ein Satz mehr, nichts steigern bei Schmerz oder unsauberer Technik, nur vorhandene Geräte, höchstens etwa 38 Minuten.
  - Was sich geändert hat, berechnet die App aus dem Vergleich beider Pläne. Jede letzte Änderung lässt sich zurücknehmen.
  - Ohne Netz wartet die Auswertung und wird nachgeholt, höchstens dreimal von selbst. Ohne Schlüssel passt die App nach festen Regeln an und baut den Hinweis aus Rückmeldung und Notiz.
  - Hast du den Plan inzwischen selbst geändert, bleibt er unangetastet.
- **Chat:** Der Coach kennt Verlauf, Befund und Rückmeldungen. Er kann einen kompletten Plan mit Übungen, Sätzen, Wiederholungen, Gewichten und Pausen vorschlagen und Sätze aus Nachrichten erkennen. Übernommen wird erst auf Tipp. Planvorgaben gelten, bis die Übung einmal gemacht wurde, danach steigert die App selbst. Das Gespräch bleibt auf dem Gerät und ist Teil der Sicherung.
- **Kennzahlen im Coach:** Konsistenz (Trainings gegen Ziel), Fortschritt (Anteil der Übungen mit Steigerung), Balance (Versorgung aller Muskeln), je über vier Wochen.
- **Der Coach arbeitet auch ohne KI.** Mit API-Schlüssel beurteilt Claude nach dem Training Leistung und Konsistenz und schlägt die nächste Einheit vor. Gewichte sind dabei auf das Anderthalbfache des bisherigen Höchstwerts begrenzt.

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

- Das Widget zeigt Übung, Menge und Knopf, ohne Muskelfigur. Ein Tipp auf das Bild öffnet die Anleitung dieser Übung.
- Das Widget speichert Sätze in der Android-App. Beim nächsten Öffnen holt die Web-App sie ab und bestätigt sie. Erst dann löscht das Widget sie. Jeder Satz hat eine feste ID und kann nicht doppelt landen.
- Läufe zeichnet ein Android-Dienst auf, auch bei ausgeschaltetem Bildschirm.
- Änderungen an der Web-App kommen über GitHub Pages von selbst an. Nur Änderungen an `android/` brauchen eine neue APK.
- Die APK ist mit dem Android-Schlüssel dieses Rechners signiert (`~/.android/debug.keystore`). Geht er verloren, muss die App neu installiert werden, vorher also eine Sicherung speichern.
