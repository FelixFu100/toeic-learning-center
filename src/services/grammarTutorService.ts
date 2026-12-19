import { GrammarChapter, WhiteboardScene } from '../types/models';
import { speechService } from './speechService';

let activeRunId = 0;

export function stopWhiteboardNarration(): void {
  activeRunId += 1;
  speechService.stop();
}

function pickVoiceByLang(langPrefix: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const norm = langPrefix.toLowerCase();
  const exact = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(norm));
  if (exact.length > 0) {
    return (
      exact.find((v) => /meijia|google|samantha|daniel|yating|hsiao|enhanced|natural/i.test(v.name)) ??
      exact[0]
    );
  }
  const base = norm.split('-')[0];
  return voices.find((v) => v.lang.toLowerCase().startsWith(base)) ?? null;
}

function speakSegment(text: string, lang: string, rate: number, runId: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (runId !== activeRunId) {
      resolve(false);
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
      resolve(true);
      return;
    }

    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }

    setTimeout(() => {
      if (runId !== activeRunId) {
        resolve(false);
        return;
      }
      try {
        const utter = new SpeechSynthesisUtterance(text.trim());
        const voice = pickVoiceByLang(lang);
        utter.lang = voice?.lang || lang;
        if (voice) utter.voice = voice;
        utter.rate = Math.max(0.7, Math.min(1.3, rate));
        utter.pitch = 1.0;

        let done = false;
        const finish = (ok: boolean) => {
          if (!done) {
            done = true;
            resolve(ok);
          }
        };

        utter.onend = () => finish(runId === activeRunId);
        utter.onerror = () => finish(false);

        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        window.speechSynthesis.speak(utter);

        // Fallback safety timeout so auto-advance never hangs indefinitely if browser drops onend
        const estMs = Math.max(5000, Math.min(28000, text.length * 260));
        setTimeout(() => finish(runId === activeRunId), estMs);
      } catch {
        resolve(false);
      }
    }, 50);
  });
}

/**
 * Narrates a single whiteboard scene like a guided explainer video:
 * 1) Speaks the Traditional Chinese tutor explanation (zh-TW)
 * 2) Speaks the English demonstration sentence in native English accent (en-US / en-GB)
 */
export async function narrateWhiteboardScene(
  scene: WhiteboardScene,
  options: {
    rate: number;
    englishAccent: 'en-US' | 'en-GB';
    onPhaseChange?: (phase: 'zh' | 'en' | 'idle') => void;
  },
): Promise<boolean> {
  activeRunId += 1;
  const myRun = activeRunId;

  options.onPhaseChange?.('zh');
  const zhOk = await speakSegment(scene.narrationZh, 'zh-TW', Math.min(1.25, options.rate + 0.1), myRun);
  if (!zhOk || myRun !== activeRunId) {
    options.onPhaseChange?.('idle');
    return false;
  }

  if (scene.spokenExampleEn) {
    options.onPhaseChange?.('en');
    const enOk = await speakSegment(scene.spokenExampleEn, options.englishAccent, options.rate, myRun);
    if (!enOk || myRun !== activeRunId) {
      options.onPhaseChange?.('idle');
      return false;
    }
  }

  options.onPhaseChange?.('idle');
  return myRun === activeRunId;
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'tutor';
  content: string;
  createdAt: string;
}

/**
 * Interactive AI Grammar Tutor (AhaBoard-style clear explanation) powered by Gemini 2.5 Flash.
 */
export async function askAiGrammarTutor(
  chapter: GrammarChapter,
  question: string,
  geminiApiKey?: string,
): Promise<string> {
  const cleanedQ = question.trim();
  if (!cleanedQ) return '';

  if (!geminiApiKey?.trim()) {
    return `【離線模式提示】目前尚未填入免費 Gemini API Key，無法連線即時 AI 家教。\n\n先幫您複習本章「${chapter.titleZh}」的核心記憶口訣：\n👉 ${chapter.memorySlogan}\n\n若要啟用互動問答，請到「設定」或「空中英語教材」頁貼上免費 Gemini API Key！`;
  }

  const prompt = `You are an encouraging, crystal-clear AI English Grammar Tutor (like AhaBoard.ai) teaching a Taiwanese Hardware R&D Engineer preparing for TOEIC 600 -> 850+.
Current chapter: ${chapter.titleZh} (${chapter.titleEn})
Chapter core slogan: ${chapter.memorySlogan}
Student question: "${cleanedQ}"

Respond in concise, structured Traditional Chinese (繁體中文):
1. Direct, easy-to-grasp answer (avoid dry academic jargon; use clear logic or engineering analogies when helpful).
2. 1–2 realistic TOEIC or hardware engineering example sentences with Traditional Chinese translations.
3. A 1-line "記憶口訣" at the end.
Keep the response crisp and readable within 220–320 Chinese characters.`;

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiApiKey.trim())}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.35 },
      }),
    },
  );

  if (!resp.ok) {
    throw new Error(`AI 家教暫時無法回應 (HTTP ${resp.status})，請稍後再試。`);
  }

  const data = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '抱歉，我暫時無法生成回覆，請換個方式提問。';
}

