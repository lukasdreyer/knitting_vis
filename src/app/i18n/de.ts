// Deutsche Texte. Gleiche Schlüssel wie en.ts (vom Typ `Dictionary` und einem Test erzwungen).

// The knitting vocabulary of this file (Maschenbein, Maschenlage, verschränkt, Wickelrichtung,
// Einstich, the names of the styles, patterns and yarn weights, …) was reviewed and accepted
// as it stands by the user, who is the knitting expert, on 2026-12-02.
// Not yet reviewed: the lesson texts (keys `lesson.*` and `lessons.*`), added after that review.

import type { Dictionary } from './en';

export const de: Dictionary = {
  'app.title': 'Stricken in 3D',
  'app.subtitle': 'Wie die Maschen auf der Nadel liegen',
  'app.skip': 'Zur Schrittsteuerung springen',

  'header.compare': 'Strickweisen vergleichen',
  'header.copyLink': 'Link kopieren',
  'header.linkCopied': 'Link kopiert. Füge ihn in eine Nachricht ein, um diese Ansicht zu teilen.',
  'header.linkFailed':
    'Kopieren nicht möglich. Kopiere stattdessen die Adresse aus der Adresszeile.',
  'header.language': 'Sprache',
  'header.settings': 'Einstellungen',

  'locale.de': 'Deutsch',
  'locale.en': 'English',

  'views.label': 'Ansichten',
  'panel.label': 'Ansicht {n}: {style}',
  'panel.single': 'Ansicht: {style}',
  'panel.canvas':
    '3D-Ansicht des Gestricks, {style}. Ziehen dreht, Zwei-Finger-Geste oder Mausrad zoomt.',
  'panel.noWebgl': 'Die 3D-Ansicht braucht WebGL, das dieser Browser nicht bereitstellt.',
  'panel.diagram': 'Nächste Masche, von der Nadelspitze gesehen',
  'panel.diagramNone': 'Keine Masche auf der linken Nadel.',

  'status.castOn': 'Anschlag: {count} Maschen auf der linken Nadel, führendes Maschenbein {side}',
  'status.made.flat':
    'Reihe {row}, Masche {n}: {kind}, Faden {wrap} gewickelt → neue Masche: führendes Maschenbein {side}',
  'status.made.round':
    'Runde {row}, Masche {n}: {kind}, Faden {wrap} gewickelt → neue Masche: führendes Maschenbein {side}',
  'status.old.open':
    'Eingestochen wurde ins {entry} Maschenbein der alten Masche, ihr führendes: Die alte Masche bleibt offen.',
  'status.old.twisted':
    'Eingestochen wurde ins {entry} Maschenbein der alten Masche, ihr folgendes: Die alte Masche ist verschränkt.',
  'status.next.open':
    'Nächste Masche (umrandet): führendes Maschenbein {side}. Sie wird {kind} durchs {entry} Maschenbein gestrickt und bleibt offen.',
  'status.next.twisted':
    'Nächste Masche (umrandet): führendes Maschenbein {side}. Sie wird {kind} durchs {entry} Maschenbein gestrickt und dabei verschränkt.',
  'status.end': 'Weiter reicht diese Vorführung nicht.',

  'word.made.knit': 'rechts gestrickt',
  'word.made.purl': 'links gestrickt',
  'word.next.knit': 'rechts',
  'word.next.purl': 'links',
  'word.wrap.ccw': 'gegen den Uhrzeigersinn',
  'word.wrap.cw': 'im Uhrzeigersinn',
  'word.side.front': 'vor der Nadel',
  'word.side.back': 'hinter der Nadel',
  'word.entry.front': 'vordere',
  'word.entry.back': 'hintere',

  'summary.twisted': 'Verschränkt: {twisted} von {worked} abgestrickten Maschen',
  'summary.live': 'Auf den Nadeln: {western} mit führendem Maschenbein vorn, {eastern} hinten',

  'warning.clamped':
    'Garn, Nadel und Fadenspannung passen hier nicht zusammen (meist: Garn zu dick für diese Nadel). Die Maschen sind in der nächsten möglichen Größe gezeichnet.',
  'warning.overlap':
    'Stellenweise ist das Garn überlappend gezeichnet. Verschränkte Maschen und sehr lockeres Gestrick kann das Modell noch nicht sauber darstellen.',

  'legend.title': 'Farben',
  'legend.leadingLeg': 'führendes Maschenbein',
  'legend.western': 'auf der Nadel, führendes Maschenbein vorn (westliche Maschenlage)',
  'legend.eastern': 'auf der Nadel, führendes Maschenbein hinten (östliche Maschenlage)',
  'legend.twisted': 'verschränkte Masche',
  'legend.rows': 'Reihen im Wechsel',
  'legend.focus': 'nächste Masche',
  'legend.workingYarn': 'Arbeitsfaden',
  'legend.roundJump':
    'dünner blasser Faden: verbindet die Runden in dieser flachen Darstellung; echte Runden sind geschlossen',

  'stepper.title': 'Schritt für Schritt stricken',
  'stepper.first': 'Zurück zum Anschlag',
  'stepper.back': 'Eine Masche zurück',
  'stepper.play': 'Abspielen',
  'stepper.pause': 'Anhalten',
  'stepper.forward': 'Eine Masche weiter',
  'stepper.last': 'Zum Ende',
  'stepper.scrubber': 'Position im Gestrick',
  'stepper.position.flat': 'Reihe {row}, Masche {n} von {stitches}',
  'stepper.position.round': 'Runde {row}, Masche {n} von {stitches}',
  'stepper.position.castOn': 'Anschlag, noch nichts gestrickt',
  'stepper.speed': 'Maschen pro Sekunde',
  'stepper.keys': 'Tasten: ← → eine Masche, Leertaste spielt ab.',

  'controls.title': 'Einstellungen',
  'controls.close': 'Einstellungen schließen',

  'style.group': 'Strickweise',
  'style.groupN': 'Strickweise, Ansicht {n}',
  'style.preset': 'Strickweise',
  'style.western': 'Westlich',
  'style.eastern': 'Östlich (unverkreuzt)',
  'style.combination': 'Kombiniert',
  'style.westernCrossed': 'Westlich verkreuzt',
  'style.easternCrossed': 'Östlich verkreuzt',
  'style.custom': 'Eigene …',
  'style.summary':
    'Rechts: {knitEntry} Maschenbein, Faden {knitWrap}. Links: {purlEntry} Maschenbein, Faden {purlWrap}.',
  'style.knitEntry': 'Rechte Masche: wo die Nadel einsticht',
  'style.knitWrap': 'Rechte Masche: wie der Faden um die Nadel läuft',
  'style.purlEntry': 'Linke Masche: wo die Nadel einsticht',
  'style.purlWrap': 'Linke Masche: wie der Faden um die Nadel läuft',
  'style.entry.term': 'Einstich',
  'style.wrap.term': 'Wickelrichtung, von der Spitze der rechten Nadel aus gesehen',
  'style.entry.front': 'Vorderes Maschenbein',
  'style.entry.back': 'Hinteres Maschenbein',
  'style.entry.leading': 'Führendes Maschenbein',
  'style.entry.short.front': 'vorderes',
  'style.entry.short.back': 'hinteres',
  'style.entry.short.leading': 'führendes',
  'style.wrap.ccw': 'Gegen den Uhrzeigersinn',
  'style.wrap.cw': 'Im Uhrzeigersinn',
  'style.castOn': 'Anschlagmaschen',
  'style.castOn.term': 'Maschenlage des Anschlags',
  'style.castOn.western': 'Führendes Maschenbein vorn',
  'style.castOn.eastern': 'Führendes Maschenbein hinten',

  'fabric.group': 'Gestrick',
  'fabric.pattern': 'Muster',
  'fabric.stockinette': 'Glatt rechts',
  'fabric.garter': 'Kraus rechts',
  'fabric.rib1x1': 'Rippen 1×1',
  'fabric.rib2x2': 'Rippen 2×2',
  'fabric.seed': 'Perlmuster',
  'fabric.mode': 'Gestrickt',
  'fabric.flat': 'In Reihen (hin und zurück)',
  'fabric.round': 'In Runden',
  'fabric.stitches': 'Maschen',

  'yarn.group': 'Garn und Nadel',
  'yarn.weight': 'Garnart',
  'yarn.fingering': 'Sockengarn (Fingering)',
  'yarn.dk': 'DK',
  'yarn.worsted': 'Worsted',
  'yarn.bulky': 'Bulky (dick)',
  'yarn.other': 'Andere (Regler benutzen)',
  'yarn.diameter': 'Garnstärke',
  'yarn.diameter.hint':
    'Dicke des Fadens, wie er zusammengedrückt im Gestrick liegt; viel dünner, als der Faden in der Hand aussieht.',
  'yarn.needle': 'Nadelstärke',
  'yarn.needle.us': 'US {size}',
  'yarn.needle.usual': 'Übliche Nadel nehmen ({size})',
  'yarn.tension': 'Fadenspannung',
  'yarn.tension.loose': 'locker',
  'yarn.tension.tight': 'fest',
  'unit.mm': '{value} mm',
  'unit.percent': '{value} %',

  'view.group': 'Ansicht',
  'view.highlight': 'Farbe zeigt',
  'view.highlight.leadingLeg': 'Führendes Maschenbein',
  'view.highlight.mount': 'Maschenlage auf den Nadeln',
  'view.highlight.twist': 'Verschränkte Maschen',
  'view.highlight.row': 'Reihen',
  'view.highlight.none': 'Nichts',
  'view.camera': 'Kamera',
  'view.camera.threeQuarter': 'Schräg',
  'view.camera.front': 'Von vorn',
  'view.camera.top': 'Von oben',
  'view.camera.needleAxis': 'Entlang der Nadel',
  'view.seeThrough': 'Durchsichtige Nadeln',
  'view.linkCameras': 'Beide Kameras gemeinsam bewegen',
  'view.theme': 'Farbschema',
  'view.theme.auto': 'Wie das System',
  'view.theme.light': 'Hell',
  'view.theme.dark': 'Dunkel',

  // Lessons. Not yet reviewed by the user (see docs/plans/08-lessons.md, "As built").
  'lessons.title': 'Lektionen',
  'lessons.label': 'Lektion',
  'lessons.none': 'Lektion wählen …',
  'lessons.option': '{n}. {title}',
  'lessons.heading': 'Lektion {n} von {count}: {title}',
  'lessons.step': 'Schritt {n} von {count}',
  'lessons.back': 'Schritt zurück',
  'lessons.next': 'Nächster Schritt',
  'lessons.nextLesson': 'Nächste Lektion',
  'lessons.reset': 'Diesen Schritt wieder zeigen',
  'lessons.leave': 'Lektion verlassen',
  'lessons.focus.view': 'Sieh auf die 3D-Ansicht.',
  'lessons.focus.diagram': 'Sieh auf den Querschnitt.',
  'lessons.focus.controls': 'Sieh in die Einstellungen.',

  'lesson.mount.title': 'Was ist die Maschenlage?',
  'lesson.mount.s1':
    'Jede Masche auf der Nadel hat zwei Maschenbeine, die nach unten ins Gestrick laufen. Das Maschenbein, das näher an der Spitze der linken Nadel liegt (von dir aus das rechte), ist das führende Maschenbein; es ist das farbige. Hier liegt jedes führende Maschenbein vor der Nadel. Das ist die westliche Maschenlage.',
  'lesson.mount.s2':
    'Dieselben Maschen, von der Nadelspitze aus entlang der Nadel gesehen. Der Querschnitt zeigt die Masche, die als nächste abgestrickt wird: Ihr führendes Maschenbein kommt vor der Nadel herunter, ihr folgendes Maschenbein dahinter.',
  'lesson.mount.s3':
    'Ansicht 2 zeigt denselben Anschlag mit andersherum liegenden Maschen: Das führende Maschenbein liegt hinter der Nadel. Das ist die östliche Maschenlage. Wichtig wird die Maschenlage, sobald die Masche abgestrickt wird; das zeigen die nächsten Lektionen.',

  'lesson.wrap.title': 'Das Wickeln entscheidet über die nächste Reihe',
  'lesson.wrap.s1':
    'In beiden Ansichten ist dieselbe erste Reihe gestrickt. Beide Male wurde der Faden gegen den Uhrzeigersinn um die Nadel gewickelt (von der Spitze der rechten Nadel aus gesehen), und alle Maschen haben das führende Maschenbein vor der Nadel. Als Nächstes kommt eine Reihe linker Maschen, und die wird in den beiden Ansichten verschieden gestrickt.',
  'lesson.wrap.s2':
    'Je eine linke Masche. Beide Male wurde ins vordere Maschenbein der alten Masche eingestochen; nur die Wickelrichtung ist verschieden. Ansicht 1: gegen den Uhrzeigersinn, und die neue Masche hat ihr führendes Maschenbein vor der Nadel. Ansicht 2: im Uhrzeigersinn, und die neue Masche hat ihr führendes Maschenbein hinter der Nadel.',
  'lesson.wrap.s3':
    'Die Reihe linker Maschen ist fertig. In keiner Ansicht ist eine Masche verschränkt, und das Gestrick ist dasselbe. Aber die Maschen, die jetzt auf der Nadel warten, liegen verschieden: führendes Maschenbein vor der Nadel in Ansicht 1, hinter der Nadel in Ansicht 2. Wie in dieser Reihe gewickelt wurde, entscheidet, wie die nächste Reihe ihre Maschen vorfindet.',

  'lesson.twist.title': 'Warum sind meine Maschen verschränkt?',
  'lesson.twist.s1':
    'Hier werden linke Maschen im Uhrzeigersinn gewickelt. Nach der Reihe linker Maschen hat deshalb jede Masche ihr führendes Maschenbein hinter der Nadel. Die nächste Reihe wird rechts gestrickt wie gewohnt: durchs vordere Maschenbein. Bei diesen Maschen ist das vordere aber das folgende Maschenbein.',
  'lesson.twist.s2':
    'Eine rechte Masche durchs vordere Maschenbein, und die Masche, durch die sie gestrickt wurde, ist verschränkt: Ihre Maschenbeine kreuzen sich am Fuß. Geh Masche für Masche weiter (→) und sieh zu, wie die Maschen der Reihe linker Maschen eine nach der anderen verschränkt werden.',
  'lesson.twist.s3':
    'Fünf Reihen sind gestrickt. Jede Masche, die in einer Reihe linker Maschen entstanden ist, ist verschränkt, und jede aus einer Reihe rechter Maschen ist offen: Das Gestrick hat in jeder zweiten Reihe verschränkte Maschen. Die Anschlagreihe blieb offen, weil ihre Maschen das führende Maschenbein vor der Nadel hatten.',
  'lesson.twist.s4':
    'Der Ausweg: die linke Masche so lassen, aber rechte Maschen durchs führende Maschenbein stricken, wo immer es liegt. Nach einer im Uhrzeigersinn gewickelten Reihe linker Maschen ist das das hintere Maschenbein. Die Maschenlage auf der Nadel ist wie zuvor, und nichts ist verschränkt. In den Einstellungen sticht die rechte Masche jetzt ins führende Maschenbein ein.',

  'lesson.fabric.title': 'Drei Wege zum selben Gestrick',
  'lesson.fabric.s1':
    'Westliches Stricken in Ansicht 1, östliches in Ansicht 2, ein paar Maschen weit in einer Reihe rechter Maschen. Auf den Nadeln ist das eine das Spiegelbild des anderen: führendes Maschenbein vor der Nadel in Ansicht 1, hinter der Nadel in Ansicht 2. Westlich wird ins vordere Maschenbein eingestochen und gegen den Uhrzeigersinn gewickelt, östlich ins hintere Maschenbein und im Uhrzeigersinn.',
  'lesson.fabric.s2':
    'Sieh dir nun das Gestrick unter den Nadeln an: Es ist in beiden Ansichten dasselbe, und keine Masche ist verschränkt.',
  'lesson.fabric.s3':
    'Kombiniertes Stricken in Ansicht 2 mischt beides: Rechte Maschen werden gegen den Uhrzeigersinn gewickelt, linke im Uhrzeigersinn. Bei glatt rechts wechselt die Maschenlage deshalb von Reihe zu Reihe, und eingestochen wird immer ins führende Maschenbein. Wieder ist nichts verschränkt, und das Gestrick ist dasselbe wie das westliche in Ansicht 1.',

  'lesson.round.title': 'In Runden',
  'lesson.round.s1':
    'In Runden zeigt die rechte Seite immer zu dir, und glatt rechts besteht nur aus rechten Maschen. Wer kombiniert strickt, macht dann nie eine linke Masche mit ihrem Wickeln im Uhrzeigersinn: Jede Masche hat das führende Maschenbein vor der Nadel, und nichts wird verschränkt.',
  'lesson.round.s2':
    'Rippen in Runden: Jede zweite Masche ist eine linke, Runde für Runde übereinander. Auf der Nadel wechselt die Maschenlage jetzt von Masche zu Masche: führendes Maschenbein vor der Nadel, wo die Masche rechts gestrickt wurde, hinter der Nadel, wo sie links gestrickt wurde. Wer kombiniert strickt, sticht immer ins führende Maschenbein ein, und nichts wird verschränkt.',
  'lesson.round.s3':
    'Hier wird gewickelt wie beim kombinierten Stricken, aber linke Maschen werden immer durchs vordere Maschenbein gestrickt. Jede linke Masche trifft nun auf eine Masche, die als linke Masche im Uhrzeigersinn gewickelt wurde und ihr führendes Maschenbein hinter der Nadel hat; eingestochen wird also ins folgende Maschenbein. Die linken Rippen werden verschränkt, die rechten bleiben offen. Nur die erste Runde bleibt verschont: Sie strickt den Anschlag ab.',
  'lesson.round.s4':
    'Dieselbe Strickweise, kraus rechts in Runden: Nichts wird verschränkt. Jede Runde linker Maschen strickt Maschen ab, die in einer Runde rechter Maschen entstanden sind, und die haben das führende Maschenbein vor der Nadel. Linke Maschen immer durchs vordere Maschenbein zu stricken verschränkt eine Masche nur dort, wo eine linke Masche in eine Masche gestrickt wird, die selbst links gestrickt wurde.',

  'lesson.yarn.title': 'Garn, Nadel, Fadenspannung',
  'lesson.yarn.s1':
    'Der Ausgangspunkt: DK-Garn auf einer 4-mm-Nadel bei mittlerer Fadenspannung. Der Faden ist so dick gezeichnet, wie er zusammengedrückt im Gestrick liegt, viel dünner, als er in der Hand aussieht. Bedenke: Dieses Modell zeichnet ein steifes Rohr. Die Maschen sind runder und offener als echte, eher Kettenhemd als Wolle.',
  'lesson.yarn.s2':
    'Dasselbe Garn auf einer 8-mm-Nadel. Jede Masche muss um die Nadel herumreichen, deshalb sind die Maschen breiter und die Reihen höher. Die Ansicht zoomt heraus, damit alles im Bild bleibt; deshalb sieht der Faden hier dünner aus.',
  'lesson.yarn.s3':
    'Eine 2,5-mm-Nadel ist für dieses Garn zu dünn: Schmaler, als das Garn es zulässt, können die Maschen nicht werden. Die App sagt das in einem Hinweis unter der Ansicht und zeichnet die Maschen in der nächsten möglichen Größe. So sieht „Garn zu dick für diese Nadel“ in diesem Modell aus.',
  'lesson.yarn.s4':
    'Zurück auf der 4-mm-Nadel, mit der lockersten Fadenspannung: Jede Masche ist ein Fünftel länger als bei der festesten Einstellung, deshalb sind die Maschen breiter und die Reihen höher.',
  'lesson.yarn.s5':
    'Die festeste Fadenspannung: Die Maschen sind so kurz, wie dieses Modell es zulässt. Der Unterschied zu locker ist im Bild bescheiden. Das steife Rohr des Modells lässt sich weder zusammendrücken noch scharf biegen; wie fest ein straff gestricktes Gestrick ist, kann das Bild deshalb nicht zeigen.',

  'diagram.title.western': 'Querschnitt: westliche Maschenlage',
  'diagram.title.eastern': 'Querschnitt: östliche Maschenlage',
  'diagram.desc.western': 'Westliche Maschenlage: Das führende Maschenbein liegt vor der Nadel.',
  'diagram.desc.eastern': 'Östliche Maschenlage: Das führende Maschenbein liegt hinter der Nadel.',
  'diagram.desc.needle.left':
    'Linke Nadel, von der Spitze aus gesehen; das Gestrick hängt nach rechts.',
  'diagram.desc.needle.right':
    'Rechte Nadel, von der Spitze aus gesehen; das Gestrick hängt nach links.',
  'diagram.desc.workingYarn.front': 'Der Arbeitsfaden liegt vor der Arbeit.',
  'diagram.desc.workingYarn.back': 'Der Arbeitsfaden liegt hinter der Arbeit.',
  'diagram.desc.wrap.ccw': 'Die Masche wurde gegen den Uhrzeigersinn gewickelt.',
  'diagram.desc.wrap.cw': 'Die Masche wurde im Uhrzeigersinn gewickelt.',
  'diagram.label.leadingLeg': 'führendes Bein',
  'diagram.label.trailingLeg': 'folgendes Bein',
  'diagram.label.workingYarn': 'Arbeitsfaden',
  'diagram.label.wrap.ccw': 'gewickelt ↺',
  'diagram.label.wrap.cw': 'gewickelt ↻',
  'diagram.label.fabric': 'Gestrick',
  'diagram.label.back': 'hinten',
  'diagram.legend.you': 'vorn · du ↓',
};
