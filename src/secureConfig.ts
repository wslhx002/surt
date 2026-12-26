import * as SecureStore from 'expo-secure-store';

import { PROVIDER_PRESETS } from './presets';
import type { ThemeMode } from './theme';
import type { AIConfig } from './types';

const STORAGE_KEY = 'surt.ai.config.v1';
const THEME_KEY = 'surt.theme.v1';
const STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.values(value as Record<string, unknown>).every((item) => typeof item === 'string')
  );
}

function isAIConfig(value: unknown): value is AIConfig {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const config = value as Partial<AIConfig>;
  return (
    typeof config.apiKey === 'string' &&
    typeof config.baseUrl === 'string' &&
    typeof config.model === 'string' &&
    PROVIDER_PRESETS.some((preset) => preset.id === config.providerId) &&
    (config.name === undefined || typeof config.name === 'string') &&
    (config.headers === undefined || isStringRecord(config.headers))
  );
}

export async function loadAIConfig(): Promise<AIConfig | null> {
  const stored = await SecureStore.getItemAsync(STORAGE_KEY, STORE_OPTIONS);
  if (!stored) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(stored);
    return isAIConfig(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveAIConfig(config: AIConfig): Promise<void> {
  await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(config), STORE_OPTIONS);
}

export async function clearAIConfig(): Promise<void> {
  await SecureStore.deleteItemAsync(STORAGE_KEY, STORE_OPTIONS);
}

export async function loadThemeMode(): Promise<ThemeMode | null> {
  const stored = await SecureStore.getItemAsync(THEME_KEY, STORE_OPTIONS);
  return stored === 'dark' || stored === 'light' ? stored : null;
}

export async function saveThemeMode(mode: ThemeMode): Promise<void> {
  await SecureStore.setItemAsync(THEME_KEY, mode, STORE_OPTIONS);
}
