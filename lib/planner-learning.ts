import type {
  LearningConfidence,
  LearningSnapshot,
  PlannerSettings,
  Task,
  TaskLearningProfile,
  TimeBucketLearningProfile,
} from '@/lib/planner-types';
import { toPlanningMinutes } from '@/lib/planner-schedule';

export type LearningEventRow = {
  client_event_id: string;
  related_event_id: string | null;
  task_group_id: string;
  title: string;
  title_key: string;
  category: string;
  planned_minutes: number;
  requested_minutes: number;
  active_minutes: number;
  continuous_minutes: number;
  outcome: string;
  event_type: string;
  time_bucket: string;
  segment_index: number;
  segment_count: number;
  occurred_at: string;
};

export type DailyMetricRow = {
  plan_date: string;
  planned_minutes: number;
  actual_minutes: number;
  task_count: number;
  is_closed: number;
};

export type PersonalizationResult = {
  tasks: Task[];
  changed: boolean;
  messages: string[];
};

const TERMINAL_EVENTS = new Set([
  'TASK_COMPLETED',
  'TASK_STOPPED_EARLY',
  'TASK_OVERRAN',
  'TASK_SKIPPED',
  'TASK_BECAME_UNKNOWN',
]);

export function normalizeTaskKey(title: string) {
  return title
    .normalize('NFKC')
    .toLocaleLowerCase('ja-JP')
    .replace(/[（(]\d+\s*\/\s*\d+[）)]/g, '')
    .replace(/[\s　・:：,，.。!！?？\-_]/g, '')
    .trim();
}

export function inferTaskCategory(title: string) {
  if (/開発|実装|コード|プログラ|設計|デバッグ|mvp/i.test(title)) {
    return 'development';
  }
  if (/営業|連絡|電話|メール|返信|会議|打合|商談/.test(title)) {
    return 'communication';
  }
  if (/ジム|筋トレ|運動|ランニング|テニス|ヨガ|散歩/.test(title)) {
    return 'exercise';
  }
  if (/勉強|学習|読書|資格|英語|復習|宿題/.test(title)) return 'study';
  if (/買い物|病院|役所|銀行|外出|用事/.test(title)) return 'errand';
  if (/掃除|洗濯|料理|片付|家事|風呂/.test(title)) return 'chore';
  if (/企画|執筆|制作|編集|デザイン|作曲/.test(title)) return 'creative';
  return 'general';
}

export function learningConfidence(count: number): LearningConfidence {
  if (count < 5) return 'none';
  if (count < 10) return 'weak';
  if (count < 20) return 'medium';
  return 'strong';
}

function median(values: number[]) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function robustMedian(values: number[]) {
  const valid = values.filter((value) => Number.isFinite(value) && value > 0);
  if (valid.length < 4) return median(valid);
  const center = median(valid);
  const deviations = valid.map((value) => Math.abs(value - center));
  const mad = median(deviations);
  const filtered =
    mad > 0
      ? valid.filter((value) => Math.abs(value - center) <= mad * 3)
      : valid.filter((value) => value >= center * 0.5 && value <= center * 2);
  return median(filtered.length >= 3 ? filtered : valid);
}

function roundFive(value: number) {
  return Math.max(5, Math.round(value / 5) * 5);
}

function profileFromSamples(
  key: string,
  title: string,
  category: string,
  durationSamples: number[],
  continuousSamples: number[],
): TaskLearningProfile {
  const sampleCount = durationSamples.length;
  const medianActualMinutes = roundFive(robustMedian(durationSamples));
  const continuousSampleCount = continuousSamples.length;
  const medianContinuousMinutes = roundFive(robustMedian(continuousSamples));
  const continuousConfidence = learningConfidence(continuousSampleCount);
  return {
    key,
    title,
    category,
    sampleCount,
    medianActualMinutes,
    recommendedDuration: medianActualMinutes,
    continuousSampleCount,
    medianContinuousMinutes,
    recommendedBlockMinutes:
      continuousConfidence === 'none' ? null : medianContinuousMinutes,
    confidence: learningConfidence(sampleCount),
  };
}

