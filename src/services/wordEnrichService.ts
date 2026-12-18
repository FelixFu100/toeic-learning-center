import {
  VOCAB_CATEGORIES,
  VocabCategory,
  VocabTier,
  VocabularyItem,
  WordCollocation,
  WordForm,
} from '../types/models';
import { normalizeWord } from '../utils/date';

export interface EnrichedWordDraft {
  word: string;
  ipa: string;
  pos: string;
  meaningZh: string;
  wordFamily: WordForm[];
  collocations: WordCollocation[];
  exampleEn: string;
  exampleZh: string;
  synonyms: string[];
  confusableWords: string[];
  usageNote: string;
  category: VocabCategory;
  tier: VocabTier;
  difficultyLevel: number;
  sourceLabel: string;
  alreadyExists?: boolean;
  existingId?: string;
}

const POS_SHORT_MAP: Record<string, string> = {
  noun: 'n.',
  verb: 'v.',
  adjective: 'adj.',
  adverb: 'adv.',
  preposition: 'prep.',
  conjunction: 'conj.',
  interjection: 'interj.',
  pronoun: 'pron.',
  phrase: 'phr.',
};

function shortenPos(raw: string): string {
  const lower = raw.trim().toLowerCase();
  return POS_SHORT_MAP[lower] ?? raw;
}

function sanitizeCategory(raw?: string): VocabCategory {
  if (!raw) return '商務與辦公室';
  const match = VOCAB_CATEGORIES.find((c) => c === raw.trim());
  return match ?? '商務與辦公室';
}

async function translateEnToZhTw(text: string): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) return '';
  try {
    const resp = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(trimmed)}&langpair=en|zh-TW`,
    );
    if (!resp.ok) return '';
    const json = (await resp.json()) as {
      responseData?: { translatedText?: string };
    };
    const translated = json.responseData?.translatedText?.trim() ?? '';
    if (!translated || translated.toUpperCase().includes('MYMEMORY WARNING')) return '';
    return translated;
  } catch {
    return '';
  }
}

async function fetchDatamuseCollocations(word: string): Promise<string[]> {
  if (word.includes(' ')) return [];
  try {
    const resp = await fetch(
      `https://api.datamuse.com/words?rel_bga=${encodeURIComponent(word)}&max=6`,
    );
    if (!resp.ok) return [];
    const list = (await resp.json()) as Array<{ word: string; score?: number }>;
    const stopWords = new Set(['the', 'a', 'an', 'of', 'to', 'and', 'or', 'in', 'on', 'is', 'was', 'be', 'it', 'that', 'this', 'for', 'with', 'as', 'by']);
    return list
      .map((item) => item.word)
      .filter((w) => w.length > 2 && !stopWords.has(w.toLowerCase()))
      .slice(0, 3)
      .map((follower) => `${word} ${follower}`);
  } catch {
    return [];
  }
}

