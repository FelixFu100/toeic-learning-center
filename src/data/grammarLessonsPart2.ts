import { GrammarChapter } from '../types/models';

export const GRAMMAR_CHAPTERS_PART_2: GrammarChapter[] = [
  {
    id: 'gram-06-participle-adjectives',
    chapterNumber: 6,
    titleZh: '形容詞、副詞與分詞形容詞 (-ing vs. -ed)',
    titleEn: 'Adjectives, Adverbs & Participle Adjectives',
    category: '修飾語',
    toeicFrequency: '高頻',
    estimatedMinutes: 2,
    summaryZh: '搞懂令人感到… (-ing) 與自身感到… (-ed)，以及連綴動詞 (remain / become / seem) 後面接形容詞的關鍵規則。',
    memorySlogan: '主動發出效果用 -ing，被動感受到或已完成用 -ed；連綴動詞後接形容詞！',
    scenes: [
      {
        id: 'g6-s1',
        sceneTitle: '1. -ing vs. -ed：看「主動發出」還是「被動承受」',
        durationSec: 22,
        visualType: 'comparison',
        narrationZh:
          '不要只死背「人用 ed、物用 ing」！正確觀念是看主動與被動：會讓別人產生那種感覺、或正在進行的用 -ing（如 challenging task、leading supplier）；自己感受到或已經完成的用 -ed（如 satisfied client、updated specs）。',
        spokenExampleEn: 'The revised specifications met all requirements and produced encouraging test results.',
        comparison: {
          leftTitle: '✅ 現在分詞 -ing（主動／令人…）',
          leftItems: [
            'encouraging results（令人鼓舞的結果）',
            'leading manufacturer（領先的製造商）',
            'demanding schedule（要求嚴苛的排程）',
            'existing system（現有的系統）',
          ],
          rightTitle: '✅ 過去分詞 -ed（被動／已完成／感到…）',
          rightItems: [
            'revised specifications（修訂後的規格）',
            'attached file（隨信附上的檔案）',
            'qualified applicant（符合資格的申請者）',
            'satisfied customer（感到滿意的顧客）',
          ],
        },
      },
      {
        id: 'g6-s2',
        sceneTitle: '2. 連綴動詞後面要接「形容詞」，不是副詞！',
        durationSec: 20,
        visualType: 'formula',
        narrationZh:
          '商務句子很常出現 remain、become、seem、look、stay，這些都是連綴動詞，功能跟 be 動詞一樣用來描述主詞狀態，所以後面要接形容詞！例如 remain competitive，而不是 remain competitively。',
        spokenExampleEn: 'Our modular architecture helps the company remain competitive in global markets.',
        formula: 'S + remain / become / seem / stay / keep + [形容詞 adj.]',
        formulaCaption: '例：remain confidential（保持機密）／ remain eligible（仍具資格）',
      },
      {
        id: 'g6-s3',
        sceneTitle: '3. 記憶口訣',
        durationSec: 14,
        visualType: 'memory_hook',
        narrationZh:
          '看到 remain / become 選形容詞；看到修飾名詞的分詞，問自己這個名詞是被動的（attached / revised）還是主動的（leading / promising）！',
        memoryHook: '「主動發出用 -ing，被動完成用 -ed；remain 後面配形容詞！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g6-q1',
        stemEn: 'Please review the _____ schematic before tomorrow morning’s design review.',
        options: [
          { key: 'A', text: 'attaching' },
          { key: 'B', text: 'attached' },
          { key: 'C', text: 'attachment' },
          { key: 'D', text: 'attach' },
        ],
        correctKey: 'B',
        explanationZh: '電路圖是被「隨信附上」的，修飾名詞 schematic 用過去分詞形容詞 attached。',
      },
      {
        id: 'g6-q2',
        stemEn: 'All pricing details discussed during the meeting must remain strictly _____.',
        options: [
          { key: 'A', text: 'confidentiality' },
          { key: 'B', text: 'confidentially' },
          { key: 'C', text: 'confidential' },
          { key: 'D', text: 'confide' },
        ],
        correctKey: 'C',
        explanationZh: 'remain 為連綴動詞，後方接形容詞 confidential（strictly 為修飾形容詞的副詞）。',
      },
      {
        id: 'g6-q3',
        stemEn: 'The initial thermal simulation yielded very _____ results for our new enclosure.',
        options: [
          { key: 'A', text: 'promising' },
          { key: 'B', text: 'promised' },
          { key: 'C', text: 'promise' },
          { key: 'D', text: 'promisingly' },
        ],
        correctKey: 'A',
        explanationZh: 'promising 意為「有前景的、令人看好的」，主動帶來希望感，故用 -ing。',
      },
    ],
  },

  {
    id: 'gram-07-verb-tenses',
    chapterNumber: 7,
    titleZh: '動詞時態與視覺時間軸',
    titleEn: 'Verb Tenses & Timeline Logic',
    category: '時態邏輯',
    toeicFrequency: '極高頻',
    estimatedMinutes: 3,
    summaryZh: '用「時間訊號關鍵字」一眼鎖定過去式、現在完成式與未來完成式，再也不會時態混亂。',
    memorySlogan: '過去明確時間用過去式，since/for 用現在完成，By + 未來時間用 will have p.p.！',
    scenes: [
      {
        id: 'g7-s1',
        sceneTitle: '1. 一眼鎖定時態的「時間訊號關鍵字」',
        durationSec: 25,
        visualType: 'concept_map',
        narrationZh:
          '多益時態題從不靠猜，每一題都藏著「時間訊號詞」。就像抓邏輯分析儀的 Trigger 觸發條件一樣，看到對應關鍵字就直接觸發對應時態！',
        spokenExampleEn: 'Our R&D division has developed three high-efficiency power modules since 2024.',
        keyPoints: [
          '過去簡單式 (V-ed)：yesterday, last quarter, in 2023, two weeks ago（明確過去點）',
          '現在完成式 (have/has + p.p.)：since + 過去點, for + 一段時間, over the past two years, recently',
          '未來完成式 (will have + p.p.)：by + 未來時間點, by the time + 現在簡單式（表未來）',
        ],
      },
      {
        id: 'g7-s2',
        sceneTitle: '2. 高分必考：時間／條件副詞子句「現在代未來」',
        durationSec: 24,
        visualType: 'sentence_diagram',
        narrationZh:
          '在 when、before、after、until、as soon as、by the time、if 引導的子句裡，即使講的是未來，也絕對不能放 will，必須用「現在簡單式」代替未來！主要子句才用 will 或 will have p.p.。',
        spokenExampleEn: 'By the time the new factory opens next quarter, engineers will have calibrated all sensors.',
        diagramTokens: [
          { text: 'By the time', role: 'connector', label: '未來截止訊號' },
          { text: 'the new factory opens', role: 'highlight', label: '現在簡單式（代未來！）' },
          { text: 'next quarter,', role: 'normal', label: '未來時間' },
          { text: 'engineers', role: 'subject', label: '主詞' },
          { text: 'will have calibrated', role: 'verb', label: '未來完成式' },
          { text: 'all sensors.', role: 'object', label: '受詞' },
        ],
        diagramTranslationZh: '到了下一季新工廠啟用時，工程師將已完成所有感測器的校準。',
      },
      {
        id: 'g7-s3',
        sceneTitle: '3. 記憶口訣',
        durationSec: 15,
        visualType: 'memory_hook',
        narrationZh:
          '把三個觸發條件印在腦海裡：since/over the past 觸發 have p.p.；By + 未來時間觸發 will have p.p.；if / when 子句裡絕不放 will！',
        formula: 'since/for → have p.p. ｜ By + 未來 → will have p.p. ｜ if/when 子句 → 現在式代未來',
        memoryHook: '「抓時間 Trigger：since 完、By 未完、when/if 禁 will！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g7-q1',
        stemEn: 'Over the past five years, our Taipei office _____ its hardware validation capacity threefold.',
        options: [
          { key: 'A', text: 'expands' },
          { key: 'B', text: 'has expanded' },
          { key: 'C', text: 'will expand' },
          { key: 'D', text: 'expanding' },
        ],
        correctKey: 'B',
        explanationZh: 'Over the past five years（過去五年迄今）為現在完成式典型訊號，故選 has expanded。',
      },
      {
        id: 'g7-q2',
        stemEn: 'By the end of next month, the team _____ all compliance documents for FCC certification.',
        options: [
          { key: 'A', text: 'submitted' },
          { key: 'B', text: 'submits' },
          { key: 'C', text: 'will have submitted' },
          { key: 'D', text: 'has submitted' },
        ],
        correctKey: 'C',
        explanationZh: 'By the end of next month（到下月底以前）指向未來截止點，選未來完成式 will have submitted。',
      },
      {
        id: 'g7-q3',
        stemEn: 'Please notify the purchasing department as soon as the component shipment _____.',
        options: [
          { key: 'A', text: 'will arrive' },
          { key: 'B', text: 'arrives' },
          { key: 'C', text: 'arrived' },
          { key: 'D', text: 'arriving' },
        ],
        correctKey: 'B',
        explanationZh: 'as soon as 引導時間副詞子句，以現在簡單式 arrives 代替未來。',
      },
    ],
  },

  {
    id: 'gram-08-passive-voice',
    chapterNumber: 8,
    titleZh: '被動語態與 3 秒主被動判斷',
    titleEn: 'Passive Voice & Transitivity Check',
    category: '動詞語態',
    toeicFrequency: '極高頻',
    estimatedMinutes: 2,
    summaryZh: '不再憑感覺猜主動被動！透過「主詞性質＋空格後有無受詞」3 秒精準判斷，並避開不及物動詞陷阱。',
    memorySlogan: '空格後沒受詞多半是被動 (be + p.p.)；happen / occur / take effect 絕不用被動！',
    scenes: [
      {
        id: 'g8-s1',
        sceneTitle: '1. 三秒主被動判斷流程',
        durationSec: 22,
        visualType: 'sentence_diagram',
        narrationZh:
          '遇到動詞語態題，先看兩件事：第一，主詞是「物體或事件」嗎？第二，空格後面有沒有直接接名詞受詞？如果主詞是物體，而且空格後面接著介系詞（如 by / at / before）沒有受詞，幾乎百分之九十就是被動語態 be + p.p.！',
        spokenExampleEn: 'Every precision oscilloscope in the lab must be calibrated at least once a year.',
        diagramTokens: [
          { text: 'Every oscilloscope', role: 'subject', label: '主詞（物：被校準）' },
          { text: 'must be calibrated', role: 'verb', label: '助動詞 + be + p.p.' },
          { text: 'at least once a year.', role: 'highlight', label: '無名詞受詞 → 被動確認！' },
        ],
        diagramTranslationZh: '實驗室裡的每台精密示波器每年至少必須校準一次。',
      },
      {
        id: 'g8-s2',
        sceneTitle: '2. 絕對不能寫成被動語態的「不及物動詞黑名單」',
        durationSec: 22,
        visualType: 'comparison',
        narrationZh:
          '有些動詞天生沒有受詞（不及物動詞），中文聽起來像被動，但在英文裡「永遠只能用主動」！像是政策「生效」take effect、事故「發生」occur / happen、效能「劣化」deteriorate，千萬別加 be 動詞！',
        spokenExampleEn: 'The revised reimbursement policy will take effect on the first of next month.',
        comparison: {
          leftTitle: '✅ 永遠主動（無被動語態）',
          leftItems: [
            'happen / occur / take place（發生）',
            'take effect（生效）',
            'deteriorate / fluctuate（劣化／波動）',
            'consist of（由…組成）',
            'arrive / appear / remain（抵達／出現／維持）',
          ],
          rightTitle: '❌ 常見中式被動錯誤',
          rightItems: [
            'The policy will be taken effect. (錯！)',
            'An error was occurred. (錯！)',
            'The system is consisted of... (錯！)',
            'The shipment was arrived. (錯！)',
          ],
        },
      },
      {
        id: 'g8-s3',
        sceneTitle: '3. 記憶口訣',
        durationSec: 14,
        visualType: 'memory_hook',
        narrationZh:
          '考場口訣：及物動詞看後方，有受詞選主動、沒受詞選被動；發生生效和組成，永遠主動不加 be！',
        formula: '及物動詞：後有 O → 主動 ｜ 後無 O → be + p.p. 被動',
        memoryHook: '「後無受詞選被動；happen / occur / take effect / consist of 永遠主動！」',
      },
    ],
    miniQuiz: [
      {
        id: 'g8-q1',
        stemEn: 'All confidential design files must _____ on encrypted internal servers.',
        options: [
          { key: 'A', text: 'store' },
          { key: 'B', text: 'be stored' },
          { key: 'C', text: 'storing' },
          { key: 'D', text: 'have stored' },
        ],
        correctKey: 'B',
        explanationZh: '檔案為「被儲存」，且空格後接介系詞 on 無受詞，must 後接原形 be + p.p. → be stored。',
      },
      {
        id: 'g8-q2',
        stemEn: 'The updated travel expense guidelines will _____ immediately after board approval.',
        options: [
          { key: 'A', text: 'be taken effect' },
          { key: 'B', text: 'taking effect' },
          { key: 'C', text: 'take effect' },
          { key: 'D', text: 'taken effect' },
        ],
        correctKey: 'C',
        explanationZh: 'take effect（生效）為不及物片語，不可使用被動語態，will 後接原形 take effect。',
      },
      {
        id: 'g8-q3',
        stemEn: 'An unexpected voltage drop _____ during the overnight stress test.',
        options: [
          { key: 'A', text: 'occurred' },
          { key: 'B', text: 'was occurred' },
          { key: 'C', text: 'is occurred' },
          { key: 'D', text: 'has been occurred' },
        ],
        correctKey: 'A',
        explanationZh: 'occur（發生）為不及物動詞，沒有被動語態，直接用過去主動 occurred。',
      },
    ],
  },

  {
    id: 'gram-09-participle-clauses',
    chapterNumber: 9,
    titleZh: '分詞構句與簡化子句',
    titleEn: 'Participle Clauses (V-ing / V-p.p.)',
    category: '高階句型',
    toeicFrequency: '高頻',
    estimatedMinutes: 2,
    summaryZh: '把冗長的副詞子句濃縮成俐落的 V-ing 或 V-p.p.，讀懂商業新聞與 TOEIC 800+ 長難句！',
    memorySlogan: '句首空格配逗號，直接看「逗號後面的主詞」是主動 (V-ing) 還是被動 (V-p.p.)！',
    scenes: [
      {
        id: 'g9-s1',
        sceneTitle: '1. 分詞構句怎麼來的？（3 步驟簡化）',
        durationSec: 22,
        visualType: 'concept_map',
        narrationZh:
          '分詞構句其實就是英文的「程式碼重構」：當兩個子句主詞相同時，把連接詞和重複的主詞刪掉，動詞主動改 V-ing、被動留 V-p.p.，句子立刻精簡一半！',
        spokenExampleEn: 'Designed for factory floors, the rugged tablet features an aluminum chassis.',
        keyPoints: [
          '原句：Because it is designed for factory floors, the tablet features...',
          '簡化後（被動）：Designed for factory floors, the tablet features...',
          '原句：When engineers review the schematic, they check impedance first.',
          '簡化後（主動）：Reviewing the schematic, engineers check impedance first.',
        ],
      },
      {
        id: 'g9-s2',
        sceneTitle: '2. TOEIC 句首分詞題 3 秒解法',
        durationSec: 22,
        visualType: 'sentence_diagram',
        narrationZh:
          '只要看到題目開頭是空格、中間有個逗號，立刻跳去抓「逗號後面的真正主詞」！問自己：這個主詞是主動做空格的動作，還是被動承受？主動選 V-ing，被動選 V-p.p.！',
        spokenExampleEn: 'Equipped with redundant power supplies, the server avoids unexpected downtime.',
        diagramTokens: [
          { text: 'Equipped', role: 'connector', label: '被動分詞 V-p.p.（被配備）' },
          { text: 'with redundant power supplies,', role: 'normal', label: '修飾片語' },
          { text: 'the server', role: 'subject', label: '關鍵：逗號後主詞！' },
          { text: 'avoids', role: 'verb', label: '主要動詞' },
          { text: 'unexpected downtime.', role: 'object', label: '受詞' },
        ],
        diagramTranslationZh: '配備了備援電源供應器，這台伺服器能避免非預期停機。',
      },
      {
        id: 'g9-s3',
        sceneTitle: '3. 記憶口訣',
        durationSec: 14,
        visualType: 'memory_hook',
        narrationZh:
          '記住這句話，分詞構句全殺：句首分詞看逗號後主詞，主動 V-ing、被動 p.p.，切記沒有連接詞就不能放一般動詞！',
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
        explanationZh: '逗號後主詞 the semiconductor supplier 是「被創立 (be founded)」，故選過去分詞 Founded。',
      },
      {
        id: 'g9-q2',
        stemEn: '_____ closely with firmware engineers, the hardware team resolved the signal issue ahead of schedule.',
        options: [
          { key: 'A', text: 'Collaborating' },
          { key: 'B', text: 'Collaborated' },
          { key: 'C', text: 'Collaborate' },
          { key: 'D', text: 'Collaboration' },
        ],
        correctKey: 'A',
        explanationZh: '逗號後主詞 the hardware team 主動執行「合作」，故選現在分詞 Collaborating。',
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
        explanationZh: '沒有 and 連接兩個動詞時，後方連續主動動作改為分詞構句 inspecting。',
      },
    ],
  },

  {
    id: 'gram-10-conjunctions-prepositions',
    chapterNumber: 10,
    titleZh: '連接詞 vs. 介系詞 vs. 轉折副詞',
    titleEn: 'Conjunctions vs. Prepositions vs. Transitions',
    category: '邏輯轉折',
    toeicFrequency: '極高頻',
    estimatedMinutes: 3,
    summaryZh: 'TOEIC Part 5/6 頭號失分王！用「後面有沒有動詞」+「標點符號」一眼區分 although、despite 與 however。',
    memorySlogan: '後有主詞動詞選連接詞，後只有名詞選介系詞，分號句點配逗號選轉折副詞！',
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
          '結合您在 Unit 7 學到的文法：however、nevertheless、therefore、moreover 都是「副詞」，它們最明顯的特徵就是前面有句點或分號，後面緊跟著一個逗號！',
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
          '以後看到四選一邏輯題，不要急著翻譯！先數後面有沒有動詞：有主詞動詞找 although / because / while；沒動詞只有名詞找 despite / due to / during；前面有分號後面有逗號找 however / therefore！',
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
        explanationZh: '空格後方 the unexpected port congestion 為名詞片語（沒有動詞），需選介系詞 Despite。',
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
        explanationZh: '空格前為分號 (;)，後為逗號 (,)，此標點結構專屬於轉折副詞 however。',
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
        explanationZh: '空格後方有主詞 the keynote presentation 與動詞 is，需選連接詞 while（during 是介系詞不能接子句）。',
      },
    ],
  },
];
