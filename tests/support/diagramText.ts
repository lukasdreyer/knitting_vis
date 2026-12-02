// Small English and German dictionaries for the diagram tests and for looking at diagrams.
// The app (plan 06) has its own translations; these only need to cover DIAGRAM_KEYS.

import type { DiagramKey } from '../../src/diagram';

export type DiagramDictionary = Readonly<Record<DiagramKey, string>>;

export const EN: DiagramDictionary = {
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
};

export const DE: DiagramDictionary = {
  'diagram.title.western': 'Querschnitt: westliche Maschenlage',
  'diagram.title.eastern': 'Querschnitt: östliche Maschenlage',
  'diagram.desc.western': 'Westliche Maschenlage: Das führende Bein liegt vor der Nadel.',
  'diagram.desc.eastern': 'Östliche Maschenlage: Das führende Bein liegt hinter der Nadel.',
  'diagram.desc.needle.left':
    'Linke Nadel, von der Spitze aus gesehen; das Gestrick hängt nach rechts.',
  'diagram.desc.needle.right':
    'Rechte Nadel, von der Spitze aus gesehen; das Gestrick hängt nach links.',
  'diagram.desc.workingYarn.front': 'Der Arbeitsfaden liegt vor der Arbeit.',
  'diagram.desc.workingYarn.back': 'Der Arbeitsfaden liegt hinter der Arbeit.',
  'diagram.desc.wrap.ccw': 'Die Masche wurde gegen den Uhrzeigersinn umschlungen.',
  'diagram.desc.wrap.cw': 'Die Masche wurde im Uhrzeigersinn umschlungen.',
  'diagram.label.leadingLeg': 'führendes Bein',
  'diagram.label.trailingLeg': 'folgendes Bein',
  'diagram.label.workingYarn': 'Arbeitsfaden',
  'diagram.label.wrap.ccw': 'gewickelt ↺',
  'diagram.label.wrap.cw': 'gewickelt ↻',
  'diagram.label.fabric': 'Gestrick',
  'diagram.label.back': 'hinten',
  'diagram.legend.you': 'vorn · du ↓',
};

export const translator =
  (dictionary: DiagramDictionary) =>
  (key: DiagramKey): string =>
    dictionary[key];
