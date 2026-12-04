import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ChatScreen } from './src/screens/ChatScreen';
import { SetupScreen } from './src/screens/SetupScreen';
import { clearAIConfig, loadAIConfig, saveAIConfig } from './src/secureConfig';
import { colors } from './src/theme';
import type { AIConfig } from './src/types';

export default function App() {
  const [config, setConfig] = useState<AIConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [startupError, setStartupError] = useState('');

  useEffect(() => {
    let mounted = true;

    async function restoreConfig() {
      try {
        const stored = await loadAIConfig();
        if (mounted) {
          setConfig(stored);
        }
      } catch {
        if (mounted) {
          setStartupError('无法读取本机安全配置，请重新输入');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    restoreConfig();
    return () => {
      mounted = false;
    };
  }, []);

  async function handleSave(nextConfig: AIConfig) {
    await saveAIConfig(nextConfig);
    setConfig(nextConfig);
    setEditing(false);
    setStartupError('');
  }

  async function handleClear() {
    await clearAIConfig();
    setConfig(null);
    setEditing(false);
    setStartupError('');
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : config && !editing ? (
        <ChatScreen config={config} onEdit={() => setEditing(true)} />
      ) : (
        <SetupScreen
          initialConfig={config}
          initialError={startupError}
          onSave={handleSave}
          onClear={handleClear}
          onCancel={() => setEditing(false)}
        />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