function timeBucketDefinition(bucket: string) {
  const match = bucket.match(/^(\d{2})-(\d{2})$/);
  if (!match) return { start: 0, end: 1440 };
  return { start: Number(match[1]) * 60, end: Number(match[2]) * 60 };
}

export function buildLearningSnapshot(
  rows: LearningEventRow[],
  dailyRows: DailyMetricRow[],
  enabled: boolean,
): LearningSnapshot {
  const reverted = new Set(
    rows
      .filter((row) => row.event_type === 'TASK_ACTION_UNDONE')
      .map((row) => row.related_event_id)
      .filter((value): value is string => Boolean(value)),
  );
  const usableRows = rows.filter((row) => !reverted.has(row.client_event_id));
  const events = usableRows.filter((row) =>
    TERMINAL_EVENTS.has(row.event_type),
  );
  const groups = new Map<string, LearningEventRow[]>();
  for (const event of usableRows) {
    const current = groups.get(event.task_group_id) ?? [];
    current.push(event);
    groups.set(event.task_group_id, current);
  }

  const completedSamples: Array<{
    key: string;
    title: string;
    category: string;
    actual: number;
  }> = [];
  for (const group of groups.values()) {
    const expectedSegments = Math.max(
      1,
      ...group.map((event) => event.segment_count || 1),
    );
    const completedSegments = new Set(
      group
        .filter((event) => event.event_type === 'TASK_COMPLETED')
        .map((event) => event.segment_index || 1),
    );
    if (completedSegments.size < expectedSegments) continue;
    const first = group[0];
    completedSamples.push({
      key: first.title_key,
      title: first.title,
      category: first.category,
      actual: group.reduce((total, event) => {
        return (
          total +
          ([
            'TASK_PAUSED',
            'TASK_COMPLETED',
            'TASK_STOPPED_EARLY',
            'TASK_OVERRAN',
          ].includes(event.event_type)
            ? event.continuous_minutes
            : 0)
        );
      }, 0),
    });
  }

  const continuousByKey = new Map<string, number[]>();
  const continuousByCategory = new Map<string, number[]>();
  for (const event of usableRows) {
    if (
      event.continuous_minutes <= 0 ||
      ![
        'TASK_PAUSED',
        'TASK_STOPPED_EARLY',
        'TASK_OVERRAN',
        'TASK_COMPLETED',
      ].includes(event.event_type)
    ) {
      continue;
    }
    continuousByKey.set(event.title_key, [
      ...(continuousByKey.get(event.title_key) ?? []),
      event.continuous_minutes,
    ]);
    continuousByCategory.set(event.category, [
      ...(continuousByCategory.get(event.category) ?? []),
      event.continuous_minutes,
    ]);
  }

  const byKey = new Map<string, typeof completedSamples>();
  const byCategory = new Map<string, typeof completedSamples>();
  const metadataByKey = new Map<string, { title: string; category: string }>();
  for (const event of usableRows) {
    if (event.title_key && event.title) {
      metadataByKey.set(event.title_key, {
        title: event.title,
        category: event.category,
      });
    }
  }
  for (const sample of completedSamples) {
    byKey.set(sample.key, [...(byKey.get(sample.key) ?? []), sample]);
    byCategory.set(sample.category, [
      ...(byCategory.get(sample.category) ?? []),
      sample,
    ]);
  }
  const taskKeys = new Set([...byKey.keys(), ...continuousByKey.keys()]);
  const tasks = [...taskKeys].flatMap((key) => {
    const metadata = metadataByKey.get(key);
    if (!metadata) return [];
    const samples = byKey.get(key) ?? [];
    return [
      profileFromSamples(
        key,
        metadata.title,
        metadata.category,
        samples.map((sample) => sample.actual),
        continuousByKey.get(key) ?? [],
      ),
    ];
  });
  const categoryKeys = new Set([
    ...byCategory.keys(),
    ...continuousByCategory.keys(),
  ]);
  const categories = [...categoryKeys].map((category) => {
    const samples = byCategory.get(category) ?? [];
    return profileFromSamples(
      category,
      category,
      category,
      samples.map((sample) => sample.actual),
      continuousByCategory.get(category) ?? [],
    );
  });

  const bucketEvents = new Map<string, LearningEventRow[]>();
  for (const event of events) {
    if (!event.time_bucket) continue;
    bucketEvents.set(event.time_bucket, [
      ...(bucketEvents.get(event.time_bucket) ?? []),
      event,
    ]);
  }
  const timeBuckets: TimeBucketLearningProfile[] = [...bucketEvents.entries()]
    .map(([bucket, samples]) => {
      const score = samples.reduce((total, sample) => {
        if (sample.outcome === 'completed') return total + 1;
        if (sample.outcome === 'partial') return total + 0.5;
        if (sample.outcome === 'unknown') return total + 0.25;
        return total;
      }, 0);
      const definition = timeBucketDefinition(bucket);
      return {
        bucket,
        ...definition,
        sampleCount: samples.length,
        successRate: Math.round((score / samples.length) * 100) / 100,
        confidence: learningConfidence(samples.length),
      };
    })
    .sort((a, b) => b.successRate - a.successRate);

  const usefulDays = dailyRows.filter(
    (row) => row.is_closed > 0 && row.task_count > 0 && row.actual_minutes > 0,
  );
  const dayConfidence = learningConfidence(usefulDays.length);
  const medianActualMinutes = roundFive(
    robustMedian(usefulDays.map((row) => row.actual_minutes)),
  );
  const headroom =
    dayConfidence === 'weak'
      ? 1.4
      : dayConfidence === 'medium'
        ? 1.25
        : dayConfidence === 'strong'
          ? 1.15
          : 1;
  return {
    enabled,
    totalOutcomeCount: events.length,
    tasks,
    categories,
    timeBuckets,
    dailyCapacity: {
      sampleCount: usefulDays.length,
      medianActualMinutes,
      recommendedMinutes: roundFive(medianActualMinutes * headroom),
      confidence: dayConfidence,
    },
  };
}

