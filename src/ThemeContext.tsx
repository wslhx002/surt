import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { loadThemeMode, saveThemeMode } from './secureConfig';
import {
  DEFAULT_THEME_MODE,
  getThemeColors,
  type ThemeColors,
  type ThemeMode,
} from './theme';

interface ThemeContextValue {
  mode: ThemeMode;
  colors: ThemeColors;
  ready: boolean;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(DEFAULT_THEME_MODE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;

    loadThemeMode()
      .then((stored) => {
        if (mounted && stored) {
          setMode(stored);
        }
      })
      .catch(() => {
        // 读取失败时保持默认主题
      })
      .finally(() => {
        if (mounted) {
          setReady(true);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  const toggleMode = useCallback(() => {
    setMode((current) => {
      const next: ThemeMode = current === 'dark' ? 'light' : 'dark';
      saveThemeMode(next).catch(() => {
        // 存储失败不影响本次切换
      });
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ mode, colors: getThemeColors(mode), ready, toggleMode }),
    [mode, ready, toggleMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme 必须在 ThemeProvider 内使用');
  }
  return context;
}
