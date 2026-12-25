import { de, type Strings } from './de';
import { en } from './en';

export const LANGUAGES = ['de', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];
/** What the person picked in the settings; 'auto' follows the phone. */
export type LanguageSetting = Language | 'auto';

const TABLES: Record<Language, Strings> = { de, en };

/**
 * The active strings. setLanguage() swaps the contents in place, so every
 * `import { t }` stays valid; screens read `t` at render time, and the root
 * layout remounts on a change.
 */
export const t: Strings = { ...de };

let current: Language = 'de';

export function currentLanguage(): Language {
  return current;
}

export function setLanguage(language: Language): void {
  current = language;
  Object.assign(t, TABLES[language]);
}

/** German for German phones, English for everything else. */
export function languageFromTags(tags: readonly (string | null | undefined)[]): Language {
  for (const tag of tags) {
    const code = tag?.toLowerCase().split(/[-_]/)[0];
    if (code === 'de') return 'de';
    if (code) return 'en';
  }
  return 'en';
}

export function resolveLanguage(
  setting: LanguageSetting,
  deviceTags: readonly (string | null | undefined)[],
): Language {
  return setting === 'auto' ? languageFromTags(deviceTags) : setting;
}

export type { Strings };
