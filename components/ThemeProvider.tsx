import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { DARK, LIGHT, Palette } from '../constants/palette';

export type { Palette } from '../constants/palette';

type ThemeValue = {
    colors: Palette;
    mode: 'dark' | 'light';
    toggle: () => void;
};

const STORAGE_KEY = 'rb-theme';
const ThemeContext = createContext<ThemeValue>({ colors: DARK, mode: 'dark', toggle: () => {} });

/** Follows the phone's light/dark setting until the user picks one; the pick is remembered. */
export function ThemeProvider({ children }: { children: ReactNode }) {
    const system = useColorScheme();
    const [choice, setChoice] = useState<'dark' | 'light' | null>(null);

    useEffect(() => {
        AsyncStorage.getItem(STORAGE_KEY)
            .then((saved) => {
                if (saved === 'dark' || saved === 'light') setChoice(saved);
            })
            .catch(() => {});
    }, []);

    const mode: 'dark' | 'light' = choice ?? (system === 'light' ? 'light' : 'dark');

    const toggle = useCallback(() => {
        const next = mode === 'light' ? 'dark' : 'light';
        setChoice(next);
        AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
    }, [mode]);

    const value = useMemo(() => ({ colors: mode === 'light' ? LIGHT : DARK, mode, toggle }), [mode, toggle]);
    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
    return useContext(ThemeContext);
}
