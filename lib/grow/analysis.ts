import {
  MAX_SINGLE_STAT_GAIN,
  MAX_TOTAL_STAT_GAIN,
  MAX_XP_PER_ACTIVITY,
  STAT_KEYS,
  emptyStats,
  totalStatGain,
  type AnalysisResult,
  type Rarity,
  type StatDelta,
  type StatKey,
  type Stats,
} from '@/lib/grow/types';

const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'legendary'];

function raisedRarity(rarity: Rarity, steps: number): Rarity {
  const index = RARITY_ORDER.indexOf(rarity);
  const next = Math.max(0, Math.min(RARITY_ORDER.length - 1, index + steps));
  return RARITY_ORDER[next];
}

function isRarity(value: unknown): value is Rarity {
  return (
    typeof value === 'string' && (RARITY_ORDER as string[]).includes(value)
  );
}

function toStatNumber(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.round(value);
}

function trimText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

/** 増分を単項上限・合計上限の中に収める。 */
export function clampStatGains(raw: Record<string, unknown>): Stats {
  const stats = emptyStats();
  for (const key of STAT_KEYS) {
    const value = toStatNumber(raw[key]);
    stats[key] = Math.max(
      -MAX_SINGLE_STAT_GAIN,
      Math.min(MAX_SINGLE_STAT_GAIN, value),
    );
  }

  let total = totalStatGain(stats);
  if (total <= MAX_TOTAL_STAT_GAIN) return stats;

  // 合計が上限を超えたら、増加分だけを比例して縮める。
  const ratio = MAX_TOTAL_STAT_GAIN / total;
  for (const key of STAT_KEYS) {
    if (stats[key] > 0)
      stats[key] = Math.max(1, Math.floor(stats[key] * ratio));
  }
  total = totalStatGain(stats);

  // 端数で上限を超える場合は、大きいものから1ずつ削る。
  while (total > MAX_TOTAL_STAT_GAIN) {
    const largest = STAT_KEYS.reduce((best, key) =>
      stats[key] > stats[best] ? key : best,
    );
    if (stats[largest] <= 0) break;
    stats[largest] -= 1;
    total -= 1;
  }
  return stats;
}

/**
 * AIが返した値でもローカル解析の値でも、必ず同じ安全域に収める。
 * 合計上限・単項上限・XP上限をここで一括して守る。
 */
export function normalizeResult(
  raw: unknown,
  fallbackSummary: string,
): AnalysisResult {
  const source = (raw ?? {}) as Record<string, unknown>;
  const stats = clampStatGains((source.stats ?? {}) as Record<string, unknown>);

  const rarity = isRarity(source.rarity) ? source.rarity : 'common';
  const rawXp = toStatNumber(source.xp);
  const xp = Math.max(1, Math.min(MAX_XP_PER_ACTIVITY, rawXp));

  const memory = trimText(source.memory, 40);
  const titleUnlocked = trimText(
    source.titleUnlocked ?? source.title_unlocked,
    20,
  );
  const summary = trimText(source.summary, 60) || fallbackSummary;
  const message =
    trimText(source.message, 120) || 'きょうの分だけ、確かに前へ進んだ。';

  return {
    summary,
    xp,
    stats,
    rarity,
    memory: memory.length > 0 ? memory : null,
    titleUnlocked: titleUnlocked.length > 0 ? titleUnlocked : null,
    message,
  };
}

type Rule = {
  id: string;
  label: string;
  keywords: string[];
  stats: StatDelta;
  rarity: Rarity;
  memory?: string;
  title?: string;
  message: string;
};

/**
 * ローカル解析ルール。APIキーが無い環境でもコア体験を確認できるようにする。
 * 目安: 日常 +1〜3 / 少し努力 +3〜6 / 明確な挑戦 +6〜10 / 人生の節目 +10〜15
 */
