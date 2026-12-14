/** Live token state: edits apply to :root immediately, persist to localStorage, and notify subscribers. */
import { useSyncExternalStore } from "react";
import { DEFAULT_TOKENS, applyTokens, loadTokens, saveTokens, type TokenState } from "./tokens";

let state: TokenState = loadTokens();
const listeners = new Set<() => void>();
const commit = (next: TokenState) => { state = next; applyTokens(state); saveTokens(state); listeners.forEach((l) => l()); };

export const getTokens = () => state;
export const useTokens = () => useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, getTokens);

export const tokenActions = {
  setColor: (css: string, value: string) => commit({ ...state, colors: { ...state.colors, [css]: value } }),
  setSpaceUnit: (spaceUnit: number) => commit({ ...state, spaceUnit }),
  setSpaceStep: (i: number, v: number) => commit({ ...state, spaceSteps: state.spaceSteps.map((s, k) => (k === i ? v : s)) }),
  setRadius: (radius: number) => commit({ ...state, radius }),
  setFontFamily: (fontFamily: string) => commit({ ...state, fontFamily }),
  setFontSize: (fontSize: number) => commit({ ...state, fontSize }),
  setUiScale: (uiScale: number) => commit({ ...state, uiScale }),
  /** Restore Blueprint's defaults and clear what was persisted. */
  reset: () => { localStorage.removeItem("csd.tokens.v1"); commit(structuredClone(DEFAULT_TOKENS)); },
  replace: (next: TokenState) => commit(next),
};
