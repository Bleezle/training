/*
 * TRAININGSPLAN (nur Daten)
 * ------------------------------------------------------------
 * Hier kannst du den Plan ändern: Sätze, Wiederholungen, Texte.
 * WICHTIG: Die "id" einer Übung nie umbenennen – daran hängen
 * deine gespeicherten Werte. Neue Übung = neue id.
 *
 * Felder einer Übung:
 *   name     Anzeigename
 *   kind     "weight"  = Gewicht + Wiederholungen
 *            "reps"    = nur Wiederholungen (Körpergewicht/Band)
 *            "time"    = Sekunden
 *            "check"   = nur abhaken
 *            "cardio"  = Minuten (Ergometer)
 *   sets     Anzahl Sätze (bei Krafttagen: Woche 1 automatisch 2)
 *   fixedSets true = Satzzahl gilt immer (keine Wochen-Regel)
 *   min/max  Wiederholungs- bzw. Sekundenbereich (max: null = "max")
 *   perSide  true = Angabe gilt pro Seite / pro Bein
 *   dumbbells 1 oder 2 (für den Scheibenrechner)
 *   variants Steigerungsstufen bei Körpergewichtsübungen (leicht → schwer)
 *   defaultVariant  Startstufe (Index in variants, Standard 0)
 *   progressAt   ab dieser Wdh.-Zahl in allen Sätzen steigern (Standard: max)
 *   progressHint Steigerungs-Tipp, wenn es kein Gewicht/keine Variante gibt
 *   howto    Ausführung (Liste von Stichpunkten)
 */

