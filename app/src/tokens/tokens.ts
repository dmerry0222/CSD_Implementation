/**
 * TOKEN SOURCE OF TRUTH.
 * Every editable token is declared here with its Blueprint default.
 * applyTokens() writes them to :root as CSS custom properties (--tk-*).
 * styles/tokens.css derives semantic tokens from these; styles/app.css uses them.
 * This file and the two stylesheets are the only places raw colors / pixel values may live.
 */

export type ColorToken = { key: string; label: string; css: string; default: string };

export const INTENT_TOKENS: ColorToken[] = [
  { key: "primary", label: "Primary", css: "--tk-intent-primary", default: "#2d72d2" },
  { key: "success", label: "Success", css: "--tk-intent-success", default: "#238551" },
  { key: "warning", label: "Warning", css: "--tk-intent-warning", default: "#c87619" },
  { key: "danger", label: "Danger", css: "--tk-intent-danger", default: "#cd4246" },
];

/** Which Blueprint palette family each intent drives (shades 1..6, shade 3 = the base color). */
const INTENT_PALETTE: Record<string, string> = {
  "--tk-intent-primary": "blue",
  "--tk-intent-success": "green",
  "--tk-intent-warning": "orange",
  "--tk-intent-danger": "red",
};
/** How each Blueprint shade is derived from the base when the user changes it: [shade, mixWith, percent]. */
const SHADES: [number, string, number][] = [[1, "black", 30], [2, "black", 15], [4, "white", 15], [5, "white", 40], [6, "white", 50]];

/** Grays write straight into Blueprint's --bp-palette-* variables. */
const grayRamp = (prefix: string, label: string, values: string[]): ColorToken[] =>
  values.map((v, i) => ({ key: `${prefix}-${i + 1}`, label: `${label} ${i + 1}`, css: `--bp-palette-${prefix}-${i + 1}`, default: v }));

export const GRAY_TOKENS: ColorToken[] = [
  { key: "black", label: "Black", css: "--bp-palette-black", default: "#111418" },
  ...grayRamp("dark-gray", "Dark gray", ["#1c2127", "#252a31", "#2f343c", "#383e47", "#404854"]),
  ...grayRamp("gray", "Gray", ["#5f6b7c", "#738091", "#8f99a8", "#abb3bf", "#c5cbd3"]),
  ...grayRamp("light-gray", "Light gray", ["#d3d8de", "#dce0e5", "#e5e8eb", "#edeff2", "#f6f7f9"]),
];

/** Extra categorical series colors used by charts, beyond the four intents. */
export const SERIES_TOKENS: ColorToken[] = [
  { key: "series-5", label: "Series 5", css: "--tk-series-5", default: "#7961db" },
  { key: "series-6", label: "Series 6", css: "--tk-series-6", default: "#00a396" },
  { key: "series-7", label: "Series 7", css: "--tk-series-7", default: "#d33d17" },
  { key: "series-8", label: "Series 8", css: "--tk-series-8", default: "#147eb3" },
];

export const SPACING_STEPS_DEFAULT = [1, 2, 3, 4, 6, 8, 12, 16];

export const FONT_FAMILIES: { label: string; value: string }[] = [
  {
    label: "Blueprint default (system)",
    value:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Open Sans", "Helvetica Neue", blueprint-icons-16, sans-serif',
  },
  { label: "Humanist (Trebuchet / Gill Sans)", value: '"Trebuchet MS", "Gill Sans", "Gill Sans MT", Calibri, sans-serif' },
  { label: "Geometric (Verdana)", value: 'Verdana, Geneva, Tahoma, sans-serif' },
  { label: "Serif (Georgia)", value: 'Georgia, "Times New Roman", Times, serif' },
  { label: "Monospace", value: '"SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace' },
];

export type TokenState = {
  colors: Record<string, string>; // css var name -> value
  spaceUnit: number; // px
  spaceSteps: number[];
  radius: number; // px
  fontFamily: string;
  fontSize: number; // px
  /** Whole-interface scale in percent. 80 renders like a browser zoomed out to 80%. */
  uiScale: number;
};

export const ALL_COLOR_TOKENS = [...INTENT_TOKENS, ...GRAY_TOKENS, ...SERIES_TOKENS];

