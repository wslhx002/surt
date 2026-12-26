import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useMemo, useState } from 'react';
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

import { fetchModels, validateAIConfig } from '../api';
import { getProviderPreset, PROVIDER_PRESETS } from '../presets';
import { useTheme } from '../ThemeContext';
import type { ThemeColors } from '../theme';
import type { AIConfig, ProviderId } from '../types';

interface SetupScreenProps {
  initialConfig: AIConfig | null;
  initialError?: string;
  onSave: (config: AIConfig) => Promise<void>;
  onClear: () => Promise<void>;
  onCancel: () => void;
}

interface FormErrors {
  baseUrl?: string;
  apiKey?: string;
  model?: string;
  headers?: string;
  form?: string;
}

const PROTOCOLS = [
  { id: 'openai', label: 'OpenAI', supported: true },
  { id: 'anthropic', label: 'Anthropic', supported: false },
  { id: 'responses', label: 'Responses', supported: false },
];

const QUICK_PRESETS = PROVIDER_PRESETS.filter((preset) => preset.id !== 'custom');
const MAX_VISIBLE_MODELS = 40;

function serializeHeaders(headers?: Record<string, string>): string {
  if (!headers) {
    return '';
  }
  return Object.entries(headers)
    .map(([key, value]) => `${key}: ${value}`)
    .join('\n');
}

function parseHeaders(text: string): { headers?: Record<string, string>; error?: string } {
  const headers: Record<string, string> = {};

  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    const separator = trimmed.indexOf(':');
    if (separator <= 0) {
      return { error: '请求头格式为 Key: Value，每行一条' };
    }
    headers[trimmed.slice(0, separator).trim()] = trimmed.slice(separator + 1).trim();
  }

  return { headers: Object.keys(headers).length ? headers : undefined };
}

