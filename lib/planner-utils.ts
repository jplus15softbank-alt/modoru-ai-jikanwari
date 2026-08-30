export function toTime(total: number) {
  const normalized = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, '0')}:${String(normalized % 60).padStart(2, '0')}`;
}
export function fromTime(value: string) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}
export function dateLabel() {
  return new Intl.DateTimeFormat('ja-JP', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date());
}

export function dateFromKey(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function dateLabelFromKey(key: string, includeYear = false) {
  return new Intl.DateTimeFormat('ja-JP', {
    ...(includeYear ? { year: 'numeric' as const } : {}),
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(dateFromKey(key));
}

export function elapsedMinutesSince(startedAt: string, planningNow: number) {
  const started = new Date(startedAt);
  let startedMinutes = started.getHours() * 60 + started.getMinutes();
  while (planningNow - startedMinutes >= 1440) startedMinutes += 1440;
  while (startedMinutes > planningNow) startedMinutes -= 1440;
  return Math.max(0, planningNow - startedMinutes);
}
