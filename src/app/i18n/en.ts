// English texts. The key set of this file is the reference: de.ts must have exactly these keys.
// Knitting terms follow docs/domain/knitting-model.md. `{name}` is replaced by a value.

import type { DiagramKey } from '../../diagram';

export const en = {
  'app.title': 'Knitting in 3D',
  'app.subtitle': 'How the loops sit on the needle',
  'app.skip': 'Skip to the stepper',

  'header.compare': 'Compare styles',
  'header.copyLink': 'Copy link',
  'header.linkCopied': 'Link copied. Paste it into a message to share this view.',
  'header.linkFailed': 'Could not copy. Copy the address from the address bar instead.',
  'header.language': 'Language',
  'header.settings': 'Settings',

  'locale.de': 'Deutsch',
  'locale.en': 'English',

  // ── views ──
  'views.label': 'Views',
  'panel.label': 'View {n}: {style}',
  'panel.single': 'View: {style}',
  'panel.canvas': '3D view of the knitting, {style}. Drag to turn, pinch or scroll to zoom.',
  'panel.noWebgl': 'The 3D view needs WebGL, which this browser does not provide.',
  'panel.diagram': 'Next loop, seen from the needle tip',
  'panel.diagramNone': 'No loop on the left needle.',

  'status.castOn': 'Cast-on: {count} loops on the left needle, leading leg {side}',
  'status.made.flat': 'Row {row}, stitch {n}: {kind}, wrap {wrap} → new loop: leading leg {side}',
  'status.made.round':
    'Round {row}, stitch {n}: {kind}, wrap {wrap} → new loop: leading leg {side}',
  'status.old.open':
    'The needle went through the {entry} leg of the old loop, its leading leg: the old loop stays open.',
  'status.old.twisted':
    'The needle went through the {entry} leg of the old loop, its trailing leg: the old loop is twisted.',
  'status.next.open':
    'Next loop (outlined): leading leg {side}. It will be {kind} through the {entry} leg and stay open.',
  'status.next.twisted':
    'Next loop (outlined): leading leg {side}. It will be {kind} through the {entry} leg and twist.',
  'status.end': 'That is as far as this demonstration goes.',

  'word.made.knit': 'knit',
  'word.made.purl': 'purl',
  'word.next.knit': 'knitted',
  'word.next.purl': 'purled',
  'word.wrap.ccw': 'counter-clockwise',
  'word.wrap.cw': 'clockwise',
  'word.side.front': 'in front',
  'word.side.back': 'behind',
  'word.entry.front': 'front',
  'word.entry.back': 'back',

  'summary.twisted': 'Twisted: {twisted} of {worked} worked loops',
  'summary.live': 'On the needles: {western} with the leading leg in front, {eastern} behind',

  'warning.clamped':
    'Yarn, needle and tension do not fit together here (usually: yarn too thick for this needle). The loops are drawn at the nearest size that works.',
  'warning.overlap':
    'In places the yarn is drawn overlapping. The model cannot yet show twisted stitches and very open fabric cleanly.',

  'legend.title': 'Colours',
  'legend.leadingLeg': 'leading leg',
  'legend.western': 'on the needle, leading leg in front (Western mount)',
  'legend.eastern': 'on the needle, leading leg behind (Eastern mount)',
  'legend.twisted': 'twisted loop',
  'legend.rows': 'rows alternate',
  'legend.focus': 'next loop',
  'legend.workingYarn': 'working yarn',

  // ── stepper ──
  'stepper.title': 'Step through the knitting',
  'stepper.first': 'Back to the cast-on',
  'stepper.back': 'One stitch back',
  'stepper.play': 'Play',
  'stepper.pause': 'Pause',
  'stepper.forward': 'One stitch forward',
  'stepper.last': 'To the end',
  'stepper.scrubber': 'Position in the knitting',
  'stepper.position.flat': 'Row {row}, stitch {n} of {stitches}',
  'stepper.position.round': 'Round {row}, stitch {n} of {stitches}',
  'stepper.position.castOn': 'Cast-on, nothing knitted yet',
  'stepper.speed': 'Stitches per second',
  'stepper.keys': 'Keys: ← → one stitch, space plays.',

  // ── controls ──
  'controls.title': 'Settings',
  'controls.close': 'Close settings',

  'style.group': 'Knitting style',
  'style.groupN': 'Knitting style, view {n}',
  'style.preset': 'Style',
  'style.western': 'Western',
  'style.eastern': 'Eastern (uncrossed)',
  'style.combination': 'Combination',
  'style.westernCrossed': 'Western crossed',
  'style.easternCrossed': 'Eastern crossed',
  'style.custom': 'Custom…',
  'style.summary':
    'Knit: {knitEntry} leg, wrap {knitWrap}. Purl: {purlEntry} leg, wrap {purlWrap}.',
  'style.knitEntry': 'Knit: where the needle goes in',
  'style.knitWrap': 'Knit: how the yarn goes round',
  'style.purlEntry': 'Purl: where the needle goes in',
  'style.purlWrap': 'Purl: how the yarn goes round',
  'style.entry.term': 'entry',
  'style.wrap.term': 'wrap direction, seen from the tip of the right needle',
  'style.entry.front': 'Front leg',
  'style.entry.back': 'Back leg',
  'style.entry.leading': 'Leading leg',
  'style.entry.short.front': 'front',
  'style.entry.short.back': 'back',
  'style.entry.short.leading': 'leading',
  'style.wrap.ccw': 'Counter-clockwise',
  'style.wrap.cw': 'Clockwise',
  'style.castOn': 'Cast-on loops',
  'style.castOn.term': 'mount of the cast-on',
  'style.castOn.western': 'Leading leg in front',
  'style.castOn.eastern': 'Leading leg behind',

  'fabric.group': 'Fabric',
  'fabric.pattern': 'Stitch pattern',
  'fabric.stockinette': 'Stocking stitch',
  'fabric.garter': 'Garter stitch',
  'fabric.rib1x1': 'Ribbing 1×1',
  'fabric.rib2x2': 'Ribbing 2×2',
  'fabric.seed': 'Seed stitch',
  'fabric.mode': 'Worked',
  'fabric.flat': 'Flat, in rows',
  'fabric.round': 'In the round',
  'fabric.stitches': 'Stitches',

  'yarn.group': 'Yarn and needle',
  'yarn.weight': 'Yarn weight',
  'yarn.fingering': 'Fingering (sock yarn)',
  'yarn.dk': 'DK',
  'yarn.worsted': 'Worsted',
  'yarn.bulky': 'Bulky',
  'yarn.other': 'Other (use the slider)',
  'yarn.diameter': 'Yarn thickness',
  'yarn.diameter.hint':
    'Thickness of the yarn as it lies squeezed in the fabric; much thinner than the strand looks in your hand.',
  'yarn.needle': 'Needle size',
  'yarn.needle.us': 'US {size}',
  'yarn.needle.usual': 'Use the usual needle ({size})',
  'yarn.tension': 'Tension',
  'yarn.tension.loose': 'loose',
  'yarn.tension.tight': 'tight',
  'unit.mm': '{value} mm',
  'unit.percent': '{value} %',

  'view.group': 'View',
  'view.highlight': 'Colour shows',
  'view.highlight.leadingLeg': 'Leading leg',
  'view.highlight.mount': 'Mount of the loops on the needles',
  'view.highlight.twist': 'Twisted loops',
  'view.highlight.row': 'Rows',
  'view.highlight.none': 'Nothing',
  'view.camera': 'Camera',
  'view.camera.threeQuarter': 'Angled',
  'view.camera.front': 'Front',
  'view.camera.top': 'Top',
  'view.camera.needleAxis': 'Along the needle',
  'view.seeThrough': 'See-through needles',
  'view.linkCameras': 'Move both cameras together',
  'view.theme': 'Theme',
  'view.theme.auto': 'As the system',
  'view.theme.light': 'Light',
  'view.theme.dark': 'Dark',

  // ── cross-section diagram (keys from src/diagram) ──
  'diagram.title.western': 'Cross-section: Western mount',
  'diagram.title.eastern': 'Cross-section: Eastern mount',
  'diagram.desc.western': 'Western mount: the leading leg is in front of the needle.',
  'diagram.desc.eastern': 'Eastern mount: the leading leg is behind the needle.',
  'diagram.desc.needle.left': 'Left needle, seen from its tip; the fabric hangs to the right.',
  'diagram.desc.needle.right': 'Right needle, seen from its tip; the fabric hangs to the left.',
  'diagram.desc.workingYarn.front': 'The working yarn is in front of the work.',
  'diagram.desc.workingYarn.back': 'The working yarn is behind the work.',
  'diagram.desc.wrap.ccw': 'The loop was wrapped counter-clockwise.',
  'diagram.desc.wrap.cw': 'The loop was wrapped clockwise.',
  'diagram.label.leadingLeg': 'leading leg',
  'diagram.label.trailingLeg': 'trailing leg',
  'diagram.label.workingYarn': 'working yarn',
  'diagram.label.wrap.ccw': 'wrap ↺ (ccw)',
  'diagram.label.wrap.cw': 'wrap ↻ (cw)',
  'diagram.label.fabric': 'fabric',
  'diagram.label.back': 'back',
  'diagram.legend.you': 'front · you ↓',
} as const satisfies Readonly<Record<DiagramKey, string>> & Readonly<Record<string, string>>;

export type TextKey = keyof typeof en;
export type Dictionary = Readonly<Record<TextKey, string>>;