async function enrichWithGemini(word: string, apiKey: string): Promise<EnrichedWordDraft | null> {
  const prompt = `You are an expert TOEIC & Business English educator for a Taiwanese Hardware R&D Engineer preparing for TOEIC 600->850+.
Given the English word or phrase: "${word}"
Return ONLY a valid JSON object (no markdown fences) with this exact schema:
{
  "word": "normalized English word or phrase",
  "ipa": "/IPA phonetic/",
  "pos": "concise POS like v. or n., v. or phr.",
  "meaningZh": "Traditional Chinese (繁體中文) concise accurate meanings separated by 、",
  "wordFamily": [{ "formWord": "...", "pos": "n.", "meaningZh": "繁體中文" }],
  "collocations": [{ "phraseEn": "common TOEIC/business collocation", "meaningZh": "繁體中文" }],
  "exampleEn": "Natural TOEIC or workplace/engineering English example sentence using the word.",
  "exampleZh": "Natural Traditional Chinese translation of exampleEn.",
  "synonyms": ["syn1", "syn2"],
  "confusableWords": ["word (繁體中文區別)"],
  "usageNote": "Practical Traditional Chinese grammar/usage tip for TOEIC.",
  "category": "one of: 商務與辦公室, 人力資源, 財務與會計, 採購與物流, 製造與品質管理, 科技與工程, 客戶服務, 行銷與業務, 旅遊與交通, 合約及行政管理",
  "tier": "one of: core, business_mid, upper_mid, collocation",
  "difficultyLevel": 720
}`;

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    },
  );

  if (!resp.ok) {
    throw new Error(`Gemini API 呼叫失敗 (HTTP ${resp.status})，將自動切換為免費字典補全。`);
  }

  const data = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(cleaned) as Partial<EnrichedWordDraft>;

  if (!parsed.word || !parsed.meaningZh) return null;

  return {
    word: parsed.word.trim(),
    ipa: parsed.ipa?.trim() ?? '',
    pos: parsed.pos?.trim() || (word.includes(' ') ? 'phr.' : 'n.'),
    meaningZh: parsed.meaningZh.trim(),
    wordFamily: Array.isArray(parsed.wordFamily) ? parsed.wordFamily.slice(0, 4) : [],
    collocations: Array.isArray(parsed.collocations) ? parsed.collocations.slice(0, 3) : [],
    exampleEn: parsed.exampleEn?.trim() ?? '',
    exampleZh: parsed.exampleZh?.trim() ?? '',
    synonyms: Array.isArray(parsed.synonyms) ? parsed.synonyms.slice(0, 4) : [],
    confusableWords: Array.isArray(parsed.confusableWords) ? parsed.confusableWords.slice(0, 3) : [],
    usageNote: parsed.usageNote?.trim() ?? '',
    category: sanitizeCategory(parsed.category),
    tier:
      parsed.tier === 'core' || parsed.tier === 'business_mid' || parsed.tier === 'upper_mid' || parsed.tier === 'collocation'
        ? parsed.tier
        : word.includes(' ')
          ? 'collocation'
          : 'business_mid',
    difficultyLevel:
      typeof parsed.difficultyLevel === 'number'
        ? Math.max(550, Math.min(900, parsed.difficultyLevel))
        : 720,
    sourceLabel: 'Gemini AI 多益專家自動補全',
  };
}

interface FreeDictResponseEntry {
  word: string;
  phonetic?: string;
  phonetics?: Array<{ text?: string }>;
  meanings?: Array<{
    partOfSpeech?: string;
    synonyms?: string[];
    definitions?: Array<{
      definition?: string;
      example?: string;
      synonyms?: string[];
    }>;
  }>;
}

/**
 * Automatically enriches an English word or phrase with IPA, POS, Traditional Chinese meaning,
 * collocations, synonyms, and contextual example sentence + translation.
 * Works completely free out of the box, and upgrades to Gemini AI if an API key is provided.
 */
