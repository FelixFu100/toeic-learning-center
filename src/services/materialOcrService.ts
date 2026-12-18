import {
  MaterialImageAttachment,
  MaterialPatternEntry,
  MaterialVocabEntry,
} from '../types/models';

export interface ExtractedMaterialDraft {
  title: string;
  topicTag: string;
  articleEn: string;
  articleZh: string;
  keyVocabulary: MaterialVocabEntry[];
  keyPatterns: MaterialPatternEntry[];
  applications: string[];
}

/**
 * Compresses an uploaded screenshot (from iPhone/Android/MacBook) into a crisp JPEG data URL
 * so it displays clearly offline and syncs cleanly inside Google Drive JSON without bloating.
 */
export function compressImageToDataUrl(
  file: File,
  maxWidth: number = 1280,
  quality: number = 0.78,
): Promise<MaterialImageAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('讀取截圖檔案失敗'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('圖片格式無法解析'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetW = Math.round(img.width * scale);
        const targetH = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            id: crypto.randomUUID(),
            name: file.name,
            dataUrl: String(reader.result),
            uploadedAt: new Date().toISOString(),
          });
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve({
          id: crypto.randomUUID(),
          name: file.name,
          dataUrl: compressed,
          uploadedAt: new Date().toISOString(),
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Uses Gemini 2.5 Flash multimodal vision to OCR & structure Studio Classroom screenshots
 * into Title, English Article, Traditional Chinese Translation, Key Vocabulary, Grammar Patterns, and Applications.
 */
export async function extractMaterialFromScreenshots(
  images: MaterialImageAttachment[],
  geminiApiKey: string,
  sourceName: string = '空中英語教室',
): Promise<ExtractedMaterialDraft> {
  if (!geminiApiKey.trim()) {
    throw new Error('請先於「設定 → AI 智慧補全與教材截圖解析」填入免費 Gemini API Key。');
  }
  if (images.length === 0) {
    throw new Error('請先上傳至少一張教材截圖。');
  }

  const imageParts = images.map((img) => {
    const [header, base64] = img.dataUrl.split(',');
    const mimeMatch = header.match(/data:([^;]+);/);
    return {
      inline_data: {
        mime_type: mimeMatch?.[1] ?? 'image/jpeg',
        data: base64 ?? '',
      },
    };
  });

  const prompt = `You are an English teacher helping a Taiwanese Hardware R&D Engineer study "${sourceName}" (空中英語教室) and prepare for TOEIC 800+.
Read all text from the uploaded教材 screenshot(s) carefully and return ONLY a valid JSON object (no markdown fences) matching this exact schema:
{
  "title": "Lesson title / unit name from the screenshot (include Chinese subtitle if helpful)",
  "topicTag": "Short Traditional Chinese topic tag like 科技與工程 / 商務職場 / 生活文化 / 國際新聞",
  "articleEn": "Complete accurately transcribed English article/dialogue text from the screenshot(s).",
  "articleZh": "Clear, natural Traditional Chinese translation of the full English article.",
  "keyVocabulary": [
    {
      "word": "English word or phrase",
      "ipa": "/IPA/",
      "pos": "v. / n. / adj. / phr.",
      "meaningZh": "Traditional Chinese meaning",
      "exampleEn": "Practical English example sentence (TOEIC or workplace style)",
      "exampleZh": "Traditional Chinese translation"
    }
  ],
  "keyPatterns": [
    {
      "pattern": "Key grammar or sentence pattern from the lesson",
      "explanationZh": "Traditional Chinese explanation",
      "exampleEn": "Practical English example",
      "exampleZh": "Traditional Chinese translation"
    }
  ],
  "applications": [
    "Practical tip 1 in Traditional Chinese on how to apply expressions from this lesson in workplace emails, meetings, or TOEIC reading/listening.",
    "Practical tip 2 ...",
    "Practical tip 3 ..."
  ]
}
Extract 5 to 12 high-value vocabulary words/phrases and 2 to 4 key patterns from the screenshot(s).`;

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiApiKey.trim())}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }, ...imageParts],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    },
  );

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Gemini 截圖解析失敗 (HTTP ${resp.status})：${errText.slice(0, 160)}`);
  }

  const data = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(cleaned) as Partial<ExtractedMaterialDraft>;

  return {
    title: parsed.title?.trim() || `${sourceName} 教材整理`,
    topicTag: parsed.topicTag?.trim() || '綜合閱讀',
    articleEn: parsed.articleEn?.trim() ?? '',
    articleZh: parsed.articleZh?.trim() ?? '',
    keyVocabulary: Array.isArray(parsed.keyVocabulary) ? parsed.keyVocabulary : [],
    keyPatterns: Array.isArray(parsed.keyPatterns) ? parsed.keyPatterns : [],
    applications: Array.isArray(parsed.applications) ? parsed.applications : [],
  };
}
