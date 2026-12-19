export interface GeminiPart {
  text?: string;
  inline_data?: {
    mime_type: string;
    data: string;
  };
}

export interface GeminiGenerateOptions {
  apiKey: string;
  parts: GeminiPart[];
  model?: string;
  temperature?: number;
  responseMimeType?: 'application/json' | 'text/plain';
}

export function sanitizeGeminiApiKey(rawKey: string): string {
  return rawKey.trim().replace(/\s+/g, '');
}

/**
 * Calls Google Gemini REST API using the `x-goog-api-key` header.
 * This natively supports BOTH modern Google AI Studio authorization keys (`AQ....`)
 * and legacy standard API keys (`AIza...`).
 */
export async function callGeminiGenerateContent(options: GeminiGenerateOptions): Promise<string> {
  const apiKey = sanitizeGeminiApiKey(options.apiKey);
  if (!apiKey) {
    throw new Error('請先填入 Google AI Studio Gemini API Key。');
  }

  const model = options.model ?? 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const generationConfig: Record<string, unknown> = {
    temperature: options.temperature ?? 0.2,
  };
  if (options.responseMimeType) {
    generationConfig.responseMimeType = options.responseMimeType;
  }

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: options.parts }],
      generationConfig,
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    const shortErr = errText.slice(0, 220);

    if (resp.status === 400 && /API key not valid/i.test(errText)) {
      throw new Error(
        'Gemini API Key 驗證失敗 (HTTP 400)：請確認已點擊 AI Studio 的「Copy key」完整複製整組金鑰（開頭為 AQ. 或 AIza），且未漏字。',
      );
    }
    if (resp.status === 401) {
      throw new Error(
        'Gemini 金鑰尚未生效或權限不足 (HTTP 401)：剛建立的 AQ. 金鑰可能需要等待約 1 分鐘才會啟用，請稍後再試一次。',
      );
    }
    if (resp.status === 429) {
      throw new Error(
        'Gemini 免費額度暫時達到每分鐘請求上限 (HTTP 429)：請稍等 30 秒後再點一次「AI 自動解析」。',
      );
    }
    throw new Error(`Gemini API 呼叫失敗 (HTTP ${resp.status})：${shortErr}`);
  }

  const data = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

/**
 * Lightweight connectivity test for verifying the user's Gemini API key in Settings.
 */
export async function testGeminiApiKey(
  rawKey: string,
): Promise<{ ok: boolean; message: string }> {
  const apiKey = sanitizeGeminiApiKey(rawKey);
  if (!apiKey) {
    return { ok: false, message: '請先貼上 Gemini API Key 再測試。' };
  }
  try {
    const reply = await callGeminiGenerateContent({
      apiKey,
      parts: [{ text: 'Reply with only the single word: OK' }],
      temperature: 0,
    });
    if (reply.trim()) {
      return {
        ok: true,
        message: `連線成功！已驗證 ${apiKey.startsWith('AQ.') ? 'AQ. 授權金鑰' : 'Gemini API Key'}（gemini-2.5-flash 運作正常）。`,
      };
    }
    return { ok: false, message: '連線有回應但未取得文字，請稍後再試。' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : String(err),
    };
  }
}
