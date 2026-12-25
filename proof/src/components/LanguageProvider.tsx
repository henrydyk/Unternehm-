import { useRouter, type Href } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import type { Language, LanguageSetting } from '@/i18n';
import { applyLanguageSetting, loadLanguageSetting, saveLanguageSetting } from '@/services/language';
import { colors } from '@/theme';

interface LanguageState {
  setting: LanguageSetting;
  language: Language;
  /** Saves the setting, switches `t` and redraws the app; `returnTo` is opened again afterwards. */
  change: (setting: LanguageSetting, returnTo?: Href) => Promise<void>;
  /** Where to go once the redrawn navigator is up (set by `change`). */
  returnTo: Href | null;
  clearReturnTo: () => void;
}

const LanguageContext = createContext<LanguageState | null>(null);

interface State {
  setting: LanguageSetting;
  language: Language;
  returnTo: Href | null;
}

/**
 * Picks the language before anything is drawn: the saved setting, else the
 * phone's language (German phones German, everything else English).
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null);

  useEffect(() => {
    let active = true;
    void loadLanguageSetting().then((setting) => {
      if (active) setState({ setting, language: applyLanguageSetting(setting), returnTo: null });
    });
    return () => {
      active = false;
    };
  }, []);

  // Android lets people change the phone language while the app runs.
  const followsPhone = state?.setting === 'auto';
  useEffect(() => {
    if (!followsPhone) return;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      const language = applyLanguageSetting('auto');
      setState((prev) => (prev && prev.language !== language ? { ...prev, language, returnTo: null } : prev));
    });
    return () => subscription.remove();
  }, [followsPhone]);

  const change = useCallback(async (setting: LanguageSetting, returnTo?: Href) => {
    await saveLanguageSetting(setting).catch(() => {});
    setState({ setting, language: applyLanguageSetting(setting), returnTo: returnTo ?? null });
  }, []);

  const clearReturnTo = useCallback(() => {
    setState((prev) => (prev && prev.returnTo ? { ...prev, returnTo: null } : prev));
  }, []);

  const value = useMemo(() => (state ? { ...state, change, clearReturnTo } : null), [state, change, clearReturnTo]);

  if (!value) return <View style={styles.splash} />;
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageState {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage outside LanguageProvider');
  return value;
}

/** Inside the remounted navigator: goes back to where the language was changed. */
export function useReturnAfterLanguageChange(enabled: boolean): void {
  const router = useRouter();
  const { returnTo, clearReturnTo } = useLanguage();
  useEffect(() => {
    if (!enabled || !returnTo) return;
    clearReturnTo();
    router.navigate(returnTo);
  }, [enabled, returnTo, clearReturnTo, router]);
}

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: colors.bg },
});