export async function enrichEnglishWord(
  rawInput: string,
  geminiApiKey?: string,
  existingVocab: VocabularyItem[] = [],
): Promise<EnrichedWordDraft> {
  const cleaned = rawInput.trim().replace(/\s+/g, ' ');
  const norm = normalizeWord(cleaned);

  // 1. Instant match if already in local curated/personal vocabulary
  const existing = existingVocab.find((v) => v.normalizedWord === norm);
  if (existing) {
    return {
      word: existing.word,
      ipa: existing.ipa,
      pos: existing.pos,
      meaningZh: existing.meaningZh,
      wordFamily: existing.wordFamily,
      collocations: existing.collocations,
      exampleEn: existing.exampleEn,
      exampleZh: existing.exampleZh,
      synonyms: existing.synonyms,
      confusableWords: existing.confusableWords,
      usageNote: existing.usageNote,
      category: existing.category,
      tier: existing.tier,
      difficultyLevel: existing.difficultyLevel,
      sourceLabel: '已存在於單字庫（可直接更新或立即練習）',
      alreadyExists: true,
      existingId: existing.id,
    };
  }

  // 2. If user configured a Gemini API key, use Gemini 2.5 Flash for full TOEIC-grade enrichment
  if (geminiApiKey && geminiApiKey.trim()) {
    try {
      const aiResult = await enrichWithGemini(cleaned, geminiApiKey.trim());
      if (aiResult) return aiResult;
    } catch {
      // Gracefully fall back to free dictionary + translation pipeline
    }
  }

  // 3. Free zero-key enrichment: Free Dictionary API + Datamuse + MyMemory zh-TW
  const isPhrase = cleaned.includes(' ');
  let ipa = '';
  let posList: string[] = [];
  let firstDefEn = '';
  let exampleEn = '';
  const synonymsSet = new Set<string>();

  if (!isPhrase) {
    try {
      const dictResp = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleaned.toLowerCase())}`,
      );
      if (dictResp.ok) {
        const entries = (await dictResp.json()) as FreeDictResponseEntry[];
        const entry = entries[0];
        if (entry) {
          ipa =
            entry.phonetic ||
            entry.phonetics?.find((p) => p.text)?.text ||
            '';
          for (const m of entry.meanings ?? []) {
            if (m.partOfSpeech) {
              const short = shortenPos(m.partOfSpeech);
              if (!posList.includes(short)) posList.push(short);
            }
            for (const s of m.synonyms ?? []) synonymsSet.add(s);
            for (const d of m.definitions ?? []) {
              if (!firstDefEn && d.definition) firstDefEn = d.definition;
              if (!exampleEn && d.example) exampleEn = d.example;
              for (const s of d.synonyms ?? []) synonymsSet.add(s);
            }
          }
        }
      }
    } catch {
      // ignore dictionary fetch failure, proceed with translation fallback
    }
  }

  const finalPos = posList.length > 0 ? posList.slice(0, 2).join(', ') : isPhrase ? 'phr.' : 'n.';
  if (!exampleEn) {
    exampleEn = isPhrase
      ? `Our team used "${cleaned}" during the quarterly project review meeting.`
      : `Please make sure to review "${cleaned}" before the upcoming project milestone.`;
  }

  // Parallel free zh-TW translations + Datamuse collocations
  const [wordZh, defZh, exampleZh, rawCollocs] = await Promise.all([
    translateEnToZhTw(cleaned),
    firstDefEn ? translateEnToZhTw(firstDefEn) : Promise.resolve(''),
    translateEnToZhTw(exampleEn),
    fetchDatamuseCollocations(cleaned.toLowerCase()),
  ]);

  const collocations: WordCollocation[] = [];
  if (rawCollocs.length > 0) {
    const translatedCollocs = await Promise.all(rawCollocs.map((c) => translateEnToZhTw(c)));
    rawCollocs.forEach((phrase, idx) => {
      collocations.push({
        phraseEn: phrase,
        meaningZh: translatedCollocs[idx] || '',
      });
    });
  }

  const meaningZh =
    wordZh && wordZh.toLowerCase() !== cleaned.toLowerCase()
      ? wordZh
      : defZh || '（請補充繁體中文解釋）';

  return {
    word: cleaned,
    ipa,
    pos: finalPos,
    meaningZh,
    wordFamily: [],
    collocations,
    exampleEn,
    exampleZh: exampleZh || '',
    synonyms: Array.from(synonymsSet).slice(0, 4),
    confusableWords: [],
    usageNote: firstDefEn ? `英英釋義參考：${firstDefEn}` : '',
    category: '商務與辦公室',
    tier: isPhrase ? 'collocation' : 'business_mid',
    difficultyLevel: 720,
    sourceLabel: '免費線上字典與翻譯自動補全（儲存前可自由微調）',
  };
}
