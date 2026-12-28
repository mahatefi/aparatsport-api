// Outline icons traced from Lucide (lucide.dev, ISC licence).
const ICONS = {
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  clapper: '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  tv: '<rect width="20" height="15" x="2" y="7" rx="2" ry="2"/><path d="m17 2-5 5-5-5"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 20 7"/><line x1="15" x2="20" y1="12" y2="12"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  house: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>',
  send: '<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="currentColor"/><circle cx="16" cy="17" r="2" fill="currentColor"/>',
};

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * Create an element. Strings become text nodes, so feed content is never
 * interpreted as markup.
 *
 *   h("button", { class: "btn", onclick: fn, disabled: true }, icon("tv"), "تماشا")
 */
export function h(tag, props, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "class") element.className = value;
    else if (key === "dataset") Object.assign(element.dataset, value);
    else if (key === "style") {
      for (const [property, propertyValue] of Object.entries(value)) {
        if (property.startsWith("--")) element.style.setProperty(property, propertyValue);
        else element.style[property] = propertyValue;
      }
    } else if (key.startsWith("on") && typeof value === "function") element.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === "disabled" || key === "hidden" || key === "value") element[key] = value;
    else element.setAttribute(key, value === true ? "" : value);
  }
  append(element, children);
  return element;
}

function append(element, children) {
  for (const child of children.flat(Infinity)) {
    if (child === undefined || child === null || child === false || child === "") continue;
    element.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

/** Outline icon filled with the current text colour. */
export function icon(name, { class: className = "icon", filled = false } = {}) {
  const svg = document.createElementNS(SVG_NS, "svg");
  for (const [key, value] of Object.entries({
    viewBox: "0 0 24 24",
    fill: filled ? "currentColor" : "none",
    stroke: filled ? "none" : "currentColor",
    "stroke-width": "2",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
    class: className,
  })) {
    svg.setAttribute(key, value);
  }
  svg.innerHTML = ICONS[name] ?? "";
  return svg;
}

/** Fill icon from a single path, for the social brand glyphs. */
export function brandGlyph(path, { class: className = "icon" } = {}) {
  const svg = document.createElementNS(SVG_NS, "svg");
  for (const [key, value] of Object.entries({ viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true", class: className })) {
    svg.setAttribute(key, value);
  }
  const shape = document.createElementNS(SVG_NS, "path");
  shape.setAttribute("d", path);
  svg.append(shape);
  return svg;
}

let activeSheet = null;

/** Placeholder shown while a feed loads. */
export const skeleton = (className = "") => h("div", { class: `skeleton ${className}`, "aria-hidden": "true" });

/** A message where content would be: nothing scheduled, a failed load, … */
export function emptyState({ icon: name = "info", title, text, action }) {
  const [label, handler] = action ?? [];
  return h(
    "div",
    { class: "empty" },
    h("div", { class: "empty__art" }, icon(name)),
    h("b", {}, title),
    text ? h("p", {}, text) : null,
    label ? h("button", { class: "btn btn--ghost", type: "button", onclick: handler }, label) : null,
  );
}

/** Close the sheet on screen without touching history. Returns whether there was one. */
export function closeSheet() {
  if (!activeSheet) return false;
  activeSheet();
  return true;
}

/**
 * A bottom sheet with a dimmed backdrop. Tapping the backdrop, or pressing
 * back, closes it. Returns a `dismiss` function for the sheet's own buttons.
 * `label` names the dialog for assistive technology when there is no title.
 */
export function openSheet({ title, label, lead, content, actions, art }) {
  closeSheet();

  const backdrop = h("div", { class: "sheet-backdrop" });
  const sheet = h(
    "div",
    { class: "sheet", role: "dialog", "aria-modal": "true", "aria-label": title ?? label ?? "" },
    h("div", { class: "sheet__grip" }),
    art,
    title ? h("h2", { class: "sheet__title" }, title) : null,
    lead ? h("p", { class: "sheet__lead" }, lead) : null,
    content,
    actions ? h("div", { class: "sheet__actions" }, actions) : null,
  );

  activeSheet = () => {
    activeSheet = null;
    sheet.classList.add("is-closing");
    backdrop.classList.add("is-closing");
    setTimeout(() => {
      sheet.remove();
      backdrop.remove();
    }, 430);
  };

  // Enter the way it exits: the sheet rises from the bottom edge, the backdrop fades in.
  sheet.style.transform = "translateY(100%)";
  backdrop.style.opacity = "0";
  document.body.append(backdrop, sheet);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    sheet.style.transform = "";
    backdrop.style.opacity = "";
  }));

  history.pushState({ sheet: true }, "");
  const dismiss = () => {
    if (history.state?.sheet) history.back(); // the popstate handler closes it
    else if (activeSheet) activeSheet();
  };
  backdrop.addEventListener("click", dismiss);
  return dismiss;
}
