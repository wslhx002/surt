export type ProviderId = 'openai' | 'deepseek' | 'moonshot' | 'custom';

export interface AIConfig {
  providerId: ProviderId;
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}
