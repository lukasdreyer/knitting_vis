// Text keys of the cross-section diagram. The diagram never contains text itself: the model
// carries keys, and `renderDiagram` asks the translation function it is given. The app
// (plan 06) provides a translation for every key in DIAGRAM_KEYS, in every language.

export const DIAGRAM_KEYS = [
  // Short name of the picture, e.g. "Cross-section: Western mount".
  'diagram.title.western',
  'diagram.title.eastern',
  // Full sentence, e.g. "Western mount: the leading leg is in front of the needle."
  'diagram.desc.western',
  'diagram.desc.eastern',
  // Sentence saying which needle is shown and from where, e.g. "Left needle, seen from its tip."
  'diagram.desc.needle.left',
  'diagram.desc.needle.right',
  // Sentence, e.g. "The working yarn is in front of the work."
  'diagram.desc.workingYarn.front',
  'diagram.desc.workingYarn.back',
  // Sentence, e.g. "The loop was wrapped counter-clockwise."
  'diagram.desc.wrap.ccw',
  'diagram.desc.wrap.cw',
  // Labels inside the picture; keep them short (about 16 characters).
  'diagram.label.leadingLeg',
  'diagram.label.trailingLeg',
  'diagram.label.workingYarn',
  'diagram.label.wrap.ccw',
  'diagram.label.wrap.cw',
  'diagram.label.fabric',
  'diagram.label.back',
  // Legend at the bottom edge saying where the knitter is, e.g. "front · you ↓".
  'diagram.legend.you',
] as const;

export type DiagramKey = (typeof DIAGRAM_KEYS)[number];
