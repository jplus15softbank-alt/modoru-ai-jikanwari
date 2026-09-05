import { NextResponse } from 'next/server';
import { analyzeLocally, normalizeResult } from '@/lib/grow/analysis';
import {
  MAX_SINGLE_STAT_GAIN,
  MAX_TOTAL_STAT_GAIN,
  type AnalysisResult,
  type AnalysisSource,
} from '@/lib/grow/types';

export const runtime = 'nodejs';

const MAX_INPUT_LENGTH = 500;

type RequestBody = {
  text?: unknown;
  repeatCounts?: unknown;
  streakDays?: unknown;
  ownedTitles?: unknown;
  characterName?: unknown;
};

function sanitizeText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_INPUT_LENGTH);
}

function sanitizeCounts(value: unknown): Record<string, number> {
  if (typeof value !== 'object' || value === null) return {};
  const counts: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      counts[key.slice(0, 32)] = Math.max(0, Math.min(999, Math.round(raw)));
    }
  }
  return counts;
}

function sanitizeTitles(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .slice(0, 50)
    .map((item) => item.slice(0, 20));
}

const SYSTEM_PROMPT = [
  'あなたは、日本語のライフログから「もう一人の自分」の成長を判定する評価エンジンです。',
  'ユーザーが現実で行ったことを読み、6つの能力値の増分とXPを決めます。',
  '評価の目安:',
  '- 日常的な小さな行動: 各能力 +1〜3',
  '- 少し努力が必要な行動: +3〜6',
  '- 明確な挑戦: +6〜10',
  '- 人生で記憶に残るレベル: +10〜15',
  `- 1回の合計増分は${MAX_TOTAL_STAT_GAIN}を超えない。1能力の増分は${MAX_SINGLE_STAT_GAIN}まで。`,
  '- 「寝た」「ご飯を食べた」など通常の生活行動だけでは大きく増やさない。',
  '- 同じ行動の繰り返しは新規性を下げる。ただし継続力(discipline)は継続で伸ばしてよい。',
  '- xpは能力値の合計と釣り合う値にする（おおよそ合計の1.2〜1.4倍）。',
  'memoryは人生の記録として残す価値がある行動のときだけ、20文字程度の短い記録名にする。無ければnull。',
  'titleUnlockedは特別な達成のときだけ、短い称号名にする。無ければnull。',
  'messageは60文字以内の日本語一文。できなかったことを責めず、事実として起きた成長を伝える。',
  '何もできなかったという入力でも否定せず、静かに受け止める。',
].join('\n');

const JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'summary',
    'xp',
    'stats',
    'rarity',
    'memory',
    'titleUnlocked',
    'message',
  ],
  properties: {
    summary: {
      type: 'string',
      description: '行動の要約（30文字以内の日本語）',
    },
    xp: { type: 'integer', minimum: 1, maximum: 60 },
    stats: {
      type: 'object',
      additionalProperties: false,
      required: [
        'intelligence',
        'vitality',
        'creativity',
        'social',
        'courage',
        'discipline',
      ],
      properties: {
        intelligence: {
          type: 'integer',
          minimum: 0,
          maximum: MAX_SINGLE_STAT_GAIN,
        },
        vitality: {
          type: 'integer',
          minimum: 0,
          maximum: MAX_SINGLE_STAT_GAIN,
        },
        creativity: {
          type: 'integer',
          minimum: 0,
          maximum: MAX_SINGLE_STAT_GAIN,
        },
        social: { type: 'integer', minimum: 0, maximum: MAX_SINGLE_STAT_GAIN },
        courage: { type: 'integer', minimum: 0, maximum: MAX_SINGLE_STAT_GAIN },
        discipline: {
          type: 'integer',
          minimum: 0,
          maximum: MAX_SINGLE_STAT_GAIN,
        },
      },
    },
    rarity: {
      type: 'string',
      enum: ['common', 'uncommon', 'rare', 'legendary'],
    },
    memory: { type: ['string', 'null'] },
    titleUnlocked: { type: ['string', 'null'] },
    message: { type: 'string' },
  },
} as const;

