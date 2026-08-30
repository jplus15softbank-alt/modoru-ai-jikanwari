'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlarmClock, ArrowRight, Briefcase, Calendar, Check, ChevronRight, Clock, Coffee, FastForward, Flag, Heart, Moon, MoreHorizontal, Play, RotateCcw, Sparkles, Timer } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type Priority = 'high' | 'medium' | 'low';
type TaskStatus = 'todo' | 'done' | 'skipped';
type Task = { id: number; title: string; duration: number; originalDuration: number; priority: Priority; fixed: boolean; fixedStart?: number; start: number; end: number; status: TaskStatus; shortened?: boolean; tomorrow?: boolean };

const starterText = `企画書のたたき台 80分 最優先
競合リサーチ 45分 重要
12:30 チームランチ 60分 固定
メール返信 25分
筋トレ 40分 できれば`;

const starterTasks: Task[] = [
  { id: 1, title: '企画書のたたき台', duration: 80, originalDuration: 80, priority: 'high', fixed: false, start: 570, end: 650, status: 'todo' },
  { id: 2, title: '競合リサーチ', duration: 45, originalDuration: 45, priority: 'high', fixed: false, start: 660, end: 705, status: 'todo' },
  { id: 3, title: 'チームランチ', duration: 60, originalDuration: 60, priority: 'medium', fixed: true, fixedStart: 750, start: 750, end: 810, status: 'todo' },
  { id: 4, title: 'メール返信', duration: 25, originalDuration: 25, priority: 'medium', fixed: false, start: 820, end: 845, status: 'todo' },
  { id: 5, title: '筋トレ', duration: 40, originalDuration: 40, priority: 'low', fixed: false, start: 855, end: 895, status: 'todo' },
];

const reasons = [
  { id: 'overslept', label: '寝坊した', note: '今から始め直す', icon: Moon },
  { id: 'overrun', label: '長引いた', note: '遅れを吸収する', icon: Timer },
  { id: 'tired', label: '疲れた', note: '負荷を軽くする', icon: Heart },
  { id: 'urgent', label: '急用が入った', note: '固定予定を守る', icon: Briefcase },
  { id: 'procrastinated', label: 'サボった', note: '大丈夫、戻ろう', icon: Coffee },
  { id: 'other', label: 'その他', note: '残りだけ整える', icon: MoreHorizontal },
] as const;

function toTime(total: number) {
  const normalized = Math.max(0, Math.min(total, 24 * 60 - 1));
  return `${String(Math.floor(normalized / 60)).padStart(2, '0')}:${String(normalized % 60).padStart(2, '0')}`;
}

function roundToFive(total: number) { return Math.ceil(total / 5) * 5; }

function buildSchedule(items: Task[], from: number, reason?: string) {
  let cursor = roundToFive(from);
  const dayEnd = 21 * 60 + 30;
  const fixedFuture = items.filter((item) => item.fixed && item.fixedStart !== undefined && item.fixedStart >= from).sort((a, b) => (a.fixedStart ?? 0) - (b.fixedStart ?? 0));

  const scheduled = items.map((item) => {
    if (item.status !== 'todo') return item;
    let duration = item.originalDuration;
    let shortened = false;
    let tomorrow = false;
    if (reason === 'tired' && !item.fixed) {
      duration = Math.max(20, Math.round((duration * 0.75) / 5) * 5);
      shortened = duration < item.originalDuration;
    }
    if (item.fixed && item.fixedStart !== undefined && item.fixedStart >= from) {
      const start = item.fixedStart;
      const end = start + duration;
      cursor = Math.max(cursor, end + 10);
      return { ...item, duration, start, end, shortened, tomorrow: false };
    }
    const nextFixed = fixedFuture.find((fixed) => (fixed.fixedStart ?? 0) > cursor);
    if (nextFixed && cursor + duration > (nextFixed.fixedStart ?? dayEnd)) {
      const available = (nextFixed.fixedStart ?? dayEnd) - cursor - 10;
      if (available >= 20 && item.priority !== 'high') { duration = available; shortened = true; }
      else cursor = (nextFixed.fixedStart ?? cursor) + nextFixed.duration + 10;
    }
    if (cursor + duration > dayEnd) {
      const available = dayEnd - cursor;
      if (available >= 20 && item.priority === 'high') { duration = available; shortened = true; }
      else tomorrow = true;
    }
    const start = tomorrow ? 9 * 60 : cursor;
    const end = start + duration;
    if (!tomorrow) cursor = end + 10;
    return { ...item, duration, start, end, shortened, tomorrow };
  });

  return scheduled.sort((a, b) => {
    if (a.tomorrow !== b.tomorrow) return a.tomorrow ? 1 : -1;
    return a.start - b.start;
  });
}

