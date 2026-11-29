function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic shuffle: the same question always gets the same option order,
 * so re-renders and score calculations stay stable, while answer positions
 * are distributed across A/B/C/D instead of always being first.
 */
export function shuffleWithSeed<T>(items: readonly T[], seed: string): T[] {
  const result = [...items];
  const random = createRandom(hashString(seed));

  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }

  return result;
}

/**
 * Shuffle that avoids the original item order when possible. This keeps
 * sorting/matching tasks from showing answers in their source sequence.
 */
export function shuffleWithSeedDifferent<T>(
  items: readonly T[],
  seed: string,
): T[] {
  if (items.length < 2) return [...items];

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const result = shuffleWithSeed(items, `${seed}-${attempt}`);
    if (result.some((item, index) => item !== items[index])) {
      return result;
    }
  }

  const result = [...items];
  result.push(result.shift() as T);
  return result;
}