function buildUserPrompt(
  text: string,
  streak: number,
  repeats: Record<string, number>,
  ownedTitles: string[],
): string {
  const repeatSummary = Object.entries(repeats)
    .filter(([, count]) => count > 0)
    .map(([key, count]) => `${key}:${count}回`)
    .join(', ');

  return [
    `今日の行動: ${text}`,
    `連続記録日数: ${streak}日`,
    repeatSummary.length > 0
      ? `直近30日の同種の行動: ${repeatSummary}`
      : '直近30日に同種の行動の記録はありません。',
    ownedTitles.length > 0
      ? `獲得済みの称号（重複させない）: ${ownedTitles.join(' / ')}`
      : '獲得済みの称号はありません。',
  ].join('\n');
}

function firstJsonObject(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** 自己ホストのゲートウェイやテストに向けるための任意の上書き。 */
function apiBase(fallback: string): string {
  const override = process.env.GROW_AI_BASE_URL;
  return override && override.length > 0
    ? override.replace(/\/$/, '')
    : fallback;
}

async function analyzeWithAnthropic(
  apiKey: string,
  prompt: string,
): Promise<unknown> {
  const response = await fetch(
    `${apiBase('https://api.anthropic.com')}/v1/messages`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: process.env.GROW_AI_MODEL ?? 'claude-sonnet-5',
        max_tokens: 600,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: prompt }],
        tools: [
          {
            name: 'report_growth',
            description: '行動の解析結果を返す',
            input_schema: JSON_SCHEMA,
          },
        ],
        tool_choice: { type: 'tool', name: 'report_growth' },
      }),
    },
  );

  if (!response.ok) throw new Error(`anthropic ${response.status}`);
  const data: unknown = await response.json();
  const content = (data as { content?: { type?: string; input?: unknown }[] })
    .content;
  const toolUse = content?.find((block) => block.type === 'tool_use');
  return toolUse?.input ?? null;
}

async function analyzeWithOpenAI(
  apiKey: string,
  prompt: string,
): Promise<unknown> {
  const response = await fetch(
    `${apiBase('https://api.openai.com')}/v1/chat/completions`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.GROW_AI_MODEL ?? 'gpt-4o-mini',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'growth_analysis',
            schema: JSON_SCHEMA,
            strict: false,
          },
        },
      }),
    },
  );

  if (!response.ok) throw new Error(`openai ${response.status}`);
  const data: unknown = await response.json();
  const message = (data as { choices?: { message?: { content?: string } }[] })
    .choices?.[0]?.message?.content;
  return typeof message === 'string' ? firstJsonObject(message) : null;
}

export async function POST(request: Request): Promise<Response> {
  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  }

  const text = sanitizeText(body.text);
  if (text.length === 0) {
    return NextResponse.json({ error: 'empty_text' }, { status: 400 });
  }

  const repeatCounts = sanitizeCounts(body.repeatCounts);
  const streak =
    typeof body.streakDays === 'number' && Number.isFinite(body.streakDays)
      ? Math.max(0, Math.min(9999, Math.round(body.streakDays)))
      : 0;
  const ownedTitles = sanitizeTitles(body.ownedTitles);

  const local = analyzeLocally(text, {
    repeatCounts,
    streakDays: streak,
    ownedTitles,
  });

  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  if (anthropicKey || openaiKey) {
    const prompt = buildUserPrompt(text, streak, repeatCounts, ownedTitles);
    try {
      const raw = anthropicKey
        ? await analyzeWithAnthropic(anthropicKey, prompt)
        : await analyzeWithOpenAI(openaiKey as string, prompt);

      if (raw) {
        const result: AnalysisResult = normalizeResult(raw, local.summary);
        const source: AnalysisSource = 'ai';
        return NextResponse.json({ result, source });
      }
    } catch {
      // AI呼び出しが失敗しても、ローカル解析で体験を止めない。
    }
  }

  const { ruleIds: _ruleIds, ...result } = local;
  const source: AnalysisSource = 'local';
  return NextResponse.json({ result, source });
}
