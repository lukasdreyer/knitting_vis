// Labelled form controls. Each builder returns the element, a `render` that brings label
// texts (language) and value up to date, and a `dispose` that removes its listeners.
// Texts are passed as functions so that they follow the language.

import { h, on, setAttr, setText, setValue, uid } from '../dom';

export interface Field {
  readonly element: HTMLElement;
  render(): void;
  dispose(): void;
}

type Text = () => string;

export interface Option {
  readonly value: string;
  readonly label: Text;
}

export interface SelectInit {
  readonly label: Text;
  readonly options: readonly Option[];
  readonly value: () => string;
  readonly onChange: (value: string) => void;
}

export function selectField(init: SelectInit): Field {
  const id = uid('select');
  const label = h('label', { class: 'field__label', for: id });
  const select = h('select', { class: 'field__select', id });
  const options = init.options.map((option) => {
    const element = h('option', { value: option.value });
    select.append(element);
    return { element, label: option.label };
  });
  const off = on(select, 'change', () => init.onChange(select.value));
  return {
    element: h('div', { class: 'field' }, label, select),
    render() {
      setText(label, init.label());
      for (const option of options) setText(option.element, option.label());
      setValue(select, init.value());
    },
    dispose: off,
  };
}

export interface RadioInit extends SelectInit {
  /** The technical term, shown small beside the plain-words label. */
  readonly term?: Text;
}

/** A small group of exclusive choices, drawn as a row of buttons. */
export function radioField(init: RadioInit): Field {
  const name = uid('radio');
  const legendText = h('span', { class: 'field__label' });
  const term = init.term ? h('span', { class: 'field__term' }) : null;
  const choices = h('div', { class: 'segmented' });
  const offs: (() => void)[] = [];
  const options = init.options.map((option) => {
    const input = h('input', { type: 'radio', name, value: option.value });
    const text = h('span', { class: 'segmented__text' });
    choices.append(h('label', { class: 'segmented__option' }, input, text));
    offs.push(
      on(input, 'change', () => {
        if (input.checked) init.onChange(option.value);
      }),
    );
    return { input, text, option };
  });
  return {
    element: h(
      'fieldset',
      { class: 'field field--group' },
      h('legend', {}, legendText, term),
      choices,
    ),
    render() {
      setText(legendText, init.label());
      if (term && init.term) setText(term, init.term());
      const value = init.value();
      for (const { input, text, option } of options) {
        setText(text, option.label());
        const checked = option.value === value;
        if (input.checked !== checked) input.checked = checked;
      }
    },
    dispose() {
      for (const off of offs) off();
    },
  };
}

export interface SliderInit {
  readonly label: Text;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: () => number;
  /** The read-out, e.g. "4 mm". Also announced by screen readers instead of the bare number. */
  readonly valueText: Text;
  /** Smaller text after the read-out, e.g. "US 6". */
  readonly secondary?: Text;
  /** Explanation below the slider. */
  readonly hint?: Text;
  /** Words at the two ends of the track. */
  readonly ends?: readonly [Text, Text];
  readonly onInput: (value: number) => void;
}

export function sliderField(init: SliderInit): Field {
  const id = uid('slider');
  const label = h('label', { class: 'field__label', for: id });
  const output = h('output', { class: 'field__value', for: id });
  const secondary = init.secondary ? h('span', { class: 'field__secondary' }) : null;
  const hint = init.hint ? h('p', { class: 'field__hint', id: `${id}-hint` }) : null;
  const input = h('input', {
    class: 'field__range',
    type: 'range',
    id,
    min: init.min,
    max: init.max,
    step: init.step,
    'aria-describedby': hint ? hint.id : undefined,
  });
  const ends = init.ends
    ? ([h('span', {}), h('span', {})] as const satisfies readonly HTMLElement[])
    : null;
  // Sliders update while they are dragged.
  const off = on(input, 'input', () => init.onInput(Number(input.value)));
  return {
    element: h(
      'div',
      { class: 'field field--slider' },
      h(
        'div',
        { class: 'field__row' },
        label,
        h('span', { class: 'field__readout' }, output, secondary),
      ),
      input,
      ends && h('div', { class: 'field__ends', 'aria-hidden': 'true' }, ...ends),
      hint,
    ),
    render() {
      setText(label, init.label());
      setValue(input, String(init.value()));
      const text = init.valueText();
      setText(output, text);
      const extra = init.secondary?.() ?? '';
      if (secondary) setText(secondary, extra);
      setAttr(input, 'aria-valuetext', extra ? `${text}, ${extra}` : text);
      if (hint && init.hint) setText(hint, init.hint());
      if (ends && init.ends) {
        setText(ends[0], init.ends[0]());
        setText(ends[1], init.ends[1]());
      }
    },
    dispose: off,
  };
}

export interface CheckboxInit {
  readonly label: Text;
  readonly checked: () => boolean;
  readonly onChange: (checked: boolean) => void;
}

export function checkboxField(init: CheckboxInit): Field {
  const input = h('input', { type: 'checkbox' });
  const text = h('span', {});
  const off = on(input, 'change', () => init.onChange(input.checked));
  return {
    element: h('label', { class: 'field field--check' }, input, text),
    render() {
      setText(text, init.label());
      const checked = init.checked();
      if (input.checked !== checked) input.checked = checked;
    },
    dispose: off,
  };
}

export interface ButtonInit {
  readonly label: Text;
  readonly onClick: () => void;
  /** For a toggle: whether it is on (`aria-pressed`). */
  readonly pressed?: () => boolean;
  readonly disabled?: () => boolean;
  /** SVG path data of an icon (24 × 24); the label then becomes the accessible name only. */
  readonly icon?: () => string;
  readonly class?: string;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function buttonField(init: ButtonInit): Field {
  const button = h('button', { type: 'button', class: init.class ?? 'button' });
  let path: SVGPathElement | null = null;
  const text = h('span', { class: 'button__text' });
  if (init.icon) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'button__icon');
    path = document.createElementNS(SVG_NS, 'path');
    svg.append(path);
    button.append(svg);
  } else {
    button.append(text);
  }
  const off = on(button, 'click', init.onClick);
  return {
    element: button,
    render() {
      const label = init.label();
      if (path && init.icon) {
        setAttr(path, 'd', init.icon());
        setAttr(button, 'aria-label', label);
        setAttr(button, 'title', label);
      } else {
        setText(text, label);
      }
      if (init.pressed) setAttr(button, 'aria-pressed', String(init.pressed()));
      if (init.disabled) button.disabled = init.disabled();
    },
    dispose: off,
  };
}

/** Renders and disposes a list of fields as one. */
export function fieldSet(fields: readonly Field[]): Pick<Field, 'render' | 'dispose'> {
  return {
    render() {
      for (const field of fields) field.render();
    },
    dispose() {
      for (const field of fields) field.dispose();
    },
  };
}
