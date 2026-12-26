import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { sendChatCompletion } from '../api';
import { BrandMark } from '../components/BrandMark';
import { MessageBubble } from '../components/MessageBubble';
import { getProviderPreset } from '../presets';
import { useTheme } from '../ThemeContext';
import type { ThemeColors } from '../theme';
import type { AIConfig, ChatMessage } from '../types';

interface ChatScreenProps {
  config: AIConfig;
  onEdit: () => void;
}

const SUGGESTIONS = [
  {
    icon: 'bulb-outline' as const,
    title: '解释复杂概念',
    prompt: '请用通俗易懂的例子解释量子计算。',
  },
  {
    icon: 'code-slash-outline' as const,
    title: '辅助编写代码',
    prompt: '请用 TypeScript 写一个防抖函数，并解释它的工作原理。',
  },
  {
    icon: 'create-outline' as const,
    title: '润色一段文字',
    prompt: '请帮我润色这段话，让表达更清晰自然：',
  },
];

export function ChatScreen({ config, onEdit }: ChatScreenProps) {
  const { colors, mode, toggleMode } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const abortRef = useRef<AbortController | null>(null);
  const messageIdRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(timer);
  }, [messages, sending]);

  useEffect(() => () => abortRef.current?.abort(), []);

  function createMessage(role: ChatMessage['role'], content: string): ChatMessage {
    messageIdRef.current += 1;
    return {
      id: `${Date.now()}-${messageIdRef.current}`,
      role,
      content,
    };
  }

  async function handleSend() {
    const content = draft.trim();
    if (!content || sending) {
      return;
    }

    const history = [...messages, createMessage('user', content)];
    const controller = new AbortController();
    abortRef.current = controller;
    setMessages(history);
    setDraft('');
    setError('');
    setSending(true);

    try {
      const answer = await sendChatCompletion(config, history, controller.signal);
      setMessages((current) => [...current, createMessage('assistant', answer)]);
    } catch (requestError) {
      if (!(requestError instanceof Error && requestError.name === 'AbortError')) {
        setError(requestError instanceof Error ? requestError.message : '请求失败，请重试');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setSending(false);
      }
    }
  }

  function handleNewChat() {
    if (!messages.length || sending) {
      return;
    }
    Alert.alert('开始新对话？', '当前对话仅保存在内存中，清空后无法恢复。', [
      { text: '取消', style: 'cancel' },
      {
        text: '新对话',
        onPress: () => {
          setMessages([]);
          setDraft('');
          setError('');
          inputRef.current?.focus();
        },
      },
    ]);
  }

  function handleSuggestion(prompt: string) {
    setDraft(prompt);
    inputRef.current?.focus();
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <BrandMark size={38} />
            <View style={styles.brandText}>
              <Text style={styles.brandName}>Surt AI</Text>
              <View style={styles.modelRow}>
                <View style={styles.onlineDot} />
                <Text style={styles.modelName} numberOfLines={1}>
                  {config.name || getProviderPreset(config.providerId).name} · {config.model}
                </Text>
              </View>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={mode === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
              onPress={toggleMode}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Ionicons
                name={mode === 'dark' ? 'sunny-outline' : 'moon-outline'}
                size={20}
                color={colors.ink}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="开始新对话"
              disabled={!messages.length || sending}
              onPress={handleNewChat}
              style={({ pressed }) => [
                styles.iconButton,
                pressed && styles.pressed,
                (!messages.length || sending) && styles.iconDisabled,
              ]}
            >
              <Ionicons name="add" size={24} color={colors.ink} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="AI 设置"
              disabled={sending}
              onPress={onEdit}
              style={({ pressed }) => [
                styles.iconButton,
                pressed && styles.pressed,
                sending && styles.iconDisabled,
              ]}
            >
              <Ionicons name="settings-outline" size={21} color={colors.ink} />
            </Pressable>
          </View>
        </View>

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <MessageBubble message={item} />}
          style={styles.flex}
          contentContainerStyle={messages.length ? styles.messageList : styles.emptyList}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons name="chatbubble-ellipses-outline" size={34} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>今天想聊点什么？</Text>
              <Text style={styles.emptySubtitle}>输入问题，或从下面的灵感开始。</Text>
              <View style={styles.suggestions}>
                {SUGGESTIONS.map((suggestion) => (
                  <Pressable
                    key={suggestion.title}
                    accessibilityRole="button"
                    onPress={() => handleSuggestion(suggestion.prompt)}
                    style={({ pressed }) => [
                      styles.suggestion,
                      pressed && styles.suggestionPressed,
                    ]}
                  >
                    <View style={styles.suggestionIcon}>
                      <Ionicons name={suggestion.icon} size={20} color={colors.primary} />
                    </View>
                    <Text style={styles.suggestionTitle}>{suggestion.title}</Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                  </Pressable>
                ))}
              </View>
            </View>
          }
          ListFooterComponent={
            sending ? (
              <View style={styles.thinkingRow}>
                <View style={styles.thinkingAvatar}>
                  <Ionicons name="sparkles" size={15} color={colors.primary} />
                </View>
                <View style={styles.thinkingBubble}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.thinkingText}>正在思考</Text>
                </View>
              </View>
            ) : undefined
          }
        />

        {error ? (
          <View accessibilityRole="alert" style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={20} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="关闭错误提示"
              onPress={() => setError('')}
              hitSlop={8}
            >
              <Ionicons name="close" size={19} color={colors.danger} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.composerArea}>
          <View style={styles.composer}>
            <TextInput
              ref={inputRef}
              accessibilityLabel="消息输入框"
              value={draft}
              onChangeText={setDraft}
              placeholder="给 AI 发送消息"
              placeholderTextColor={colors.muted}
              multiline
              maxLength={12000}
              editable={!sending}
              style={styles.composerInput}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={sending ? '停止生成' : '发送消息'}
              disabled={!sending && !draft.trim()}
              onPress={sending ? () => abortRef.current?.abort() : handleSend}
              style={({ pressed }) => [
                styles.sendButton,
                sending && styles.stopButton,
                !sending && !draft.trim() && styles.sendDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name={sending ? 'stop' : 'arrow-up'}
                size={20}
                color={colors.surface}
              />
            </Pressable>
          </View>
          <Text style={styles.disclaimer}>AI 可能会犯错，请核对重要信息。</Text>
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
  header: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  brandRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandText: {
    flex: 1,
    marginLeft: 11,
    marginRight: 8,
  },
  brandName: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '800',
  },
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.success,
    marginRight: 5,
  },
  modelName: {
    flexShrink: 1,
    color: colors.muted,
    fontSize: 11,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 7,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  iconDisabled: {
    opacity: 0.35,
  },
  pressed: {
    opacity: 0.65,
  },
  messageList: {
    flexGrow: 1,
    paddingTop: 22,
    paddingBottom: 12,
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 22,
  },
  emptyState: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    alignItems: 'center',
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
    marginBottom: 18,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 25,
    lineHeight: 33,
    fontWeight: '800',
  },
  emptySubtitle: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 7,
  },
  suggestions: {
    width: '100%',
    gap: 10,
    marginTop: 28,
  },
  suggestion: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
  },
  suggestionPressed: {
    backgroundColor: colors.surfaceSoft,
  },
  suggestionIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
    marginRight: 12,
  },
  suggestionTitle: {
    flex: 1,
    color: colors.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  thinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    marginBottom: 18,
  },
  thinkingAvatar: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
    marginRight: 9,
  },
  thinkingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: 16,
    borderTopLeftRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  thinkingText: {
    color: colors.muted,
    fontSize: 13,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginBottom: 8,
    padding: 12,
    borderRadius: 13,
    backgroundColor: colors.dangerSoft,
  },
  errorText: {
    flex: 1,
    color: colors.danger,
    fontSize: 12,
    lineHeight: 18,
  },
  composerArea: {
    paddingHorizontal: 14,
    paddingTop: 9,
    paddingBottom: 7,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  composer: {
    width: '100%',
    maxWidth: 700,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingLeft: 16,
    paddingRight: 7,
    paddingVertical: 7,
  },
  composerInput: {
    flex: 1,
    maxHeight: 124,
    minHeight: 38,
    color: colors.ink,
    fontSize: 16,
    lineHeight: 22,
    paddingTop: 8,
    paddingBottom: 8,
    paddingRight: 10,
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  stopButton: {
    backgroundColor: colors.ink,
  },
  sendDisabled: {
    opacity: 0.35,
  },
    disclaimer: {
      color: colors.muted,
      fontSize: 10,
      textAlign: 'center',
      marginTop: 7,
    },
  });
}