function parseTasks(text: string, now: number): Task[] {
  const lines = text.split(/\n|、/).map((line) => line.trim()).filter(Boolean);
  const parsed = lines.map((line, index) => {
    const timeMatch = line.match(/(?:^|\s)(\d{1,2}):(\d{2})(?:\s|$)/);
    const hoursMatch = line.match(/(\d+(?:\.\d+)?)\s*時間/);
    const minutesMatch = line.match(/(\d+)\s*分/);
    const duration = hoursMatch ? Math.round(Number(hoursMatch[1]) * 60) : minutesMatch ? Number(minutesMatch[1]) : 45;
    const priority: Priority = /最優先|重要|優先度高/.test(line) ? 'high' : /できれば|余裕があれば|優先度低/.test(line) ? 'low' : 'medium';
    const fixedStart = timeMatch ? Number(timeMatch[1]) * 60 + Number(timeMatch[2]) : undefined;
    const fixed = /固定/.test(line) || fixedStart !== undefined;
    const title = line.replace(/(?:^|\s)\d{1,2}:\d{2}(?:\s|$)/, ' ').replace(/\d+(?:\.\d+)?\s*時間/, '').replace(/\d+\s*分/, '').replace(/最優先|重要|優先度高|できれば|余裕があれば|優先度低|固定/g, '').trim() || `タスク ${index + 1}`;
    const alreadyCompleted = fixedStart !== undefined && fixedStart < now;
    const start = fixedStart ?? 0;
    return {
      id: Date.now() + index,
      title,
      duration,
      originalDuration: duration,
      priority,
      fixed,
      fixedStart,
      start,
      end: start + duration,
      status: (alreadyCompleted ? 'done' : 'todo') as TaskStatus,
    };
  });
  return buildSchedule(parsed, Math.max(roundToFive(now), 8 * 60 + 30));
}

function TaskCard({ task, active = false }: { task: Task; active?: boolean }) {
  const priorityLabel = task.priority === 'high' ? '大事' : task.priority === 'low' ? '余裕があれば' : '通常';
  return (
    <article className={cn('group relative grid grid-cols-[66px_1fr_auto] items-center gap-3 rounded-2xl border border-ink/8 bg-white px-4 py-3.5 transition-all sm:grid-cols-[74px_1fr_auto]', active && 'border-coral/35 bg-coral-soft shadow-[0_12px_34px_rgba(238,111,87,0.12)]', task.status !== 'todo' && 'opacity-55')}>
      <div className="font-mono text-[13px] leading-tight text-ink/55">
        <strong className="block text-[15px] font-semibold text-ink">{task.tomorrow ? '明日' : toTime(task.start)}</strong>
        <span>{task.tomorrow ? toTime(task.start) : toTime(task.end)}</span>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className={cn('truncate text-[15px] font-semibold', task.status === 'done' && 'line-through')}>{task.title}</h3>
          {task.fixed && <Badge variant="outline" className="h-5 border-ink/10 bg-paper text-[10px] text-ink/60">固定</Badge>}
          {task.shortened && <Badge className="h-5 bg-sun/20 text-[10px] text-ink">短縮</Badge>}
        </div>
        <p className="mt-1 flex items-center gap-2 text-xs text-ink/45"><span>{task.duration}分</span><span className="h-0.5 w-0.5 rounded-full bg-ink/30" /><span>{priorityLabel}</span></p>
      </div>
      <div className={cn('grid size-8 place-items-center rounded-full border', task.status === 'done' ? 'border-mint bg-mint text-white' : active ? 'border-coral bg-coral text-white' : 'border-ink/10 text-ink/30')}>
        {task.status === 'done' ? <Check className="size-4" /> : active ? <Play className="ml-0.5 size-3.5 fill-current" /> : <ChevronRight className="size-4" />}
      </div>
    </article>
  );
}

