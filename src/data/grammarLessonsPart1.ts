import { GrammarChapter } from '../types/models';

export const GRAMMAR_CHAPTERS_PART_1: GrammarChapter[] = [
  {
    id: 'gram-01-relative-pronouns',
    chapterNumber: 1,
    titleZh: '關係代名詞完全攻略',
    titleEn: 'Relative Pronouns (who / which / that / whose / what)',
    category: '子句結構',
    toeicFrequency: '極高頻',
    estimatedMinutes: 3,
    summaryZh: '用「電路接頭」概念秒懂關係代名詞：前面接什麼先行詞、後面缺什麼格位，以及逗號後面絕不用 that 的鐵律。',
    memorySlogan: '先看前面是人還是物，再看逗號排除 that；缺名詞用 what，所有格用 whose！',
    scenes: [
      {
        id: 'g1-s1',
        sceneTitle: '1. 核心概念：關係代名詞就是「連接兩句話的接頭」',
        durationSec: 22,
        visualType: 'concept_map',
        narrationZh:
          '想像硬體設計裡的轉接頭：關係代名詞同時扮演兩個角色——一方面把兩個句子接起來，另一方面代替前面那個名詞（先行詞），用來補充說明它是哪一個。',
        spokenExampleEn: 'The engineer who designed this circuit board won an innovation award.',
        keyPoints: [
          '修飾「人」→ who / whom / that',
          '修飾「事物」→ which / that',
          '表示「…的（所有格）」→ whose + 名詞（人與物通用！）',
          '已經包含先行詞（= the thing which）→ what（前面絕不能再有名詞）',
        ],
      },
      {
        id: 'g1-s2',
        sceneTitle: '2. 結構拆解：看懂句子如何嵌入關係子句',
        durationSec: 24,
        visualType: 'sentence_diagram',
        narrationZh:
          '看到長句子不要慌，把關係代名詞開頭的子句用括號框起來，剩下的就是主詞和主要動詞。這裡 who designed this circuit board 就是修飾前面的主詞 The engineer。',
        spokenExampleEn: 'The prototype which passed the thermal test will enter mass production.',
        diagramTokens: [
          { text: 'The prototype', role: 'subject', label: '主詞（先行詞：物）' },
          { text: 'which', role: 'connector', label: '關代（當子句主詞）' },
          { text: 'passed the thermal test', role: 'highlight', label: '修飾子句' },
          { text: 'will enter', role: 'verb', label: '主要動詞' },
          { text: 'mass production.', role: 'object', label: '受詞' },
        ],
        diagramTranslationZh: '通過熱測試的那台原型機即將進入量產。',
      },
      {
        id: 'g1-s3',
        sceneTitle: '3. TOEIC Part 5 三大必殺陷阱對比',
        durationSec: 26,
        visualType: 'comparison',
        narrationZh:
          '多益最愛考三個陷阱：第一，逗號後面絕對不能放 that；第二，介系詞後面只能接 whom 或 which，不能接 that；第三，空格後面如果緊接一個沒有冠詞的名詞，幾乎就是考所有格 whose。',
        spokenExampleEn: 'The Taipei office, which opened in 2024, employs 120 hardware engineers.',
        comparison: {
          leftTitle: '✅ 正確寫法（TOEIC 得分點）',
          leftItems: [
            '逗號後用 which / who：The plan, which was approved, starts Monday.',
            '介系詞後用 which / whom：the project in which we invested',
            '所有格 whose + N：the vendor whose components failed inspection',
            '前面無先行詞用 what：We delivered what the client requested.',
          ],
          rightTitle: '❌ 常見扣分地雷',
          rightItems: [
            '逗號後誤用 that：The plan, that was approved... (錯！)',
            '介系詞後誤用 that：the project in that we invested (錯！)',
            '所有格誤用 which：the vendor which components failed (錯！)',
            '名詞後誤用 what：the device what we tested (錯！)',
          ],
        },
      },
      {
        id: 'g1-s4',
        sceneTitle: '4. 一句話記憶口訣與實戰公式',
        durationSec: 18,
        visualType: 'memory_hook',
        narrationZh:
          '考場 3 秒解法：先看空格前面有沒有名詞，沒有名詞選 what；有名詞再看有沒有逗號或介系詞，有就直接刪掉 that；最後看空格後面是不是名詞，是名詞就秒選 whose！',
        formula: '[先行詞] + (who / which / that / whose + N) + 子句',
        formulaCaption: '有逗號 / 介系詞 → 禁用 that ｜ 前無先行詞 → 用 what ｜ 後接名詞 → 用 whose',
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
        explanationZh: '先行詞為事物 (laboratory)，且空格前有逗號（非限定用法），絕對不可用 that，故選 which。',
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
        explanationZh: '空格後緊接名詞 shipment（該供應商「的」貨件），需用所有格關係代名詞 whose。',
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
        explanationZh: '空格前面沒有名詞先行詞（fixed 為動詞），需用包含先行詞的複合關代 what (= the thing that)。',
      },
    ],
  },

  {
    id: 'gram-02-gerunds-infinitives',
    chapterNumber: 2,
    titleZh: '動名詞 (V-ing) 與不定詞 (to V)',
    titleEn: 'Gerunds vs. Infinitives',
    category: '動詞變化',
    toeicFrequency: '極高頻',
    estimatedMinutes: 3,
    summaryZh: '不再死背冗長表格！用「時間方向感（過去經驗 V-ing vs. 未來目標 to V）」一次記住多益最常考的動名詞與不定詞。',
    memorySlogan: 'V-ing 偏向「已做過／正在做／習慣事實」；to V 指向「還沒做／未來計畫／目的方向」！',
    scenes: [
      {
        id: 'g2-s1',
        sceneTitle: '1. 視覺直覺：用「時間箭頭」秒懂 V-ing 與 to V',
        durationSec: 22,
        visualType: 'concept_map',
        narrationZh:
          '英文裡兩個動詞不能直接連在一起，第二個動詞必須變身成 V-ing 或 to V。最直覺的記法是看時間方向：to 像一個向右的箭頭，指向「未來、計畫、還沒發生的目標」；而 V-ing 則像一件事本身、習慣或已經在進行的事實。',
        spokenExampleEn: 'The R&D team decided to redesign the heat sink and avoided using noisy fans.',
        keyPoints: [
          'to V（未來目標箭頭 →）：decide, plan, agree, expect, refuse, afford, offer',
          'V-ing（事實／經驗／延續 ●）：avoid, postpone, consider, finish, suggest, recommend, enjoy',
          '介系詞後面「百分之百」接 V-ing（包含 look forward to、be used to、prior to、in addition to！）',
        ],
      },
      {
        id: 'g2-s2',
        sceneTitle: '2. TOEIC 頭號陷阱：「介系詞 to」後面竟然要加 V-ing！',
        durationSec: 25,
        visualType: 'comparison',
        narrationZh:
          '多益最陰險的考題就是讓你看到 to 就反射選原形動詞！其實像 look forward to、be committed to、object to、prior to、contribute to 裡面的 to 都是「介系詞」，後面一定要接名詞或 V-ing！',
        spokenExampleEn: 'We look forward to collaborating with your engineering team on this project.',
        comparison: {
          leftTitle: '✅ 介系詞 to + V-ing（必背！）',
          leftItems: [
            'look forward to + V-ing（期待…）',
            'be committed / dedicated to + V-ing（致力於…）',
            'prior to + V-ing（在…之前）',
            'object to + V-ing（反對…）',
            'contribute to + V-ing（促成…）',
          ],
          rightTitle: '✅ 不定詞 to + 原形 V（未來目的）',
          rightItems: [
            'in order to + V（為了…）',
            'decide / plan / agree to + V（決定／計畫）',
            'be eligible to + V（有資格…）',
            'enable + 人 + to + V（使…能夠）',
            'fail to + V（未能…）',
          ],
        },
      },
      {
        id: 'g2-s3',
        sceneTitle: '3. 句型拆解：remember / forget / stop 換詞性意思全變',
        durationSec: 24,
        visualType: 'sentence_diagram',
        narrationZh:
          'remember、forget、stop 後面接 to V 或 V-ing 意思完全不同，套回時間方向感就秒懂：remember to send 是「記得要去寄（還沒寄）」；remember sending 是「記得曾經寄過（已經寄了）」。',
        spokenExampleEn: 'Please remember to calibrate the oscilloscope before starting the voltage test.',
        diagramTokens: [
          { text: 'Please remember', role: 'verb', label: '主要動詞' },
          { text: 'to calibrate', role: 'connector', label: 'to V（記得「要去」做）' },
          { text: 'the oscilloscope', role: 'object', label: '受詞' },
          { text: 'before', role: 'highlight', label: '介系詞' },
          { text: 'starting the test.', role: 'highlight', label: '介系詞後必接 V-ing' },
        ],
        diagramTranslationZh: '開始電壓測試前，請記得去校準示波器。',
      },
      {
        id: 'g2-s4',
        sceneTitle: '4. 考場記憶口訣',
        durationSec: 16,
        visualType: 'memory_hook',
        narrationZh:
          '記住這個口訣：避免延期考慮建議（avoid / postpone / consider / suggest）全接 V-ing；看到期待致力於（look forward to / committed to）不要被 to 騙，後面一律接 V-ing！',
        formula: '介系詞 (in / by / prior to / look forward to) + V-ing',
        formulaCaption: 'avoid / postpone / consider / suggest + V-ing ｜ decide / plan / agree / expect + to V',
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
        explanationZh: 'postpone（延期）屬於動名詞專用動詞，後面必須接 V-ing (launching)。',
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
        explanationZh: 'look forward to 的 to 是介系詞，且後方有受詞 a long-term partnership，故選動名詞 establishing。',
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
        explanationZh: '固定句型 enable + 受詞 + to V（使…能夠做某事），故選 to reduce。',
      },
    ],
  },

  {
    id: 'gram-03-nouns-countability',
    chapterNumber: 3,
    titleZh: '名詞、冠詞與不可數名詞陷阱',
    titleEn: 'Nouns, Articles & Uncountable Traps',
    category: '名詞與限定詞',
    toeicFrequency: '極高頻',
    estimatedMinutes: 2,
    summaryZh: '一次攻克 TOEIC 最常考的「集合不可數名詞」與「a number of vs. the number of」黃金考點。',
    memorySlogan: '總稱大類不可數（不加 a、不加 s），單數可數絕不裸奔！',
    scenes: [
      {
        id: 'g3-s1',
        sceneTitle: '1. 為什麼 equipment 和 merchandise 不能加 s？',
        durationSec: 22,
        visualType: 'concept_map',
        narrationZh:
          '英文裡代表「一整類集合總稱」的名詞幾乎都是不可數名詞。比如桌子、椅子個別可數，但總稱 furniture 不可數；示波器、電表個別可數，但總稱 equipment 不可數！',
        spokenExampleEn: 'All laboratory equipment must be calibrated before testing begins.',
        keyPoints: [
          '硬體與商務必背不可數名詞：equipment / firmware / software / hardware / machinery / merchandise',
          '資訊與溝通不可數名詞：information / feedback / advice / expertise / research / data',
          '旅遊與財會不可數名詞：luggage / baggage / revenue / progress / access',
        ],
      },
      {
        id: 'g3-s2',
        sceneTitle: '2. 數量詞配對規則（對照您學過的 Unit 5 文法！）',
        durationSec: 24,
        visualType: 'comparison',
        narrationZh:
          '記得剛才空中英語教室 Unit 5 提到的嗎？修飾複數可數名詞用 many / few / a number of；修飾不可數名詞用 much / little / a great deal of / an amount of，千萬別混用！',
        spokenExampleEn: 'A number of engineers attended the briefing, while the number of defects fell sharply.',
        comparison: {
          leftTitle: '✅ 複數可數名詞專用',
          leftItems: [
            'many / several / a few / few + 複數N',
            'a number of + 複數N + 複數動詞（一些）',
            'the number of + 複數N + 單數動詞（…的數量）',
          ],
          rightTitle: '✅ 不可數名詞專用',
          rightItems: [
            'much / a little / little + 不可數N',
            'a great deal of / a large amount of + 不可數N',
            '絕不可加 a/an，也絕不可加 -s',
          ],
        },
      },
      {
        id: 'g3-s3',
        sceneTitle: '3. 記憶口訣：單數可數不裸奔',
        durationSec: 16,
        visualType: 'memory_hook',
        narrationZh:
          '在英文句子裡，單數可數名詞不能光溜溜出現，前面一定要有 a / the / this / my 等限定詞；反之，不可數名詞不加 a 也不加 s，直接上陣！',
        formula: '限定詞 (a/the/my/each) + 單數可數N ｜ (無 a、無 s) 不可數N',
        formulaCaption: '例：valuable feedback (O) vs. a valuable feedback (X)',
        memoryHook: '「總稱概念不可數，不加 a 也不加 s；單數可數別裸奔！」',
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
      {
        id: 'g3-q3',
        stemEn: 'The company invested a great deal of _____ in upgrading its thermal validation lab.',
        options: [
          { key: 'A', text: 'equipments' },
          { key: 'B', text: 'machines' },
          { key: 'C', text: 'capital' },
          { key: 'D', text: 'engineers' },
        ],
        correctKey: 'C',
        explanationZh: 'a great deal of 後方只能接不可數名詞；capital（資金）為不可數名詞，equipments 拼寫錯誤（不可加 s）。',
      },
    ],
  },

  {
    id: 'gram-04-subject-verb-agreement',
    chapterNumber: 4,
    titleZh: '主詞與動詞一致性（濾波鎖主詞法）',
    titleEn: 'Subject-Verb Agreement',
    category: '句子骨架',
    toeicFrequency: '極高頻',
    estimatedMinutes: 2,
    summaryZh: '像硬體濾波器一樣把中間的介系詞雜訊濾掉，精準鎖定真正的主詞單複數！',
    memorySlogan: '把 of / with / in 開頭的介系詞片語通通括號濾掉，最前面的核心才是真主詞！',
    scenes: [
      {
        id: 'g4-s1',
        sceneTitle: '1. 工程師濾波法：剔除介系詞雜訊',
        durationSec: 22,
        visualType: 'sentence_diagram',
        narrationZh:
          '多益最愛在主詞與動詞中間塞一長串介系詞片語干擾你的視線。只要把 of / with / including / along with 後面的修飾語全部括號濾掉，真正的主詞馬上現形！',
        spokenExampleEn: 'Each of the revised hardware specifications has been approved by the director.',
        diagramTokens: [
          { text: 'Each', role: 'subject', label: '真正主詞（永遠單數！）' },
          { text: '(of the revised hardware specifications)', role: 'normal', label: '介系詞雜訊 → 濾掉！' },
          { text: 'has been approved', role: 'verb', label: '單數動詞' },
          { text: 'by the director.', role: 'object', label: '動作執行者' },
        ],
        diagramTranslationZh: '每一項修訂後的硬體規格都已獲得總監核准。',
      },
      {
        id: 'g4-s2',
        sceneTitle: '2. 必考單數 vs. 就近原則對照',
        durationSec: 24,
        visualType: 'comparison',
        narrationZh:
          '記住三組必考結構：Each / Every / One of 永遠配單數動詞；動名詞片語當主詞（例如 Testing prototypes）也永遠配單數動詞；至於 Neither A nor B 與 Either A or B 則是「誰離動詞近，就聽誰的（就近原則）」！',
        spokenExampleEn: 'Neither the manager nor the engineers were informed of the schedule change.',
        comparison: {
          leftTitle: '✅ 永遠搭配「單數動詞」',
          leftItems: [
            'Each / Every + 單數N / Each of + 複數N',
            'One of + 複數N（其中之一）',
            'V-ing 片語當主詞：Calibrating sensors takes time.',
            'A along with / as well as B → 看前面的 A！',
          ],
          rightTitle: '✅ 依「就近主詞 B」決定單複數',
          rightItems: [
            'Either A or B + V（看 B）',
            'Neither A nor B + V（看 B）',
            'Not only A but also B + V（看 B）',
          ],
        },
      },
      {
        id: 'g4-s3',
        sceneTitle: '3. 記憶口訣',
        durationSec: 15,
        visualType: 'memory_hook',
        narrationZh:
          '考場口訣：介系詞雜訊全劃掉，Each One 動名詞永遠單數，or 與 nor 找最近的鄰居！',
        formula: '[真主詞] + (of / with / in ... 雜訊濾除) + [對應單複數動詞]',
        memoryHook: '「括號濾雜訊，Each/One/V-ing 必單數，or/nor 找近鄰！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g4-q1',
        stemEn: 'One of the newly hired firmware engineers _____ assigned to the Taipei validation lab.',
        options: [
          { key: 'A', text: 'were' },
          { key: 'B', text: 'are' },
          { key: 'C', text: 'was' },
          { key: 'D', text: 'have been' },
        ],
        correctKey: 'C',
        explanationZh: '濾掉 of the newly hired firmware engineers，真正主詞為單數 One，故選單數動詞 was。',
      },
      {
        id: 'g4-q2',
        stemEn: 'Implementing automated optical inspection across all assembly lines _____ defect rates.',
        options: [
          { key: 'A', text: 'reduce' },
          { key: 'B', text: 'reduces' },
          { key: 'C', text: 'reducing' },
          { key: 'D', text: 'are reducing' },
        ],
        correctKey: 'B',
        explanationZh: '動名詞片語 Implementing... 當主詞視為單數事件，配單數動詞 reduces。',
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
    id: 'gram-05-parts-of-speech',
    chapterNumber: 5,
    titleZh: '詞性辨識與空格秒殺法',
    titleEn: 'Parts of Speech & Suffix Decoder',
    category: '詞性解題',
    toeicFrequency: '極高頻',
    estimatedMinutes: 2,
    summaryZh: 'TOEIC Part 5 有將近三分之一考詞性！學會看空格前後兩個字，不用翻譯整句也能 5 秒選出正確詞性。',
    memorySlogan: '冠形名、動副夾、介名結尾；看準字尾 -tion/-ment/-ly 5 秒拿分！',
    scenes: [
      {
        id: 'g5-s1',
        sceneTitle: '1. 四大高頻詞性字尾雷達',
        durationSec: 20,
        visualType: 'concept_map',
        narrationZh:
          '看到四個選項長得很像（例如 reimburse / reimbursement / reimbursable），這就是送分詞性題！根本不用整句翻譯，直接靠字尾辨認詞性再看空格位置就好。',
        spokenExampleEn: 'All employees are eligible for travel expense reimbursement.',
        keyPoints: [
          '名詞字尾 (n.)：-tion / -sion / -ment / -ity / -ance / -ence / -al (approval, renewal)',
          '形容詞字尾 (adj.)：-ive / -able / -ible / -al / -ous / -ful / -ic',
          '副詞字尾 (adv.)：形容詞 + -ly（注意：friendly, timely, quarterly 可作形容詞！）',
          '動詞字尾 (v.)：-ize / -ate / -ify / -en',
        ],
      },
      {
        id: 'g5-s2',
        sceneTitle: '2. 四大黃金空格位置公式',
        durationSec: 25,
        visualType: 'formula',
        narrationZh:
          '背下這四個黃金位置公式：第一，冠詞或所有格與名詞之間填形容詞；第二，介系詞後面若直接句點或再接介系詞，填名詞；第三，be 動詞或 have 與過去分詞中間夾著空格，一律填副詞！',
        spokenExampleEn: 'Flexible policies have significantly improved engineering talent retention.',
        formula: '① a/the + [adj.] + N   ② 介系詞 + [N]   ③ have / be + [adv.] + p.p.   ④ [adv.] + adj.',
        formulaCaption: '例：have significantly improved ／ highly competitive ／ travel expense reimbursement',
      },
      {
        id: 'g5-s3',
        sceneTitle: '3. 小心「假副詞」與「-al 名詞」陷阱',
        durationSec: 20,
        visualType: 'memory_hook',
        narrationZh:
          '多益高分題喜歡考兩個例外：第一，approval、proposal、renewal、arrival 雖然是 -al 結尾，但它們是名詞不是形容詞；第二，timely（及時的）、costly（昂貴的）、quarterly（每季的）是形容詞！',
        memoryHook: '「have ___ p.p. 秒選 -ly；approval/renewal 是名詞，timely/costly 是形容詞！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g5-q1',
        stemEn: 'The board of directors gave its unanimous _____ to the factory expansion plan.',
        options: [
          { key: 'A', text: 'approve' },
          { key: 'B', text: 'approved' },
          { key: 'C', text: 'approval' },
          { key: 'D', text: 'approvingly' },
        ],
        correctKey: 'C',
        explanationZh: '所有格 its + 形容詞 unanimous 後方必須接名詞，approval 為名詞「核准」。',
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
        stemEn: 'We appreciate your _____ response to our urgent component inquiry.',
        options: [
          { key: 'A', text: 'timely' },
          { key: 'B', text: 'time' },
          { key: 'C', text: 'timing' },
          { key: 'D', text: 'timed' },
        ],
        correctKey: 'A',
        explanationZh: 'your ___ response 需要形容詞修飾名詞 response，timely 是形容詞「及時的」。',
      },
    ],
  },
];