const RULES: Rule[] = [
  {
    id: 'mountain',
    label: '登山',
    keywords: ['登山', '山に登', '登った山', '富士山', 'トレッキング', '縦走'],
    stats: { courage: 8, vitality: 7, discipline: 3 },
    rarity: 'rare',
    memory: '山を登りきった日',
    title: '孤高の登山者',
    message:
      '高いところへ自分の足で向かった経験が、勇気と体力を大きく押し上げた。',
  },
  {
    id: 'workout',
    label: '筋トレ',
    keywords: ['筋トレ', 'ジム', 'トレーニング', '腹筋', 'スクワット', '懸垂'],
    stats: { vitality: 6, discipline: 3 },
    rarity: 'uncommon',
    message: '負荷をかけた分だけ、体が静かに作り替えられていく。',
  },
  {
    id: 'run',
    label: 'ラン',
    keywords: ['走った', 'ランニング', 'ジョギング', 'マラソン', '走る'],
    stats: { vitality: 6, discipline: 4, courage: 1 },
    rarity: 'uncommon',
    message: '前へ進む習慣が、そのまま体力になっている。',
  },
  {
    id: 'walk',
    label: '散歩',
    keywords: ['散歩', 'ウォーキング', '歩いた', '階段'],
    stats: { vitality: 3, discipline: 1 },
    rarity: 'common',
    message: '外の空気を吸うだけでも、体はちゃんと応えてくれる。',
  },
  {
    id: 'sport',
    label: '運動',
    keywords: [
      'テニス',
      'サッカー',
      'バスケ',
      '水泳',
      '泳い',
      'ヨガ',
      'ダンス',
      'ボルダリング',
    ],
    stats: { vitality: 5, social: 2, discipline: 2 },
    rarity: 'uncommon',
    message: '体を動かす時間が、頭の中まで軽くしてくれた。',
  },
  {
    id: 'study',
    label: '勉強',
    keywords: ['勉強', '学習', '講義', '授業', '資格', '英語', '暗記', '復習'],
    stats: { intelligence: 6, discipline: 3 },
    rarity: 'uncommon',
    message: '積み上げた知識は、明日の自分の選択肢になる。',
  },
  {
    id: 'read',
    label: '読書',
    keywords: ['読書', '本を読', 'ページ読', '論文', '読み終'],
    stats: { intelligence: 5, creativity: 2, discipline: 2 },
    rarity: 'uncommon',
    message: '誰かの思考をたどった時間が、視野を静かに広げた。',
  },
  {
    id: 'build',
    label: 'ものづくり',
    keywords: [
      '作った',
      '開発',
      'コード',
      'プログラ',
      '実装',
      'アプリ',
      'デザイン',
      '制作',
    ],
    stats: { creativity: 6, intelligence: 4, discipline: 2 },
    rarity: 'rare',
    memory: '自分の手で形にした日',
    message: '頭の中にしかなかったものが、世界に存在するようになった。',
  },
  {
    id: 'release',
    label: '公開',
    keywords: ['公開', 'リリース', '発表', '投稿した', '出品', '提出'],
    stats: { courage: 7, creativity: 5, discipline: 2 },
    rarity: 'rare',
    memory: '自分の作ったものを世に出した日',
    title: 'はじめての発信者',
    message: '外に出す瞬間はいつでも怖い。それを越えたことが大きい。',
  },
  {
    id: 'write',
    label: '書く',
    keywords: [
      '書いた',
      '執筆',
      '日記',
      'ブログ',
      '記事',
      '作曲',
      '絵を描',
      'イラスト',
    ],
    stats: { creativity: 5, intelligence: 2, discipline: 2 },
    rarity: 'uncommon',
    message: '言葉や形にした分だけ、思考の輪郭がはっきりした。',
  },
  {
    id: 'social',
    label: '人と会う',
    keywords: [
      '会った',
      '話した',
      '飲み会',
      '面談',
      'ミーティング',
      '打ち合わせ',
      '相談',
      'ランチした',
    ],
    stats: { social: 5, courage: 2 },
    rarity: 'uncommon',
    message: '人と交わした時間は、あとから効いてくる種になる。',
  },
  {
    id: 'newperson',
    label: '初対面',
    keywords: [
      '知らない人',
      '初対面',
      '初めて会',
      '声をかけ',
      '交流会',
      'イベントに参加',
    ],
    stats: { social: 7, courage: 6 },
    rarity: 'rare',
    memory: '知らない人に自分から関わった日',
    title: '踏み出す人',
    message: '知らない相手に近づくのは、いつだって小さな冒険だ。',
  },
  {
    id: 'challenge',
    label: '挑戦',
    keywords: [
      '挑戦',
      '初めて',
      '面接',
      'プレゼン',
      '登壇',
      '試験',
      '本番',
      '応募',
    ],
    stats: { courage: 7, discipline: 3, intelligence: 2 },
    rarity: 'rare',
    memory: '怖さを越えて挑んだ日',
    message: '結果よりも、逃げずに立った事実が残る。',
  },
  {
    id: 'clean',
    label: '整える',
    keywords: ['掃除', '片付け', '整理', '洗濯', '断捨離', '料理', '自炊'],
    stats: { discipline: 4, vitality: 1 },
    rarity: 'common',
    message: '環境を整えることは、そのまま自分を整えることだった。',
  },
  {
    id: 'work',
    label: '仕事',
    keywords: ['仕事', '業務', '対応した', '納品', '営業', 'タスク'],
    stats: { discipline: 4, intelligence: 2, social: 1 },
    rarity: 'common',
    message: 'やるべきことをやりきった一日も、確かな積み重ねだ。',
  },
  {
    id: 'help',
    label: '人を助ける',
    keywords: ['手伝', '助けた', '教えた', '感謝され', 'ボランティア', '看病'],
    stats: { social: 5, discipline: 2, courage: 1 },
    rarity: 'uncommon',
    message: '誰かのために動いた時間は、いちばん残りやすい。',
  },
  {
    id: 'rest',
    label: '休養',
    keywords: ['休んだ', '休養', '寝た', '昼寝', 'ゆっくり', '温泉', 'サウナ'],
    stats: { vitality: 2 },
    rarity: 'common',
    message: '回復も前に進むための行動のひとつ。',
  },
  {
    id: 'travel',
    label: '遠出',
    keywords: ['旅行', '旅', '遠出', '海外', '観光', 'ドライブ'],
    stats: { courage: 4, creativity: 3, social: 2, vitality: 2 },
    rarity: 'rare',
    memory: '知らない場所に立った日',
    message: '見たことのない景色は、そのまま発想の材料になる。',
  },
  {
    id: 'quit',
    label: 'やめる',
    keywords: ['やめた', '断った', '禁煙', '禁酒', '手放し'],
    stats: { discipline: 6, courage: 4 },
    rarity: 'rare',
    memory: '手放すことを選んだ日',
    message: 'やらないと決めることも、強い意思のかたちだ。',
  },
];

