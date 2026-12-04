import * as SecureStore from 'expo-secure-store';

import { PROVIDER_PRESETS } from './presets';
import type { AIConfig } from './types';

const STORAGE_KEY = 'surt.ai.config.v1';
const STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

function isAIConfig(value: unknown): value is AIConfig {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const config = value as Partial<AIConfig>;
  return (
    typeof config.apiKey === 'string' &&
    typeof config.baseUrl === 'string' &&
    typeof config.model === 'string' &&
    PROVIDER_PRESETS.some((preset) => preset.id === config.providerId)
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
