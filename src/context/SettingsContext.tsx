import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AnimationSettings, EffectiveMotionFlags, ThemeMode } from '../types/gallery';
import {
  DEFAULT_ANIMATION_SETTINGS,
  loadAnimationSettings,
  loadThemeMode,
  saveAnimationSettings,
  saveThemeMode,
} from '../services/storageService';

interface SettingsContextValue {
  settings: AnimationSettings;
  effective: EffectiveMotionFlags;
  theme: ThemeMode;
  updateSetting: <K extends keyof AnimationSettings>(key: K, value: AnimationSettings[K]) => void;
  resetSettings: () => void;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AnimationSettings>(() => loadAnimationSettings());
  const [theme, setThemeState] = useState<ThemeMode>(() => loadThemeMode());
  const [systemReducedMotion, setSystemReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [systemReducedTransparency, setSystemReducedTransparency] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const transMq = window.matchMedia('(prefers-reduced-transparency: reduce)');

    const onMotion = (e: MediaQueryListEvent) => setSystemReducedMotion(e.matches);
    const onTrans = (e: MediaQueryListEvent) => setSystemReducedTransparency(e.matches);

    motionMq.addEventListener('change', onMotion);
    transMq.addEventListener('change', onTrans);
    return () => {
      motionMq.removeEventListener('change', onMotion);
      transMq.removeEventListener('change', onTrans);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    saveThemeMode(theme);
  }, [theme]);

  useEffect(() => {
    saveAnimationSettings(settings);
  }, [settings]);

  const updateSetting = <K extends keyof AnimationSettings>(
    key: K,
    value: AnimationSettings[K]
  ) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const resetSettings = () => {
    setSettings(DEFAULT_ANIMATION_SETTINGS);
  };

  const setTheme = (next: ThemeMode) => setThemeState(next);
  const toggleTheme = () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const effective = useMemo<EffectiveMotionFlags>(() => {
    const blockedBySystem = settings.respectSystemReducedMotion && systemReducedMotion;
    const canAnimate = settings.masterEnabled && !blockedBySystem;
    const lowPerf = settings.lowPerformanceMode;

    return {
      canAnimate,
      canGlass: settings.liquidGlassEnabled && !systemReducedTransparency && !lowPerf,
      canMagneticBg: canAnimate && settings.magneticBackgroundEnabled && !lowPerf,
      canMagneticBtn: canAnimate && settings.magneticButtonsEnabled && !lowPerf,
      canSpringDrag: canAnimate && settings.springDragEnabled,
      canCircularOrbit: canAnimate && settings.circularOrbitEnabled && !lowPerf,
      intensityScale: canAnimate ? Math.max(0.25, Math.min(1, settings.intensity / 100)) : 0,
      systemReducedMotion,
      systemReducedTransparency,
    };
  }, [settings, systemReducedMotion, systemReducedTransparency]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      effective,
      theme,
      updateSetting,
      resetSettings,
      toggleTheme,
      setTheme,
    }),
    [settings, effective, theme]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
};

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