const BLANK_KEYWORDS = [
  '何もできなかった',
  '何もしてない',
  '何もしなかった',
  'だめだった',
  '無理だった',
  'できなかった',
  'サボ',
];

const INTENSE_KEYWORDS = [
  '初めて',
  '人生初',
  'ついに',
  'やっと',
  '初挑戦',
  '達成',
  '完走',
  '登頂',
];
const SOFT_KEYWORDS = ['少し', 'ちょっと', '軽く', 'すこし', 'なんとなく'];

function toHalfWidth(text: string): string {
  return text.replace(/[Ａ-Ｚａ-ｚ０-９]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0xfee0),
  );
}

export type LocalAnalysisContext = {
  /** 直近30日で同じ種類の行動を記録した回数。新規性XPの逓減に使う。 */
  repeatCounts?: Record<string, number>;
  /** 連続記録日数。継続力ボーナスに使う。 */
  streakDays?: number;
  /** 既に獲得済みの称号名。重複付与を避ける。 */
  ownedTitles?: string[];
};

export type LocalAnalysis = AnalysisResult & { ruleIds: string[] };

/** 入力文からルールベースで解析する（AI不使用時のフォールバック）。 */
export function analyzeLocally(
  input: string,
  context: LocalAnalysisContext = {},
): LocalAnalysis {
  const text = toHalfWidth(input).toLowerCase();
  const repeatCounts = context.repeatCounts ?? {};
  const streakDays = Math.max(0, context.streakDays ?? 0);
  const ownedTitles = context.ownedTitles ?? [];

  const matched = RULES.filter((rule) =>
    rule.keywords.some((keyword) => text.includes(keyword.toLowerCase())),
  ).slice(0, 3);

  const blank =
    matched.length === 0 &&
    BLANK_KEYWORDS.some((keyword) => text.includes(keyword));

  const intensity = INTENSE_KEYWORDS.some((k) => text.includes(k))
    ? 1.4
    : SOFT_KEYWORDS.some((k) => text.includes(k))
      ? 0.7
      : 1;

  const stats = emptyStats();
  let rarity: Rarity = 'common';
  let memory: string | null = null;
  let title: string | null = null;
  const messages: string[] = [];
  const labels: string[] = [];

  for (const rule of matched) {
    const repeats = repeatCounts[rule.id] ?? 0;
    // 同じ行動の繰り返しは新規性XPを逓減させる。継続力はここでは削らない。
    const novelty = Math.max(0.4, 1 - repeats * 0.12);
    for (const key of STAT_KEYS) {
      const base = rule.stats[key];
      if (!base) continue;
      const scaled =
        key === 'discipline' ? base * intensity : base * intensity * novelty;
      stats[key] += Math.max(1, Math.round(scaled));
    }
    labels.push(rule.label);
    messages.push(rule.message);
    if (RARITY_ORDER.indexOf(rule.rarity) > RARITY_ORDER.indexOf(rarity)) {
      rarity = rule.rarity;
    }
    if (!memory && rule.memory && repeats === 0) memory = rule.memory;
    if (!title && rule.title && !ownedTitles.includes(rule.title)) {
      title = rule.title;
    }
  }

  if (blank) {
    stats.discipline += 1;
    messages.push('書き残したこと自体が、明日につながる行動になっている。');
  } else if (matched.length === 0) {
    // ルールに当てはまらない行動も、必ず何かしら受け止める。
    const length = input.trim().length;
    stats.discipline += 1;
    if (length >= 40) stats.intelligence += 2;
    if (length >= 20) stats.creativity += 1;
    messages.push('小さく見えることでも、動いた事実はきちんと残る。');
  }

  if (intensity > 1) rarity = raisedRarity(rarity, 1);
  if (streakDays >= 3) {
    stats.discipline += Math.min(5, Math.floor(streakDays / 3));
  }

  // XPは上限を適用したあとの増分から計算し、表示と釣り合うようにする。
  const clamped = clampStatGains(stats);
  const rarityBonus =
    rarity === 'legendary'
      ? 8
      : rarity === 'rare'
        ? 5
        : rarity === 'uncommon'
          ? 2
          : 0;
  const xp = Math.round(totalStatGain(clamped) * 1.25) + rarityBonus;

  const summary =
    labels.length > 0
      ? `${labels.join('と')}に向き合った一日`
      : trimText(input, 24) || '今日の記録';

  const normalized = normalizeResult(
    {
      summary,
      xp,
      stats: clamped,
      rarity,
      memory,
      titleUnlocked: title,
      message: messages[0] ?? '今日の分だけ、確かに前へ進んだ。',
    },
    summary,
  );

  return { ...normalized, ruleIds: matched.map((rule) => rule.id) };
}

/** 入力文から、繰り返し判定に使うルールIDを取り出す。 */
export function ruleIdsFor(input: string): string[] {
  const text = toHalfWidth(input).toLowerCase();
  return RULES.filter((rule) =>
    rule.keywords.some((keyword) => text.includes(keyword.toLowerCase())),
  ).map((rule) => rule.id);
}

export type StatSummary = { key: StatKey; value: number };

export function positiveStats(stats: Stats): StatSummary[] {
  return STAT_KEYS.map((key) => ({ key, value: stats[key] }))
    .filter((entry) => entry.value !== 0)
    .sort((a, b) => b.value - a.value);
}
