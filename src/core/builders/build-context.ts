import type { Logger } from 'pino';
import type { ChunkAddress } from '../../world/chunk-address';
import { createScopedLogger } from '../logging/logger';

export type RandomSource = {
  next(): number;
  range(minimum: number, maximum: number): number;
  integer(minimum: number, maximum: number): number;
};

export function createRandom(seed: number): RandomSource {
  let state = seed >>> 0;
  const next = (): number => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range(minimum, maximum) {
      return minimum + next() * (maximum - minimum);
    },
    integer(minimum, maximum) {
      return Math.floor(minimum + next() * (maximum - minimum + 1));
    },
  };
}

export type BuildContext = {
  readonly seed: number;
  readonly random: RandomSource;
  readonly namespace: string;
  readonly registry?: BuilderRegistry;
  readonly logger: Logger;
  readonly chunk?: ChunkAddress;
  child(namespace: string): BuildContext;
};

export function createBuildContext(
  seed: number,
  namespace = 'world',
  registry?: BuilderRegistry,
  chunk?: ChunkAddress,
): BuildContext {
  const salt = [...namespace].reduce(
    (hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619),
    seed | 0,
  );
  return {
    seed: salt >>> 0,
    random: createRandom(salt),
    namespace,
    registry,
    ...(chunk ? { chunk } : {}),
    logger: createScopedLogger({ namespace, seed: salt >>> 0 }),
    child(childNamespace) {
      return createBuildContext(
        salt ^ hashString(childNamespace),
        `${namespace}/${childNamespace}`,
        registry,
        chunk,
      );
    },
  };
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (const char of value) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

export function stableId(context: BuildContext, label: string, index = 0): string {
  return `${context.seed.toString(36)}-${hashString(`${context.namespace}:${label}:${index}`).toString(36)}`;
}
import type { BuilderRegistry } from './builder-registry';
