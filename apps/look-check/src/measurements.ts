declare global {
  interface Window {
    holdStill: CSSStyleSheet;
  }
}

type Styles = Readonly<Record<string, string>>;

type Measured = {
  readonly selector: string;
  readonly box: readonly number[];
  readonly styles: Styles;
  readonly motion: Styles;
};

export type Measurements = {
  readonly code: readonly string[];
  readonly measured: readonly Measured[];
};

export const sceneParts = [
  "html",
  "body",
  ".reader",
  ".reader > .skip",
  ".reader > .scrim",
  ".side",
  ".side-nav",
  ".side-top",
  ".side-name",
  ".side-top .icon-button",
  ".side-label",
  ".side-list",
  ".side-row",
  ".side-row[aria-current]",
  ".side-note",
  ".main",
  ".top",
  ".top .icon-button",
  ".top-title",
  ".text-size",
  ".text-size button:nth-child(1)",
  ".text-size button:nth-child(2)",
  ".text-size button:nth-child(3)",
  ".thread",
  ".messages",
  ".asked",
  '.asked[data-sending="true"]',
  ".said",
  ".said strong",
  ".said em",
  ".said[data-revealing]",
  ".said[data-paced]",
  ".working",
  ".working span:nth-child(1)",
  ".working span:nth-child(2)",
  ".working span:nth-child(3)",
  ".notice",
  ".notice .icon",
  ".dock",
  ".jump-to-latest",
  ".jump-to-latest .icon",
  ".box",
  ".box textarea",
  ".send",
  ".send .icon",
  ".dock-note",
  ".welcome",
  ".welcome h2",
  ".ideas",
  ".idea",
  ".skeleton",
  ".skeleton .asked",
  ".skeleton .said",
  ".skeleton .side-row",
] as const;

export function readMeasurements(selectors: readonly string[]): Measurements {
  const styleNames = [
    "display",
    "position",
    "visibility",
    "opacity",
    "color",
    "background-color",
    "background-image",
    "border-top-width",
    "border-radius",
    "box-shadow",
    "outline-color",
    "outline-offset",
    "outline-style",
    "outline-width",
    "filter",
    "scale",
    "translate",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "line-height",
    "letter-spacing",
    "text-align",
    "text-wrap-mode",
    "text-wrap-style",
    "white-space-collapse",
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
    "margin-top",
    "margin-right",
    "margin-bottom",
    "margin-left",
    "row-gap",
    "column-gap",
    "min-width",
    "min-height",
    "max-width",
    "max-height",
    "overflow-y",
    "overscroll-behavior-y",
    "z-index",
    "cursor",
    "touch-action",
    "mask-size",
  ];
  const motionNames = [
    "transition-property",
    "transition-duration",
    "transition-timing-function",
    "transition-delay",
    "animation-name",
    "animation-duration",
    "animation-timing-function",
    "animation-delay",
    "animation-iteration-count",
    "animation-fill-mode",
    "view-transition-name",
  ];

  function chosen(style: CSSStyleDeclaration, names: readonly string[]) {
    return Object.fromEntries(
      names.map((name) => [name, style.getPropertyValue(name)]),
    );
  }

  function lines(element: Element, depth: number): string[] {
    const indent = "  ".repeat(depth);
    const attributes = [...element.attributes]
      .map(({ name, value }) => `${name}=${JSON.stringify(value)}`)
      .sort();
    const name = element.tagName.toLowerCase();
    const opening = [name, ...attributes].join(" ");
    const children: string[] = [];
    let text = "";
    const endText = () => {
      if (text !== "") children.push(`${indent}  ${JSON.stringify(text)}`);
      text = "";
    };
    for (const child of element.childNodes) {
      if (child instanceof Text) text += child.data;
      if (!(child instanceof Element)) continue;
      endText();
      children.push(...lines(child, depth + 1));
    }
    endText();
    return [`${indent}<${opening}>`, ...children];
  }

  const reader = document.querySelector(".reader");
  const styled = selectors.flatMap((selector) => {
    const part = document.querySelector(selector);
    if (part === null) return [];
    const box = part.getBoundingClientRect();
    return [
      {
        selector,
        part,
        box: [box.x, box.y, box.width, box.height].map(
          (length) => Math.round(length * 1000) / 1000,
        ),
        styles: chosen(getComputedStyle(part), styleNames),
      },
    ];
  });
  window.holdStill.disabled = true;
  const measured = styled.map(({ selector, part, box, styles }) => ({
    selector,
    box,
    styles,
    motion: chosen(getComputedStyle(part), motionNames),
  }));
  window.holdStill.disabled = false;
  return {
    code: reader === null ? [] : lines(reader, 0),
    measured,
  };
}