function confidenceWeight(confidence: LearningConfidence) {
  if (confidence === 'weak') return 0.25;
  if (confidence === 'medium') return 0.5;
  if (confidence === 'strong') return 0.75;
  return 0;
}

function planningBucket(
  bucket: TimeBucketLearningProfile,
  settings: PlannerSettings,
) {
  let start = toPlanningMinutes(bucket.start, settings);
  let end = toPlanningMinutes(bucket.end, settings);
  if (end <= start) end += 1440;
  if (start < settings.dayStart && settings.dayEnd > 1440) start += 1440;
  if (end <= start) end += 1440;
  start = Math.max(start, settings.dayStart);
  end = Math.min(end, settings.dayEnd);
  return end - start >= 20 ? { start, end } : null;
}

export function personalizeTasks(
  source: Task[],
  learning: LearningSnapshot,
  settings: PlannerSettings,
): PersonalizationResult {
  if (!learning.enabled) return { tasks: source, changed: false, messages: [] };
  const messages: string[] = [];
  let nextId = Math.max(Date.now(), ...source.map((task) => task.id)) + 1;
  const tails: Task[][] = [];
  const comparableBuckets = learning.timeBuckets.filter(
    (bucket) => bucket.confidence !== 'none',
  );
  const bestBucket =
    comparableBuckets.length >= 2 &&
    comparableBuckets[0].successRate >= 0.6 &&
    comparableBuckets[0].successRate >= comparableBuckets[1].successRate + 0.1
      ? comparableBuckets[0]
      : undefined;
  const primary = source.flatMap((task) => {
    const key = normalizeTaskKey(task.title);
    const category = inferTaskCategory(task.title);
    const exact = learning.tasks.find((profile) => profile.key === key);
    const categoryProfile = learning.categories.find(
      (profile) =>
        profile.key === category &&
        category !== 'general' &&
        profile.sampleCount >= 10,
    );
    const profile =
      exact && exact.confidence !== 'none' ? exact : categoryProfile;
    const profileWeight = profile
      ? confidenceWeight(profile.confidence) * (profile === exact ? 1 : 0.5)
      : 0;
    let totalDuration = task.originalDuration;
    if (!task.fixed && !task.learningAdjusted && profile && profileWeight > 0) {
      totalDuration = roundFive(
        task.originalDuration * (1 - profileWeight) +
          profile.recommendedDuration * profileWeight,
      );
      totalDuration = Math.max(
        Math.round(task.originalDuration * 0.65),
        Math.min(Math.round(task.originalDuration * 1.6), totalDuration),
      );
      totalDuration = roundFive(totalDuration);
      if (Math.abs(totalDuration - task.originalDuration) >= 10) {
        messages.push(`${task.title}を${totalDuration}分に調整`);
      }
    }
    const instanceId = task.instanceId ?? String(task.id);
    const base: Task = {
      ...task,
      category,
      instanceId,
      duration: totalDuration,
      originalDuration: totalDuration,
      learningAdjusted: totalDuration !== task.originalDuration,
      requestedDuration: task.requestedDuration ?? task.originalDuration,
      originalStart: task.originalStart ?? task.start,
      rescheduleCount: task.rescheduleCount ?? 0,
    };
    if (
      bestBucket &&
      task.priority === 'high' &&
      !task.fixed &&
      !task.learningAdjusted &&
      !task.flexible
    ) {
      const preferred = planningBucket(bestBucket, settings);
      if (preferred) {
        base.learnedPreferredStart = preferred.start;
        base.learnedPreferredEnd = preferred.end;
        base.learningAdjusted = true;
        messages.push('大事な予定の時間帯を実績から調整');
      }
    }
    const block = exact?.recommendedBlockMinutes ?? null;
    if (
      !task.fixed &&
      block &&
      exact &&
      learningConfidence(exact.continuousSampleCount) !== 'none' &&
      totalDuration >= Math.max(90, block + 20)
    ) {
      const segmentCount = Math.ceil(totalDuration / block);
      const segments: Task[] = [];
      let remaining = totalDuration;
      for (let index = 0; index < segmentCount; index += 1) {
        const segmentsLeft = segmentCount - index;
        const duration = roundFive(Math.min(block, remaining / segmentsLeft));
        remaining -= duration;
        segments.push({
          ...base,
          id: index === 0 ? task.id : nextId++,
          duration,
          originalDuration: duration,
          segmentIndex: index + 1,
          segmentCount,
          learningAdjusted: true,
        });
      }
      tails.push(segments.slice(1));
      messages.push(`${task.title}を${segmentCount}回に分割`);
      return [segments[0]];
    }
    return [base];
  });
  const maxTailCount = Math.max(0, ...tails.map((items) => items.length));
  const interleavedTails = Array.from({ length: maxTailCount }).flatMap(
    (_, index) => tails.flatMap((items) => items[index] ?? []),
  );
  return {
    tasks: [...primary, ...interleavedTails],
    changed:
      messages.length > 0 || primary.some((task) => task.learningAdjusted),
    messages: [...new Set(messages)],
  };
}

