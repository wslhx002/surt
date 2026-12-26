export type ProviderId = 'openai' | 'deepseek' | 'moonshot' | 'custom';

export interface AIConfig {
  providerId: ProviderId;
  name?: string;
  apiKey: string;
  baseUrl: string;
  model: string;
  headers?: Record<string, string>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}