export const DEFAULT_TOKENS: TokenState = {
  colors: Object.fromEntries(ALL_COLOR_TOKENS.map((t) => [t.css, t.default])),
  spaceUnit: 4,
  spaceSteps: [...SPACING_STEPS_DEFAULT],
  radius: 2,
  fontFamily: FONT_FAMILIES[0].value,
  fontSize: 14,
  uiScale: 90,
};

// Own key (not the old app's "csd.tokens.v1") so settings saved by that app on the same address cannot override these defaults.
const STORAGE_KEY = "csd2.tokens.v1";
const THEME_KEY = "csd.theme.v1";

export function loadTokens(): TokenState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_TOKENS);
    const p = JSON.parse(raw) as Partial<TokenState>;
    return {
      ...structuredClone(DEFAULT_TOKENS),
      ...p,
      colors: { ...DEFAULT_TOKENS.colors, ...(p.colors ?? {}) },
      spaceSteps:
        Array.isArray(p.spaceSteps) && p.spaceSteps.length === SPACING_STEPS_DEFAULT.length
          ? p.spaceSteps
          : [...SPACING_STEPS_DEFAULT],
    };
  } catch {
    return structuredClone(DEFAULT_TOKENS);
  }
}

export function saveTokens(state: TokenState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/** Blueprint typography sizes at the default 14px base; scaled proportionally by the font-size token. */
const TYPE_SIZES: Record<string, number> = {
  "body-x-small": 10, "body-small": 12, "body-medium": 14, "body-large": 16,
  "heading-small": 16, "heading-medium": 20, "heading-large": 24, "heading-x-large": 28, "heading-display": 46,
  "code-small": 12, "code-medium": 13, "code-large": 14,
};

export function applyTokens(state: TokenState, root: HTMLElement = document.documentElement) {
  const s = root.style;
  const isDefault = (css: string) => state.colors[css]?.toLowerCase() === DEFAULT_TOKENS.colors[css]?.toLowerCase();

  // Intents: write the base color and derived shades into Blueprint's palette family.
  // At the default value nothing is written, so Blueprint's hand-tuned shades apply untouched.
  for (const t of INTENT_TOKENS) {
    const fam = INTENT_PALETTE[t.css];
    const base = state.colors[t.css];
    s.setProperty(t.css, base);
    if (isDefault(t.css)) {
      for (let n = 1; n <= 6; n++) s.removeProperty(`--bp-palette-${fam}-${n}`);
    } else {
      s.setProperty(`--bp-palette-${fam}-3`, base);
      for (const [n, mix, pct] of SHADES) s.setProperty(`--bp-palette-${fam}-${n}`, `color-mix(in srgb, ${base}, ${mix} ${pct}%)`);
    }
  }
  for (const t of [...GRAY_TOKENS, ...SERIES_TOKENS]) s.setProperty(t.css, state.colors[t.css]);

  s.setProperty("--tk-space-unit", `${state.spaceUnit}px`);
  s.setProperty("--bp-surface-spacing", `${state.spaceUnit}px`);
  state.spaceSteps.forEach((m, i) => s.setProperty(`--tk-space-${i + 1}`, `calc(var(--tk-space-unit) * ${m})`));
  s.setProperty("--bp-surface-border-radius", `${state.radius}px`);
  s.setProperty("--bp-typography-family-default", state.fontFamily);
  // Whole-interface scale: shrinks everything (text, icons, controls, nav) like browser zoom does.
  s.setProperty("--tk-ui-scale", String(state.uiScale / 100));
  s.setProperty("zoom", String(state.uiScale / 100));
  const ratio = state.fontSize / 14;
  for (const [k, px] of Object.entries(TYPE_SIZES)) s.setProperty(`--bp-typography-size-${k}`, `${Math.round(px * ratio * 100) / 100}px`);
}

export function loadTheme(): "light" | "dark" {
  return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
}
export function saveTheme(t: "light" | "dark") {
  localStorage.setItem(THEME_KEY, t);
}
export function applyTheme(t: "light" | "dark") {
  document.body.classList.toggle("bp6-dark", t === "dark");
  document.documentElement.style.colorScheme = t;
}

/** Read a resolved token value (for chart code that needs a concrete string). */
export const cssVar = (name: string) => `var(${name})`;
