import { useEffect, useState, useCallback } from 'react';
import { api } from '../lib/api';

function applyThemeToDom(theme) {
  const root = document.documentElement;
  if (theme === 'light' || theme === 'dark') {
    root.setAttribute('data-theme', theme);
  } else {
    root.setAttribute('data-theme', 'system');
  }
}

export function useTheme() {
  const [theme, setThemeState] = useState('system');

  useEffect(() => {
    applyThemeToDom('system');
    let active = true;
    api
      .getSettings()
      .then((res) => {
        if (!active) return;
        const saved = res?.settings?.theme || 'system';
        setThemeState(saved);
        applyThemeToDom(saved);
      })
      .catch(() => {
        // Keep system default if API not yet ready
      });
    return () => {
      active = false;
    };
  }, []);

  const setTheme = useCallback(async (nextTheme) => {
    setThemeState(nextTheme);
    applyThemeToDom(nextTheme);
    await api.updateSettings({ theme: nextTheme });
  }, []);

  return { theme, setTheme };
}
