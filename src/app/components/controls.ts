// The settings: knitting style per panel, fabric, yarn and needle, view options.
// A side panel on a wide screen; on a phone a sheet that slides over the lower part of the
// screen, opened with the "Settings" button (the layout is decided in app.css).

import type { Mode, Mount, PatternName, StyleHalf, Wrap } from '../../core';
import { YARN_WEIGHTS } from '../../geometry';
import type { PhysicalParams } from '../../geometry';
import { h, on, setAttr, setText, uid } from '../dom';
import { formatNumber } from '../i18n';
import { nearestUsSize } from '../needles';
import {
  CAMERA_PRESETS,
  ENTRIES,
  HIGHLIGHTS,
  MODES,
  MOUNTS,
  PATTERN_NAMES,
  SLIDER_RANGES,
  STITCH_RANGE,
  STYLE_IDS,
  THEME_CHOICES,
  WRAPS,
  stepIndexForStitches,
  styleFor,
  styleId,
  yarnWeightOf,
} from '../state';
import type { AppState, Highlight, PanelConfig, Panels, StyleId, ThemeChoice } from '../state';
import { setView } from './context';
import type { Context, Dispose } from './context';
import {
  buttonField,
  checkboxField,
  fieldSet,
  radioField,
  selectField,
  sliderField,
} from './fields';
import type { Field } from './fields';
import { lessonSelectField } from './lessons';

const OTHER_YARN = 'other';

interface Group {
  readonly element: HTMLElement;
  render(): void;
  dispose(): void;
}

function group(title: () => string, fields: readonly Field[], extra: () => void = () => {}): Group {
  const heading = h('h3', { class: 'group__title' });
  const set = fieldSet(fields);
  return {
    element: h('section', { class: 'group' }, heading, ...fields.map((field) => field.element)),
    render() {
      setText(heading, title());
      set.render();
      extra();
    },
    dispose: set.dispose,
  };
}

function styleGroup({ store, t }: Context, index: number): Group {
  const panel = (): PanelConfig => store.get().panels[index] ?? store.get().panels[0];
  const setPanel = (patch: Partial<PanelConfig>): void => {
    store.set((state) => ({
      panels: state.panels.map((p, i) =>
        i === index ? { ...p, ...patch } : p,
      ) as unknown as Panels,
    }));
  };
  const setHalf = (kind: 'knit' | 'purl', patch: Partial<StyleHalf>): void => {
    const { style } = panel();
    setPanel({ style: { ...style, id: 'custom', [kind]: { ...style[kind], ...patch } } });
  };

  const preset = selectField({
    label: () => t('style.preset'),
    options: STYLE_IDS.map((id) => ({ value: id, label: () => t(`style.${id}`) })),
    value: () => styleId(panel().style),
    onChange: (value) => setPanel({ style: styleFor(value as StyleId, panel().style) }),
  });
  const summary = h('p', { class: 'group__note' });

  const entryField = (kind: 'knit' | 'purl'): Field =>
    radioField({
      label: () => t(`style.${kind}Entry`),
      term: () => t('style.entry.term'),
      options: ENTRIES.map((entry) => ({ value: entry, label: () => t(`style.entry.${entry}`) })),
      value: () => panel().style[kind].entry,
      onChange: (value) => setHalf(kind, { entry: value as StyleHalf['entry'] }),
    });
  const wrapField = (kind: 'knit' | 'purl'): Field =>
    radioField({
      label: () => t(`style.${kind}Wrap`),
      term: () => t('style.wrap.term'),
      options: WRAPS.map((wrap) => ({ value: wrap, label: () => t(`style.wrap.${wrap}`) })),
      value: () => panel().style[kind].wrap,
      onChange: (value) => setHalf(kind, { wrap: value as Wrap }),
    });
  const custom = [entryField('knit'), wrapField('knit'), entryField('purl'), wrapField('purl')];
  const customBox = h('div', { class: 'group__custom' }, ...custom.map((field) => field.element));
  const customSet = fieldSet(custom);

  const castOn = radioField({
    label: () => t('style.castOn'),
    term: () => t('style.castOn.term'),
    options: MOUNTS.map((mount) => ({ value: mount, label: () => t(`style.castOn.${mount}`) })),
    value: () => panel().castOnMount,
    onChange: (value) => setPanel({ castOnMount: value as Mount }),
  });

  const heading = h('h3', { class: 'group__title' });
  return {
    element: h(
      'section',
      { class: 'group' },
      heading,
      preset.element,
      summary,
      customBox,
      castOn.element,
    ),
    render() {
      const compare = store.get().panels.length > 1;
      setText(heading, compare ? t('style.groupN', { n: index + 1 }) : t('style.group'));
      preset.render();
      const { style } = panel();
      const isCustom = styleId(style) === 'custom';
      setText(
        summary,
        t('style.summary', {
          knitEntry: t(`style.entry.short.${style.knit.entry}`),
          knitWrap: t(`word.wrap.${style.knit.wrap}`),
          purlEntry: t(`style.entry.short.${style.purl.entry}`),
          purlWrap: t(`word.wrap.${style.purl.wrap}`),
        }),
      );
      summary.hidden = isCustom;
      customBox.hidden = !isCustom;
      customSet.render();
      castOn.render();
    },
    dispose() {
      preset.dispose();
      customSet.dispose();
      castOn.dispose();
    },
  };
}

