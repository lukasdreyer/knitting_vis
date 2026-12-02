// Colours shared by the 3D view (src/render3d) and the cross-section diagram (src/diagram),
// so that the same thing has the same colour in both. Pure data: imports nothing.
// Values must stay distinguishable without relying on red versus green; palette.test.ts
// checks contrast against the background and pairwise distance under simulated colour-vision
// deficiencies, so change values only together with a run of that test.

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
    yarn: '#8f8d86',
    yarnAlt: '#66645e',
    leadingLeg: '#d55e00',
    trailingLeg: '#0072b2',
    western: '#d55e00',
    eastern: '#0072b2',
    twisted: '#c31eff',
    focus: '#6e0078',
    workingYarn: '#4f4435',
    needle: '#455668',
  },
  dark: {
    background: '#1c1e22',
    text: '#eceae4',
    yarn: '#a8a295',
    yarnAlt: '#d6d0c2',
    leadingLeg: '#ff8c3a',
    trailingLeg: '#56b4e9',
    western: '#ff8c3a',
    eastern: '#56b4e9',
    twisted: '#c300e1',
    focus: '#87ff37',
    workingYarn: '#7d776b',
    needle: '#5f6b78',
  },
};