const PLAN = {
  // Wochentage: 0 = Sonntag, 1 = Montag, … 6 = Samstag
  weekdays: {
    1: 'strength',
    2: 'cardioMobility',
    3: 'strength',
    4: 'mobilityCore',
    5: 'strength',
    6: 'cardio',
    0: 'rest'
  },

  restSeconds: 90, // Standard-Satzpause (60–90 s)

  // Ergometer-Minuten je Woche (ab Woche 4 gilt der letzte Wert)
  ergoMinutes(week) {
    if (week <= 2) return 20;
    if (week === 3) return 25;
    return 30;
  },
  intervalsFromWeek: 4,

  // Satzzahl bei Krafttagen
  strengthSets(week) {
    return week <= 1 ? 2 : 3;
  },

  warmup: [
    '4–5 min Ergometer, locker',
    '10× Katze-Kuh',
    '15× Band Pull-Aparts',
    'je 10× Armkreisen vor und zurück',
    '10× Kniebeugen ohne Gewicht'
  ],

  sessions: {
    A: {
      title: 'Kraft A',
      exercises: ['goblet-squat', 'pullup', 'pushup', 'one-arm-row', 'biceps-curl', 'dead-bug']
    },
    B: {
      title: 'Kraft B',
      exercises: ['rdl', 'split-squat', 'floor-press', 'floor-fly', 'face-pull', 'skull-crusher', 'hanging-knee-raise', 'side-plank']
    },
    cardioMobility: {
      title: 'Ergometer + Mobility',
      exercises: ['ergo', 'hip-flexor-stretch', 'thoracic-rotation', 'wall-slide', 'dead-hang']
    },
    mobilityCore: {
      title: 'Mobility + Core',
      exercises: ['hip-flexor-stretch', 'thoracic-rotation', 'wall-slide', 'dead-hang', 'plank', 'bird-dog']
    },
    cardio: {
      title: 'Ergometer',
      exercises: ['ergo']
    },
    rest: {
      title: 'Pause',
      exercises: []
    }
  },

  exercises: {
    // ---------- Kraft A ----------
    'goblet-squat': {
      name: 'Goblet Squat', kind: 'weight', sets: 3, min: 10, max: 15, dumbbells: 1,
      howto: [
        'Eine Hantel senkrecht vor der Brust halten, Ellbogen zeigen nach unten.',
        'Füße etwas breiter als hüftbreit, Fußspitzen leicht nach außen.',
        'Hüfte nach hinten-unten setzen, Rücken gerade, Brust bleibt oben.',
        'So tief, wie der Rücken gerade bleibt; Knie zeigen in Richtung Zehen.',
        'Über die ganze Fußsohle hochdrücken. Rücken: nicht rund werden lassen.'
      ]
    },
    'pullup': {
      name: 'Klimmzüge', kind: 'reps', sets: 3, min: 1, max: null, progressAt: 8,
      variants: ['Nur langsam ablassen (3–5 s)', 'Mit Band', 'Ohne Hilfe'],
      howto: [
        'Obergriff etwas breiter als schulterbreit.',
        'Erst Schultern nach unten ziehen, dann mit den Armen hochziehen, bis das Kinn über der Stange ist.',
        'Kontrolliert ablassen, nicht fallen lassen.',
        'Schaffst du noch keinen: auf etwas hochsteigen und nur langsam ablassen (3–5 s), oder Band in die Stange hängen und Fuß/Knie reinstellen.',
        'Schultern: nicht ruckartig, unten nicht komplett „hängen lassen“.'
      ]
    },
    'pushup': {
      name: 'Liegestütze', kind: 'reps', sets: 3, min: 10, max: 20,
      variants: ['Hände erhöht', 'Normal', 'Füße erhöht'], defaultVariant: 1,
      howto: [
        'Hände etwas breiter als schulterbreit, Körper von Kopf bis Ferse eine Linie.',
        'Bauch und Po anspannen, Hüfte nicht durchhängen lassen.',
        'Brust bis kurz über den Boden, Ellbogen ca. 45° vom Körper.',
        'Zu schwer? Hände erhöht (Bett, Bank). Zu leicht? Füße erhöht.',
        'Gut für die Brust – volle Bewegung ist wichtiger als viele Wiederholungen.'
      ]
    },
    'one-arm-row': {
      name: 'Einarmiges Kurzhantelrudern', kind: 'weight', sets: 3, min: 10, max: 12, perSide: true, dumbbells: 1,
      howto: [
        'Eine Hand und ein Knie auf erhöhter Fläche (Bett, Stuhl), Rücken gerade und waagerecht.',
        'Hantel hängt unter der Schulter.',
        'Ellbogen nah am Körper Richtung Hüfte ziehen, Schulterblatt nach hinten.',
        'Langsam ablassen. Oberkörper nicht mitdrehen.',
        'Erst alle Wiederholungen eine Seite, dann die andere.'
      ]
    },
    'biceps-curl': {
      name: 'Bizepscurls', kind: 'weight', sets: 3, min: 10, max: 15, dumbbells: 2,
      howto: [
        'Aufrecht stehen, Hanteln seitlich, Handflächen nach vorne.',
        'Ellbogen bleiben seitlich am Körper.',
        'Hanteln hochbeugen, oben kurz anspannen, langsam ablassen.',
        'Nicht mit dem Oberkörper schwingen.'
      ]
    },
    'dead-bug': {
      name: 'Dead Bug', kind: 'reps', sets: 3, min: 8, max: 10, perSide: true,
      progressHint: 'Langsamer ausführen (3 s pro Bewegung) oder Arme und Beine weiter strecken.',
      howto: [
        'Rückenlage, Arme senkrecht nach oben, Knie 90° über der Hüfte.',
        'Unteren Rücken in den Boden drücken – das ist der wichtigste Punkt.',
        'Gegenüberliegenden Arm und Bein langsam strecken, zurück, Seite wechseln.',
        'Nur so weit strecken, wie der Rücken am Boden bleibt. Schont den unteren Rücken.'
      ]
    },

    // ---------- Kraft B ----------
    'rdl': {
      name: 'Rumänisches Kreuzheben', kind: 'weight', sets: 3, min: 10, max: 12, dumbbells: 2,
      howto: [
        'Stehen, Hanteln vor den Oberschenkeln, Knie leicht gebeugt.',
        'Hüfte nach hinten schieben, Oberkörper kippt nach vorne, Rücken bleibt gerade.',
        'Hanteln nah am Bein entlang bis etwa Mitte Schienbein (oder bis Zug in den Oberschenkelrückseiten).',
        'Mit Po-Spannung zurück in den Stand.',
        'Unterer Rücken: niemals rund werden lassen. Lieber weniger tief und leichter.'
      ]
    },
    'split-squat': {
      name: 'Bulgarian Split Squats', kind: 'weight', sets: 3, min: 8, max: 12, perSide: true, dumbbells: 2,
      howto: [
        'Hinterer Fuß mit dem Spann auf Bett/Stuhl, vorderer Fuß ca. ein großer Schritt davor.',
        'Senkrecht nach unten gehen, bis das hintere Knie fast den Boden berührt.',
        'Vorderes Knie bleibt über dem Fuß, Oberkörper leicht nach vorne geneigt.',
        'Erst ohne Gewicht üben, das Gleichgewicht braucht ein paar Einheiten.',
        'Füße: festen Stand suchen, ggf. Schuhe tragen.'
      ]
    },
    'floor-press': {
      name: 'Kurzhantel-Bodendrücken', kind: 'weight', sets: 3, min: 10, max: 15, dumbbells: 2,
      howto: [
        'Rückenlage auf der Matte, Knie angewinkelt, Hanteln über der Brust.',
        'Schulterblätter zusammen und nach unten ziehen.',
        'Ablassen, bis die Oberarme leicht den Boden berühren (Ellbogen ca. 45°).',
        'Kraftvoll hochdrücken. Der Boden begrenzt die Bewegung – schont die Schultern.'
      ]
    },
    'floor-fly': {
      name: 'Kurzhantel-Flys am Boden', kind: 'weight', sets: 3, min: 12, max: 15, dumbbells: 2,
      howto: [
        'Rückenlage, Hanteln über der Brust, Handflächen zueinander.',
        'Arme leicht gebeugt lassen und in einem Bogen seitlich öffnen.',
        'Bis die Oberarme leicht den Boden berühren, dann im Bogen zurück.',
        'Leichtes Gewicht, langsam – Dehnung in der Brust spüren, nicht in der Schulter.'
      ]
    },
    'face-pull': {
      name: 'Face Pulls mit Band', kind: 'reps', sets: 3, min: 15, max: 20,
      progressHint: 'Stärkeres Band nehmen oder weiter weg stellen.',
      howto: [
        'Band auf Kopfhöhe befestigen (z. B. Türklinke/Stange), Enden greifen.',
        'Richtung Gesicht ziehen, Ellbogen hoch und weit nach außen.',
        'Am Ende Hände neben die Ohren, Schulterblätter zusammen.',
        'Super für Haltung und Schultern. Leicht und sauber, nicht ruckeln.'
      ]
    },
    'skull-crusher': {
      name: 'Trizepsdrücken liegend', kind: 'weight', sets: 3, min: 10, max: 15, dumbbells: 2,
      howto: [
        'Rückenlage, Hanteln mit gestreckten Armen über der Brust, Handflächen zueinander.',
        'Oberarme bleiben fest, nur die Ellbogen beugen – Hanteln neben den Kopf senken.',
        'Wieder strecken. Langsam und kontrolliert.',
        'Ellbogen zwicken? Gewicht runter oder Arme etwas schräg Richtung Kopf halten.'
      ]
    },
    'hanging-knee-raise': {
      name: 'Knieheben hängend', kind: 'reps', sets: 3, min: 8, max: 12,
      progressHint: 'Beine gestreckter heben oder oben 1 s halten.',
      howto: [
        'An der Klimmzugstange hängen, Schultern leicht aktiv (nicht komplett locker).',
        'Knie Richtung Brust ziehen, Becken dabei leicht einrollen.',
        'Langsam ablassen, nicht schwingen.',
        'Griff hält nicht? Pausen machen oder liegend Knie zur Brust ziehen.'
      ]
    },
    'side-plank': {
      name: 'Seitstütz', kind: 'time', sets: 2, fixedSets: true, min: 30, max: 30, perSide: true,
      howto: [
        'Seitlich auf Unterarm, Ellbogen unter der Schulter.',
        'Hüfte hoch, Körper eine gerade Linie.',
        'Zu schwer? Unteres Knie auf den Boden.'
      ]
    },

    // ---------- Mobility & Core ----------
    'hip-flexor-stretch': {
      name: 'Hüftbeuger-Dehnung', kind: 'time', sets: 2, fixedSets: true, min: 30, max: 30, perSide: true,
      howto: [
        'Halber Kniestand, hinteres Knie auf der Matte.',
        'Po anspannen und Becken leicht nach vorne schieben – Dehnung vorne an der Hüfte.',
        'Nicht ins Hohlkreuz fallen. Hilft dem unteren Rücken.'
      ]
    },
    'thoracic-rotation': {
      name: 'Brustwirbelsäulen-Rotation', kind: 'reps', sets: 1, fixedSets: true, min: 8, max: 8, perSide: true,
      howto: [
        'Seitlage, Knie 90° angewinkelt, Arme gestreckt vor dir übereinander.',
        'Oberen Arm im Bogen zur anderen Seite öffnen, Blick folgt der Hand.',
        'Knie bleiben am Boden. Gut für Haltung und Brust.'
      ]
    },
    'wall-slide': {
      name: 'Wall Slides', kind: 'reps', sets: 2, fixedSets: true, min: 10, max: 10,
      howto: [
        'Rücken an die Wand, Unterarme und Handrücken an der Wand (Arme wie ein „W“).',
        'Arme langsam nach oben schieben, ohne dass etwas von der Wand abhebt.',
        'Unterer Rücken bleibt an der Wand. Für Schultern und Haltung.'
      ]
    },
    'dead-hang': {
      name: 'Totes Hängen', kind: 'time', sets: 2, fixedSets: true, min: 20, max: 30,
      howto: [
        'An der Klimmzugstange hängen, Füße ggf. leicht am Boden lassen.',
        'Ruhig atmen, Schultern sanft dehnen lassen.',
        'Bei Schulterschmerz: Füße mehr belasten oder abbrechen.'
      ]
    },
    'plank': {
      name: 'Plank', kind: 'time', sets: 3, fixedSets: true, min: 30, max: 45,
      progressHint: 'Länger halten (bis 60 s) oder Ellbogen etwas weiter nach vorne.',
      howto: [
        'Unterarmstütz, Ellbogen unter den Schultern.',
        'Bauch und Po anspannen, Körper gerade – nicht durchhängen.',
        'Lieber kürzer und sauber als lang mit Hohlkreuz.'
      ]
    },
    'bird-dog': {
      name: 'Bird Dog', kind: 'reps', sets: 3, fixedSets: true, min: 8, max: 8, perSide: true,
      howto: [
        'Vierfüßlerstand, Hände unter Schultern, Knie unter Hüfte.',
        'Gegenüberliegenden Arm und Bein strecken, kurz halten.',
        'Becken bleibt ruhig und waagerecht. Gut für den unteren Rücken.'
      ]
    },

    // ---------- Ausdauer ----------
    'ergo': {
      name: 'Ergometer', kind: 'cardio', sets: 1, fixedSets: true,
      howto: [
        'Locker fahren: Du kannst dich noch unterhalten.',
        'Intervalle (ab Woche 4, samstags): 5 min locker, 8 × (30 s schnell / 90 s locker), 5 min locker.',
        'Sattel so hoch, dass das Knie unten leicht gebeugt ist.'
      ]
    }
  }
};
