import * as SecureStore from 'expo-secure-store';

import {
  clearAIConfig,
  loadAIConfig,
  loadThemeMode,
  saveAIConfig,
  saveThemeMode,
} from '../src/secureConfig';
import type { AIConfig } from '../src/types';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
}));

const config: AIConfig = {
  providerId: 'deepseek',
  apiKey: 'test-key',
  baseUrl: 'https://api.deepseek.com/v1',
  model: 'deepseek-chat',
};

describe('secure AI configuration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('saves the complete configuration in SecureStore', async () => {
    await saveAIConfig(config);

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      'surt.ai.config.v1',
      JSON.stringify(config),
      expect.objectContaining({ keychainAccessible: 1 }),
    );
  });

  it('restores a valid configuration', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(config));
    await expect(loadAIConfig()).resolves.toEqual(config);
  });

  it('returns null when no configuration exists', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
    await expect(loadAIConfig()).resolves.toBeNull();
  });

  it.each(['not json', JSON.stringify({ apiKey: 'test-key' })])(
    'ignores invalid stored data',
    async (stored) => {
      jest.mocked(SecureStore.getItemAsync).mockResolvedValue(stored);
      await expect(loadAIConfig()).resolves.toBeNull();
    },
  );

  it('deletes the saved configuration', async () => {
    await clearAIConfig();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(
      'surt.ai.config.v1',
      expect.objectContaining({ keychainAccessible: 1 }),
    );
  });

  it('keeps the optional channel name and headers', async () => {
    const withExtras: AIConfig = {
      ...config,
      name: '我的网关',
      headers: { 'X-Org-Id': 'my-org' },
    };

    await saveAIConfig(withExtras);
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(withExtras));

    await expect(loadAIConfig()).resolves.toEqual(withExtras);
  });
});

describe('theme preference', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('stores and restores the selected theme', async () => {
    await saveThemeMode('dark');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('surt.theme.v1', 'dark', expect.anything());

    jest.mocked(SecureStore.getItemAsync).mockResolvedValue('light');
    await expect(loadThemeMode()).resolves.toBe('light');
  });

  it('ignores unknown stored values', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue('purple');
    await expect(loadThemeMode()).resolves.toBeNull();
  });
});
