import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { validateAIConfig } from '../api';
import { BrandMark } from '../components/BrandMark';
import { getProviderPreset, PROVIDER_PRESETS } from '../presets';
import { colors } from '../theme';
import type { AIConfig, ProviderId } from '../types';

interface SetupScreenProps {
  initialConfig: AIConfig | null;
  initialError?: string;
  onSave: (config: AIConfig) => Promise<void>;
  onClear: () => Promise<void>;
  onCancel: () => void;
}

export function SetupScreen({
  initialConfig,
  initialError,
  onSave,
  onClear,
  onCancel,
}: SetupScreenProps) {
  const [providerId, setProviderId] = useState<ProviderId>(initialConfig?.providerId ?? 'openai');
  const [apiKey, setApiKey] = useState(initialConfig?.apiKey ?? '');
  const [baseUrl, setBaseUrl] = useState(
    initialConfig?.baseUrl ?? getProviderPreset('openai').baseUrl,
  );
  const [model, setModel] = useState(initialConfig?.model ?? getProviderPreset('openai').model);
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(initialError ?? '');

  function selectProvider(id: ProviderId) {
    const preset = getProviderPreset(id);
    setProviderId(id);
    setBaseUrl(preset.baseUrl);
    setModel(preset.model);
    setError('');
  }

  async function handleSave() {
    const config = {
      providerId,
      apiKey: apiKey.trim(),
      baseUrl: baseUrl.trim(),
      model: model.trim(),
    };
    const validationError = validateAIConfig(config);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave(config);
    } catch {
      setError('无法安全保存配置，请重试');
    } finally {
      setSaving(false);
    }
  }

  function confirmClear() {
    Alert.alert('清除本机配置？', '将从此设备删除 API Key、Base URL 和模型配置。', [
      { text: '取消', style: 'cancel' },
      {
        text: '清除',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          setError('');
          try {
            await onClear();
          } catch {
            setError('清除配置失败，请重试');
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {initialConfig ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="返回对话"
              onPress={onCancel}
              disabled={saving}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            >
              <Ionicons name="chevron-back" size={24} color={colors.ink} />
            </Pressable>
          ) : null}

          <View style={styles.hero}>
            <BrandMark size={58} />
            <Text style={styles.eyebrow}>SURT AI</Text>
            <Text style={styles.title}>{initialConfig ? '管理 AI 配置' : '连接你的 AI'}</Text>
            <Text style={styles.subtitle}>
              使用自己的 API Key，直接从手机与喜欢的模型对话。
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>选择服务商</Text>
            <View style={styles.providerGrid}>
              {PROVIDER_PRESETS.map((preset) => {
                const selected = providerId === preset.id;
                return (
                  <Pressable
                    key={preset.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => selectProvider(preset.id)}
                    disabled={saving}
                    style={({ pressed }) => [
                      styles.provider,
                      selected && styles.providerSelected,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.providerTitleRow}>
                      <Text style={[styles.providerName, selected && styles.selectedText]}>
                        {preset.name}
                      </Text>
                      {selected ? (
                        <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                      ) : null}
                    </View>
                    <Text style={styles.providerDescription} numberOfLines={1}>
                      {preset.description}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>API Key</Text>
              <View style={styles.inputShell}>
                <Ionicons name="key-outline" size={19} color={colors.muted} />
                <TextInput
                  accessibilityLabel="API Key"
                  value={apiKey}
                  onChangeText={setApiKey}
                  placeholder="输入你的 API Key"
                  placeholderTextColor={colors.muted}
                  secureTextEntry={!showKey}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  editable={!saving}
                  style={styles.input}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={showKey ? '隐藏 API Key' : '显示 API Key'}
                  onPress={() => setShowKey((visible) => !visible)}
                  hitSlop={10}
                >
                  <Ionicons
                    name={showKey ? 'eye-off-outline' : 'eye-outline'}
                    size={21}
                    color={colors.muted}
                  />
                </Pressable>
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Base URL</Text>
              <View style={styles.inputShell}>
                <Ionicons name="link-outline" size={20} color={colors.muted} />
                <TextInput
                  accessibilityLabel="Base URL"
                  value={baseUrl}
                  onChangeText={setBaseUrl}
                  placeholder="https://api.openai.com/v1"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  keyboardType="url"
                  editable={!saving}
                  style={styles.input}
                />
              </View>
              <Text style={styles.hint}>可填写服务根路径或完整的 /chat/completions 地址</Text>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>模型名称</Text>
              <View style={styles.inputShell}>
                <Ionicons name="cube-outline" size={20} color={colors.muted} />
                <TextInput
                  accessibilityLabel="模型名称"
                  value={model}
                  onChangeText={setModel}
                  placeholder="例如 gpt-4o-mini"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  editable={!saving}
                  style={styles.input}
                />
              </View>
            </View>

            {error ? (
              <View accessibilityRole="alert" style={styles.errorBox}>
                <Ionicons name="alert-circle-outline" size={19} color={colors.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={handleSave}
              disabled={saving}
              style={({ pressed }) => [
                styles.saveButton,
                pressed && styles.savePressed,
                saving && styles.disabled,
              ]}
            >
              {saving ? (
                <ActivityIndicator color={colors.surface} />
              ) : (
                <>
                  <Text style={styles.saveText}>保存并开始对话</Text>
                  <Ionicons name="arrow-forward" size={20} color={colors.surface} />
                </>
              )}
            </Pressable>

            {initialConfig ? (
              <Pressable
                accessibilityRole="button"
                onPress={confirmClear}
                disabled={saving}
                style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}
              >
                <Ionicons name="trash-outline" size={17} color={colors.danger} />
                <Text style={styles.clearText}>清除本机配置</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.privacyNote}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.success} />
            <Text style={styles.privacyText}>
              密钥仅保存在此设备的系统安全存储中，并直接发送给所选服务商。Surt 不经过任何第三方服务器。
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    marginTop: 10,
  },
  pressed: {
    opacity: 0.65,
  },
  hero: {
    alignItems: 'center',
    paddingTop: 30,
    paddingBottom: 26,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    marginTop: 18,
  },
  title: {
    color: colors.ink,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: '800',
    marginTop: 7,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 330,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 26,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 13,
  },
  providerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 22,
  },
  provider: {
    width: '48%',
    flexGrow: 1,
    minHeight: 74,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 12,
    backgroundColor: colors.surface,
  },
  providerSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceSoft,
  },
  providerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  providerName: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  selectedText: {
    color: colors.primaryDark,
  },
  providerDescription: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 7,
  },
  field: {
    marginBottom: 18,
  },
  label: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  inputShell: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FAFAFD',
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    color: colors.ink,
    fontSize: 15,
    paddingVertical: 13,
  },
  hint: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 6,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.dangerSoft,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    color: colors.danger,
    fontSize: 13,
    lineHeight: 19,
  },
  saveButton: {
    minHeight: 54,
    borderRadius: 16,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  savePressed: {
    backgroundColor: colors.primaryDark,
  },
  saveText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.65,
  },
  clearButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingTop: 18,
  },
  clearText: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '600',
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 20,
  },
  privacyText: {
    flex: 1,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 19,
  },
});