export default function Home() {
  const [input, setInput] = useState(starterText);
  const [tasks, setTasks] = useState<Task[]>(starterTasks);
  const [view, setView] = useState<'plan' | 'now'>('plan');
  const [minutesNow, setMinutesNow] = useState(10 * 60 + 42);
  const [isReplanOpen, setIsReplanOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [notice, setNotice] = useState('無理のないペースで組んでいます');

  useEffect(() => {
    const update = () => { const date = new Date(); setMinutesNow(date.getHours() * 60 + date.getMinutes()); };
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const remaining = tasks.filter((task) => task.status === 'todo' && !task.tomorrow);
  const activeTask = useMemo(() => remaining.find((task) => minutesNow >= task.start && minutesNow < task.end) ?? remaining[0], [remaining, minutesNow]);
  const completed = tasks.filter((task) => task.status === 'done').length;
  const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;

  function generatePlan() {
    const next = parseTasks(input, minutesNow);
    if (!next.length) return;
    const completedPastPlans = next.filter((task) => task.status === 'done').length;
    setTasks(next);
    setView('plan');
    setNotice(
      completedPastPlans > 0
        ? `過去の予定${completedPastPlans}件は完了として、残りを組みました`
        : `${next.length}件を、休憩をはさみながら組みました`,
    );
  }
  function completeCurrent() {
    if (!activeTask) return;
    setTasks((current) => current.map((task) => task.id === activeTask.id ? { ...task, status: 'done' } : task));
    setNotice('完了、おつかれさま。次は急がなくて大丈夫です');
  }
  function extendCurrent() {
    if (!activeTask) return;
    setTasks((current) => buildSchedule(current.map((task) => task.id === activeTask.id ? { ...task, duration: task.duration + 15, originalDuration: task.originalDuration + 15, end: task.end + 15 } : task), activeTask.start));
    setNotice('15分延長しました。後ろの予定もそっと調整済みです');
  }
  function skipCurrent() {
    if (!activeTask) return;
    setTasks((current) => buildSchedule(current.map((task) => task.id === activeTask.id ? { ...task, status: 'skipped' as TaskStatus } : task), minutesNow));
    setNotice('スキップしました。気持ちを切り替えて次へ進めます');
  }
  function applyReplan() {
    setTasks((current) => buildSchedule(current, minutesNow, selectedReason ?? undefined));
    setNotice('大事な予定を残し、入り切らない分は明日へ送りました');
    setIsReplanOpen(false); setSelectedReason(null); setView('plan');
  }

  return (
    <main className="min-h-screen overflow-x-hidden bg-paper text-ink">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <header className="sticky top-0 z-40 border-b border-ink/7 bg-paper/88 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-[1180px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-[13px] bg-ink text-paper shadow-sm"><RotateCcw className="size-[17px]" /></div>
            <div><p className="text-[17px] font-bold leading-none tracking-[-0.03em]">もどる</p><p className="mt-1 text-[9px] font-semibold tracking-[0.16em] text-ink/38">AI TIME PLANNER</p></div>
          </div>
          <nav className="flex items-center rounded-full border border-ink/8 bg-white/75 p-1" aria-label="画面切り替え">
            <button onClick={() => setView('plan')} className={cn('rounded-full px-3.5 py-1.5 text-xs font-semibold transition', view === 'plan' ? 'bg-ink text-white shadow-sm' : 'text-ink/50 hover:text-ink')}>今日</button>
            <button onClick={() => setView('now')} className={cn('flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition', view === 'now' ? 'bg-ink text-white shadow-sm' : 'text-ink/50 hover:text-ink')}><span className={cn('size-1.5 rounded-full bg-coral', view === 'now' && 'animate-pulse bg-mint')} /> NOW</button>
          </nav>
          <Button variant="outline" onClick={() => setIsReplanOpen(true)} className="h-9 rounded-full border-coral/25 bg-coral-soft px-3 text-xs font-bold text-coral hover:bg-coral/15 sm:px-4"><RotateCcw /><span className="hidden sm:inline">予定、崩れた？</span><span className="sm:hidden">組み直す</span></Button>
        </div>
      </header>

      {view === 'plan' ? (
        <div className="mx-auto grid max-w-[1180px] gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[0.86fr_1.14fr] lg:px-8 lg:py-10">
          <section className="lg:sticky lg:top-[108px] lg:self-start">
            <Badge className="mb-4 h-6 border border-mint/25 bg-mint-soft px-2.5 text-mint-dark"><Sparkles className="size-3" /> 今日を、今から整える</Badge>
            <h1 className="max-w-md text-[clamp(2rem,4.4vw,3.65rem)] font-bold leading-[1.06] tracking-[-0.055em]">完璧じゃなくていい。<br /><span className="text-coral">戻れればいい。</span></h1>
            <p className="mt-4 max-w-lg text-[14px] leading-7 text-ink/56 sm:text-[15px]">やることをそのまま書いてください。固定予定と優先度を読み取り、今日の残り時間にちょうどよく並べます。</p>
            <div className="mt-7 rounded-[24px] border border-ink/8 bg-white/88 p-3 shadow-[0_24px_70px_rgba(27,39,45,0.08)] backdrop-blur sm:p-4">
              <label htmlFor="tasks" className="mb-2.5 flex items-center justify-between px-1 text-xs font-bold"><span className="flex items-center gap-2"><Flag className="size-3.5 text-coral" />今日やること</span><span className="font-normal text-ink/35">自然な言葉でOK</span></label>
              <Textarea id="tasks" value={input} onChange={(event) => setInput(event.target.value)} className="min-h-[166px] resize-none rounded-[17px] border-ink/8 bg-paper/75 px-4 py-3.5 text-[14px] leading-7 shadow-inner shadow-ink/[0.02] focus-visible:border-mint/60 focus-visible:ring-mint/10" placeholder="例：資料づくり 60分 最優先" />
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[10px] leading-4 text-ink/38">「18:00 歯医者 60分 固定」のように書けます</p>
                <Button onClick={generatePlan} className="h-11 rounded-[14px] bg-ink px-5 font-bold text-white shadow-lg shadow-ink/10 hover:bg-ink/88"><Sparkles /> AI時間割をつくる <ArrowRight /></Button>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2">{[['固定予定', '時刻を守る'], ['優先度', '大事を先に'], ['余白', '10分ずつ']].map(([title, caption]) => <div key={title} className="rounded-2xl border border-ink/7 bg-white/45 px-3 py-3"><p className="text-[11px] font-bold">{title}</p><p className="mt-0.5 text-[9px] text-ink/40">{caption}</p></div>)}</div>
          </section>

          <section className="rounded-[28px] border border-ink/8 bg-[#f7f4ed]/88 p-3 shadow-[0_24px_80px_rgba(27,39,45,0.07)] backdrop-blur sm:p-5">
            <div className="flex items-start justify-between gap-4 px-2 pb-4 pt-2">
              <div><div className="flex items-center gap-2 text-xs font-semibold text-ink/45"><Calendar className="size-3.5" /> 8月30日・日曜日</div><h2 className="mt-1.5 text-xl font-bold tracking-[-0.025em]">今日の時間割</h2></div>
              <div className="rounded-2xl bg-white px-3 py-2 text-right shadow-sm ring-1 ring-ink/5"><p className="font-mono text-base font-bold">{toTime(minutesNow)}</p><p className="text-[9px] font-semibold text-mint-dark">いまの時刻</p></div>
            </div>
            <div className="mb-4 rounded-2xl border border-mint/20 bg-mint-soft px-4 py-3"><div className="flex items-center gap-3"><div className="grid size-8 shrink-0 place-items-center rounded-full bg-mint text-white"><Check className="size-4" /></div><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{notice}</p><p className="mt-0.5 text-[10px] text-ink/45">あとから何度でも組み直せます</p></div></div></div>
            <div className="space-y-2.5">{tasks.map((task) => <TaskCard key={task.id} task={task} active={task.id === activeTask?.id} />)}</div>
            <button onClick={() => setIsReplanOpen(true)} className="mt-3 flex w-full items-center justify-between rounded-2xl border border-dashed border-coral/30 bg-white/40 px-4 py-3 text-left transition hover:border-coral/60 hover:bg-coral-soft"><span><strong className="block text-xs text-coral">予定どおりじゃなくなった？</strong><span className="mt-0.5 block text-[10px] text-ink/40">責めません。今からの予定だけ直します。</span></span><RotateCcw className="size-4 text-coral" /></button>
          </section>
        </div>
      ) : (
        <section className="mx-auto flex min-h-[calc(100vh-68px)] max-w-[980px] items-center px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid w-full gap-5 lg:grid-cols-[1fr_0.72fr]">
            <div className="relative overflow-hidden rounded-[32px] bg-ink p-6 text-white shadow-[0_35px_100px_rgba(27,39,45,0.22)] sm:p-9">
              <div className="absolute -right-20 -top-20 size-64 rounded-full bg-coral/20 blur-3xl" />
              <div className="relative"><div className="flex items-center justify-between"><Badge className="h-7 bg-white/10 px-3 text-white"><span className="size-1.5 animate-pulse rounded-full bg-mint" /> NOW</Badge><span className="font-mono text-sm text-white/55">{toTime(minutesNow)}</span></div>
                {activeTask ? <>
                  <p className="mt-14 text-xs font-semibold tracking-[0.12em] text-white/40">いまは、これだけ</p><h1 className="mt-3 max-w-lg text-[clamp(2.2rem,6vw,4.5rem)] font-bold leading-[1.04] tracking-[-0.055em]">{activeTask.title}</h1>
                  <div className="mt-8 flex items-end justify-between gap-6"><div><p className="font-mono text-2xl font-semibold">{toTime(activeTask.start)} — {toTime(activeTask.end)}</p><p className="mt-1 text-xs text-white/42">残りは終わってから考えれば大丈夫</p></div><div className="grid size-20 shrink-0 place-items-center rounded-full border border-white/15 bg-white/8 text-center"><span className="font-mono text-lg font-bold">{activeTask.duration}<small className="block text-[9px] font-normal text-white/40">MIN</small></span></div></div>
                  <Progress value={Math.min(82, Math.max(14, Math.round(((minutesNow - activeTask.start) / activeTask.duration) * 100)))} className="mt-8 [&_[data-slot=progress-track]]:h-1.5 [&_[data-slot=progress-track]]:bg-white/10 [&_[data-slot=progress-indicator]]:bg-coral" />
                  <div className="mt-7 grid grid-cols-3 gap-2.5"><Button onClick={completeCurrent} className="h-12 rounded-2xl bg-mint font-bold text-white hover:bg-mint/90"><Check /> 完了</Button><Button onClick={extendCurrent} variant="outline" className="h-12 rounded-2xl border-white/15 bg-white/7 font-bold text-white hover:bg-white/12 hover:text-white"><Clock /> 15分延長</Button><Button onClick={skipCurrent} variant="ghost" className="h-12 rounded-2xl text-white/60 hover:bg-white/8 hover:text-white"><FastForward /> スキップ</Button></div>
                </> : <div className="py-24 text-center"><Check className="mx-auto size-10 text-mint" /><h1 className="mt-5 text-3xl font-bold">今日はここまで</h1><p className="mt-2 text-sm text-white/45">できた分で、十分です。</p></div>}
              </div>
            </div>
            <aside className="flex flex-col rounded-[28px] border border-ink/8 bg-white/75 p-5 backdrop-blur sm:p-6">
              <div className="flex items-center justify-between"><div><p className="text-[10px] font-semibold tracking-[0.12em] text-ink/38">TODAY</p><h2 className="mt-1 text-lg font-bold">今日の進み具合</h2></div><span className="font-mono text-2xl font-bold text-mint-dark">{progress}%</span></div>
              <Progress value={progress} className="mt-5 [&_[data-slot=progress-track]]:h-2 [&_[data-slot=progress-indicator]]:bg-mint" /><div className="my-6 h-px bg-ink/7" /><p className="text-xs font-bold text-ink/45">このあと</p>
              <div className="mt-3 flex-1 space-y-3">{remaining.filter((task) => task.id !== activeTask?.id).slice(0, 3).map((task) => <div key={task.id} className="flex items-center gap-3"><span className="w-10 font-mono text-xs text-ink/38">{toTime(task.start)}</span><span className="h-6 w-px bg-ink/8" /><span className="min-w-0 truncate text-xs font-semibold">{task.title}</span></div>)}</div>
              <button onClick={() => setIsReplanOpen(true)} className="mt-6 rounded-2xl bg-coral-soft px-4 py-4 text-left transition hover:bg-coral/15"><span className="flex items-center justify-between text-xs font-bold text-coral">予定、崩れた？ <RotateCcw className="size-4" /></span><span className="mt-1 block text-[10px] leading-4 text-ink/42">今からやり直すためのボタンです。</span></button>
            </aside>
          </div>
        </section>
      )}

      <Dialog open={isReplanOpen} onOpenChange={(open) => { setIsReplanOpen(open); if (!open) setSelectedReason(null); }}>
        <DialogContent className="max-w-[560px] gap-0 rounded-[28px] border-ink/8 bg-paper p-5 shadow-2xl sm:p-7" showCloseButton>
          <DialogHeader><div className="mb-3 grid size-11 place-items-center rounded-2xl bg-coral-soft text-coral"><AlarmClock className="size-5" /></div><DialogTitle className="text-2xl font-bold tracking-[-0.035em]">大丈夫。何がありましたか？</DialogTitle><DialogDescription className="leading-6 text-ink/48">理由は予定を整えるためだけに使います。反省会はしません。</DialogDescription></DialogHeader>
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">{reasons.map((reason) => { const Icon = reason.icon; return <button key={reason.id} onClick={() => setSelectedReason(reason.id)} className={cn('rounded-2xl border p-3.5 text-left transition', selectedReason === reason.id ? 'border-coral bg-coral-soft shadow-sm' : 'border-ink/8 bg-white hover:border-ink/16')}><Icon className={cn('size-4.5', selectedReason === reason.id ? 'text-coral' : 'text-ink/45')} /><strong className="mt-3 block text-xs">{reason.label}</strong><span className="mt-0.5 block text-[9px] text-ink/38">{reason.note}</span></button>; })}</div>
          {selectedReason && <div className="mt-4 rounded-2xl border border-mint/18 bg-mint-soft p-4"><p className="text-xs font-bold text-mint-dark">こんなふうに直します</p><ul className="mt-2 space-y-1.5 text-[11px] leading-5 text-ink/56"><li className="flex gap-2"><Check className="mt-1 size-3 shrink-0 text-mint" />大事な予定と固定予定は残す</li><li className="flex gap-2"><Check className="mt-1 size-3 shrink-0 text-mint" />軽いタスクは短くするか、明日へ送る</li><li className="flex gap-2"><Check className="mt-1 size-3 shrink-0 text-mint" />現在時刻から10分の余白つきで並べ直す</li></ul></div>}
          <Button disabled={!selectedReason} onClick={applyReplan} className="mt-5 h-12 w-full rounded-2xl bg-ink font-bold text-white hover:bg-ink/88"><RotateCcw /> 今からの予定を組み直す</Button><p className="mt-3 text-center text-[10px] text-ink/35">今日できなかった分は、失敗ではありません。</p>
        </DialogContent>
      </Dialog>
    </main>
  );
}
