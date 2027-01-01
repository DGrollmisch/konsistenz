// Anleitungen. s: Schritte, t: Tempo, f: häufiger Fehler, v: was diese Variante ausmacht
const DOWN = 'Zwei bis drei Sekunden absenken, zügig hoch.';
const PULL = 'Zügig ziehen, oben kurz halten, zwei bis drei Sekunden ablassen.';
const CTRL = 'Langsam und ohne Schwung, etwa zwei Sekunden hoch und zwei bis drei zurück.';
const HOLD = 'Ruhig halten und weiteratmen. Der Satz endet, wenn die Position nachgibt.';

export const GUIDE = {
  pushup: { s: ['Hände etwas weiter als schulterbreit, Finger nach vorn.', 'Bauch und Gesäß anspannen, der Körper bleibt von Kopf bis Ferse gerade.', 'Brust bis knapp über den Boden senken, Ellbogen schräg nach hinten, dann hochdrücken.'], t: DOWN, f: 'Die Hüfte hängt durch oder die Ellbogen stehen im rechten Winkel ab.', v: 'Die Grundform. Trainiert Brust, Trizeps und vordere Schulter zusammen.' },
  pushup_incline: { s: ['Hände auf einen stabilen Tisch, eine Bank oder eine Treppenstufe.', 'Körper gerade halten, Brust zur Kante senken.', 'Hochdrücken, bis die Arme fast gestreckt sind.'], t: DOWN, f: 'Die Unterlage kann rutschen. Vorher prüfen.', v: 'Leichter als am Boden, weil weniger Gewicht auf den Armen liegt. Je höher die Hände, desto leichter. Der beste Einstieg.' },
  pushup_knee: { s: ['Knie am Boden, Körper von Kopf bis Knie gerade.', 'Brust senken, ohne die Hüfte nach hinten zu schieben.', 'Hochdrücken.'], t: DOWN, f: 'Das Gesäß bleibt oben und nur der Oberkörper nickt.', v: 'Leichter als die Grundform. Der Rumpf arbeitet weniger mit als bei erhöhten Händen.' },
  pushup_wide: { s: ['Hände deutlich weiter als schulterbreit.', 'Brust kontrolliert senken, nicht tiefer als die Schultern es ohne Ziehen erlauben.', 'Hochdrücken.'], t: DOWN, f: 'Zu breit und zu tief. Das reizt die Schultern.', v: 'Der Weg ist kürzer und der Trizeps hilft weniger. Mehr Brust als bei der engen Form bringt sie laut Messungen nicht verlässlich.' },
  pushup_close: { s: ['Hände direkt unter die Schultern oder etwas enger.', 'Ellbogen eng am Körper nach hinten führen.', 'Brust senken und hochdrücken.'], t: DOWN, f: 'Die Ellbogen wandern nach außen.', v: 'Der Trizeps arbeitet stärker als bei der Grundform, die Brust bleibt voll dabei. In Messungen lag die enge Form oft vor der breiten.' },
  pushup_diamond: { s: ['Daumen und Zeigefinger berühren sich unter der Brust und bilden eine Raute.', 'Ellbogen nah am Körper, Brust zu den Händen senken.', 'Hochdrücken.'], t: DOWN, f: 'Schmerzen im Handgelenk ignorieren. Dann lieber die enge Form nehmen.', v: 'Die engste Form und die schwerste für den Trizeps.' },
  pushup_decline: { s: ['Füße auf Stuhl oder Sofa, Hände am Boden.', 'Körper gerade, Bauch fest.', 'Brust senken und hochdrücken.'], t: DOWN, f: 'Hohlkreuz, weil der Bauch nachlässt.', v: 'Mehr Gewicht auf den Armen, dazu mehr Arbeit für obere Brust und vordere Schulter.' },
  pushup_explosive: { s: ['Wie eine normale Liegestütze senken.', 'So schnell hochdrücken, dass die Hände kurz abheben.', 'Weich landen und neu ansetzen.'], t: 'Kontrolliert runter, so schnell wie möglich hoch. Wenige, frische Wiederholungen.', f: 'Weitermachen, obwohl das Tempo nachlässt.', v: 'Trainiert Schnellkraft, nicht vor allem Masse. Erst sinnvoll, wenn 15 saubere Liegestütze gehen.' },
  pike: { s: ['Hüfte hoch, der Körper bildet ein umgedrehtes V.', 'Kopf zwischen den Händen Richtung Boden senken.', 'Hochdrücken, die Hüfte bleibt oben.'], t: DOWN, f: 'Die Hüfte sinkt ab, dann wird es eine normale Liegestütze.', v: 'Verlagert die Arbeit von der Brust auf die Schultern. Ersatz für Schulterdrücken ohne Gewicht.' },
  dip: { s: ['Hände auf die Kante eines festen Stuhls an der Wand, Füße nach vorn.', 'Gerade nach unten senken, bis die Oberarme fast waagerecht sind.', 'Hochdrücken.'], t: DOWN, f: 'Zu tief gehen, das belastet die Schultern.', v: 'Starker Trizepsreiz. Mit gebeugten Knien leichter.' },

  db_row: { s: ['Mit einer Hand auf Stuhl, Bett oder Oberschenkel abstützen, Rücken flach.', 'Die Hantel hängt unter der Schulter.', 'Den Ellbogen Richtung Hüfte ziehen, oben kurz halten, langsam ablassen.'], t: PULL, f: 'Mit Schwung reißen oder den Oberkörper aufdrehen.', v: 'Das ist Rudern ohne Rudergerät: Du ziehst nur die Hantel zum Körper. Durch das Abstützen schonend für den unteren Rücken.' },
  db_bentrow: { s: ['Knie leicht beugen, Hüfte weit nach hinten, Rücken gerade.', 'Beide Hanteln unter den Schultern hängen lassen.', 'Ellbogen nach hinten ziehen, Schulterblätter zusammen, langsam ablassen.'], t: PULL, f: 'Der Rücken wird rund. Dann ist das Gewicht zu hoch.', v: 'Wie das Rudern mit einer Hantel, aber frei stehend. Der untere Rücken muss zusätzlich halten.' },
  db_reversefly: { s: ['Vorbeugen wie beim Rudern, leichte Hanteln.', 'Arme fast gestreckt zur Seite heben.', 'Schulterblätter zusammenführen, langsam senken.'], t: CTRL, f: 'Zu schwer. Hier reichen oft 2 bis 4 kg.', v: 'Trifft die hintere Schulter, die beim Drücken zu kurz kommt.' },
  db_floorpress: { s: ['Rückenlage am Boden, Knie gebeugt, Hanteln über der Brust.', 'Senken, bis die Oberarme den Boden berühren, kurz stoppen.', 'Hochdrücken.'], t: DOWN, f: 'Die Oberarme auf den Boden fallen lassen.', v: 'Bankdrücken ohne Bank. Der Boden begrenzt den Weg und schützt die Schultern.', n: 'Die Zeichnung zeigt eine Bank. Zu Hause liegst du flach am Boden.' },
  db_press: { s: ['Stehen, Bauch und Gesäß fest, Hanteln neben den Ohren.', 'Senkrecht nach oben drücken.', 'Kontrolliert bis auf Ohrhöhe senken.'], t: DOWN, f: 'Ins Hohlkreuz ausweichen.', v: 'Die Grundübung für die Schultern.' },
  db_lateral: { s: ['Hanteln neben dem Körper, Ellbogen leicht gebeugt.', 'Arme seitlich bis auf Schulterhöhe heben.', 'Langsam senken.'], t: CTRL, f: 'Mit Schwung aus der Hüfte heben.', v: 'Macht die Schultern breiter. Schon wenig Gewicht reicht.' },
  db_curl: { s: ['Aufrecht stehen, Handflächen nach vorn.', 'Nur die Unterarme bewegen, Ellbogen bleiben am Körper.', 'Bis fast zur Streckung ablassen.'], t: CTRL, f: 'Schwung holen oder die Ellbogen nach vorn schieben.', v: 'Handflächen nach oben: Der Bizeps macht die Hauptarbeit.' },
  db_hammer: { s: ['Handflächen zeigen zueinander, wie beim Halten eines Hammers.', 'Unterarme beugen, Ellbogen am Körper.', 'Langsam ablassen.'], t: CTRL, f: 'Die Handgelenke knicken ab.', v: 'Trifft neben dem Bizeps auch den Muskel darunter und den Unterarm stärker als normale Curls.' },
  db_concentration: { s: ['Sitzen, Ellbogen innen am Oberschenkel anlehnen.', 'Hantel zur Schulter führen.', 'Sehr langsam ablassen.'], t: CTRL, f: 'Den Oberkörper mitbewegen.', v: 'Durch das Anlehnen ist kaum Schummeln möglich. Gut bei leichten Hanteln.' },
  db_triceps: { s: ['Eine Hantel mit beiden Händen über den Kopf halten.', 'Hinter den Kopf senken, die Oberarme bleiben neben den Ohren.', 'Strecken.'], t: DOWN, f: 'Die Ellbogen fallen weit nach außen.', v: 'Dehnt den langen Kopf des Trizeps, was Liegestütze kaum tun.' },
  db_kickback: { s: ['Vorbeugen und abstützen, Oberarm waagerecht am Körper.', 'Unterarm nach hinten strecken.', 'Oben kurz halten, langsam zurück.'], t: CTRL, f: 'Der Oberarm schwingt mit.', v: 'Braucht wenig Gewicht. Am schwersten ist das Ende der Bewegung.' },
  db_rdl: { s: ['Hanteln vor den Oberschenkeln, Knie leicht gebeugt.', 'Hüfte nach hinten schieben, Hanteln nah an den Beinen senken, Rücken lang.', 'Wenn es hinten im Oberschenkel zieht, die Hüfte nach vorn strecken.'], t: 'Drei Sekunden runter, zügig hoch.', f: 'Aus dem Rücken statt aus der Hüfte beugen.', v: 'Trainiert die Rückseite: Gesäß, Beinbeuger und den unteren Rücken als Halter.' },
  db_lunge: { s: ['Großer Schritt nach vorn.', 'Hinteres Knie Richtung Boden senken, Oberkörper aufrecht.', 'Über die vordere Ferse zurückdrücken.'], t: DOWN, f: 'Das vordere Knie kippt nach innen.', v: 'Einbeinig, deshalb fordernd auch mit wenig Gewicht. Geht zuerst ganz ohne.' },
  db_split: { s: ['Hinteren Fuß auf Stuhl oder Sofa ablegen.', 'Vorderes Bein beugen, bis der Oberschenkel etwa waagerecht ist.', 'Über die Ferse hochdrücken.'], t: DOWN, f: 'Zu dicht am Stuhl stehen.', v: 'Eine der härtesten Beinübungen ohne schweres Gewicht.' },
  db_shrug: { s: ['Hanteln seitlich hängen lassen.', 'Schultern gerade Richtung Ohren ziehen.', 'Oben kurz halten, langsam senken.'], t: CTRL, f: 'Mit den Schultern kreisen.', v: 'Isoliert den oberen Trapezmuskel.' },
  db_renegade: { s: ['Liegestützposition, Hände auf zwei Hanteln, Füße breit.', 'Eine Hantel zur Hüfte ziehen, ohne die Hüfte zu drehen.', 'Abstellen und Seite wechseln.'], t: PULL, f: 'Das Becken kippt. Dann die Füße weiter auseinander.', v: 'Rudern und Rumpftraining zugleich. Schwer, erst später sinnvoll.' },

  bb_row: { s: ['Stange etwas weiter als schulterbreit greifen, Knie leicht beugen.', 'Hüfte weit nach hinten, Rücken gerade, Stange hängt unter den Schultern.', 'Zum Bauchnabel ziehen, kurz halten, langsam ablassen.'], t: PULL, f: 'Der Oberkörper richtet sich mit jeder Wiederholung auf.', v: 'Beide Arme ziehen gemeinsam, dadurch geht insgesamt mehr Gewicht. Der untere Rücken muss stärker halten als beim Rudern mit einer Hantel.', n: 'Vor jedem Satz prüfen, ob die Verbindung und die Verschlüsse fest sitzen.' },
  bb_rdl: { s: ['Im Stehen beginnen, Stange vor den Oberschenkeln, Knie leicht gebeugt.', 'Hüfte nach hinten schieben, Stange nah an den Beinen senken, Rücken lang.', 'Wenn es hinten im Oberschenkel zieht, die Hüfte nach vorn strecken.'], t: 'Drei Sekunden runter, zügig hoch.', f: 'Die Stange wandert nach vorn weg vom Körper.', v: 'Lohnt sich, wenn zwei Hanteln zu leicht werden. Zum Lernen sind Hanteln einfacher.', n: 'Vor jedem Satz prüfen, ob die Verbindung und die Verschlüsse fest sitzen.' },
  bb_bridge: { s: ['Rückenlage, Füße nah am Gesäß, Stange mit Handtuch auf der Hüfte.', 'Stange mit beiden Händen festhalten, Gesäß anspannen und das Becken heben.', 'Oben zwei Sekunden halten, langsam senken.'], t: 'Zügig hoch, oben halten, langsam ab.', f: 'Die Stange drückt ohne Polster auf die Knochen.', v: 'Wie Beckenheben, nur mit Gewicht. Das Gesäß verträgt viel.', n: 'Vor jedem Satz prüfen, ob die Verbindung und die Verschlüsse fest sitzen.' },
  bb_curl: { s: ['Schulterbreit greifen, Handflächen nach vorn.', 'Ellbogen am Körper, nur die Unterarme bewegen.', 'Bis fast zur Streckung ablassen.'], t: CTRL, f: 'Mit dem Oberkörper Schwung holen.', v: 'Beide Arme teilen sich das Gewicht. Hanteln zeigen dir besser, ob eine Seite schwächer ist.', n: 'Vor jedem Satz prüfen, ob die Verbindung und die Verschlüsse fest sitzen. Die Zeichnung zeigt eine gebogene Stange, eine gerade geht genauso.' },

  kb_swing: { s: ['Kettlebell etwas vor den Füßen greifen, Rücken gerade.', 'Zwischen die Beine nach hinten schwingen, die Hüfte geht zurück.', 'Hüfte schnell strecken. Die Kugel schwebt bis Brusthöhe, die Arme führen nur.'], t: 'Explosiv aus der Hüfte. Das ist die Ausnahme von der langsamen Regel.', f: 'Eine Kniebeuge daraus machen oder mit den Armen heben.', v: 'Kraft und Ausdauer für die ganze Rückseite. Vorher das Kreuzheben beherrschen.' },
  kb_goblet: { s: ['Kettlebell am Griff vor der Brust halten.', 'Zwischen die Knie absitzen, Rücken aufrecht, Fersen am Boden.', 'Hochdrücken.'], t: DOWN, f: 'Die Fersen heben ab. Dann weniger tief gehen.', v: 'Das Gewicht vorn hilft, aufrecht zu bleiben. Die beste Kniebeuge zum Lernen.' },
  kb_deadlift: { s: ['Kettlebell zwischen den Füßen, Hüfte nach hinten schieben.', 'Rücken gerade, Arme lang, Schultern tief.', 'Hüfte strecken, bis du aufrecht stehst.'], t: 'Zwei Sekunden runter, zügig hoch.', f: 'Der Rücken wird rund.', v: 'Die Grundlage für Swings. Erst hier Technik lernen.' },
  kb_row: { s: ['Mit einer Hand abstützen, Rücken flach.', 'Kettlebell unter der Schulter hängen lassen.', 'Ellbogen Richtung Hüfte ziehen, langsam ablassen.'], t: PULL, f: 'Mit Schwung ziehen.', v: 'Rudern ohne Rudergerät, nur mit der Kettlebell statt der Hantel. Nimm, was vom Gewicht besser passt.', n: 'Die Zeichnung zeigt eine Hantel. Die Bewegung ist dieselbe.' },
  kb_press: { s: ['Kettlebell an der Schulter, sie liegt außen am Unterarm.', 'Bauch und Gesäß fest, gerade nach oben drücken.', 'Kontrolliert zurück.'], t: DOWN, f: 'Zur Seite ausweichen.', v: 'Einarmig muss der Rumpf gegenhalten.', n: 'Die Zeichnung zeigt zwei Hanteln. Du drückst eine Kettlebell pro Seite.' },
  kb_cleanpress: { s: ['Kettlebell aus der Hüfte an die Schulter ziehen.', 'Kurz stabil stehen, dann über den Kopf drücken.', 'Zur Schulter, dann zwischen die Beine zurück.'], t: 'Explosiv hoch zur Schulter, ruhig drücken.', f: 'Die Kugel schlägt auf den Unterarm. Näher am Körper führen.', v: 'Ganzkörperübung für Fortgeschrittene. Swings und Drücken vorher beherrschen.' },
  kb_snatch: { s: ['Schwung aus der Hüfte wie beim Swing.', 'Die Kugel nah am Körper hochführen.', 'Oben mit gestrecktem Arm auffangen.'], t: 'Explosiv.', f: 'Zu früh lernen. Die Technik ist anspruchsvoll.', v: 'Die schwerste Kettlebell-Technik hier. Für Muskelaufbau nicht nötig.' },
  kb_carry: { s: ['Kettlebell in eine Hand.', 'Aufrecht gehen, Schultern tief, kleine Schritte.', 'Nach der Zeit abstellen und die Seite wechseln.'], t: 'Ruhig gehen, nicht hetzen.', f: 'Zur Gewichtsseite kippen.', v: 'Griffkraft, Nacken und seitlicher Bauch. Einseitig getragen muss der Rumpf gegenhalten.', n: 'Die Zeichnung zeigt zwei Hanteln. Du trägst eine Kettlebell und wechselst die Seite.' },
  kb_sldl: { s: ['Auf einem Bein stehen, Knie leicht gebeugt.', 'Oberkörper vor, freies Bein nach hinten, beides als eine Linie.', 'Über die Hüfte aufrichten.'], t: 'Drei Sekunden runter, ruhig hoch.', f: 'Das Becken dreht auf.', v: 'Wie Kreuzheben, dazu Gleichgewicht. Fordernd auch mit leichtem Gewicht.' },
  kb_twist: { s: ['Sitzen, Oberkörper leicht zurück, Brust offen.', 'Gewicht vor dem Körper halten.', 'Den Brustkorb von Seite zu Seite drehen.'], t: 'Langsam drehen, je Seite eine Sekunde.', f: 'Nur die Arme bewegen.', v: 'Trifft den seitlichen Bauch durch Drehung.' },

  superman: { s: ['Bauchlage, Arme nach vorn, Stirn zum Boden.', 'Arme und Beine einige Zentimeter anheben.', 'Zwei Sekunden halten, langsam ablegen.'], t: 'Langsam heben, oben zwei Sekunden halten.', f: 'Den Kopf in den Nacken ziehen.', v: 'Kräftigt den unteren Rücken ohne Gerät.' },
  ytw: { s: ['Bauchlage, Arme schräg nach vorn, der Körper bildet ein Y.', 'Daumen nach oben, Arme anheben, Schulterblätter nach unten ziehen.', 'Kurz halten, ablegen.'], t: CTRL, f: 'Die Schultern zu den Ohren ziehen.', v: 'Trifft den oberen Rücken und die hintere Schulter ohne Gerät. Gegenmittel zum Sitzen.' },
  snowangel: { s: ['Bauchlage, Arme knapp über dem Boden.', 'Arme gestreckt im Bogen vom Kopf zur Hüfte führen.', 'Langsam zurück, ohne abzulegen.'], t: 'Etwa drei Sekunden je Richtung.', f: 'Zu schnell wedeln.', v: 'Viel Zeit unter Spannung für den ganzen Rücken.' },
  birddog: { s: ['Vierfüßlerstand, Rücken neutral.', 'Einen Arm und das andere Bein strecken.', 'Zwei Sekunden halten, dann wechseln.'], t: 'Langsam, oben zwei Sekunden halten.', f: 'Das Becken kippt zur Seite.', v: 'Schult die Stabilität. Gut an müden Tagen.' },
  pullup: { s: ['Stange etwas weiter als schulterbreit greifen.', 'Schultern tief, Brust Richtung Stange ziehen.', 'Langsam ganz ablassen.'], t: PULL, f: 'Strampeln und Schwung holen.', v: 'Der stärkste Reiz für den Lat. Braucht eine Stange.' },

  plank: { s: ['Unterarme unter den Schultern, Füße hüftbreit.', 'Bauch und Gesäß anspannen, Körper gerade.', 'Halten und atmen.'], t: HOLD, f: 'Die Hüfte hängt durch.', v: 'Die Grundform für einen stabilen Rumpf.' },
  sideplank: { s: ['Seitlage, Unterarm unter der Schulter.', 'Hüfte heben, bis der Körper gerade ist.', 'Halten, dann Seite wechseln.'], t: HOLD, f: 'Die Hüfte sinkt ab.', v: 'Trifft den seitlichen Bauch, den der Unterarmstütz kaum erreicht. Leichter mit gebeugten Knien.' },
  hollow: { s: ['Rückenlage, unteren Rücken fest in den Boden drücken.', 'Schultern und gestreckte Beine leicht anheben.', 'Halten.'], t: HOLD, f: 'Der untere Rücken hebt ab. Dann die Beine höher nehmen.', v: 'Schwerer als der Unterarmstütz.' },
  deadbug: { s: ['Rückenlage, Arme hoch, Knie über der Hüfte.', 'Einen Arm und das andere Bein langsam absenken.', 'Zurück und wechseln. Der untere Rücken bleibt am Boden.'], t: 'Drei Sekunden absenken.', f: 'Ins Hohlkreuz gehen.', v: 'Bauchtraining, das den Rücken schont.' },
  crunch: { s: ['Rückenlage, Knie gebeugt, Hände an den Schläfen.', 'Nur die Schulterblätter vom Boden lösen.', 'Langsam zurück.'], t: CTRL, f: 'Am Kopf ziehen.', v: 'Trainiert die Beugung des Bauchs direkt.' },

  squat: { s: ['Füße schulterbreit, Zehen leicht nach außen.', 'Hüfte nach hinten und unten, Knie folgen den Zehen.', 'Über den ganzen Fuß hochdrücken.'], t: DOWN, f: 'Die Knie fallen nach innen.', v: 'Einstieg ohne Gewicht. Ab 25 sauberen lohnt sich die Kettlebell.' },
  bridge: { s: ['Rückenlage, Füße nah am Gesäß.', 'Gesäß anspannen und das Becken heben.', 'Oben zwei Sekunden halten, senken.'], t: 'Zügig hoch, oben halten, langsam ab.', f: 'Oben ins Hohlkreuz drücken.', v: 'Weckt das Gesäß, gut bei viel Sitzen.' },
  bridge_single: { s: ['Wie beim Beckenheben, ein Bein gestreckt.', 'Über die Ferse des anderen Fußes hochdrücken.', 'Hüfte gerade halten, langsam senken.'], t: 'Zügig hoch, oben halten, langsam ab.', f: 'Eine Hüftseite sinkt.', v: 'Etwa doppelt so schwer wie beidbeinig.' },
  calf: { s: ['Mit den Fußballen auf eine Stufe, eine Hand an der Wand.', 'So hoch wie möglich auf die Zehen.', 'Fersen langsam unter die Stufe senken.'], t: CTRL, f: 'Federn statt heben.', v: 'Einbeinig wird es schnell schwer.' },

  band_row: { s: ['Band an Türanker oder um die Füße.', 'Ellbogen nach hinten ziehen, Schulterblätter zusammen.', 'Langsam nachgeben.'], t: PULL, f: 'Das Band zurückschnellen lassen.', v: 'Wie Hantelrudern, der Widerstand steigt zum Ende.' },
  band_pulldown: { s: ['Band oben an der Tür befestigen, davor knien.', 'Ellbogen Richtung Rippen ziehen.', 'Langsam nach oben führen.'], t: PULL, f: 'Den Oberkörper weit zurücklehnen.', v: 'Der Zug von oben, der mit Hanteln allein kaum geht. Der beste Grund für ein Band.' },
  band_facepull: { s: ['Band auf Gesichtshöhe befestigen.', 'Zum Gesicht ziehen, Ellbogen hoch, Hände nach außen.', 'Langsam zurück.'], t: CTRL, f: 'Zu starkes Band.', v: 'Für hintere Schulter und Haltung.' },
  band_apart: { s: ['Band vor der Brust, Arme gestreckt.', 'Auseinanderziehen, bis es die Brust berührt.', 'Langsam zurück.'], t: CTRL, f: 'Die Schultern hochziehen.', v: 'Kurzer Snack für den oberen Rücken.' },
};

