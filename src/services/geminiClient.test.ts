import { afterEach, describe, expect, it, vi } from 'vitest';
import { callGeminiGenerateContent, sanitizeGeminiApiKey } from './geminiClient';

describe('geminiClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('strips whitespace and extracts AQ. key even from a pasted cURL quickstart snippet', () => {
    expect(sanitizeGeminiApiKey('  AQ.Ab8RN6L_testKey123  ')).toBe('AQ.Ab8RN6L_testKey123');
    expect(
      sanitizeGeminiApiKey(
        'curl "https://aiplatform.googleapis.com/..." -H "x-goog-api-key: AQ.Ab8RN6LcKzwFCoyagn4Nmmt6"',
      ),
    ).toBe('AQ.Ab8RN6LcKzwFCoyagn4Nmmt6');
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
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    );
    expect(url).not.toContain('?key=');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'AQ.sample_auth_key_value',
    );
  });

  it('automatically falls back to aiplatform.googleapis.com when AQ. key fails on generativelanguage', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        clone: () => ({ text: async () => '{"error":{"message":"API key not valid"}}' }),
        text: async () => '{"error":{"message":"API key not valid"}}',
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'OK_VERTEX' }] } }],
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const text = await callGeminiGenerateContent({
      apiKey: 'AQ.vertex_express_key_999',
      parts: [{ text: 'ping' }],
    });

    expect(text).toBe('OK_VERTEX');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect((fetchMock.mock.calls[1] as [string])[0]).toBe(
      'https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-3.5-flash-lite:generateContent',
    );
  });
});
