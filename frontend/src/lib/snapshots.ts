export const SNAPSHOTS_STORAGE_KEY = 'briefready.snapshots';

export interface SnapshotPayload {
  originalText: string;
  items: Record<string, unknown>[];
  brief: Record<string, string>;
}

export interface StoredSnapshot {
  id: string;
  createdAt: string;
  payload: SnapshotPayload;
  sha256: string;
}

export interface VerifiedSnapshot extends StoredSnapshot {
  verified: boolean;
}

export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const entries = keys
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`);
  return `{${entries.join(',')}}`;
}

export async function computeSha256Hex(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalStringify(value));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function createSnapshot(payload: SnapshotPayload): Promise<VerifiedSnapshot> {
  const sha256 = await computeSha256Hex(payload);
  return {
    id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    payload,
    sha256,
    verified: true,
  };
}

export function loadStoredSnapshots(): StoredSnapshot[] {
  try {
    const raw = window.localStorage.getItem(SNAPSHOTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredSnapshot =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.createdAt === 'string' &&
        typeof item.sha256 === 'string' &&
        Boolean(item.payload) &&
        typeof item.payload === 'object',
    );
  } catch {
    return [];
  }
}

export function saveStoredSnapshots(snapshots: StoredSnapshot[]): void {
  try {
    window.localStorage.setItem(SNAPSHOTS_STORAGE_KEY, JSON.stringify(snapshots));
  } catch {
    // Ignore localStorage access errors
  }
}

export async function verifySnapshots(
  snapshots: StoredSnapshot[],
): Promise<VerifiedSnapshot[]> {
  return Promise.all(
    snapshots.map(async (snap) => {
      try {
        const expected = await computeSha256Hex(snap.payload);
        return { ...snap, verified: expected === snap.sha256 };
      } catch {
        return { ...snap, verified: false };
      }
    }),
  );
}

/**
 * Tokenize text into words while keeping Indic combining marks (matras, virama)
 * attached to their base characters.
 */
export function tokenizeIndicWords(text: string): string[] {
  const normalized = text.normalize('NFC').trim();
  if (!normalized) return [];
  return normalized.split(/\s+/).filter(Boolean);
}

export interface WordDiffToken {
  type: 'same' | 'added' | 'removed';
  text: string;
}

export function computeWordDiff(baseText: string, targetText: string): WordDiffToken[] {
  const a = tokenizeIndicWords(baseText);
  const b = tokenizeIndicWords(targetText);
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const tokens: WordDiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      tokens.push({ type: 'same', text: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      tokens.push({ type: 'removed', text: a[i] });
      i += 1;
    } else {
      tokens.push({ type: 'added', text: b[j] });
      j += 1;
    }
  }
  while (i < m) {
    tokens.push({ type: 'removed', text: a[i] });
    i += 1;
  }
  while (j < n) {
    tokens.push({ type: 'added', text: b[j] });
    j += 1;
  }

  return tokens;
}
