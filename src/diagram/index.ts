// Public interface of the cross-section diagram. See docs/plans/05-diagram.md.

export { DIAGRAM_KEYS } from './i18n';
export type { DiagramKey } from './i18n';
export { DiagramError, buildDiagramModel } from './model';
export type {
  DiagramErrorCode,
  DiagramLabel,
  DiagramLeg,
  DiagramModel,
  Point2,
  Side,
} from './model';
export { describeDiagram, renderDiagram } from './render';
export type { RenderOptions } from './render';