function fabricGroup({ store, t }: Context): Group {
  return group(
    () => t('fabric.group'),
    [
      selectField({
        label: () => t('fabric.pattern'),
        options: PATTERN_NAMES.map((name) => ({ value: name, label: () => t(`fabric.${name}`) })),
        value: () => store.get().pattern,
        onChange: (value) => store.set({ pattern: value as PatternName }),
      }),
      radioField({
        label: () => t('fabric.mode'),
        options: MODES.map((mode) => ({ value: mode, label: () => t(`fabric.${mode}`) })),
        value: () => store.get().mode,
        onChange: (value) => store.set({ mode: value as Mode }),
      }),
      sliderField({
        label: () => t('fabric.stitches'),
        ...STITCH_RANGE,
        step: 1,
        value: () => store.get().stitches,
        valueText: () => String(store.get().stitches),
        onInput: (stitches) =>
          store.set((state) => ({
            stitches,
            stepIndex: stepIndexForStitches(state.stepIndex, state.stitches, stitches),
          })),
      }),
    ],
  );
}

function yarnGroup({ store, t }: Context): Group {
  const mm = (value: number): string =>
    t('unit.mm', { value: formatNumber(store.get().locale, value) });
  const setParams = (patch: Partial<PhysicalParams>, more: Partial<AppState> = {}): void => {
    store.set((state) => ({ params: { ...state.params, ...patch }, ...more }));
  };
  /** The usual needle of the chosen yarn weight, when the needle is not that already. */
  const usualNeedle = (): number | null => {
    const { params } = store.get();
    const weight = yarnWeightOf(params.yarnDiameter);
    return weight && weight.needleDiameter !== params.needleDiameter ? weight.needleDiameter : null;
  };

  const usual = buttonField({
    label: () =>
      t('yarn.needle.usual', { size: mm(usualNeedle() ?? store.get().params.needleDiameter) }),
    class: 'button button--small',
    onClick: () => {
      const needleDiameter = usualNeedle();
      if (needleDiameter !== null) setParams({ needleDiameter }, { needleAuto: true });
    },
  });

  return group(
    () => t('yarn.group'),
    [
      selectField({
        label: () => t('yarn.weight'),
        options: [
          ...YARN_WEIGHTS.map((weight) => ({
            value: weight.name,
            label: () => `${t(`yarn.${weight.name}`)} – ${mm(weight.yarnDiameter)}`,
          })),
          { value: OTHER_YARN, label: () => t('yarn.other') },
        ],
        value: () => yarnWeightOf(store.get().params.yarnDiameter)?.name ?? OTHER_YARN,
        onChange: (value) => {
          const weight = YARN_WEIGHTS.find((candidate) => candidate.name === value);
          if (!weight) return;
          // The needle comes along unless the user has chosen one.
          setParams(
            store.get().needleAuto
              ? { yarnDiameter: weight.yarnDiameter, needleDiameter: weight.needleDiameter }
              : { yarnDiameter: weight.yarnDiameter },
          );
        },
      }),
      sliderField({
        label: () => t('yarn.diameter'),
        ...SLIDER_RANGES.yarnDiameter,
        value: () => store.get().params.yarnDiameter,
        valueText: () => mm(store.get().params.yarnDiameter),
        hint: () => t('yarn.diameter.hint'),
        onInput: (yarnDiameter) => setParams({ yarnDiameter }),
      }),
      sliderField({
        label: () => t('yarn.needle'),
        ...SLIDER_RANGES.needleDiameter,
        value: () => store.get().params.needleDiameter,
        valueText: () => mm(store.get().params.needleDiameter),
        secondary: () =>
          t('yarn.needle.us', { size: nearestUsSize(store.get().params.needleDiameter) }),
        onInput: (needleDiameter) => setParams({ needleDiameter }, { needleAuto: false }),
      }),
      usual,
      sliderField({
        label: () => t('yarn.tension'),
        ...SLIDER_RANGES.tension,
        value: () => store.get().params.tension,
        valueText: () =>
          t('unit.percent', {
            value: formatNumber(store.get().locale, store.get().params.tension * 100, 0),
          }),
        ends: [() => t('yarn.tension.loose'), () => t('yarn.tension.tight')],
        onInput: (tension) => setParams({ tension }),
      }),
    ],
    () => {
      usual.element.hidden = usualNeedle() === null;
    },
  );
}

