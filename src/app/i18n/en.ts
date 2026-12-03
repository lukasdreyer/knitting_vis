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
  'legend.roundJump':
    'thin pale yarn: joins the rounds in this flat drawing; a real round is closed',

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

  // ── lessons: the card ──
  'lessons.title': 'Lessons',
  'lessons.label': 'Lesson',
  'lessons.none': 'Choose a lesson…',
  'lessons.option': '{n}. {title}',
  'lessons.heading': 'Lesson {n} of {count}: {title}',
  'lessons.step': 'Step {n} of {count}',
  'lessons.back': 'Previous step',
  'lessons.next': 'Next step',
  'lessons.nextLesson': 'Next lesson',
  'lessons.reset': 'Show this step again',
  'lessons.leave': 'Leave lesson',
  'lessons.focus.view': 'Look at the 3D view.',
  'lessons.focus.diagram': 'Look at the cross-section.',
  'lessons.focus.controls': 'Look at the settings.',

  // ── lessons: titles and step texts ──
  // Every statement of fact here has a claim in src/app/lessons/lessons.ts, which
  // lessons.test.ts checks against the model. Change text and claim together.
  'lesson.mount.title': 'What is a mount?',
  'lesson.mount.s1':
    'Every loop on the needle has two legs that run down into the fabric. The leg nearer the tip of the left needle, on your right, is the leading leg; it is the coloured one. Here every leading leg lies in front of the needle. That is the Western mount.',
  'lesson.mount.s2':
    'The same loops, seen along the needle from its tip. The cross-section shows the loop that will be worked next: its leading leg comes down in front of the needle, its trailing leg behind.',
  'lesson.mount.s3':
    'View 2 has the same cast-on with the loops the other way round: the leading leg lies behind the needle. That is the Eastern mount. The mount of a loop matters once the loop is worked; the next lessons show how.',

  'lesson.wrap.title': 'The wrap decides the next row',
  'lesson.wrap.s1':
    'Two knitters have knitted the same first row. Both took the yarn counter-clockwise round the needle (seen from the tip of the right needle), and all their loops have the leading leg in front. The next row is a purl row, and they purl differently.',
  'lesson.wrap.s2':
    'One purl stitch each. Both went into the front leg of the old loop; only the wrap differs. View 1: counter-clockwise, and the new loop has its leading leg in front. View 2: clockwise, and the new loop has its leading leg behind.',
  'lesson.wrap.s3':
    'The purl row is done. Nothing is twisted in either view, and the fabric is the same. But the loops now waiting on the needle are mounted differently: leading leg in front in view 1, behind in view 2. The wrap of this row decides how the next row finds its loops.',

  'lesson.twist.title': 'Why did my stitches twist?',
  'lesson.twist.s1':
    'This knitter purls with a clockwise wrap, so after the purl row every loop has its leading leg behind the needle. The next row is knitted as always: through the front leg. For these loops the front leg is the trailing leg.',
  'lesson.twist.s2':
    'One knit stitch through the front leg, and the loop it went through is twisted: its legs cross at the base. Step on stitch by stitch (→) and watch the loops of the purl row twist one after the other.',
  'lesson.twist.s3':
    'Five rows are done. Every loop made by a purl row is twisted, and every loop made by a knit row is open: the fabric has a twisted row every other row. The cast-on row stayed open, because its loops had the leading leg in front.',
  'lesson.twist.s4':
    'The way out: keep the purl, but knit through the leading leg, wherever it is. After a clockwise purl row that is the back leg. The mounts on the needle are as before, and nothing is twisted. In the settings, the knit stitch now goes into the leading leg.',

  'lesson.fabric.title': 'Three ways to the same fabric',
  'lesson.fabric.s1':
    'Western knitting in view 1, Eastern in view 2, a few stitches into a knit row. On the needles one is the mirror of the other: leading legs in front in view 1, behind in view 2. The Western knitter goes into the front leg and wraps counter-clockwise; the Eastern knitter goes into the back leg and wraps clockwise.',
  'lesson.fabric.s2':
    'Now look at the fabric below the needles: it is the same in both views, and no loop is twisted.',
  'lesson.fabric.s3':
    'Combination knitting in view 2 mixes the two: knit stitches are wrapped counter-clockwise, purl stitches clockwise. In stocking stitch the mounts therefore change from row to row, and the knitter goes into whichever leg is leading. Again nothing is twisted, and the fabric is the same as the Western one in view 1.',

  'lesson.round.title': 'In the round',
  'lesson.round.s1':
    'In the round the right side always faces you, and stocking stitch is knit stitches only. A Combination knitter then never makes a purl with its clockwise wrap: every loop has the leading leg in front, and nothing twists.',
  'lesson.round.s2':
    'Ribbing in the round: every other stitch is a purl, round after round on top of each other. On the needle the mounts now alternate from stitch to stitch: leading leg in front where a knit stitch made the loop, behind where a purl made it. A Combination knitter goes into whichever leg is leading, and nothing twists.',
  'lesson.round.s3':
    'This knitter wraps like a Combination knitter but always purls through the front leg. Each purl now meets a loop that a clockwise purl made, with its leading leg behind, and goes into its trailing leg. The purl ribs twist; the knit ribs stay open. Only the first round is spared: it works the cast-on.',
  'lesson.round.s4':
    'The same knitter in garter stitch in the round: nothing twists. Every purl round works loops that a knit round made, and those have the leading leg in front. Always purling through the front leg only twists a loop where a purl is worked into a loop that a purl made.',

  'lesson.yarn.title': 'Yarn, needle, tension',
  'lesson.yarn.s1':
    'The starting point: DK yarn on a 4 mm needle at medium tension. The yarn is drawn as thick as it lies squeezed in the fabric, much thinner than the strand looks in your hand. Keep in mind that this model draws a stiff tube: the loops are rounder and more open than real ones, more chain mail than wool.',
  'lesson.yarn.s2':
    'The same yarn on an 8 mm needle. Every loop has to reach round the needle, so the stitches are wider and the rows taller. The view zooms out to keep everything in the picture; that is why the yarn looks thinner here.',
  'lesson.yarn.s3':
    'A 2.5 mm needle is too thin for this yarn: the stitches cannot get narrower than the yarn allows. The app says so in a note below the view and draws the loops at the nearest size that works. This is what “yarn too thick for this needle” looks like in this model.',
  'lesson.yarn.s4':
    'Back on the 4 mm needle, at the loosest tension: every loop is a fifth longer than at the tightest setting, so the stitches are wider and the rows taller.',
  'lesson.yarn.s5':
    'The tightest tension: the loops are as short as this model lets them be. The difference from loose is modest in the picture. The stiff tube of the model cannot be squeezed or bent sharply, so the picture cannot show how firm tightly knitted fabric is.',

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
