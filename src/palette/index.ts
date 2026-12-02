// Colours shared by the 3D view (src/render3d) and the cross-section diagram (src/diagram),
// so that the same thing has the same colour in both. Pure data: imports nothing.
// Values must stay distinguishable without relying on red versus green.

export type Theme = 'light' | 'dark';

export interface Palette {
  readonly background: string;
  readonly text: string;
  /** Yarn with no special meaning. */
  readonly yarn: string;
  /** Second neutral, for telling neighbouring rows apart. */
  readonly yarnAlt: string;
  readonly leadingLeg: string;
  readonly trailingLeg: string;
  readonly western: string;
  readonly eastern: string;
  readonly twisted: string;
  /** The loop that is worked next. */
  readonly focus: string;
  readonly workingYarn: string;
  readonly needle: string;
}

export const PALETTES: Readonly<Record<Theme, Palette>> = {
  light: {
    background: '#f7f5f0',
    text: '#1f2328',
    yarn: '#b9b2a3',
    yarnAlt: '#8f897c',
    leadingLeg: '#d55e00',
    trailingLeg: '#0072b2',
    western: '#d55e00',
    eastern: '#0072b2',
    twisted: '#cc79a7',
    focus: '#f0e442',
    workingYarn: '#6b6558',
    needle: '#5a6570',
  },
  dark: {
    background: '#1c1e22',
    text: '#eceae4',
    yarn: '#a59f92',
    yarnAlt: '#d2ccbd',
    leadingLeg: '#ff8c3a',
    trailingLeg: '#56b4e9',
    western: '#ff8c3a',
    eastern: '#56b4e9',
    twisted: '#e69fc4',
    focus: '#f0e442',
    workingYarn: '#7d776b',
    needle: '#9aa5b1',
  },
};
