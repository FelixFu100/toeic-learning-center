import { GrammarChapter } from '../types/models';

/**
 * Priority 1 (Ch 1-3) & Priority 2 (Ch 4-6) tailored specifically to Felix's
 * diagnostic needs & historical learning background.
 */
export const GRAMMAR_CHAPTERS_PART_1: GrammarChapter[] = [
  {
    id: 'gram-03-nouns-countability',
    chapterNumber: 1,
    priority: 1,
    titleZh: '名詞、冠詞與限定詞（Priority 1）',
    titleEn: 'Nouns, Articles & Determiners',
    category: '名詞與限定詞',
    toeicFrequency: '極高頻',
    estimatedMinutes: 4,
    summaryZh: '針對第20課弱點精準拆解：可數／不可數語境差異、a/an/the/零冠詞、few/little、another/other/the other 與 a number of / the number of。',
    memorySlogan: '總稱大類不可數（不加 a、不加 s），單數可數絕不裸奔；other 家族看「有沒有指定範圍」！',
    historicalBackgroundZh: '歷史紀錄：第20課首輪 55 分 — 目前最高優先補強項目',
    scenes: [
      {
        id: 'g3-s1',
        sceneTitle: '1. TOEIC 必背不可數名詞＋「語境可數性差異」',
        durationSec: 25,
        visualType: 'concept_map',
        narrationZh:
          '英文裡代表「一整類集合或抽象總稱」的名詞不可數：information、equipment、advice、furniture、luggage、research、feedback、progress、accommodation。但注意語境差異：experience 表「工作經驗」不可數，表「某次親身經歷」就可數！',
        spokenExampleEn: 'We need reliable equipment and valuable feedback before finalizing the research.',
        keyPoints: [
          '必背不可數（無 a、無 s）：information, equipment, advice, furniture, luggage, research, feedback, progress, accommodation',
          '語境切換 ①：experience（經驗：不可數）vs. an unforgettable experience（一次經歷：可數）',
          '語境切換 ②：work（工作：不可數）vs. works of art（藝術作品：可數）；paper（紙：不可數）vs. a research paper（論文：可數）',
          '不規則複數必認：criterion → criteria、datum → data、analysis → analyses、phenomenon → phenomena',
        ],
      },
      {
        id: 'g3-s2',
        sceneTitle: '2. 冠詞 (a / an / the / 零冠詞) 與數量限定詞對照',
        durationSec: 26,
        visualType: 'comparison',
        narrationZh:
          '冠詞核心邏輯很單純：首次提到且不特定的單數可數名詞用 a/an；雙方都知道指哪一個（特定對象）用 the；泛指複數或不可數概念用零冠詞。另外注意 few/little 帶否定意味「幾乎沒有」，加了 a 才變「有一點」！',
        spokenExampleEn: 'A few engineers reviewed the updated specs, leaving little room for error.',
        comparison: {
          leftTitle: '✅ 複數可數名詞專用',
          leftItems: [
            'many / several / most + 複數N',
            'a few（有一些）vs. few（幾乎沒有，否定）',
            'a number of + 複數N + 複數V（一些）',
            'the number of + 複數N + 單數V（…的數量）',
            'one of the + 複數N + 單數V（其中之一）',
          ],
          rightTitle: '✅ 不可數名詞 & 單數限定詞',
          rightItems: [
            'much / a great deal of + 不可數N',
            'a little（有一點）vs. little（幾乎沒有，否定）',
            'each / every + 單數可數N + 單數V',
            'both（兩者都 + 複數）vs. either / neither（單數）',
            'some（肯定/禮貌請求）vs. any（否定/疑問/任何）',
          ],
        },
      },
      {
        id: 'g3-s3',
        sceneTitle: '3. 最容易混亂：another / other / others / the other / the others',
        durationSec: 24,
        visualType: 'sentence_diagram',
        narrationZh:
          '用兩條規則秒殺 other 家族：有沒有加 the 代表「範圍有沒有封閉（剩下的全部）」；有沒有加 s 代表「後面不接名詞，自己當代名詞」。所以兩者中的另一個一定是 the other，三者以上不特定另一個是 another！',
        spokenExampleEn: 'One power module failed the stress test, while the other operated normally.',
        diagramTokens: [
          { text: 'another + 單數N', role: 'connector', label: '三者以上「不特定另一個」' },
          { text: 'the other (+ 單數N)', role: 'subject', label: '兩者中「特定另一個」' },
          { text: 'other + 複數N', role: 'highlight', label: '其他（形容詞，後接N）' },
          { text: 'others / the others', role: 'verb', label: '代名詞（後面不接N！）' },
        ],
        diagramTranslationZh: '一顆電源模組未通過壓力測試，而另一顆則正常運作。',
      },
      {
        id: 'g3-s4',
        sceneTitle: '4. 考場記憶口訣',
        durationSec: 16,
        visualType: 'memory_hook',
        narrationZh:
          '做題三檢查：先看名詞可數不可數，再看前面有沒有缺冠詞或限定詞，最後看數量詞有沒有對應正確的單複數！',
        formula: '限定詞 (a/the/each/another) + 單數可數N ｜ (無 a、無 s) 不可數N',
        formulaCaption: 'one of + the + 複數N + 單數V ｜ another (不特定) vs. the other (範圍內最後一個)',
        memoryHook: '「總稱不可數無 a 無 s；a few 肯定、few 否定；範圍封閉加 the，不接名詞加 s！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g3-q1',
        stemEn: 'We received valuable _____ from pilot customers regarding the new tablet enclosure.',
        options: [
          { key: 'A', text: 'feedbacks' },
          { key: 'B', text: 'a feedback' },
          { key: 'C', text: 'feedback' },
          { key: 'D', text: 'many feedback' },
        ],
        correctKey: 'C',
        explanationZh: 'feedback 為不可數名詞，不可加 -s、不可加 a、也不可用 many 修飾。',
      },
      {
        id: 'g3-q2',
        stemEn: 'Two prototypes were shipped to Munich; one passed EMI testing, but _____ required shielding.',
        options: [
          { key: 'A', text: 'another' },
          { key: 'B', text: 'the other' },
          { key: 'C', text: 'others' },
          { key: 'D', text: 'other' },
        ],
        correctKey: 'B',
        explanationZh: '範圍明確只有「兩台原型機 (Two prototypes)」，其中一台用 one，剩下特定另一台必用 the other。',
      },
      {
        id: 'g3-q3',
        stemEn: 'The number of certified suppliers in Southeast Asia _____ increased by 25% this year.',
        options: [
          { key: 'A', text: 'have' },
          { key: 'B', text: 'has' },
          { key: 'C', text: 'are' },
          { key: 'D', text: 'were' },
        ],
        correctKey: 'B',
        explanationZh: 'The number of + 複數名詞 強調「這個總數」，搭配單數動詞 has。',
      },
    ],
  },

  {
    id: 'gram-05-parts-of-speech',
    chapterNumber: 2,
    priority: 1,
    titleZh: '詞性辨識與句子結構（Priority 1）',
    titleEn: 'Parts of Speech, Sentence Patterns & Word Families',
    category: '詞性與結構',
    toeicFrequency: '極高頻',
    estimatedMinutes: 4,
    summaryZh: '透過空格前後的 S / V / O / C / M 句子結構 5 秒判斷詞性，搭配 TOEIC 必背四大同字根詞性家族完整解析。',
    memorySlogan: '先找主要動詞切出 S / V / O / C，再看空格前後兩字鎖定詞性！',
    historicalBackgroundZh: '歷史紀錄：待診斷 — TOEIC Part 5 最高占比搶分核心',
    wordFamilies: [
      {
        root: 'success（成功）',
        forms: [
          { word: 'success', pos: 'n.', meaningZh: '成功、成功事例', usageNote: '放主詞/受詞/介系詞後：a great success' },
          { word: 'succeed', pos: 'v.', meaningZh: '成功（不及物：succeed in）', usageNote: '接介系詞 in + V-ing，絕不直接接受詞' },
          { word: 'successful', pos: 'adj.', meaningZh: '成功的', usageNote: '修飾名詞或放 be/remain 後：a successful launch' },
          { word: 'successfully', pos: 'adv.', meaningZh: '成功地', usageNote: '修飾動詞：successfully completed' },
        ],
      },
      {
        root: 'efficiency（效率）',
        forms: [
          { word: 'efficiency', pos: 'n.', meaningZh: '效率（不可數）', usageNote: 'improve power efficiency' },
          { word: 'efficient', pos: 'adj.', meaningZh: '有效率的', usageNote: 'an efficient workflow' },
          { word: 'efficiently', pos: 'adv.', meaningZh: '有效率地', usageNote: 'operate efficiently' },
        ],
      },
      {
        root: 'qualify（符合資格）',
        forms: [
          { word: 'qualification', pos: 'n.', meaningZh: '資格、學經歷條件', usageNote: 'meet the qualifications' },
          { word: 'qualify', pos: 'v.', meaningZh: '使具備資格；符合資格 (qualify for)', usageNote: 'qualify for reimbursement' },
          { word: 'qualified', pos: 'adj.', meaningZh: '合格的、具備資格的', usageNote: 'qualified applicants（勿誤用 qualifying）' },
        ],
      },
      {
        root: 'apply（申請／應用）',
        forms: [
          { word: 'application', pos: 'n.', meaningZh: '申請書；應用程式', usageNote: 'submit an application（物）' },
          { word: 'applicant', pos: 'n.', meaningZh: '申請人、求職者', usageNote: 'all applicants（人！常與 application 混淆）' },
          { word: 'apply', pos: 'v.', meaningZh: '申請 (apply for)；套用 (apply to)', usageNote: 'apply for a position' },
          { word: 'applicable', pos: 'adj.', meaningZh: '適用的', usageNote: 'applicable regulations' },
        ],
      },
    ],
    scenes: [
      {
        id: 'g5-s1',
        sceneTitle: '1. 五大基本句型與 S / V / O / C / M 結構拆解',
        durationSec: 24,
        visualType: 'sentence_diagram',
        narrationZh:
          '英文句子不管多長，拆開來都只有五個元件：主詞 S、動詞 V、受詞 O、補語 C（補充說明主詞或受詞的狀態），以及修飾語 M（介系詞片語或副詞）。先找到主要動詞，空格缺什麼元件就立刻知道要填什麼詞性！',
        spokenExampleEn: 'The new optical sensor has significantly improved manufacturing efficiency in our plant.',
        diagramTokens: [
          { text: 'The new optical sensor', role: 'subject', label: 'S 主詞（冠+形+名）' },
          { text: 'has', role: 'verb', label: '助動詞' },
          { text: 'significantly', role: 'connector', label: 'M 副詞（夾在助動與 p.p. 中）' },
          { text: 'improved', role: 'verb', label: 'V 主要動詞' },
          { text: 'manufacturing efficiency', role: 'object', label: 'O 受詞（複合名詞）' },
          { text: 'in our plant.', role: 'normal', label: 'M 介系詞片語修飾語' },
        ],
        diagramTranslationZh: '新款光學感測器已顯著提升我們工廠的製造效率。',
      },
      {
        id: 'g5-s2',
        sceneTitle: '2. 四大黃金空格位置公式與字尾雷達',
        durationSec: 25,
        visualType: 'formula',
        narrationZh:
          '背下四個黃金位置：冠詞或所有格與名詞之間填形容詞；介系詞後面結尾填名詞；have 或 be 與過去分詞中間夾空格填副詞；動詞 make / keep / find + 受詞 + 形容詞補語 C！',
        spokenExampleEn: 'All qualified applicants must submit their application forms prior to Friday.',
        formula: '① a/the + [adj.] + N   ② 介系詞 + [N]   ③ have/be + [adv.] + p.p.   ④ make + O + [adj. 補語]',
        formulaCaption: '名詞字尾：-tion / -ment / -ity / -ance / -al(approval) ｜ 形容詞：-ive / -able / -ful / -ous',
      },
      {
        id: 'g5-s3',
        sceneTitle: '3. 同字根詞性家族陷阱（人 vs. 物、-al 名詞）',
        durationSec: 22,
        visualType: 'comparison',
        narrationZh:
          '多益進階題會把兩個都是「名詞」的選項放一起考你語意：例如 applicant 是「人」、application 是「申請表」；另外 approval、proposal、renewal、arrival 雖以 -al 結尾卻是名詞；timely、costly、quarterly 雖以 -ly 結尾卻是形容詞！',
        spokenExampleEn: 'The manager’s timely approval enabled the team to succeed in meeting the deadline.',
        comparison: {
          leftTitle: '✅ 必認「人 vs. 物」雙名詞',
          leftItems: [
            'applicant（申請人）vs. application（申請表）',
            'representative（業務代表）vs. representation（代表權）',
            'inspector（稽查員）vs. inspection（檢查作業）',
            'competitor（競爭者）vs. competition（競爭）',
          ],
          rightTitle: '✅ 必認「反直覺字尾」',
          rightItems: [
            '-al 卻是名詞：approval / proposal / renewal / arrival',
            '-ly 卻是形容詞：timely / costly / quarterly / friendly',
            'succeed（動詞）須配 in；不可直接 succeed a task',
          ],
        },
      },
      {
        id: 'g5-s4',
        sceneTitle: '4. 考場 5 秒解題口訣',
        durationSec: 15,
        visualType: 'memory_hook',
        narrationZh:
          '考場看到同字根四選一：先看空格左右兩字判斷結構位置，再辨認字尾，遇雙名詞立刻檢查主詞是人還是物！',
        memoryHook: '「冠形名、動副夾、介名結尾；先看結構再認字尾，雙名詞辨人與物！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g5-q1',
        stemEn: 'All _____ for the embedded firmware position must submit a technical portfolio.',
        options: [
          { key: 'A', text: 'apply' },
          { key: 'B', text: 'applications' },
          { key: 'C', text: 'applicants' },
          { key: 'D', text: 'applicable' },
        ],
        correctKey: 'C',
        explanationZh: '後文動作 submit a portfolio 的執行者必須是「人」，故在雙名詞中選 applicants（申請人）。',
      },
      {
        id: 'g5-q2',
        stemEn: 'The new optical sensor has _____ reduced calibration errors on the assembly line.',
        options: [
          { key: 'A', text: 'dramatic' },
          { key: 'B', text: 'dramatically' },
          { key: 'C', text: 'drama' },
          { key: 'D', text: 'dramatize' },
        ],
        correctKey: 'B',
        explanationZh: 'has ___ reduced 夾在助動詞與過去分詞之間，修飾動詞需選副詞 dramatically。',
      },
      {
        id: 'g5-q3',
        stemEn: 'Redesigning the power rail made the entire system significantly more _____.',
        options: [
          { key: 'A', text: 'efficiency' },
          { key: 'B', text: 'efficiently' },
          { key: 'C', text: 'efficient' },
          { key: 'D', text: 'efficiencies' },
        ],
        correctKey: 'C',
        explanationZh: '第五句型 make + O (the entire system) + C（形容詞補語），故選形容詞 efficient。',
      },
    ],
  },

  {
    id: 'gram-07-verb-tenses',
    chapterNumber: 3,
    priority: 1,
    titleZh: '十二時態混合應用與時間軸（Priority 1）',
    titleEn: 'Mixed 12 Tenses: Timeline, Sequence & Aspect',
    category: '時態混合',
    toeicFrequency: '極高頻',
    estimatedMinutes: 4,
    summaryZh: '針對您的過去完成式 (65→30→80)、過去完成進行式 (40分待重診) 與 12 時態混合 (70分) 強化：用參考時間點、先後順序與狀態動詞精準解題，不靠硬猜關鍵字。',
    memorySlogan: '先鎖「參考時間點」，再判「先發生 (完成) 還是進行中 (進行)」，狀態動詞絕不寫進行式！',
    historicalBackgroundZh: '歷史紀錄：第16課過去完成 65→30→80；第17課過去完成進行 40分待重診；12時態整合 70分；第15/18/19課補強 100分需間隔複習',
    scenes: [
      {
        id: 'g7-s1',
        sceneTitle: '1. 過去完成 (had + p.p.) vs. 過去簡單式：關鍵在「兩個過去事件的先後」',
        durationSec: 26,
        visualType: 'sentence_diagram',
        narrationZh:
          '不要看到過去時間就亂填 had + p.p.！過去完成式一定要有「一個過去參考點（過去簡單式）」存在，用來標記「在那個過去點之前就已經發生的更早事件（過去的過去）」。如果只有單一過去事件，直接用過去簡單式就好！',
        spokenExampleEn: 'By the time the client arrived, our engineers had already resolved the thermal issue.',
        diagramTokens: [
          { text: 'By the time the client arrived,', role: 'connector', label: '過去參考點（較晚發生：過去式）' },
          { text: 'our engineers', role: 'subject', label: 'S 主詞' },
          { text: 'had already resolved', role: 'verb', label: '更早完成（過去完成式 had + p.p.）' },
          { text: 'the thermal issue.', role: 'object', label: 'O 受詞' },
        ],
        diagramTranslationZh: '在客戶抵達之前，我們的工程師早就已經解決了散熱問題。',
      },
      {
        id: 'g7-s2',
        sceneTitle: '2. 完成式 (結果) vs. 完成進行式 (持續過程) ＋ 狀態動詞鐵律',
        durationSec: 28,
        visualType: 'comparison',
        narrationZh:
          '這是您第 16、17 課最需要釐清的重點：完成式強調「已經達成的結果或次數」；完成進行式強調「動作在參考時間點之前一路持續了多久」。但注意：know、own、believe、consist、belong 這類「狀態動詞」沒有進行動作，絕不能用進行式！',
        spokenExampleEn: 'She had been debugging the firmware for six hours before she finally found the root cause.',
        comparison: {
          leftTitle: '✅ 完成式（強調結果／次數／狀態動詞）',
          leftItems: [
            'Present Perfect：We have tested 30 units so far.（已測完30台結果）',
            'Past Perfect：He had known the vendor for years.（know 狀態動詞禁用進行）',
            'Future Perfect：By Friday, we will have finalized the BOM.（完成結果）',
          ],
          rightTitle: '✅ 完成進行式（強調持續過程＋一段時間）',
          rightItems: [
            'Present Perfect Cont.：We have been running tests since 8 AM.（仍在測）',
            'Past Perfect Cont.：They had been negotiating for months before signing.（簽約前持續談判）',
            'Future Perfect Cont.：By June, I will have been working here for 5 years.',
          ],
        },
      },
      {
        id: 'g7-s3',
        sceneTitle: '3. by vs. until vs. by the time ＋ 未來時間副詞子句',
        durationSec: 24,
        visualType: 'formula',
        narrationZh:
          '精準區分三個高頻時間介系詞：by 是「截止點前完成（配完成式或單次動作）」；until 是「一路持續到某時點為止（配持續動詞）」；by the time 是連接詞，後面如果接現在式表未來，主句必用未來完成式 will have + p.p.！',
        spokenExampleEn: 'Please submit the report by Friday, and keep the test bench running until 6 PM.',
        formula: 'by + 截止點（完成動作） ｜ until + 終點（持續動作） ｜ By the time + 現在式, will have p.p.',
        formulaCaption: '時間/條件副詞子句 (when / before / after / as soon as / if) 內禁用 will，一律用現在式代未來！',
      },
      {
        id: 'g7-s4',
        sceneTitle: '4. 十二時態混合 3 步判斷流程',
        durationSec: 16,
        visualType: 'memory_hook',
        narrationZh:
          '遇到混合時態題按三步驟做：第一步鎖定參考時間點（過去／現在／未來）；第二步看是一次完成結果還是持續過程；第三步檢查是不是狀態動詞或時間副詞子句禁 will！',
        memoryHook: '「一鎖參考點、二判結果(完成)或過程(進行)、三查狀態動詞與禁 will 子句！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g7-q1',
        stemEn: 'Before the automated tester broke down yesterday, it _____ continuously for 48 hours.',
        options: [
          { key: 'A', text: 'ran' },
          { key: 'B', text: 'has been running' },
          { key: 'C', text: 'had been running' },
          { key: 'D', text: 'will have been running' },
        ],
        correctKey: 'C',
        explanationZh: '過去參考點是 yesterday broke down，在此之前「持續運轉了 48 小時」，符合過去完成進行式 had been running。',
      },
      {
        id: 'g7-q2',
        stemEn: 'By the time the new plant opens next quarter, engineers _____ all optical sensors.',
        options: [
          { key: 'A', text: 'calibrated' },
          { key: 'B', text: 'will have calibrated' },
          { key: 'C', text: 'have calibrated' },
          { key: 'D', text: 'had calibrated' },
        ],
        correctKey: 'B',
        explanationZh: 'By the time + 現在簡單式 opens 表未來截止點，主句強調屆時已完成結果，選未來完成式 will have calibrated。',
      },
      {
        id: 'g7-q3',
        stemEn: 'Dr. Lin _____ the supplier’s chief engineer for over a decade before they launched this joint venture.',
        options: [
          { key: 'A', text: 'had been knowing' },
          { key: 'B', text: 'had known' },
          { key: 'C', text: 'has known' },
          { key: 'D', text: 'knows' },
        ],
        correctKey: 'B',
        explanationZh: 'know 是狀態動詞不可用進行式 (had been knowing 錯)，且發生在過去式 launched 之前，故選過去完成式 had known。',
      },
    ],
  },

  {
    id: 'gram-08-passive-voice',
    chapterNumber: 4,
    priority: 2,
    titleZh: '主動與被動語態深度釐清（Priority 2）',
    titleEn: 'Active vs. Passive Voice, Vpp Adjectives & Intransitive Verbs',
    category: '動詞語態',
    toeicFrequency: '極高頻',
    estimatedMinutes: 4,
    summaryZh: '專門解答您的核心疑問：Vpp 一定是形容詞嗎？be + Vpp 一定是被動嗎？比較 was broken / is broken、marry / be married to、以及為何不能寫 has been occurred。',
    memorySlogan: 'be + Vpp 可能是「被動動作」也可能是「狀態形容詞」；不及物動詞 (occur/happen) 永遠無被動！',
    historicalBackgroundZh: '歷史紀錄：已學習並測驗 — 針對及物/不及物、過去分詞、形容詞與被動語態差異深度補強',
    scenes: [
      {
        id: 'g8-s1',
        sceneTitle: '1. 破除迷思：Vpp 不一定是形容詞，be + Vpp 也不一定是被動動作！',
        durationSec: 28,
        visualType: 'comparison',
        narrationZh:
          '先直接回答您的兩個核心疑問：第一，Vpp（過去分詞）有「三種身分」——跟 have 合體是完成式主動動作，跟 be 合體可能是被動動作，單獨修飾名詞或放連綴動詞後則是狀態形容詞。第二，be + Vpp 要看語境強調「動作過程」還是「目前狀態」！',
        spokenExampleEn: 'The device was broken during shipping, so right now the device is broken.',
        comparison: {
          leftTitle: '🔧 被動「動作」（強調誰做／何時發生）',
          leftItems: [
            'The device was broken by a technician yesterday.（昨天被弄壞：動作）',
            'They married in 2020. / John married Mary.（marry 直接接受詞：結婚動作）',
            'The board is being tested right now.（進行被動：be being + Vpp）',
            'The report has been reviewed.（完成被動：have/has been + Vpp）',
          ],
          rightTitle: '📌 過去分詞「狀態形容詞」（強調結果狀態）',
          rightItems: [
            'The device is broken.（這台裝置目前是壞的：狀態形容詞）',
            'John is married to Mary.（已婚狀態，固定配介系詞 to！）',
            'Customers are satisfied with the service.（感到滿意的：情緒狀態）',
            'Safety goggles are required / necessary in the lab.（必要的狀態）',
          ],
        },
      },
      {
        id: 'g8-s2',
        sceneTitle: '2. 為什麼絕不能寫 "The incident has been occurred"？',
        durationSec: 25,
        visualType: 'sentence_diagram',
        narrationZh:
          '要構成被動語態，原本的動詞必須是「及物動詞（後面要有受詞）」，才能把受詞搬到前面當主詞！像 occur、happen、take place、take effect、consist of、deteriorate 都是「不及物動詞」，天生沒有受詞可以搬，所以永遠只能用主動語態！',
        spokenExampleEn: 'An unexpected voltage surge occurred during overnight testing.',
        diagramTokens: [
          { text: 'An unexpected surge', role: 'subject', label: 'S 主詞（事件本身）' },
          { text: 'occurred', role: 'verb', label: 'V 不及物動詞（無受詞 → 禁被動！）' },
          { text: 'during overnight testing.', role: 'normal', label: 'M 時間介系詞片語' },
        ],
        diagramTranslationZh: '夜間測試期間發生了一起非預期的電壓突波。（❌ 絕不可寫 was occurred / has been occurred）',
      },
      {
        id: 'g8-s3',
        sceneTitle: '3. 各時態被動公式＋interested / satisfied / required 辨析',
        durationSec: 24,
        visualType: 'formula',
        narrationZh:
          '記住常考的三個進階被動結構：助動詞被動 Modal + be + Vpp、完成被動 have/has been + Vpp、進行被動 be being + Vpp。另外情緒分詞 interested/satisfied 形容「人感到…」，interesting/satisfying 形容「事物令人…」。',
        spokenExampleEn: 'All oscilloscope probes must be calibrated, and the new bench is currently being inspected.',
        formula: 'Modal + be + Vpp ｜ have/has been + Vpp ｜ is/are being + Vpp',
        formulaCaption: '雙受詞動詞 (give/offer/send) 變被動後仍可能保留第二個受詞：Staff were offered a bonus.',
      },
      {
        id: 'g8-s4',
        sceneTitle: '4. 考場 3 秒判斷口訣',
        durationSec: 15,
        visualType: 'memory_hook',
        narrationZh:
          '遇到動詞題先查是不是不及物黑名單（occur / happen / take effect / consist of），不是黑名單再看空格後有沒有受詞，沒受詞多半選被動！',
        memoryHook: '「先排除 occur/happen/take effect 不及物；再看後無受詞選 be+Vpp，區分動作與狀態！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g8-q1',
        stemEn: 'A minor signal interference _____ during the prototype’s initial EMI scan.',
        options: [
          { key: 'A', text: 'was occurred' },
          { key: 'B', text: 'has been occurred' },
          { key: 'C', text: 'occurred' },
          { key: 'D', text: 'is occurring by' },
        ],
        correctKey: 'C',
        explanationZh: 'occur 為不及物動詞，沒有受詞可轉被動，絕不可寫 was/has been occurred，選主動 occurred。',
      },
      {
        id: 'g8-q2',
        stemEn: 'The cleanroom air filters are currently _____ by certified maintenance technicians.',
        options: [
          { key: 'A', text: 'replacing' },
          { key: 'B', text: 'being replaced' },
          { key: 'C', text: 'been replaced' },
          { key: 'D', text: 'replace' },
        ],
        correctKey: 'B',
        explanationZh: 'currently 表「目前正在」，濾網是「正在被更換」，故用現在進行被動 are being replaced。',
      },
      {
        id: 'g8-q3',
        stemEn: 'Management was deeply _____ with the substantial improvement in factory yield rates.',
        options: [
          { key: 'A', text: 'satisfying' },
          { key: 'B', text: 'satisfy' },
          { key: 'C', text: 'satisfied' },
          { key: 'D', text: 'satisfaction' },
        ],
        correctKey: 'C',
        explanationZh: '管理層（人）對良率提升「感到滿意」，且搭配介系詞 with，選過去分詞狀態形容詞 satisfied。',
      },
    ],
  },

  {
    id: 'gram-04-subject-verb-agreement',
    chapterNumber: 5,
    priority: 2,
    titleZh: '主詞與動詞一致性（Priority 2）',
    titleEn: 'Subject-Verb Agreement & Clause Filtering',
    category: '句子骨架',
    toeicFrequency: '極高頻',
    estimatedMinutes: 3,
    summaryZh: '工程師濾波鎖主詞法：涵蓋介系詞干擾、Each/Every/Neither、集合名詞、關係子句動詞一致、There is/are 與 A/The number of。',
    memorySlogan: '介系詞片語全濾掉；關係子句動詞看先行詞；There is/are 往後找真主詞！',
    historicalBackgroundZh: '歷史紀錄：待診斷 — 搭配名詞單複數與關係子句重點補強',
    scenes: [
      {
        id: 'g4-s1',
        sceneTitle: '1. 濾波鎖主詞法：剔除中間修飾語＋關係子句一致性',
        durationSec: 24,
        visualType: 'sentence_diagram',
        narrationZh:
          '主詞和動詞之間常夾著長串介系詞片語（of / with / along with / in addition to），全部括號濾掉就能鎖定真主詞。另外在關係子句裡，關係代名詞後面的動詞要配合「前面那個先行詞」的單複數！',
        spokenExampleEn: 'The engineers who work on this power module have completed all compliance checks.',
        diagramTokens: [
          { text: 'The engineers', role: 'subject', label: '複數先行詞 & 主詞' },
          { text: '(who work on this module)', role: 'highlight', label: '關代動詞 work 配複數先行詞！' },
          { text: 'have completed', role: 'verb', label: '主要動詞（複數 have）' },
          { text: 'all compliance checks.', role: 'object', label: '受詞' },
        ],
        diagramTranslationZh: '負責這顆電源模組的工程師們已完成所有合規檢查。',
      },
      {
        id: 'g4-s2',
        sceneTitle: '2. 必考單數 vs. 就近原則 vs. There is / are',
        durationSec: 26,
        visualType: 'comparison',
        narrationZh:
          '記住四組高頻規則：Each/Every/One of/動名詞/不可數名詞永遠單數；Either A or B 與 Neither A nor B 採就近原則看 B；There is/are 是倒裝句，真主詞在動詞後面；集合名詞如 staff/team 在美式多益常視為整體單數！',
        spokenExampleEn: 'There are several tentative proposals on the agenda, and each requires budget approval.',
        comparison: {
          leftTitle: '✅ 永遠搭配「單數動詞」',
          leftItems: [
            'Each / Every + 單數N / Each of + 複數N',
            'One of + the + 複數N',
            '不可數名詞 (equipment / information / research)',
            '動名詞片語當主詞：Testing prototypes takes time.',
            'A along with / as well as B → 看前面的 A',
          ],
          rightTitle: '✅ 特殊對應規則',
          rightItems: [
            'Either A or B / Neither A nor B → 看離動詞近的 B',
            'There is + 單數/不可數N ｜ There are + 複數N',
            'A number of + 複數N (複數V) vs. The number of (單數V)',
            '集合名詞 (committee / staff / team) 視整體常配單數',
          ],
        },
      },
      {
        id: 'g4-s3',
        sceneTitle: '3. 記憶口訣',
        durationSec: 15,
        visualType: 'memory_hook',
        narrationZh:
          '考場檢查順序：劃掉中間修飾語，Each/One/不可數必單數，There 往後看，or/nor 找近鄰！',
        formula: '[真主詞] + (介系詞雜訊濾除) + [對應單複數動詞]',
        memoryHook: '「括號濾雜訊，Each/One/不可數必單數，There 往後看，or/nor 找近鄰！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g4-q1',
        stemEn: 'The procurement director, along with two quality auditors, _____ visiting the factory tomorrow.',
        options: [
          { key: 'A', text: 'are' },
          { key: 'B', text: 'is' },
          { key: 'C', text: 'were' },
          { key: 'D', text: 'have been' },
        ],
        correctKey: 'B',
        explanationZh: 'along with two quality auditors 為插入修飾語，濾掉後真主詞是單數 The procurement director，故選 is。',
      },
      {
        id: 'g4-q2',
        stemEn: 'There _____ substantial evidence suggesting that the new thermal paste reduces peak heat.',
        options: [
          { key: 'A', text: 'are' },
          { key: 'B', text: 'were' },
          { key: 'C', text: 'is' },
          { key: 'D', text: 'have' },
        ],
        correctKey: 'C',
        explanationZh: 'There 句型真主詞在後方的 substantial evidence（不可數名詞），配單數動詞 is。',
      },
      {
        id: 'g4-q3',
        stemEn: 'Neither the procurement manager nor the suppliers _____ notified about the revised spec.',
        options: [
          { key: 'A', text: 'was' },
          { key: 'B', text: 'has been' },
          { key: 'C', text: 'is' },
          { key: 'D', text: 'were' },
        ],
        correctKey: 'D',
        explanationZh: 'Neither A nor B 採就近原則，離動詞最近的主詞 the suppliers 為複數，故選 were。',
      },
    ],
  },

  {
    id: 'gram-06-participle-adjectives',
    chapterNumber: 6,
    priority: 2,
    titleZh: '形容詞與副詞完全辨析（Priority 2）',
    titleEn: 'Adjectives, Adverbs, Linking Verbs & Confusable Pairs',
    category: '修飾語',
    toeicFrequency: '高頻',
    estimatedMinutes: 3,
    summaryZh: '針對第22課需求補強：形容詞/副詞位置、Linking Verbs 與受詞補語、-ed/-ing、以及 TOEIC 五大易混淆副詞 (hard/hardly, late/lately, near/nearly, high/highly, good/well)。',
    memorySlogan: '形容詞修飾名詞與連綴動詞；副詞修飾動、形、副；hard/late/near/high 加 ly 意思全變！',
    historicalBackgroundZh: '歷史紀錄：第22課已提出學習需求，尚無完整驗收成績（待診斷）',
    scenes: [
      {
        id: 'g6-s1',
        sceneTitle: '1. 形容詞 vs. 副詞核心分工（含連綴動詞與受詞補語）',
        durationSec: 24,
        visualType: 'formula',
        narrationZh:
          '形容詞只做三件事：放在名詞前面修飾名詞、放在連綴動詞（be / remain / become / seem / look）後面當主詞補語、以及放在 make / keep / find + 受詞 後面當受詞補語！除此以外，修飾動詞、形容詞、其他副詞或整句，全部交給副詞！',
        spokenExampleEn: 'The firmware patch kept the wireless connection remarkably stable.',
        formula: '形容詞：N 前 / remain + [adj.] / make+O+[adj.] ｜ 副詞：修飾 V / adj. / adv. / 整句',
        formulaCaption: '例：remarkably (adv.) 修飾 stable (adj.)；stable (adj.) 作 connection 的受詞補語！',
      },
      {
        id: 'g6-s2',
        sceneTitle: '2. TOEIC 五大易混淆形／副詞陷阱（加 -ly 意思完全不同！）',
        durationSec: 26,
        visualType: 'comparison',
        narrationZh:
          '這五組字在多益 Part 5 出現率極高！hard 當副詞是「努力地」，hardly 卻是「幾乎不」；late 是「遲到」，lately 是「最近」；near 是「接近」，nearly 是「幾乎」；high 是「高度高」，highly 是「非常／高度評價」；good 是形容詞，well 是副詞（作形容詞僅表身體健康）！',
        spokenExampleEn: 'The senior engineer is highly regarded because she works hard and rarely arrives late.',
        comparison: {
          leftTitle: '🔹 原形（形／副同形或形容詞）',
          leftItems: [
            'hard（努力地 / 困難的）：work hard',
            'late（晚地 / 遲的）：arrive late',
            'near（在附近）：live near the office',
            'high（高處）：fly high',
            'good（好的：形容詞）：good performance',
          ],
          rightTitle: '🔸 加 -ly 或對應副詞（語意大不同！）',
          rightItems: [
            'hardly（幾乎不：否定）：could hardly sleep',
            'lately（最近 = recently）：lately + 現在完成式',
            'nearly（幾乎 = almost）：nearly completed',
            'highly（非常／高度）：highly recommended / competitive',
            'well（很好地：副詞）：perform well',
          ],
        },
      },
      {
        id: 'g6-s3',
        sceneTitle: '3. 記憶口訣',
        durationSec: 15,
        visualType: 'memory_hook',
        narrationZh:
          '考場看到 remain / make+O 優先選形容詞；看到修飾形容詞或動詞選副詞；遇見 hard/late/near/high 務必先讀語意再決定要不要 -ly！',
        memoryHook: '「remain/make+O 配形容詞；hardly 幾乎不、lately 最近、nearly 幾乎、highly 非常！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g6-q1',
        stemEn: 'The revised thermal design is _____ recommended for high-power industrial servers.',
        options: [
          { key: 'A', text: 'high' },
          { key: 'B', text: 'highly' },
          { key: 'C', text: 'height' },
          { key: 'D', text: 'higher' },
        ],
        correctKey: 'B',
        explanationZh: '修飾過去分詞形容詞 recommended 表示「高度推薦」，需用程度副詞 highly。',
      },
      {
        id: 'g6-q2',
        stemEn: 'Our procurement team has noticed _____ rising lead times for memory chips _____.',
        options: [
          { key: 'A', text: 'late' },
          { key: 'B', text: 'lately' },
          { key: 'C', text: 'later' },
          { key: 'D', text: 'latest' },
        ],
        correctKey: 'B',
        explanationZh: '句中為現在完成式 has noticed，表「最近」的時間副詞選 lately (= recently)。',
      },
      {
        id: 'g6-q3',
        stemEn: 'All pricing details discussed during the vendor meeting must remain strictly _____.',
        options: [
          { key: 'A', text: 'confidentiality' },
          { key: 'B', text: 'confidentially' },
          { key: 'C', text: 'confidential' },
          { key: 'D', text: 'confide' },
        ],
        correctKey: 'C',
        explanationZh: 'remain 為連綴動詞，後方接形容詞補語 confidential（strictly 副詞修飾形容詞）。',
      },
    ],
  },
];
