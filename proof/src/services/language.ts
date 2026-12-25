import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';

import { withMemoryFallback } from '@/data/safeStorage';
import { LANGUAGES, resolveLanguage, setLanguage, type Language, type LanguageSetting } from '@/i18n';

/** On this device only, like the reminder settings. */
const KEY = 'proof.language';
const storage = withMemoryFallback(AsyncStorage);

function isSetting(value: unknown): value is LanguageSetting {
  return value === 'auto' || (LANGUAGES as readonly unknown[]).includes(value);
}

/** The phone's languages in order (iOS: fixed while the app runs; Android: may change). */
export function deviceLanguageTags(): string[] {
  try {
    return getLocales().map((l) => l.languageTag);
  } catch {
    return [];
  }
}

export async function loadLanguageSetting(): Promise<LanguageSetting> {
  const raw = await storage.getItem(KEY).catch(() => null);
  return isSetting(raw) ? raw : 'auto';
}

export async function saveLanguageSetting(setting: LanguageSetting): Promise<void> {
  await storage.setItem(KEY, setting);
}

/** Switches `t` to the language the setting stands for and returns it. */
export function applyLanguageSetting(setting: LanguageSetting): Language {
  const language = resolveLanguage(setting, deviceLanguageTags());
  setLanguage(language);
  return language;
}