function viewGroup({ store, t }: Context): Group {
  const cameraLabel = h('span', { class: 'field__label', id: uid('camera') });
  const cameraButtons = CAMERA_PRESETS.map((preset) =>
    buttonField({
      label: () => t(`view.camera.${preset}`),
      class: 'segmented__button',
      pressed: () => store.get().view.camera === preset,
      onClick: () => setView(store, { camera: preset, freeCameras: [] }),
    }),
  );
  const camera: Field = {
    element: h(
      'div',
      { class: 'field field--group', role: 'group', 'aria-labelledby': cameraLabel.id },
      cameraLabel,
      h('div', { class: 'segmented' }, ...cameraButtons.map((button) => button.element)),
    ),
    render() {
      setText(cameraLabel, t('view.camera'));
      for (const button of cameraButtons) button.render();
    },
    dispose() {
      for (const button of cameraButtons) button.dispose();
    },
  };
  const link = checkboxField({
    label: () => t('view.linkCameras'),
    checked: () => store.get().view.linkCameras,
    onChange: (linkCameras) => setView(store, { linkCameras }),
  });

  return group(
    () => t('view.group'),
    [
      selectField({
        label: () => t('view.highlight'),
        options: HIGHLIGHTS.map((mode) => ({
          value: mode,
          label: () => t(`view.highlight.${mode}`),
        })),
        value: () => store.get().view.highlight,
        onChange: (value) => setView(store, { highlight: value as Highlight }),
      }),
      camera,
      link,
      checkboxField({
        label: () => t('view.seeThrough'),
        checked: () => store.get().view.seeThroughNeedles,
        onChange: (seeThroughNeedles) => setView(store, { seeThroughNeedles }),
      }),
      selectField({
        label: () => t('view.theme'),
        options: THEME_CHOICES.map((theme) => ({
          value: theme,
          label: () => t(`view.theme.${theme}`),
        })),
        value: () => store.get().view.theme,
        onChange: (value) => setView(store, { theme: value as ThemeChoice }),
      }),
    ],
    () => {
      link.element.hidden = store.get().panels.length < 2;
    },
  );
}

export function mountControls(container: HTMLElement, context: Context): Dispose {
  const { store, t } = context;
  const sheetId = 'controls-sheet';
  const toggle = h('button', {
    type: 'button',
    class: 'button controls__toggle',
    'aria-controls': sheetId,
    'aria-expanded': 'false',
  });
  const title = h('h2', { class: 'controls__title' });
  const close = h('button', { type: 'button', class: 'button button--small controls__close' });
  const body = h('div', { class: 'controls__body' });
  const sheet = h(
    'div',
    { class: 'controls__sheet', id: sheetId },
    h('div', { class: 'controls__head' }, title, close),
    body,
  );
  const root = h('aside', { class: 'controls' }, toggle, sheet);
  container.append(root);

  const setOpen = (open: boolean): void => {
    if (open) root.setAttribute('data-open', '');
    else root.removeAttribute('data-open');
    setAttr(toggle, 'aria-expanded', String(open));
    // On a wide screen neither button is shown and nothing needs focus.
    (open ? close : toggle).focus();
  };
  const offs = [
    on(toggle, 'click', () => setOpen(!root.hasAttribute('data-open'))),
    on(close, 'click', () => setOpen(false)),
    on(root, 'keydown', (event) => {
      if (event.key === 'Escape' && root.hasAttribute('data-open')) setOpen(false);
    }),
  ];

  // The lessons come first: they set everything below them.
  const lessons = group(() => t('lessons.title'), [lessonSelectField(context)]);
  const shared = [lessons, fabricGroup(context), yarnGroup(context), viewGroup(context)];
  let styles: Group[] = [];
  const buildStyles = (): void => {
    for (const style of styles) {
      style.dispose();
      style.element.remove();
    }
    styles = store.get().panels.map((_, index) => styleGroup(context, index));
    lessons.element.after(...styles.map((style) => style.element));
  };
  body.append(...shared.map((part) => part.element));
  buildStyles();

  const render = (): void => {
    if (styles.length !== store.get().panels.length) buildStyles();
    setText(toggle, t('header.settings'));
    setAttr(root, 'aria-label', t('controls.title'));
    setText(title, t('controls.title'));
    setText(close, t('controls.close'));
    for (const part of [...styles, ...shared]) part.render();
  };
  render();
  const unsubscribe = store.subscribe((state) => state, render);

  return () => {
    unsubscribe();
    for (const off of offs) off();
    for (const part of [...styles, ...shared]) part.dispose();
    root.remove();
  };
}
