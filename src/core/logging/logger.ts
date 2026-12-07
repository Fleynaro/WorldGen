import pino, { type Logger } from 'pino';

export type LogLevelName = 'debug' | 'info' | 'warn' | 'error' | 'fatal';

export type LogEntry = {
  readonly id: string;
  readonly time: string;
  readonly level: LogLevelName;
  readonly levelValue: number;
  readonly message: string;
  readonly fields: Readonly<Record<string, unknown>>;
};

type RawPinoRecord = Record<string, unknown> & { level?: unknown; time?: unknown; msg?: unknown };
type LogSubscriber = (entries: readonly LogEntry[]) => void;

const maxEntries = 10_000;
const entries: LogEntry[] = [];
const pendingWrites: LogEntry[] = [];
const subscribers = new Set<LogSubscriber>();
let writeTimer: number | undefined;
let logSequence = 0;
const logSessionReady = clearLogFileForNewSession();

const levelNames: Readonly<Record<number, LogLevelName>> = {
  20: 'debug',
  30: 'info',
  40: 'warn',
  50: 'error',
  60: 'fatal',
};

function normalizeLevel(value: unknown): LogLevelName {
  const normalized = String(value ?? 'info').toLowerCase();
  return normalized === 'debug' ||
    normalized === 'info' ||
    normalized === 'warn' ||
    normalized === 'error' ||
    normalized === 'fatal'
    ? normalized
    : 'info';
}

export const configuredLogLevel = normalizeLevel(import.meta.env.VITE_LOG_LEVEL);

function entryFromRecord(record: RawPinoRecord): LogEntry {
  const levelValue = typeof record.level === 'number' ? record.level : 30;
  const rawTime =
    typeof record.time === 'string' || typeof record.time === 'number' ? record.time : Date.now();
  const fields = Object.fromEntries(
    Object.entries(record).filter(([key]) => key !== 'level' && key !== 'time' && key !== 'msg'),
  );
  logSequence++;
  return {
    id: `${String(rawTime)}-${logSequence}`,
    time: typeof rawTime === 'number' ? new Date(rawTime).toISOString() : rawTime,
    level: levelNames[levelValue] ?? 'info',
    levelValue,
    message: typeof record.msg === 'string' ? record.msg : 'Structured log event',
    fields: fields as Record<string, unknown>,
  };
}

function publish(): void {
  const snapshot = [...entries];
  subscribers.forEach((subscriber) => subscriber(snapshot));
}

function acceptRecord(record: RawPinoRecord): void {
  const entry = entryFromRecord(record);
  entries.push(entry);
  pendingWrites.push(entry);
  if (entries.length > maxEntries) entries.splice(0, entries.length - maxEntries);
  publish();
  if (writeTimer === undefined) writeTimer = window.setTimeout(() => void flushToLogFile(), 80);
}

async function flushToLogFile(): Promise<void> {
  writeTimer = undefined;
  await logSessionReady;
  if (pendingWrites.length === 0) return;
  const batch = pendingWrites.splice(0, 100);
  try {
    const response = await fetch('/__worldgen/logs', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(batch),
    });
    if (!response.ok) throw new Error(`Log collector returned HTTP ${response.status}.`);
  } catch (error) {
    console.warn('[WorldGen logger] Could not persist the log batch to logs/worldgen.log.', error);
  }
  if (pendingWrites.length > 0 && writeTimer === undefined) {
    writeTimer = window.setTimeout(() => void flushToLogFile(), 80);
  }
}

async function clearLogFileForNewSession(): Promise<void> {
  try {
    const response = await fetch('/__worldgen/logs', { method: 'DELETE' });
    if (!response.ok) throw new Error(`Log collector returned HTTP ${response.status}.`);
  } catch (error) {
    console.warn('[WorldGen logger] Could not clear logs/worldgen.log for the new session.', error);
  }
}

export const rootLogger: Logger = pino({
  level: configuredLogLevel,
  base: { application: 'WorldGen' },
  browser: {
    asObject: true,
    write(record) {
      acceptRecord(record as RawPinoRecord);
    },
  },
});

export function createScopedLogger(bindings: Record<string, unknown>): Logger {
  return rootLogger.child(bindings);
}

export function getLogEntries(): readonly LogEntry[] {
  return entries;
}

export function subscribeToLogs(subscriber: LogSubscriber): () => void {
  subscribers.add(subscriber);
  subscriber(entries);
  return () => subscribers.delete(subscriber);
}

export function serializeForLog(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
    return value;
  if (typeof value === 'undefined') return '[undefined]';
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'function') return `[Function ${value.name || 'anonymous'}]`;
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  if (typeof value !== 'object') return String(value);
  if (seen.has(value)) return '[Circular]';
  seen.add(value);

  const object = value as Record<string, unknown>;
  if (
    object.userData &&
    typeof object.userData === 'object' &&
    (object.userData as Record<string, unknown>).isWorldObject
  ) {
    const metadata = (object.metadata ?? {}) as Record<string, unknown>;
    const children = Array.isArray(object.children) ? object.children : [];
    const anchors = Array.isArray(object.anchors) ? object.anchors : [];
    return {
      objectId: metadata.id,
      objectType: metadata.objectType,
      displayName: metadata.displayName,
      builderId: metadata.builderId,
      childCount: children.length,
      anchorCount: anchors.length,
    };
  }
  if (depth >= 5) return `[${Array.isArray(value) ? 'Array' : 'Object'} omitted after depth limit]`;
  if (Array.isArray(value)) {
    const sample = value.slice(0, 40).map((item) => serializeForLog(item, depth + 1, seen));
    return value.length > sample.length ? { sample, omittedCount: value.length - sample.length } : sample;
  }
  const entries = Object.entries(object).slice(0, 80);
  const result = Object.fromEntries(
    entries.map(([key, item]) => [key, serializeForLog(item, depth + 1, seen)]),
  );
  if (Object.keys(object).length > entries.length)
    result.omittedPropertyCount = Object.keys(object).length - entries.length;
  return result;
}

export function formatLogEntry(entry: LogEntry): string {
  return JSON.stringify(entry);
}
