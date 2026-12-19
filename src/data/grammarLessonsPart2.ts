import { GrammarChapter } from '../types/models';

/**
 * Priority 3 (Ch 7-11): Core TOEIC Part 5/6/7 expansion chapters —
 * diagnosed first, then drilled adaptively based on Felix's actual performance.
 */
export const GRAMMAR_CHAPTERS_PART_2: GrammarChapter[] = [
  {
    id: 'gram-10-conjunctions-prepositions',
    chapterNumber: 7,
    priority: 3,
    titleZh: '連接詞 vs. 介系詞 vs. 轉折副詞（Priority 3）',
    titleEn: 'Conjunctions vs. Prepositions vs. Transitions',
    category: '邏輯轉折',
    toeicFrequency: '極高頻',
    estimatedMinutes: 3,
    summaryZh: 'TOEIC Part 5/6 頭號失分王！用「後面有沒有動詞」+「標點符號」一眼區分 although、despite 與 however。',
    memorySlogan: '後有主詞動詞選連接詞，後只有名詞選介系詞，分號句點配逗號選轉折副詞！',
    historicalBackgroundZh: '歷史紀錄：待診斷 — TOEIC Part 5/6 邏輯連接高頻考點',
    scenes: [
      {
        id: 'g10-s1',
        sceneTitle: '1. 三大邏輯家族總整理（意思一樣，文法完全不同！）',
        durationSec: 26,
        visualType: 'comparison',
        narrationZh:
          '中文都翻譯成「雖然、因為、在…期間」，但在英文裡要分清楚三大陣營：連接詞後面必須接完整句子（主詞＋動詞）；介系詞後面只能接名詞或 V-ing；轉折副詞不能連接兩句，前面一定要有句點或分號！',
        spokenExampleEn: 'Despite the tight deadline, our team delivered the prototype; however, testing continues.',
        comparison: {
          leftTitle: '✅ 連接詞（後接 S + V 完整子句）',
          leftItems: [
            '雖然：although / though / even though',
            '因為：because / since / as',
            '在…期間：while',
            '如果／除非：if / unless / provided that',
          ],
          rightTitle: '✅ 介系詞（後接名詞 / V-ing）',
          rightItems: [
            '雖然：despite / in spite of',
            '因為：because of / due to / owing to',
            '在…期間：during',
            '萬一／不論：in the event of / regardless of',
          ],
        },
      },
      {
        id: 'g10-s2',
        sceneTitle: '2. 轉折副詞的「分號＋逗號」專屬辨識法',
        durationSec: 22,
        visualType: 'sentence_diagram',
        narrationZh:
          'however、nevertheless、therefore、moreover 都是「副詞」，它們最明顯的特徵就是前面有句點或分號，後面緊跟著一個逗號！',
        spokenExampleEn: 'Component prices rose sharply; nevertheless, our profit margin remained stable.',
        diagramTokens: [
          { text: 'Component prices rose sharply;', role: 'subject', label: '完整句 1 ＋ 分號' },
          { text: 'nevertheless,', role: 'connector', label: '轉折副詞 ＋ 逗號！' },
          { text: 'our profit margin', role: 'highlight', label: '主詞 2' },
          { text: 'remained stable.', role: 'verb', label: '完整句 2' },
        ],
        diagramTranslationZh: '零件價格大幅上漲；儘管如此，我們的毛利率仍維持穩定。',
      },
      {
        id: 'g10-s3',
        sceneTitle: '3. 記憶口訣',
        durationSec: 15,
        visualType: 'memory_hook',
        narrationZh:
          '先數後面有沒有動詞：有主詞動詞找 although / because / while；沒動詞只有名詞找 despite / due to / during；前面有分號後面有逗號找 however / therefore！',
        formula: '連接詞 + (S + V) ｜ 介系詞 + (N / V-ing) ｜ ; [轉折副詞], S + V',
        memoryHook: '「先數動詞再看標點：有動連、無動介、分號逗號找副詞！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g10-q1',
        stemEn: '_____ the unexpected port congestion, the display panels arrived on schedule.',
        options: [
          { key: 'A', text: 'Although' },
          { key: 'B', text: 'Despite' },
          { key: 'C', text: 'However' },
          { key: 'D', text: 'Even though' },
        ],
        correctKey: 'B',
        explanationZh: '空格後方為名詞片語（沒有動詞），需選介系詞 Despite。',
      },
      {
        id: 'g10-q2',
        stemEn: 'The prototype passed EMI testing; _____, minor thermal adjustments are still required.',
        options: [
          { key: 'A', text: 'although' },
          { key: 'B', text: 'despite' },
          { key: 'C', text: 'however' },
          { key: 'D', text: 'because' },
        ],
        correctKey: 'C',
        explanationZh: '空格前為分號 (;)，後為逗號 (,)，專屬於轉折副詞 however。',
      },
      {
        id: 'g10-q3',
        stemEn: 'Please mute your microphone _____ the keynote presentation is in progress.',
        options: [
          { key: 'A', text: 'during' },
          { key: 'B', text: 'while' },
          { key: 'C', text: 'because of' },
          { key: 'D', text: 'prior to' },
        ],
        correctKey: 'B',
        explanationZh: '空格後方有主詞 the keynote presentation 與動詞 is，選連接詞 while。',
      },
    ],
  },

  {
    id: 'gram-02-gerunds-infinitives',
    chapterNumber: 8,
    priority: 3,
    titleZh: '動名詞 (V-ing) 與不定詞 (to V)（Priority 3）',
    titleEn: 'Gerunds vs. Infinitives',
    category: '動詞變化',
    toeicFrequency: '極高頻',
    estimatedMinutes: 3,
    summaryZh: '用「時間方向感（過去經驗 V-ing vs. 未來目標 to V）」與「介系詞 to + V-ing」一次記住多益必考動名詞與不定詞。',
    memorySlogan: 'V-ing 偏向已做過／事實；to V 指向未來目標；介系詞 to 後面永遠接 V-ing！',
    historicalBackgroundZh: '歷史紀錄：待診斷',
    scenes: [
      {
        id: 'g2-s1',
        sceneTitle: '1. 視覺直覺：時間箭頭秒懂 V-ing 與 to V',
        durationSec: 22,
        visualType: 'concept_map',
        narrationZh:
          'to 像向右的箭頭，指向未來計畫或目的；V-ing 像一件已經在進行的事實或習慣。記住：所有介系詞後面百分之百接 V-ing！',
        spokenExampleEn: 'The R&D team decided to redesign the heat sink and avoided using noisy fans.',
        keyPoints: [
          'to V（未來目標 →）：decide, plan, agree, expect, refuse, afford, offer',
          'V-ing（事實經驗 ●）：avoid, postpone, consider, finish, suggest, recommend',
          '介系詞 to + V-ing：look forward to, be committed to, prior to, object to, contribute to',
        ],
      },
      {
        id: 'g2-s2',
        sceneTitle: '2. 介系詞 to + V-ing vs. 不定詞 to + V',
        durationSec: 24,
        visualType: 'comparison',
        narrationZh:
          '多益最常考 look forward to、prior to、be dedicated to 後面要接 V-ing，別一看到 to 就反射選原形動詞！',
        spokenExampleEn: 'We look forward to collaborating with your engineering team on this project.',
        comparison: {
          leftTitle: '✅ 介系詞 to + V-ing',
          leftItems: [
            'look forward to + V-ing',
            'be committed / dedicated to + V-ing',
            'prior to + V-ing',
            'contribute to + V-ing',
          ],
          rightTitle: '✅ 不定詞 to + 原形 V',
          rightItems: [
            'in order to + V',
            'decide / plan / agree to + V',
            'be eligible to + V',
            'enable + O + to + V',
          ],
        },
      },
      {
        id: 'g2-s3',
        sceneTitle: '3. 記憶口訣',
        durationSec: 14,
        visualType: 'memory_hook',
        narrationZh:
          '避免延期考慮建議全接 V-ing；期待致力於別被 to 騙，後面一律接 V-ing！',
        formula: '介系詞 (in / by / prior to / look forward to) + V-ing',
        memoryHook: '「to 指向未來還沒做，V-ing 代表經驗與事實；介系詞後永遠 V-ing！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g2-q1',
        stemEn: 'Due to component shortages, the factory postponed _____ the new smart watch until May.',
        options: [
          { key: 'A', text: 'launch' },
          { key: 'B', text: 'to launch' },
          { key: 'C', text: 'launching' },
          { key: 'D', text: 'launched' },
        ],
        correctKey: 'C',
        explanationZh: 'postpone（延期）後方必須接動名詞 V-ing (launching)。',
      },
      {
        id: 'g2-q2',
        stemEn: 'Our procurement team is looking forward to _____ a long-term partnership with your firm.',
        options: [
          { key: 'A', text: 'establish' },
          { key: 'B', text: 'establishing' },
          { key: 'C', text: 'established' },
          { key: 'D', text: 'establishment' },
        ],
        correctKey: 'B',
        explanationZh: 'look forward to 的 to 是介系詞，且後方有受詞，選動名詞 establishing。',
      },
      {
        id: 'g2-q3',
        stemEn: 'The updated firmware enables the sensor module _____ power consumption by 30 percent.',
        options: [
          { key: 'A', text: 'reduce' },
          { key: 'B', text: 'reducing' },
          { key: 'C', text: 'to reduce' },
          { key: 'D', text: 'reduced' },
        ],
        correctKey: 'C',
        explanationZh: '固定句型 enable + 受詞 + to V，選 to reduce。',
      },
    ],
  },

  {
    id: 'gram-01-relative-pronouns',
    chapterNumber: 9,
    priority: 3,
    titleZh: '關係代名詞與關係子句（Priority 3）',
    titleEn: 'Relative Pronouns (who / which / that / whose / what)',
    category: '子句結構',
    toeicFrequency: '極高頻',
    estimatedMinutes: 3,
    summaryZh: '電路接頭概念秒懂關係代名詞：逗號與介系詞後禁用 that，無先行詞用 what，後接名詞用 whose。',
    memorySlogan: '無前用 what，有逗刪 that，後接名詞秒選 whose！',
    historicalBackgroundZh: '歷史紀錄：待診斷',
    scenes: [
      {
        id: 'g1-s1',
        sceneTitle: '1. 核心概念與結構拆解',
        durationSec: 22,
        visualType: 'sentence_diagram',
        narrationZh:
          '把關係代名詞開頭的子句括號起來，剩下就是主要骨架。who 修飾人，which 修飾物，whose 表所有格，what 本身已含先行詞。',
        spokenExampleEn: 'The prototype which passed the thermal test will enter mass production.',
        diagramTokens: [
          { text: 'The prototype', role: 'subject', label: 'S 主詞（先行詞：物）' },
          { text: 'which', role: 'connector', label: '關代（子句主詞）' },
          { text: 'passed the thermal test', role: 'highlight', label: 'M 修飾子句' },
          { text: 'will enter', role: 'verb', label: 'V 主要動詞' },
          { text: 'mass production.', role: 'object', label: 'O 受詞' },
        ],
        diagramTranslationZh: '通過熱測試的那台原型機即將進入量產。',
      },
      {
        id: 'g1-s2',
        sceneTitle: '2. TOEIC Part 5 三大必殺陷阱對比',
        durationSec: 24,
        visualType: 'comparison',
        narrationZh:
          '逗號後面絕對不能放 that；介系詞後面不能接 that；空格後緊接名詞幾乎就是考所有格 whose；前面沒名詞先行詞選 what！',
        spokenExampleEn: 'The Taipei office, which opened in 2024, employs 120 hardware engineers.',
        comparison: {
          leftTitle: '✅ 正確寫法',
          leftItems: [
            '逗號後用 which / who',
            '介系詞後用 which / whom',
            '所有格 whose + 名詞',
            '前無先行詞用 what',
          ],
          rightTitle: '❌ 扣分地雷',
          rightItems: [
            '逗號後誤用 that',
            '介系詞後誤用 that',
            '所有格誤用 which',
            '名詞後誤用 what',
          ],
        },
      },
      {
        id: 'g1-s3',
        sceneTitle: '3. 記憶口訣',
        durationSec: 14,
        visualType: 'memory_hook',
        narrationZh: '記住這一句，關係代名詞三秒秒殺！',
        formula: '[先行詞] + (who / which / that / whose + N) + 子句',
        memoryHook: '「無前用 what，有逗刪 that，後接名詞秒選 whose！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g1-q1',
        stemEn: 'The new testing laboratory, _____ is equipped with automated sensors, will open next month.',
        options: [
          { key: 'A', text: 'that' },
          { key: 'B', text: 'which' },
          { key: 'C', text: 'what' },
          { key: 'D', text: 'who' },
        ],
        correctKey: 'B',
        explanationZh: '逗號後非限定用法禁用 that，修飾物選 which。',
      },
      {
        id: 'g1-q2',
        stemEn: 'We need to contact the supplier _____ shipment arrived with damaged connectors.',
        options: [
          { key: 'A', text: 'who' },
          { key: 'B', text: 'which' },
          { key: 'C', text: 'whose' },
          { key: 'D', text: 'whom' },
        ],
        correctKey: 'C',
        explanationZh: '空格後緊接名詞 shipment，需選所有格 whose。',
      },
      {
        id: 'g1-q3',
        stemEn: 'The firmware update fixed exactly _____ customers had complained about.',
        options: [
          { key: 'A', text: 'which' },
          { key: 'B', text: 'that' },
          { key: 'C', text: 'what' },
          { key: 'D', text: 'who' },
        ],
        correctKey: 'C',
        explanationZh: '空格前沒有名詞先行詞，選包含先行詞的 what。',
      },
    ],
  },

  {
    id: 'gram-09-participle-clauses',
    chapterNumber: 10,
    priority: 3,
    titleZh: '分詞構句與簡化子句（Priority 3）',
    titleEn: 'Participle Clauses (V-ing / V-p.p.)',
    category: '高階句型',
    toeicFrequency: '高頻',
    estimatedMinutes: 2,
    summaryZh: '句首空格配逗號時，3 秒抓逗號後主詞判斷主動 V-ing 或被動 V-p.p.。',
    memorySlogan: '句首分詞抓逗號後主詞：主動 V-ing，被動 V-p.p.！',
    historicalBackgroundZh: '歷史紀錄：待診斷',
    scenes: [
      {
        id: 'g9-s1',
        sceneTitle: '1. 句首分詞題 3 秒解法',
        durationSec: 22,
        visualType: 'sentence_diagram',
        narrationZh:
          '看到題目開頭是空格、中間有個逗號，立刻抓「逗號後面的真正主詞」，判斷它是主動執行還是被動承受！',
        spokenExampleEn: 'Equipped with redundant power supplies, the server avoids unexpected downtime.',
        diagramTokens: [
          { text: 'Equipped', role: 'connector', label: '被動分詞 V-p.p.（被配備）' },
          { text: 'with redundant power supplies,', role: 'normal', label: '修飾片語' },
          { text: 'the server', role: 'subject', label: 'S 逗號後真主詞！' },
          { text: 'avoids', role: 'verb', label: 'V 主要動詞' },
          { text: 'unexpected downtime.', role: 'object', label: 'O 受詞' },
        ],
        diagramTranslationZh: '配備了備援電源供應器，這台伺服器能避免非預期停機。',
      },
      {
        id: 'g9-s2',
        sceneTitle: '2. 記憶口訣',
        durationSec: 14,
        visualType: 'memory_hook',
        narrationZh: '句首分詞看逗號後主詞，主動 V-ing、被動 V-p.p.，無連接詞不放一般動詞！',
        formula: '[V-ing (主動) / V-p.p. (被動)] ..., S + V',
        memoryHook: '「句首分詞抓逗號後主詞：主動 V-ing，被動 V-p.p.！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g9-q1',
        stemEn: '_____ in 1998, the semiconductor supplier now operates plants in five countries.',
        options: [
          { key: 'A', text: 'Founding' },
          { key: 'B', text: 'Founded' },
          { key: 'C', text: 'Found' },
          { key: 'D', text: 'To founding' },
        ],
        correctKey: 'B',
        explanationZh: '主詞 supplier 是「被創立 (be founded)」，選過去分詞 Founded。',
      },
      {
        id: 'g9-q2',
        stemEn: '_____ closely with firmware engineers, the hardware team resolved the issue early.',
        options: [
          { key: 'A', text: 'Collaborating' },
          { key: 'B', text: 'Collaborated' },
          { key: 'C', text: 'Collaborate' },
          { key: 'D', text: 'Collaboration' },
        ],
        correctKey: 'A',
        explanationZh: '主詞 hardware team 主動執行合作，選現在分詞 Collaborating。',
      },
      {
        id: 'g9-q3',
        stemEn: 'She opened the package quickly, _____ the packing slip inside.',
        options: [
          { key: 'A', text: 'inspect' },
          { key: 'B', text: 'inspected' },
          { key: 'C', text: 'inspecting' },
          { key: 'D', text: 'inspection' },
        ],
        correctKey: 'C',
        explanationZh: '無 and 連接兩動詞時，後方連續主動動作改為分詞構句 inspecting。',
      },
    ],
  },

  {
    id: 'gram-11-modal-verbs',
    chapterNumber: 11,
    priority: 3,
    titleZh: '助動詞與過去推測 (Modal Verbs)（Priority 3）',
    titleEn: 'Modal Verbs & Modal + have + Vpp',
    category: '助動詞',
    toeicFrequency: '高頻',
    estimatedMinutes: 3,
    summaryZh: '針對歷史接觸過的助動詞重新確認：助動詞後接原形動詞、must/should/may 語氣強度，以及 should have + Vpp（本應該卻沒做）的商務用法。',
    memorySlogan: '助動詞後永遠接原形；Modal + have + Vpp 用來講「對過去的推測或懊悔」！',
    historicalBackgroundZh: '歷史紀錄：已接觸相關學習內容 — 需重新診斷確認實際掌握程度',
    scenes: [
      {
        id: 'g11-s1',
        sceneTitle: '1. 助動詞基本鐵律與語氣光譜',
        durationSec: 22,
        visualType: 'concept_map',
        narrationZh:
          '助動詞 (must / should / can / could / may / might / will / would) 後面永遠接「原形動詞」，不受主詞第三人稱單數影響，也不會兩個助動詞連用！',
        spokenExampleEn: 'All contractors must wear safety badges and should report anomalies immediately.',
        keyPoints: [
          '強制義務：must / have to（注意：must not = 嚴禁；don’t have to = 不必）',
          '建議應該：should / ought to',
          '禮貌請求／可能性：could / would / may / might（禮貌度：Could you... > Can you...）',
          '被動搭配：Modal + be + Vpp（如 must be calibrated）',
        ],
      },
      {
        id: 'g11-s2',
        sceneTitle: '2. 進階必考：Modal + have + Vpp（針對過去）',
        durationSec: 24,
        visualType: 'comparison',
        narrationZh:
          '助動詞後面加上 have + Vpp，代表時間拉回「過去」：must have + Vpp 是「過去一定發生了…」；should have + Vpp 是「過去本應該做卻沒做（檢討／遺憾）」，在工程檢討會超級常用！',
        spokenExampleEn: 'We should have ordered backup capacitors earlier to avoid the assembly delay.',
        comparison: {
          leftTitle: '✅ Modal + 原形 V（現在／未來）',
          leftItems: [
            'must check（現在必須檢查）',
            'should review（應該審查）',
            'may delay（可能會延誤）',
          ],
          rightTitle: '✅ Modal + have + Vpp（對過去推測／檢討）',
          rightItems: [
            'must have failed（過去一定故障了：高度推測）',
            'should have tested（本應該先測試卻沒測：遺憾）',
            'could have prevented（原本可以預防的）',
          ],
        },
      },
      {
        id: 'g11-s3',
        sceneTitle: '3. 記憶口訣',
        durationSec: 14,
        visualType: 'memory_hook',
        narrationZh:
          '記住三點：助動詞後永遠原形；must not 是嚴禁、don’t have to 是不必；檢討過去本該做卻沒做用 should have Vpp！',
        formula: 'Modal + 原形 V（現在/未來） ｜ Modal + have + Vpp（過去推測/遺憾）',
        memoryHook: '「助動後必原形；mustn’t 嚴禁、don’t have to 不必；should have p.p. 表本該做卻沒做！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g11-q1',
        stemEn: 'Employees _____ bring personal USB drives into the secure R&D laboratory under any circumstances.',
        options: [
          { key: 'A', text: 'don’t have to' },
          { key: 'B', text: 'must not' },
          { key: 'C', text: 'might not' },
          { key: 'D', text: 'need not' },
        ],
        correctKey: 'B',
        explanationZh: 'under any circumstances（在任何情況下都不可）表嚴格禁止，必選 must not（don’t have to 僅表「不必」）。',
      },
      {
        id: 'g11-q2',
        stemEn: 'The validation team _____ the thermal chamber earlier; now the shipment is delayed by three days.',
        options: [
          { key: 'A', text: 'should book' },
          { key: 'B', text: 'should have booked' },
          { key: 'C', text: 'must book' },
          { key: 'D', text: 'has booked' },
        ],
        correctKey: 'B',
        explanationZh: '表達「過去本應該提早預約卻沒預約，導致現在延誤」，用 should have + Vpp。',
      },
      {
        id: 'g11-q3',
        stemEn: 'Every expense claim exceeding $500 must _____ by a department vice president.',
        options: [
          { key: 'A', text: 'authorize' },
          { key: 'B', text: 'authorized' },
          { key: 'C', text: 'be authorized' },
          { key: 'D', text: 'authorizing' },
        ],
        correctKey: 'C',
        explanationZh: '助動詞 must 後接原形，且報銷申請是被核准，故選被動 be authorized。',
      },
    ],
  },
];
