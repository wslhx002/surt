import {
  buildChatCompletionUrl,
  buildModelsUrl,
  fetchModels,
  sendChatCompletion,
  validateAIConfig,
} from '../src/api';
import type { AIConfig, ChatMessage } from '../src/types';

const config: AIConfig = {
  providerId: 'openai',
  apiKey: 'test-key',
  baseUrl: 'https://api.example.com/v1/',
  model: 'test-model',
};

const messages: ChatMessage[] = [
  { id: '1', role: 'user', content: '你好' },
  { id: '2', role: 'assistant', content: '你好，有什么可以帮你？' },
];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('AI configuration', () => {
  it('builds the chat completion URL without duplicate slashes or paths', () => {
    expect(buildChatCompletionUrl(config.baseUrl)).toBe(
      'https://api.example.com/v1/chat/completions',
    );
    expect(buildChatCompletionUrl('https://api.example.com/v1/chat/completions')).toBe(
      'https://api.example.com/v1/chat/completions',
    );
  });

  it('validates required fields and protocols', () => {
    expect(validateAIConfig({ ...config, apiKey: ' ' })).toBe('请输入 API Key');
    expect(validateAIConfig({ ...config, baseUrl: 'file:///tmp/key' })).toBe(
      'Base URL 仅支持 HTTP 或 HTTPS',
    );
    expect(validateAIConfig({ ...config, baseUrl: 'not a url' })).toContain('有效的 Base URL');
    expect(validateAIConfig(config)).toBeNull();
  });

  it('builds the models URL from either the root or the completions URL', () => {
    expect(buildModelsUrl('https://api.example.com/v1/')).toBe('https://api.example.com/v1/models');
    expect(buildModelsUrl('https://api.example.com/v1/chat/completions')).toBe(
      'https://api.example.com/v1/models',
    );
  });
});

describe('sendChatCompletion', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  it('sends the bearer key, model, and conversation to the provider', async () => {
    jest.mocked(global.fetch).mockResolvedValue(
      jsonResponse({ choices: [{ message: { content: '测试回复' } }] }),
    );

    await expect(sendChatCompletion(config, messages)).resolves.toBe('测试回复');

    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.example.com/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-key',
        },
      }),
    );

    const options = jest.mocked(global.fetch).mock.calls[0][1];
    expect(JSON.parse(options?.body as string)).toEqual({
      model: 'test-model',
      messages: [
        { role: 'user', content: '你好' },
        { role: 'assistant', content: '你好，有什么可以帮你？' },
      ],
      stream: false,
    });
  });

  it.each([
    [401, 'API Key 无效或没有权限，请检查配置'],
    [404, '接口或模型不存在，请检查 Base URL 和模型名称'],
    [429, '请求过于频繁或账户额度不足，请稍后重试'],
  ])('maps HTTP %i to a useful error', async (status, message) => {
    jest.mocked(global.fetch).mockResolvedValue(jsonResponse({}, status));
    await expect(sendChatCompletion(config, messages)).rejects.toThrow(message);
  });

  it('includes provider details for other HTTP errors', async () => {
    jest.mocked(global.fetch).mockResolvedValue(
      jsonResponse({ error: { message: 'Model unavailable' } }, 500),
    );
    await expect(sendChatCompletion(config, messages)).rejects.toThrow(
      '请求失败（HTTP 500）：Model unavailable',
    );
  });

  it('handles network failures without exposing the key', async () => {
    jest.mocked(global.fetch).mockRejectedValue(new Error('socket failed'));
    await expect(sendChatCompletion(config, messages)).rejects.toThrow(
      '无法连接 AI 服务，请检查网络、Base URL 和服务商状态',
    );
  });

  it('rejects invalid successful responses', async () => {
    jest.mocked(global.fetch).mockResolvedValue(jsonResponse({ choices: [] }));
    await expect(sendChatCompletion(config, messages)).rejects.toThrow(
      'AI 服务未返回有效内容，请检查模型是否兼容 Chat Completions',
    );
  });

  it('preserves abort errors so the UI can stop silently', async () => {
    const abortError = new Error('Aborted');
    abortError.name = 'AbortError';
    jest.mocked(global.fetch).mockRejectedValue(abortError);

    await expect(sendChatCompletion(config, messages)).rejects.toMatchObject({
      name: 'AbortError',
    });
  });

  it('merges custom request headers into the request', async () => {
    jest.mocked(global.fetch).mockResolvedValue(
      jsonResponse({ choices: [{ message: { content: 'ok' } }] }),
    );

    await sendChatCompletion(
      { ...config, headers: { 'X-Org-Id': 'my-org' } },
      messages,
    );

    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.example.com/v1/chat/completions',
      expect.objectContaining({
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-key',
          'X-Org-Id': 'my-org',
        },
      }),
    );
  });
});

describe('fetchModels', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  it('requests the model list and returns sorted unique ids', async () => {
    jest.mocked(global.fetch).mockResolvedValue(
      jsonResponse({ data: [{ id: 'b-model' }, { id: 'a-model' }, { id: 'b-model' }] }),
    );

    await expect(fetchModels(config)).resolves.toEqual(['a-model', 'b-model']);
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.example.com/v1/models',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer test-key' }),
      }),
    );
  });

  it('explains when the provider cannot list models', async () => {
    jest.mocked(global.fetch).mockResolvedValue(jsonResponse({ object: 'list' }));
    await expect(fetchModels(config)).rejects.toThrow(
      '该服务不支持获取模型列表，请手动添加模型名称',
    );
  });

  it('surfaces authentication failures', async () => {
    jest.mocked(global.fetch).mockResolvedValue(jsonResponse({}, 401));
    await expect(fetchModels(config)).rejects.toThrow('API Key 无效或没有权限，请检查配置');
  });
});
