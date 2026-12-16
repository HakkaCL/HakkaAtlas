import type { DisplayScheme } from "../types/atlas";

/**
 * Transcription-scheme switcher order. H++ is the house orthography, so it
 * comes first (and is the initial scheme); IPA follows, then Chao pitch.
 */
export const DISPLAY_SCHEME_OPTIONS: readonly DisplayScheme[] = [
  "hpp",
  "ipa",
  "ipa_value",
];

export const DEFAULT_DISPLAY_SCHEME: DisplayScheme = "hpp";

/** Character-mode point labels always prefer the H++ reading. */
export const PREFERRED_MAP_LABEL_SCHEME: DisplayScheme = "hpp";

/** Advance the one-tap mobile scheme switcher in display order. */
export function nextDisplayScheme(scheme: DisplayScheme): DisplayScheme {
  const index = DISPLAY_SCHEME_OPTIONS.indexOf(scheme);
  return (
    DISPLAY_SCHEME_OPTIONS[(index + 1) % DISPLAY_SCHEME_OPTIONS.length] ??
    DEFAULT_DISPLAY_SCHEME
  );
}
