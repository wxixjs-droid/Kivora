import type { StatisticsModule } from '../settings/settings-state';

const modules: readonly StatisticsModule[] = ['quota', 'traffic', 'speed', 'session', 'history'];
export type Source = 'all' | 'local' | `subscription:${string}`;
export type Period = '24h' | '7d' | '30d' | 'all';
export type Reason = 'manual' | 'switch' | 'network' | 'error';
export type LocalSession = {
  id: string;
  sourceId: string | null;
  profile: string;
  startedAt: number;
  endedAt: number;
  rxBytes?: number;
  txBytes?: number;
  reason: Reason;
  fixture?: boolean;
};

const hour = 3600000;
const day = 24 * hour;
export const periodNames: Record<Period, string> = { '24h': '24 ч', '7d': '7 дней', '30d': '30 дней', all: 'Всё время' };
export const reasons: Record<Reason, string> = {
  manual: 'Отключено вручную', switch: 'Смена профиля', network: 'Потеря сети', error: 'Ошибка',
};
export function sourceFor(id: string | null): Source {
  return id === null ? 'local' : `subscription:${id}`;
}

function matchesSource(session: LocalSession, source: Source) {
  return source === 'all' || sourceFor(session.sourceId) === source;
}

function timeWindow(period: Period) {
  return { '24h': day, '7d': 7 * day, '30d': 30 * day, all: Infinity }[period];
}

export function filterHistory(sessions: readonly LocalSession[], filters: { source: Source; period: Period; reason: Reason | 'all' },
  retention: 7 | 30 | 90 | 365 | 'all', now: number) {
  const cutoff = now - Math.min(timeWindow(filters.period), retention === 'all' ? Infinity : retention * day);
  return sessions.filter((session) => session.endedAt >= cutoff && session.endedAt <= now && matchesSource(session, filters.source)
    && (filters.reason === 'all' || session.reason === filters.reason)).sort((a, b) => b.endedAt - a.endedAt);
}

export type Bucket = { from: number; to: number; rxBytes: number; txBytes: number; samples: number };

export function getLocalSeries(sessions: readonly LocalSession[], source: Source, period: Period, now: number) {
  const selected = sessions.filter((session) => session.endedAt <= now && matchesSource(session, source));
  const count = { '24h': 6, '7d': 7, '30d': 6, all: 8 }[period];
  const extent = period === 'all' ? selected.reduce((longest, session) => Math.max(longest, now - session.endedAt), 7 * day)
    : timeWindow(period);
  const step = Math.ceil(extent / count);
  const from = now - step * count;
  const buckets: Bucket[] = Array.from({ length: count }, (_, index) => ({
    from: from + index * step, to: from + (index + 1) * step, rxBytes: 0, txBytes: 0, samples: 0,
  }));
  const totals = { rxBytes: 0, txBytes: 0 };
  const perSource = new Map<Source, number>();
  for (const session of selected) {
    if (session.endedAt < from || (session.rxBytes === undefined && session.txBytes === undefined)) continue;
    const index = Math.min(count - 1, Math.floor((session.endedAt - from) / step));
    const rx = session.rxBytes ?? 0;
    const tx = session.txBytes ?? 0;
    const bucket = buckets[index];
    bucket.rxBytes += rx;
    bucket.txBytes += tx;
    bucket.samples += 1;
    totals.rxBytes += rx;
    totals.txBytes += tx;
    const id = sourceFor(session.sourceId);
    perSource.set(id, (perSource.get(id) ?? 0) + rx + tx);
  }
  const distribution = Array.from(perSource, ([source, bytes]) => ({ source, bytes })).sort((a, b) => b.bytes - a.bytes);
  return { buckets, totals, distribution };
}

export function getVisibleModules(order: readonly StatisticsModule[], hidden: readonly StatisticsModule[]) {
  return [...new Set([...order, ...modules])].filter((module) => !hidden.includes(module));
}

export function demoSessions(now: number, sources: readonly string[], local: boolean): LocalSession[] {
  return [...sources, ...(local ? [null] : [])].flatMap((sourceId, sourceIndex) =>
    [0.2, 0.6, 1.4, 2.5, 3.2, 4.7, 5.3, 6.8, 8, 11, 17, 26, 42].map((days, index) => {
      const endedAt = now - days * day - sourceIndex * hour;
      const weight = [9, 3, 7, 3, 11, 4, 8, 5, 10, 4, 7, 12, 3][index] / (sourceIndex + 1);
      return {
        id: `fixture-${sourceId}-${index}`, sourceId, profile: sourceId === 'main'
          ? 'Frankfurt 01' : sourceId === 'reserve' ? 'Helsinki 01' : 'Local Gateway',
        startedAt: endedAt - (index % 4 + 1) * 570000,
        endedAt, rxBytes: Math.round(weight * 125e6), txBytes: Math.round(weight * 42e6),
        reason: index % 5 === 3 ? 'network' : index % 4 === 2 ? 'switch' : 'manual', fixture: true,
      };
    }),
  );
}

export function formatBytes(bytes?: number) {
  if (bytes === undefined) return '—';
  if (!bytes) return '0 Б';
  const unit = Math.min(4, Math.floor(Math.log(Math.max(1, bytes)) / Math.log(1000)));
  return `${new Intl.NumberFormat('ru', { maximumFractionDigits: unit === 0 ? 0 : 1 }).format(bytes / 1000 ** unit)} ${['Б', 'КБ', 'МБ', 'ГБ', 'ТБ'][unit]}`;
}

export function formatRate(bytes: number, units: 'bits' | 'bytes') {
  if (units === 'bytes') return `${formatBytes(bytes)}/с`;
  const rate = bytes * 8;
  const power = rate >= 1e6 ? 2 : rate >= 1000 ? 1 : 0;
  return `${new Intl.NumberFormat('ru', { maximumFractionDigits: 1 }).format(rate / 1000 ** power)} ${['бит/с', 'кбит/с', 'Мбит/с'][power]}`;
}