/**
 * Generates a custom AhaBoard-style animated whiteboard grammar chapter on demand for any topic!
 */
export async function generateCustomWhiteboardChapter(
  topicQuery: string,
  geminiApiKey: string,
  nextChapterNumber: number,
): Promise<GrammarChapter> {
  if (!geminiApiKey.trim()) {
    throw new Error('請先填入免費 Gemini API Key 才能使用 AI 自訂白板微課程生成功能。');
  }

  const prompt = `You are an AhaBoard.ai-style interactive English grammar course designer for a Taiwanese Hardware R&D Engineer aiming for TOEIC 800+.
Create a concise, crystal-clear animated whiteboard lesson on the grammar topic: "${topicQuery}"

Return ONLY valid JSON (no markdown fences) matching this exact schema:
{
  "titleZh": "Traditional Chinese lesson title",
  "titleEn": "English grammar topic title",
  "category": "Short 4-char Traditional Chinese category",
  "toeicFrequency": "高頻",
  "estimatedMinutes": 2,
  "summaryZh": "1-sentence Traditional Chinese overview",
  "memorySlogan": "1 catchy Traditional Chinese memory hook",
  "scenes": [
    {
      "id": "s1",
      "sceneTitle": "1. 核心概念...",
      "durationSec": 20,
      "visualType": "concept_map",
      "narrationZh": "Warm, easy-to-understand spoken Traditional Chinese explanation (60-90 chars)",
      "spokenExampleEn": "Natural TOEIC or engineering English sentence",
      "keyPoints": ["point 1", "point 2", "point 3"]
    },
    {
      "id": "s2",
      "sceneTitle": "2. 正確 vs. 常見錯誤對比",
      "durationSec": 22,
      "visualType": "comparison",
      "narrationZh": "Spoken Traditional Chinese contrast explanation",
      "spokenExampleEn": "Natural English example",
      "comparison": {
        "leftTitle": "✅ 正確用法",
        "leftItems": ["correct 1", "correct 2"],
        "rightTitle": "❌ 常見陷阱",
        "rightItems": ["wrong 1", "wrong 2"]
      }
    },
    {
      "id": "s3",
      "sceneTitle": "3. 考場記憶口訣",
      "durationSec": 15,
      "visualType": "memory_hook",
      "narrationZh": "Spoken wrap-up and memory hook",
      "formula": "Clear concise formula",
      "formulaCaption": "Short note",
      "memoryHook": "Catchy 1-line Chinese slogan"
    }
  ],
  "miniQuiz": [
    {
      "id": "q1",
      "stemEn": "TOEIC Part 5 style sentence with _____ blank.",
      "options": [
        { "key": "A", "text": "..." },
        { "key": "B", "text": "..." },
        { "key": "C", "text": "..." },
        { "key": "D", "text": "..." }
      ],
      "correctKey": "B",
      "explanationZh": "Clear Traditional Chinese explanation"
    },
    {
      "id": "q2",
      "stemEn": "Second TOEIC Part 5 style sentence with _____ blank.",
      "options": [
        { "key": "A", "text": "..." },
        { "key": "B", "text": "..." },
        { "key": "C", "text": "..." },
        { "key": "D", "text": "..." }
      ],
      "correctKey": "C",
      "explanationZh": "Clear Traditional Chinese explanation"
    }
  ]
}`;

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiApiKey.trim())}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      }),
    },
  );

  if (!resp.ok) {
    throw new Error(`AI 生成白板課程失敗 (HTTP ${resp.status})`);
  }

  const data = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const raw = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(cleaned) as Partial<GrammarChapter>;

  return {
    id: `custom-gram-${Date.now()}`,
    chapterNumber: nextChapterNumber,
    priority: 3,
    titleZh: parsed.titleZh || topicQuery,
    titleEn: parsed.titleEn || topicQuery,
    category: parsed.category || 'AI 客製單元',
    toeicFrequency: '高頻',
    estimatedMinutes: parsed.estimatedMinutes || 2,
    summaryZh: parsed.summaryZh || '',
    memorySlogan: parsed.memorySlogan || '',
    scenes: Array.isArray(parsed.scenes) ? parsed.scenes : [],
    miniQuiz: Array.isArray(parsed.miniQuiz) ? parsed.miniQuiz : [],
    isCustomAi: true,
  };
}
