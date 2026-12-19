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

type EndpointKind = 'generativelanguage' | 'aiplatform';

const DEFAULT_GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash'];
let activeModelName = DEFAULT_GEMINI_MODELS[0];

// Cache which endpoint succeeded for a given key prefix during this session
const preferredEndpointByKey = new Map<string, EndpointKind>();

/**
 * Cleans pasted API keys: strips whitespace/quotes and even auto-extracts
 * `AQ....` or `AIza...` if the user accidentally pasted the whole "Copy cURL quickstart" snippet.
 */
export function sanitizeGeminiApiKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return '';

  // Auto-extract key if user pasted a full cURL command or key="value"
  const aqMatch = trimmed.match(/AQ\.[A-Za-z0-9._-]+/);
  if (aqMatch) return aqMatch[0];

  const aizaMatch = trimmed.match(/AIza[A-Za-z0-9_-]{20,}/);
  if (aizaMatch) return aizaMatch[0];

  return trimmed.replace(/^["'`]+|["'`]+$/g, '').replace(/\s+/g, '');
}

function buildEndpointUrl(kind: EndpointKind, model: string): string {
  if (kind === 'aiplatform') {
    return `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent`;
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

function maskKeyInfo(apiKey: string): string {
  const prefix = apiKey.slice(0, 6);
  const suffix = apiKey.length > 10 ? apiKey.slice(-4) : '';
  return `開頭 ${prefix}…${suffix}（共 ${apiKey.length} 字元）`;
}

async function sendGeminiRequest(
  kind: EndpointKind,
  model: string,
  apiKey: string,
  parts: GeminiPart[],
  generationConfig: Record<string, unknown>,
): Promise<Response> {
  const endpoint = buildEndpointUrl(kind, model);
  return fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig,
    }),
  });
}

/**
 * Calls Google Gemini REST API using the `x-goog-api-key` header.
 * Supports BOTH standard Google AI Studio keys (`AIza...` / `AQ....` on generativelanguage.googleapis.com)
 * and Vertex AI Express Mode `AQ.` keys (automatic fallback to aiplatform.googleapis.com).
 */
export async function callGeminiGenerateContent(options: GeminiGenerateOptions): Promise<string> {
  const apiKey = sanitizeGeminiApiKey(options.apiKey);
  if (!apiKey) {
    throw new Error('請先填入 Google AI Studio Gemini API Key。');
  }

  const modelCandidates = options.model
    ? [options.model]
    : Array.from(new Set([activeModelName, ...DEFAULT_GEMINI_MODELS]));
  const generationConfig: Record<string, unknown> = {
    temperature: options.temperature ?? 0.2,
  };
  if (options.responseMimeType) {
    generationConfig.responseMimeType = options.responseMimeType;
  }

  let model = modelCandidates[0];
  const primaryKind: EndpointKind = preferredEndpointByKey.get(apiKey) ?? 'generativelanguage';
  let resp = await sendGeminiRequest(primaryKind, model, apiKey, options.parts, generationConfig);
  let usedKind: EndpointKind = primaryKind;

  // If the first model returns 404 (deprecated/unavailable for this user), try the next model candidate
  if (resp.status === 404 && modelCandidates.length > 1) {
    for (let i = 1; i < modelCandidates.length; i += 1) {
      const nextModel = modelCandidates[i];
      const retryResp = await sendGeminiRequest(
        primaryKind,
        nextModel,
        apiKey,
        options.parts,
        generationConfig,
      );
      if (retryResp.ok || retryResp.status !== 404) {
        model = nextModel;
        resp = retryResp;
        break;
      }
    }
  }

  // If an AQ. key gets HTTP 400/401/403 on generativelanguage, automatically try Vertex AI Express Mode endpoint
  if (!resp.ok && apiKey.startsWith('AQ.') && primaryKind === 'generativelanguage') {
    const firstErrClone = await resp.clone().text().catch(() => '');
    if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
      const fallbackResp = await sendGeminiRequest(
        'aiplatform',
        model,
        apiKey,
        options.parts,
        generationConfig,
      );
      if (fallbackResp.ok) {
        resp = fallbackResp;
        usedKind = 'aiplatform';
      } else {
        // Keep the more informative error message
        const fallbackErr = await fallbackResp.text().catch(() => '');
        throw new Error(
          `Gemini API Key 驗證失敗（${maskKeyInfo(apiKey)}）。\n` +
            `• AI Studio 端點回傳 HTTP ${resp.status}：${firstErrClone.slice(0, 140)}\n` +
            `• Vertex AI 端點回傳 HTTP ${fallbackResp.status}：${fallbackErr.slice(0, 140)}\n` +
            `建議：請點輸入框右側「眼睛圖示」確認貼上的金鑰與 AI Studio 一致，或在 AI Studio 點「Create API key」重新建立一組。`,
        );
      }
    }
  }

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    const shortErr = errText.slice(0, 220);

    if (resp.status === 400 && /API key not valid/i.test(errText)) {
      throw new Error(
        `Gemini API Key 驗證失敗 (HTTP 400，${maskKeyInfo(apiKey)})：Google 回報此金鑰無效或已被刪除。請點輸入框右側眼睛圖示檢查內容，或於 AI Studio 重新建立一組 Key。`,
      );
    }
    if (resp.status === 401) {
      throw new Error(
        `Gemini 金鑰尚未生效或權限不足 (HTTP 401，${maskKeyInfo(apiKey)})：剛建立的 AQ. 金鑰可能需要等待約 1 分鐘才會啟用，請稍後再試一次。`,
      );
    }
    if (resp.status === 429) {
      throw new Error(
        'Gemini 免費額度暫時達到每分鐘請求上限 (HTTP 429)：請稍等 30 秒後再點一次「AI 自動解析」。',
      );
    }
    throw new Error(`Gemini API 呼叫失敗 (HTTP ${resp.status})：${shortErr}`);
  }

  preferredEndpointByKey.set(apiKey, usedKind);
  activeModelName = model;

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
      const endpointLabel =
        preferredEndpointByKey.get(apiKey) === 'aiplatform'
          ? 'Vertex AI Express Mode'
          : 'Google AI Studio';
      return {
        ok: true,
        message: `連線成功！已透過 ${endpointLabel} 驗證金鑰（${maskKeyInfo(apiKey)}，模型 ${activeModelName} 運作正常）。`,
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
