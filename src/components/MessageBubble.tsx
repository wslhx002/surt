import { Ionicons } from '@expo/vector-icons';
import { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Markdown from 'react-native-markdown-display';

import { useTheme } from '../ThemeContext';
import type { ThemeColors } from '../theme';
import type { ChatMessage } from '../types';

interface MessageBubbleProps {
  message: ChatMessage;
}

export const MessageBubble = memo(function MessageBubble({ message }: MessageBubbleProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const markdownStyles = useMemo(() => createMarkdownStyles(colors), [colors]);
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <View style={[styles.row, styles.userRow]}>
        <View style={[styles.bubble, styles.userBubble]}>
          <Text style={styles.userText}>{message.content}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <View style={styles.avatar}>
        <Ionicons name="sparkles" size={15} color={colors.primary} />
      </View>
      <View style={[styles.bubble, styles.assistantBubble]}>
        <Markdown style={markdownStyles}>{message.content}</Markdown>
      </View>
    </View>
  );
});

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 18,
      paddingHorizontal: 18,
    },
    userRow: {
      justifyContent: 'flex-end',
    },
    avatar: {
      width: 30,
      height: 30,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceSoft,
      marginRight: 9,
      marginTop: 2,
    },
    bubble: {
      maxWidth: '84%',
      borderRadius: 20,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    userBubble: {
      backgroundColor: colors.primary,
      borderBottomRightRadius: 6,
    },
    assistantBubble: {
      flexShrink: 1,
      backgroundColor: colors.surface,
      borderTopLeftRadius: 6,
      borderWidth: 1,
      borderColor: colors.border,
    },
    userText: {
      color: colors.onPrimary,
      fontSize: 16,
      lineHeight: 24,
    },
  });
}

function createMarkdownStyles(colors: ThemeColors) {
  return StyleSheet.create({
    body: {
      color: colors.ink,
      fontSize: 16,
      lineHeight: 24,
    },
    paragraph: {
      marginTop: 0,
      marginBottom: 8,
    },
    heading1: {
      fontSize: 22,
      lineHeight: 29,
      marginBottom: 10,
    },
    heading2: {
      fontSize: 19,
      lineHeight: 26,
      marginBottom: 8,
    },
    strong: {
      fontWeight: '700',
    },
    code_inline: {
      color: colors.primaryDark,
      backgroundColor: colors.surfaceSoft,
      borderRadius: 5,
      paddingHorizontal: 5,
      fontFamily: 'monospace',
    },
    code_block: {
      color: '#F4F5FA',
      backgroundColor: colors.code,
      borderRadius: 12,
      padding: 12,
      fontFamily: 'monospace',
      fontSize: 13,
      lineHeight: 20,
    },
    fence: {
      color: '#F4F5FA',
      backgroundColor: colors.code,
      borderRadius: 12,
      padding: 12,
      fontFamily: 'monospace',
      fontSize: 13,
      lineHeight: 20,
    },
    blockquote: {
      backgroundColor: colors.surfaceSoft,
      borderLeftColor: colors.primary,
      borderLeftWidth: 3,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    link: {
      color: colors.primaryDark,
      textDecorationLine: 'underline',
    },
  });
}
