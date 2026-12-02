// Deutsche Texte. Gleiche Schlüssel wie en.ts (vom Typ `Dictionary` und einem Test erzwungen).

// ════════════════════════════════════════════════════════════════════════════════════════
// BITTE PRÜFEN: Strickvokabular, bei dem ich unsicher war
// (to be reviewed by a German-speaking knitter; each line: term used here = English term)
//
//  1. „Maschenbein“ = leg of a loop. Alternativen: „Maschenglied“, „Maschenschenkel“.
//     Verwendet in „führendes Maschenbein“ (leading leg), „folgendes Maschenbein“
//     (trailing leg), „vorderes/hinteres Maschenbein“ (front/back leg, also front/back loop).
//  2. „führendes Bein“ / „folgendes Bein“ = leading / trailing leg, Kurzform im Querschnitt
//     (dort ist nur Platz für etwa 16 Zeichen).
//  3. „Maschenlage“ = mount; „westliche/östliche Maschenlage“ = Western/Eastern mount.
//     Alternativen: „Maschenorientierung“, „Maschensitz“.
//  4. „verschränkt“ = twisted (Masche mit gekreuzten Beinen); „offen“ = open (not twisted).
//     Alternative für offen: „unverschränkt“.
//  5. „Faden … gewickelt“, „Wickelrichtung“ = wrap, wrap direction. Alternativen: „Faden
//     umgelegt“, „Faden geholt“. („Umschlag“ bewusst vermieden: das ist der yarn-over.)
//  6. „gegen den Uhrzeigersinn“ / „im Uhrzeigersinn“, „von der Spitze der rechten Nadel aus
//     gesehen“ = wrap convention (offene Frage 2 im Fachdokument).
//  7. „einstechen“, „Einstich“ = entry (where the right needle goes in).
//  8. Strickweisen: „Westlich“, „Östlich (unverkreuzt)“, „Kombiniert“, „Westlich verkreuzt“,
//     „Östlich verkreuzt“ = Western, Eastern (uncrossed), Combination, Western crossed,
//     Eastern crossed. Unklar, ob „verkreuzt“ oder „verschränkt“ üblicher ist.
//  9. „rechts gestrickt“ / „links gestrickt“ = knit / purl (rechte / linke Masche).
// 10. Muster: „Glatt rechts“ (stocking stitch), „Kraus rechts“ (garter), „Rippen 1×1/2×2“
//     (ribbing), „Perlmuster“ (seed stitch).
// 11. „In Reihen (hin und zurück)“ / „In Runden“ = flat / in the round.
// 12. „Anschlag“, „Anschlagmaschen“ = cast-on, cast-on loops.
// 13. Garnstärken: „Sockengarn (Fingering)“, „DK“, „Worsted“, „Bulky (dick)“. Im Deutschen
//     sind eher Lauflänge oder Nadelstärke üblich; die englischen Namen stehen auf vielen
//     Banderolen.
// 14. „Garnstärke“ für den Regler des effektiven Durchmessers; „Nadelstärke“ = needle size;
//     „Fadenspannung“ (locker / fest) = tension.
// 15. „Arbeitsfaden“ = working yarn; „Gestrick“ = fabric; „abgestrickte Maschen“ = worked
//     loops; „alte Masche“ = the loop that was just worked.
// 16. „Maschen“ als Bezeichnung der Maschenzahl (stitches).
// ════════════════════════════════════════════════════════════════════════════════════════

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
