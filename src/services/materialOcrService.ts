import {
  MaterialImageAttachment,
  MaterialPatternEntry,
  MaterialVocabEntry,
  StudyMaterial,
} from '../types/models';
import { getTaipeiDateString } from '../utils/date';

export interface ExtractedMaterialDraft {
  title: string;
  source: StudyMaterial['source'];
  lessonDate: string;
  topicTag: string;
  imageIndices: number[];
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

function sanitizeSource(raw?: string, fallback: StudyMaterial['source'] = '空中英語教室'): StudyMaterial['source'] {
  if (
    raw === '空中英語教室' ||
    raw === '大家說英語' ||
    raw === '彭蒙惠英語' ||
    raw === '商務文章' ||
    raw === '其他教材'
  ) {
    return raw;
  }
  return fallback;
}

/**
 * Sends 1 or multiple uploaded screenshots to Gemini 2.5 Flash Vision.
 * Automatically detects if the screenshots belong to 1 lesson or multiple separate units,
 * splits them cleanly, and extracts Title, Topic Category, Full English Article + Traditional Chinese
 * Translation, Key Vocabulary with IPA/POS/Examples, Grammar Patterns, and Practical TOEIC/Workplace Applications.
 */
export async function extractLessonsFromScreenshots(
  images: MaterialImageAttachment[],
  geminiApiKey: string,
  defaultSource: StudyMaterial['source'] = '空中英語教室',
): Promise<ExtractedMaterialDraft[]> {
  if (!geminiApiKey.trim()) {
    throw new Error('請先填入免費 Gemini API Key 即可啟用上傳後全自動解析。');
  }
  if (images.length === 0) {
    throw new Error('沒有可解析的截圖檔案。');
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

  const today = getTaipeiDateString();
  const prompt = `You are an expert English educator helping a Taiwanese Hardware R&D Engineer preparing for TOEIC 800+ study English magazine screenshots (such as Studio Classroom / English Digest / Let's Talk in English / Advanced).

You are given ${images.length} image(s) indexed 0 to ${images.length - 1} in order.
Analyze ALL images carefully:
- If the images belong to multiple distinct Units / Lessons (e.g., Unit 5 on images 0-1, Unit 6 on images 2-3), split them into separate lesson objects in the "lessons" array and set "imageIndices" to the matching 0-based indices for each lesson.
- If all images belong to the same single lesson, return 1 lesson object with all indices.
- Transcribe the COMPLETE English article/passage/writing samples accurately (do NOT summarize away the article).
- Provide a natural, complete Traditional Chinese (繁體中文) translation of the article.
- Extract ALL highlighted/important vocabulary words and phrases from the pages (including Vocabulary boxes, Word Bank / 字彙庫, Phrases, and key article words) with accurate IPA, POS, Traditional Chinese meaning, English example sentence, and Traditional Chinese translation.
- Extract key grammar highlights / sentence patterns (句型與文法重點).
- Provide 3–4 concrete Traditional Chinese learning & practical application tips tailored to TOEIC 800+ and hardware engineering workplace communication (if there are reading questions on the page, include the correct answers and brief explanation in applications).

Return ONLY valid JSON (no markdown fences) matching this exact schema:
{
  "lessons": [
    {
      "title": "Unit X · English Title（繁體中文標題）",
      "source": "one of: 空中英語教室, 大家說英語, 彭蒙惠英語, 商務文章, 其他教材",
      "lessonDate": "YYYY-MM-DD (infer from magazine date if visible, otherwise ${today})",
      "topicTag": "Short Traditional Chinese category like 商務創業 · 人物傳記 / 科學研究 · 閱讀與文法 / 科技與工程 / 英文寫作 · 文法",
      "imageIndices": [0, 1],
      "articleEn": "Complete English passage(s)",
      "articleZh": "Complete Traditional Chinese translation",
      "keyVocabulary": [
        {
          "word": "word or phrase",
          "ipa": "/IPA/",
          "pos": "v. / n. / adj. / adv. / phr.",
          "meaningZh": "繁體中文解釋",
          "exampleEn": "English example sentence",
          "exampleZh": "繁體中文例句翻譯"
        }
      ],
      "keyPatterns": [
        {
          "pattern": "Grammar / Sentence pattern",
          "explanationZh": "繁體中文解析",
          "exampleEn": "Example sentence",
          "exampleZh": "繁體中文翻譯"
        }
      ],
      "applications": [
        "實用學習重點與 TOEIC / 職場應用 1",
        "實用學習重點與 TOEIC / 職場應用 2",
        "實用學習重點與 TOEIC / 職場應用 3"
      ]
    }
  ]
}`;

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
    throw new Error(`Gemini 自動解析失敗 (HTTP ${resp.status})：${errText.slice(0, 160)}`);
  }

  const data = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(cleaned) as { lessons?: Partial<ExtractedMaterialDraft>[] } | Partial<ExtractedMaterialDraft>;

  const rawLessons = Array.isArray((parsed as { lessons?: unknown }).lessons)
    ? ((parsed as { lessons: Partial<ExtractedMaterialDraft>[] }).lessons)
    : [parsed as Partial<ExtractedMaterialDraft>];

  return rawLessons.map((item, idx) => {
    const validIndices = Array.isArray(item.imageIndices)
      ? item.imageIndices.filter((n) => typeof n === 'number' && n >= 0 && n < images.length)
      : images.map((_, i) => i);

    return {
      title: item.title?.trim() || `${defaultSource} 單元 ${idx + 1} (${today})`,
      source: sanitizeSource(item.source, defaultSource),
      lessonDate:
        typeof item.lessonDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.lessonDate)
          ? item.lessonDate
          : today,
      topicTag: item.topicTag?.trim() || '綜合閱讀',
      imageIndices: validIndices.length > 0 ? validIndices : images.map((_, i) => i),
      articleEn: item.articleEn?.trim() ?? '',
      articleZh: item.articleZh?.trim() ?? '',
      keyVocabulary: Array.isArray(item.keyVocabulary) ? item.keyVocabulary : [],
      keyPatterns: Array.isArray(item.keyPatterns) ? item.keyPatterns : [],
      applications: Array.isArray(item.applications) ? item.applications : [],
    };
  });
}
