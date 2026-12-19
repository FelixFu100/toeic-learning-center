import { afterEach, describe, expect, it, vi } from 'vitest';
import { callGeminiGenerateContent, sanitizeGeminiApiKey } from './geminiClient';

describe('geminiClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('strips accidental whitespace and newlines from pasted API keys', () => {
    expect(sanitizeGeminiApiKey('  AQ.Ab8RN6L\n  testKey123  ')).toBe('AQ.Ab8RN6LtestKey123');
  });

  it('sends AQ. authorization keys via x-goog-api-key header without query param', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'OK' }] } }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const text = await callGeminiGenerateContent({
      apiKey: 'AQ.sample_auth_key_value',
      parts: [{ text: 'ping' }],
    });

    expect(text).toBe('OK');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    );
    expect(url).not.toContain('?key=');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'AQ.sample_auth_key_value',
    );
  });
});
