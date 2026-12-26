import type { AIConfig, ChatMessage } from './types';

interface ChatCompletionResponse {
  choices?: {
    message?: {
      content?: unknown;
    };
  }[];
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

export function buildChatCompletionUrl(baseUrl: string): string {
  const normalized = baseUrl.trim().replace(/\/+$/, '');
  return normalized.endsWith('/chat/completions')
    ? normalized
    : `${normalized}/chat/completions`;
}

export function buildModelsUrl(baseUrl: string): string {
  const normalized = baseUrl.trim().replace(/\/+$/, '');
  const root = normalized.endsWith('/chat/completions')
    ? normalized.slice(0, -'/chat/completions'.length)
    : normalized;
  return `${root}/models`;
}

function buildHeaders(config: AIConfig): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.apiKey.trim()}`,
    ...config.headers,
  };
}

export function validateAIConfig(config: AIConfig): string | null {
  if (!config.apiKey.trim()) {
    return '请输入 API Key';
  }
  if (!config.baseUrl.trim()) {
    return '请输入 Base URL';
  }
  if (!config.model.trim()) {
    return '请输入模型名称';
  }

  try {
    const url = new URL(buildChatCompletionUrl(config.baseUrl));
    if (!['http:', 'https:'].includes(url.protocol)) {
      return 'Base URL 仅支持 HTTP 或 HTTPS';
    }
  } catch {
    return '请输入有效的 Base URL，例如 https://api.openai.com/v1';
  }

  return null;
}

async function getErrorMessage(response: Response): Promise<string> {
  const status = response.status;
  let detail = '';

  try {
    const body = await response.text();
    const parsed = JSON.parse(body) as { error?: { message?: unknown }; message?: unknown };
    const message = parsed.error?.message ?? parsed.message ?? body;
    if (typeof message === 'string') {
      detail = message.trim().slice(0, 160);
    }
  } catch {
    // Some providers return an empty or non-JSON error body.
  }

  if (status === 401 || status === 403) {
    return 'API Key 无效或没有权限，请检查配置';
  }
  if (status === 404) {
    return '接口或模型不存在，请检查 Base URL 和模型名称';
  }
  if (status === 429) {
    return '请求过于频繁或账户额度不足，请稍后重试';
  }

  return `请求失败（HTTP ${status}）${detail ? `：${detail}` : ''}`;
}

export async function sendChatCompletion(
  config: AIConfig,
  messages: ChatMessage[],
  signal?: AbortSignal,
): Promise<string> {
  let response: Response;

  try {
    response = await fetch(buildChatCompletionUrl(config.baseUrl), {
      method: 'POST',
      headers: buildHeaders(config),
      body: JSON.stringify({
        model: config.model.trim(),
        messages: messages.map(({ role, content }) => ({ role, content })),
        stream: false,
      }),
      signal,
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    throw new Error('无法连接 AI 服务，请检查网络、Base URL 和服务商状态');
  }

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  let data: ChatCompletionResponse | null;
  try {
    data = (await response.json()) as ChatCompletionResponse;
  } catch {
    throw new Error('AI 服务返回了无法解析的响应');
  }

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('AI 服务未返回有效内容，请检查模型是否兼容 Chat Completions');
  }

  return content;
}

interface ModelsResponse {
  data?: unknown;
}

export async function fetchModels(config: AIConfig, signal?: AbortSignal): Promise<string[]> {
  let response: Response;

  try {
    response = await fetch(buildModelsUrl(config.baseUrl), {
      method: 'GET',
      headers: buildHeaders(config),
      signal,
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    throw new Error('无法连接 AI 服务，请检查网络、Base URL 和服务商状态');
  }

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  let data: ModelsResponse | null;
  try {
    data = (await response.json()) as ModelsResponse;
  } catch {
    throw new Error('AI 服务返回了无法解析的响应');
  }

  if (!Array.isArray(data?.data)) {
    throw new Error('该服务不支持获取模型列表，请手动添加模型名称');
  }

  const ids = data.data
    .map((item) => (item as { id?: unknown } | null)?.id)
    .filter((id): id is string => typeof id === 'string' && !!id.trim());

  if (!ids.length) {
    throw new Error('未获取到可用模型，请手动添加模型名称');
  }

  return Array.from(new Set(ids)).sort((a, b) => a.localeCompare(b));
}