export function applyDailyCapacity(
  source: Task[],
  learning: LearningSnapshot,
  dayStart: number,
) {
  const capacity = learning.dailyCapacity;
  if (!learning.enabled || capacity.confidence === 'none') return source;
  let total = source
    .filter((task) => task.status === 'todo' && !task.tomorrow)
    .reduce((sum, task) => sum + task.duration, 0);
  if (total <= capacity.recommendedMinutes) return source;
  const deferred = new Set<number>();
  const candidates = source
    .filter(
      (task) =>
        task.status === 'todo' &&
        !task.tomorrow &&
        !task.fixed &&
        task.priority !== 'high',
    )
    .sort((a, b) => {
      const rank = { low: 0, medium: 1, high: 2 };
      return rank[a.priority] - rank[b.priority] || b.start - a.start;
    });
  for (const task of candidates) {
    if (total <= capacity.recommendedMinutes) break;
    deferred.add(task.id);
    total -= task.duration;
  }
  return source
    .map((task) =>
      deferred.has(task.id)
        ? {
            ...task,
            tomorrow: true,
            start: dayStart,
            end: dayStart + task.duration,
            changeReason: '実績から、無理のない一日の予定量に調整',
            learningAdjusted: true,
          }
        : task,
    )
    .sort((a, b) =>
      a.tomorrow !== b.tomorrow ? (a.tomorrow ? 1 : -1) : a.start - b.start,
    );
}