export function SetupScreen({
  initialConfig,
  initialError,
  onSave,
  onClear,
  onCancel,
}: SetupScreenProps) {
  const { colors, mode, toggleMode } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [providerId, setProviderId] = useState<ProviderId>(initialConfig?.providerId ?? 'openai');
  const [name, setName] = useState(initialConfig?.name ?? '');
  const [apiKey, setApiKey] = useState(initialConfig?.apiKey ?? '');
  const [baseUrl, setBaseUrl] = useState(
    initialConfig?.baseUrl ?? getProviderPreset('openai').baseUrl,
  );
  const [model, setModel] = useState(initialConfig?.model ?? getProviderPreset('openai').model);
  const [headersText, setHeadersText] = useState(serializeHeaders(initialConfig?.headers));
  const [headersOpen, setHeadersOpen] = useState(false);
  const [manualModel, setManualModel] = useState(!initialConfig?.model);
  const [models, setModels] = useState<string[]>([]);
  const [showKey, setShowKey] = useState(false);
  const [errors, setErrors] = useState<FormErrors>(initialError ? { form: initialError } : {});
  const [busy, setBusy] = useState<'save' | 'fetch' | null>(null);

  const editing = !!initialConfig;
  const visibleModels = models.slice(0, MAX_VISIBLE_MODELS);

  function clearError(key: keyof FormErrors) {
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  }

  function applyPreset(id: ProviderId) {
    const preset = getProviderPreset(id);
    setProviderId(id);
    setBaseUrl(preset.baseUrl);
    setModel(preset.model);
    setName((current) => current || preset.name);
    setModels([]);
    setErrors({});
  }

  async function handlePasteKey() {
    try {
      const text = await Clipboard.getStringAsync();
      const value = text.trim();
      if (!value) {
        setErrors((current) => ({ ...current, apiKey: '剪贴板里没有可粘贴的内容' }));
        return;
      }
      setApiKey(value);
      clearError('apiKey');
    } catch {
      setErrors((current) => ({ ...current, apiKey: '无法读取剪贴板，请手动输入' }));
    }
  }

  function checkConnection(): FormErrors {
    const next: FormErrors = {};
    if (!baseUrl.trim()) {
      next.baseUrl = '填写 Base URL';
    } else {
      const urlError = validateAIConfig({ providerId, apiKey: 'x', baseUrl, model: 'x' });
      if (urlError && urlError.includes('Base URL')) {
        next.baseUrl = urlError;
      }
    }
    if (!apiKey.trim()) {
      next.apiKey = '先填写 API Key';
    }
    return next;
  }

  async function handleFetchModels() {
    const connectionErrors = checkConnection();
    if (connectionErrors.baseUrl || connectionErrors.apiKey) {
      setErrors(connectionErrors);
      return;
    }

    setBusy('fetch');
    setErrors({});
    try {
      const list = await fetchModels({
        providerId,
        apiKey: apiKey.trim(),
        baseUrl: baseUrl.trim(),
        model: model.trim(),
      });
      setModels(list);
      setManualModel(false);
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : '获取模型失败，请重试' });
    } finally {
      setBusy(null);
    }
  }

  async function handleSave() {
    const nextErrors: FormErrors = {};
    if (!baseUrl.trim()) {
      nextErrors.baseUrl = '填写 Base URL';
    }
    if (!apiKey.trim()) {
      nextErrors.apiKey = '先填写 API Key';
    }
    if (!model.trim()) {
      nextErrors.model = '请选择或填写模型';
    }

    const parsed = parseHeaders(headersText);
    if (parsed.error) {
      nextErrors.headers = parsed.error;
      setHeadersOpen(true);
    }

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    const config: AIConfig = {
      providerId,
      name: name.trim() || undefined,
      apiKey: apiKey.trim(),
      baseUrl: baseUrl.trim(),
      model: model.trim(),
      headers: parsed.headers,
    };

    const validationError = validateAIConfig(config);
    if (validationError) {
      setErrors({ form: validationError });
      return;
    }

    setBusy('save');
    setErrors({});
    try {
      await onSave(config);
    } catch {
      setErrors({ form: '无法安全保存配置，请重试' });
    } finally {
      setBusy(null);
    }
  }

  function confirmClear() {
    Alert.alert('清除本机配置？', '将从此设备删除 API Key、Base URL 和模型配置。', [
      { text: '取消', style: 'cancel' },
      {
        text: '清除',
        style: 'destructive',
        onPress: async () => {
          setBusy('save');
          setErrors({});
          try {
            await onClear();
          } catch {
            setErrors({ form: '清除配置失败，请重试' });
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  }

  const disabled = busy !== null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.topBar}>
          {editing ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="返回对话"
              onPress={onCancel}
              disabled={disabled}
              style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
            >
              <Ionicons name="arrow-back" size={22} color={colors.ink} />
            </Pressable>
          ) : (
            <View style={styles.roundPlaceholder} />
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={mode === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
            onPress={toggleMode}
            style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
          >
            <Ionicons
              name={mode === 'dark' ? 'sunny-outline' : 'moon-outline'}
              size={20}
              color={colors.ink}
            />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>添加渠道</Text>
          <Text style={styles.subtitle}>
            {editing ? '修改后立即生效，密钥只保存在本机。' : '填写你的 API Key 后即可开始对话。'}
          </Text>

          <View style={styles.presetRow}>
            {QUICK_PRESETS.map((preset) => {
              const selected = providerId === preset.id;
              return (
                <Pressable
                  key={preset.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  disabled={disabled}
                  onPress={() => applyPreset(preset.id)}
                  style={({ pressed }) => [
                    styles.presetChip,
                    selected && styles.presetChipSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[styles.presetText, selected && styles.presetTextSelected]}
                  >
                    {preset.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>基本信息</Text>
          <View style={styles.card}>
            <View style={styles.field}>
              <Text style={styles.label}>名称</Text>
              <View style={styles.inputShell}>
                <TextInput
                  accessibilityLabel="渠道名称"
                  value={name}
                  onChangeText={setName}
                  placeholder="比如：我的网关"
                  placeholderTextColor={colors.muted}
                  editable={!disabled}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.fieldLast}>
              <Text style={styles.label}>兼容协议</Text>
              <View style={styles.segment}>
                {PROTOCOLS.map((protocol) => (
                  <View
                    key={protocol.id}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: protocol.supported,
                      disabled: !protocol.supported,
                    }}
                    style={[styles.segmentItem, protocol.supported && styles.segmentItemActive]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        protocol.supported && styles.segmentTextActive,
                      ]}
                    >
                      {protocol.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          <Text style={styles.sectionLabel}>连接</Text>
          <View style={styles.card}>
            <View style={styles.field}>
              <Text style={styles.label}>Base URL</Text>
              <View style={[styles.inputShell, errors.baseUrl && styles.inputShellError]}>
                <TextInput
                  accessibilityLabel="Base URL"
                  value={baseUrl}
                  onChangeText={(value) => {
                    setBaseUrl(value);
                    clearError('baseUrl');
                  }}
                  placeholder="https://api.example.com/v1"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  keyboardType="url"
                  editable={!disabled}
                  style={styles.input}
                />
              </View>
              {errors.baseUrl ? <Text style={styles.fieldError}>{errors.baseUrl}</Text> : null}
            </View>

            <View style={styles.fieldLast}>
              <View style={styles.labelRow}>
                <Text style={styles.labelInline}>API Key</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="粘贴 API Key"
                  disabled={disabled}
                  onPress={handlePasteKey}
                  hitSlop={8}
                >
                  <Text style={styles.pasteText}>粘贴</Text>
                </Pressable>
              </View>
              <View style={[styles.inputShell, errors.apiKey && styles.inputShellError]}>
                <TextInput
                  accessibilityLabel="API Key"
                  value={apiKey}
                  onChangeText={(value) => {
                    setApiKey(value);
                    clearError('apiKey');
                  }}
                  placeholder="sk-..."
                  placeholderTextColor={colors.muted}
                  secureTextEntry={!showKey}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  editable={!disabled}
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
              {errors.apiKey ? <Text style={styles.fieldError}>{errors.apiKey}</Text> : null}
            </View>
          </View>

          <View style={styles.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: headersOpen }}
              onPress={() => setHeadersOpen((open) => !open)}
              style={({ pressed }) => [styles.headersToggle, pressed && styles.pressed]}
            >
              <Text style={styles.headersTitle}>请求头（可选）</Text>
              <Ionicons
                name={headersOpen ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={colors.subtle}
              />
            </Pressable>
            {headersOpen ? (
              <View style={styles.headersBody}>
                <TextInput
                  accessibilityLabel="自定义请求头"
                  value={headersText}
                  onChangeText={(value) => {
                    setHeadersText(value);
                    clearError('headers');
                  }}
                  placeholder={'每行一条，例如\nX-Org-Id: my-org'}
                  placeholderTextColor={colors.muted}
                  multiline
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!disabled}
                  style={[styles.inputShell, styles.headersInput]}
                />
                {errors.headers ? <Text style={styles.fieldError}>{errors.headers}</Text> : null}
              </View>
            ) : null}
          </View>

          <Text style={styles.sectionLabel}>模型</Text>
          <View style={styles.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="获取模型"
              disabled={disabled}
              onPress={handleFetchModels}
              style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
            >
              {busy === 'fetch' ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons name="sync-outline" size={21} color={colors.ink} />
              )}
              <Text style={styles.actionText}>获取模型</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="手动添加模型"
              accessibilityState={{ expanded: manualModel }}
              disabled={disabled}
              onPress={() => setManualModel((open) => !open)}
              style={({ pressed }) => [
                styles.actionRow,
                styles.actionRowLast,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="add" size={22} color={colors.ink} />
              <Text style={styles.actionText}>手动添加</Text>
            </Pressable>

            {models.length ? (
              <View style={styles.modelChips}>
                {visibleModels.map((item) => {
                  const selected = model.trim() === item;
                  return (
                    <Pressable
                      key={item}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      disabled={disabled}
                      onPress={() => {
                        setModel(item);
                        clearError('model');
                      }}
                      style={({ pressed }) => [
                        styles.modelChip,
                        selected && styles.modelChipSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[styles.modelChipText, selected && styles.modelChipTextSelected]}
                      >
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
                {models.length > MAX_VISIBLE_MODELS ? (
                  <Text style={styles.hint}>
                    仅显示前 {MAX_VISIBLE_MODELS} 个，其余请手动添加
                  </Text>
                ) : null}
              </View>
            ) : null}

            {manualModel ? (
              <View style={styles.manualBox}>
                <View style={[styles.inputShell, errors.model && styles.inputShellError]}>
                  <TextInput
                    accessibilityLabel="模型名称"
                    value={model}
                    onChangeText={(value) => {
                      setModel(value);
                      clearError('model');
                    }}
                    placeholder="比如 gpt-4o-mini"
                    placeholderTextColor={colors.muted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    editable={!disabled}
                    style={styles.input}
                  />
                </View>
                {errors.model ? <Text style={styles.fieldError}>{errors.model}</Text> : null}
              </View>
            ) : model ? (
              <Text style={styles.selectedModel}>当前模型：{model}</Text>
            ) : null}
          </View>

          {errors.form ? (
            <View accessibilityRole="alert" style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={19} color={colors.danger} />
              <Text style={styles.errorText}>{errors.form}</Text>
            </View>
          ) : null}

          <View style={styles.privacyNote}>
            <Ionicons name="shield-checkmark-outline" size={17} color={colors.success} />
            <Text style={styles.privacyText}>
              密钥仅保存在此设备的系统安全存储中，并直接发送给所选服务商。
            </Text>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.footerInner}>
            <Pressable
              accessibilityRole="button"
              onPress={handleSave}
              disabled={disabled}
              style={({ pressed }) => [
                styles.saveButton,
                pressed && styles.savePressed,
                disabled && styles.disabled,
              ]}
            >
              {busy === 'save' ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Text style={styles.saveText}>{editing ? '保存修改' : '保存并开始对话'}</Text>
              )}
            </Pressable>
            {editing ? (
              <Pressable
                accessibilityRole="button"
                onPress={confirmClear}
                disabled={disabled}
                style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}
              >
                <Text style={styles.clearText}>清除本机配置</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    flex: {
      flex: 1,
    },
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingTop: 8,
    },
    roundButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    roundPlaceholder: {
      width: 44,
      height: 44,
    },
    pressed: {
      opacity: 0.65,
    },
    content: {
      width: '100%',
      maxWidth: 560,
      alignSelf: 'center',
      paddingHorizontal: 20,
      paddingTop: 18,
      paddingBottom: 24,
    },
    title: {
      color: colors.ink,
      fontSize: 34,
      lineHeight: 42,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    subtitle: {
      color: colors.muted,
      fontSize: 13,
      lineHeight: 20,
      marginTop: 8,
    },
    presetRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 16,
    },
    presetChip: {
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      paddingHorizontal: 14,
      paddingVertical: 7,
    },
    presetChipSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.surfaceSoft,
    },
    presetText: {
      color: colors.muted,
      fontSize: 12,
      fontWeight: '600',
    },
    presetTextSelected: {
      color: colors.primary,
    },
    sectionLabel: {
      color: colors.subtle,
      fontSize: 15,
      fontWeight: '600',
      marginTop: 26,
      marginBottom: 10,
      marginLeft: 4,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 18,
      paddingVertical: 6,
    },
    field: {
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    fieldLast: {
      paddingVertical: 16,
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    label: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: '600',
      marginBottom: 10,
    },
    labelInline: {
      color: colors.ink,
      fontSize: 15,
      fontWeight: '600',
    },
    pasteText: {
      color: colors.primary,
      fontSize: 14,
      fontWeight: '700',
    },
    inputShell: {
      minHeight: 54,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.surfaceAlt,
      paddingHorizontal: 15,
    },
    inputShellError: {
      borderColor: colors.danger,
    },
    input: {
      flex: 1,
      color: colors.ink,
      fontSize: 15,
      paddingVertical: 13,
    },
    fieldError: {
      color: colors.danger,
      fontSize: 12,
      lineHeight: 18,
      marginTop: 8,
    },
    segment: {
      flexDirection: 'row',
      borderRadius: 999,
      backgroundColor: colors.controlTrack,
      padding: 4,
    },
    segmentItem: {
      flex: 1,
      minHeight: 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 999,
    },
    segmentItemActive: {
      backgroundColor: colors.controlThumb,
    },
    segmentText: {
      color: colors.muted,
      fontSize: 14,
      fontWeight: '600',
      opacity: 0.55,
    },
    segmentTextActive: {
      color: colors.ink,
      opacity: 1,
    },
    headersToggle: {
      minHeight: 60,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    headersTitle: {
      color: colors.ink,
      fontSize: 16,
      fontWeight: '600',
    },
    headersBody: {
      paddingBottom: 16,
    },
    headersInput: {
      minHeight: 96,
      alignItems: 'flex-start',
      color: colors.ink,
      fontSize: 14,
      lineHeight: 21,
      paddingTop: 14,
      paddingBottom: 14,
      textAlignVertical: 'top',
    },
    actionRow: {
      minHeight: 58,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    actionRowLast: {
      borderBottomWidth: 0,
    },
    actionText: {
      color: colors.ink,
      fontSize: 16,
      fontWeight: '600',
    },
    modelChips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      paddingBottom: 16,
    },
    modelChip: {
      maxWidth: '100%',
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceAlt,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    modelChipSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.surfaceSoft,
    },
    modelChipText: {
      color: colors.muted,
      fontSize: 12,
    },
    modelChipTextSelected: {
      color: colors.primary,
      fontWeight: '700',
    },
    hint: {
      color: colors.muted,
      fontSize: 11,
      lineHeight: 17,
    },
    manualBox: {
      paddingBottom: 16,
    },
    selectedModel: {
      color: colors.muted,
      fontSize: 12,
      paddingBottom: 16,
    },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      backgroundColor: colors.dangerSoft,
      borderRadius: 14,
      padding: 12,
      marginTop: 18,
    },
    errorText: {
      flex: 1,
      color: colors.danger,
      fontSize: 13,
      lineHeight: 19,
    },
    privacyNote: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingTop: 20,
    },
    privacyText: {
      flexShrink: 1,
      color: colors.muted,
      fontSize: 11,
      lineHeight: 17,
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.background,
    },
    footerInner: {
      width: '100%',
      maxWidth: 560,
      alignSelf: 'center',
    },
    saveButton: {
      minHeight: 54,
      borderRadius: 16,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    savePressed: {
      backgroundColor: colors.primaryDark,
    },
    saveText: {
      color: colors.onPrimary,
      fontSize: 16,
      fontWeight: '700',
    },
    disabled: {
      opacity: 0.6,
    },
    clearButton: {
      alignItems: 'center',
      paddingTop: 12,
      paddingBottom: 4,
    },
    clearText: {
      color: colors.danger,
      fontSize: 13,
      fontWeight: '600',
    },
  });
}