const A = (t, u) => ({ t, u });
export const LESSONS = [
  { id: 'gefuehl', title: 'Leicht, richtig oder schwer?', p: [
    'Frag dich nach dem letzten Satz: Wie viele saubere Wiederholungen wären noch gegangen?',
    'Zu leicht: noch vier oder mehr. Genau richtig: noch zwei bis drei. Zu schwer: höchstens noch eine, oder du hast die Vorgabe verfehlt, oder die Technik wurde unsauber.',
    'Bei Übungen auf Zeit zählt die Haltung. Zu leicht: 15 Sekunden mehr wären locker gegangen. Genau richtig: 5 bis 15 Sekunden mehr. Zu schwer: Du hast vorher abgebrochen oder die Haltung gab nach.',
    'Verfehlte Wiederholungen sind ein starkes Zeichen, aber nicht allein. Fehlt nur im letzten Satz eine, ist das normal. Fehlen schon im ersten Satz welche, war es zu schwer. Trag immer ein, was du wirklich geschafft hast. Die App vergleicht es mit der Vorgabe und macht dir einen Vorschlag.',
    'Leicht heißt nicht immer zu leicht. Mit Schwung, halbem Weg oder dem falschen Muskel geht vieles leichter. Gib dann die Technik an. Die App erhöht erst, wenn die Ausführung stimmt.',
    'Ein schlechter Tag ist kein Rückschritt. Wähle dann „Müde oder schlecht geschlafen“ als Grund, damit der Coach es richtig einordnet.',
    'Brennen und Anstrengung gehören dazu. Stechender oder ziehender Schmerz im Gelenk nicht. Tippe dann auf „Hat wehgetan“, egal wie leicht es war.',
    'Am Anfang verschätzt man sich leicht, meist zur vorsichtigen Seite. Nach ein paar Wochen wird das Gefühl genauer.'], src: [] },
  { id: 'aufbau', title: 'So baust du Muskeln auf', p: [
    'Ein Muskel wächst, wenn er regelmäßig etwas mehr leisten muss als gewohnt. Drei Dinge zählen: genug Sätze pro Woche, Sätze, die sich am Ende schwer anfühlen, und eine langsame Steigerung.',
    'Ziel sind rund 10 Sätze pro großer Muskelgruppe und Woche, verteilt auf mindestens zwei Tage. Du startest darunter. Die App erhöht erst, wenn du gut zurechtkommst.',
    'Beende einen Satz, wenn noch zwei bis drei saubere Wiederholungen möglich wären. Bis zum völligen Versagen musst du nicht gehen.',
    'Die ersten Fortschritte kommen vor allem, weil dein Nervensystem lernt. Sichtbare Veränderungen dauern meist mehrere Wochen bis Monate.'],
    src: [A('ACSM-Empfehlung 2026', 'https://acsm.org/resistance-training-guidelines-update-2026/')] },
  { id: 'gewicht', title: 'Wie schwer soll es sein?', p: [
    'Leicht anfangen ist kein Nachteil. Für Muskelwachstum wirken leichte und schwere Gewichte ähnlich, solange der Satz am Ende anstrengend wird. Für reine Maximalkraft sind schwere besser.',
    'So findest du dein Startgewicht: Nimm eines, mit dem du sicher 12 Wiederholungen schaffst. Waren am Ende mehr als drei übrig, sag „zu leicht“.',
    'Danach steigen zuerst die Wiederholungen, dann das Gewicht.'],
    src: [A('Netzwerk-Metaanalyse zu Trainingslasten, 2021', 'https://pubmed.ncbi.nlm.nih.gov/33433148/')] },
  { id: 'tempo', title: 'Explosiv oder langsam?', p: [
    'Für Muskelaufbau ist das Tempo weniger wichtig, als oft behauptet wird. Wiederholungen zwischen einer halben und acht Sekunden brachten in Studien ähnliches Wachstum.',
    'Deine Regel: zwei bis drei Sekunden absenken, zügig hoch. Das hält die Technik sauber und macht auch leichte Gewichte fordernd.',
    'Ausnahme sind Swings und explosive Liegestütze. Sie trainieren Schnellkraft und brauchen Tempo.'],
    src: [A('Metaanalyse zur Dauer einer Wiederholung, 2015', 'https://pubmed.ncbi.nlm.nih.gov/25601394/')] },
  { id: 'varianten', title: 'Welche Liegestütze wofür?', p: [
    'Zu schwer? Hände erhöht. Je höher, desto leichter. Das ist besser als halbe Wiederholungen am Boden.',
    'Eng oder Diamant: mehr Trizeps, die Brust bleibt dabei. Füße erhöht: schwerer, mehr obere Brust und Schulter. Pike: vor allem Schulter.',
    'Breit: weniger Trizeps, kürzerer Weg. Der Ruf als beste Brustübung ist nicht gut belegt. In mehreren Messungen war die enge Form gleichauf oder stärker.',
    'Bleib vier bis sechs Wochen bei einer Hauptvariante. Wer ständig wechselt, sieht keinen Fortschritt.'],
    src: [A('Vergleich von Liegestütz-Varianten, 2015', 'https://pubmed.ncbi.nlm.nih.gov/26488636/')] },
  { id: 'ruecken', title: 'Rücken ohne Rudergerät', p: [
    'Rudern heißt hier: ein Gewicht zum Körper ziehen. Eine Hantel oder Kettlebell und ein Stuhl zum Abstützen genügen.',
    'Oberer Rücken: Rudern mit einer Hantel, Y-Heben. Unterer Rücken: Superman, Kreuzheben. Gesäß und Rückseite: Beckenheben, Swings.',
    'Schwach abgedeckt bleibt der Zug von oben nach unten. Dafür bräuchtest du ein Band oder eine Stange.'], src: [] },
  { id: 'langhantel', title: 'Hanteln oder Langhantel?', p: [
    'Für die meisten Übungen sind zwei einzelne Hanteln besser: Jede Seite arbeitet für sich, und du musst nichts umbauen.',
    'Die Langhantel lohnt sich, wenn zwei Hanteln zu leicht werden, vor allem beim Rumänischen Kreuzheben, Beckenheben und Rudern.',
    'Mach Langhantel-Übungen hintereinander oder in einer eigenen Einheit, weil das Umbauen Zeit kostet.',
    'Eine verschraubte Stange kann sich lösen. Prüfe sie vor jedem Satz. Drücken über Kopf oder über der Brust habe ich deshalb bewusst weggelassen, dafür nimmst du die einzelnen Hanteln.',
    'Scheiben, die nicht fest sitzen, lässt du weg. Ein Gewicht weniger ist besser als eine Scheibe auf dem Fuß.'], src: [] },
  { id: 'baender', title: 'Lohnen sich Bänder?', p: [
    'Zum Start brauchst du keine. Mit Hanteln und Kettlebell erreichst du alle großen Muskeln.',
    'Sinnvoll werden sie als günstige Ergänzung für Latziehen und Face Pulls. Ein langes Band mit Türanker, leicht bis mittel, reicht.',
    'Beim Kraftzuwachs schnitten Bänder in Studien ähnlich ab wie Gewichte. Nachteil: Der Widerstand ist schwer zu messen, also auch dein Fortschritt.',
    'Mein Rat: vier Wochen ohne trainieren und dann entscheiden. Danach kannst du sie in den Einstellungen freischalten.'],
    src: [A('Metaanalyse Bänder und Gewichte, 2019', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6383082')] },
  { id: 'erholung', title: 'Essen, Schlaf, Muskelkater', p: [
    'Muskeln wachsen in der Pause. Lass zwischen zwei ganzen Trainings mindestens einen Tag. Snacks dazwischen sind in Ordnung.',
    'Beim Eiweiß gelten etwa 1,6 g pro Kilogramm Körpergewicht und Tag als Richtwert. Mehr brachte im Schnitt keinen messbaren Vorteil.',
    'Muskelkater ist kein Maßstab für ein gutes Training. Leichter Kater ist kein Grund auszusetzen.',
    'Stechender, ausstrahlender oder bleibender Schmerz ist etwas anderes. Dann aufhören und ärztlich abklären lassen.'],
    src: [A('Metaanalyse zu Eiweiß und Krafttraining, 2018', 'https://pubmed.ncbi.nlm.nih.gov/28698222/')] },
];
