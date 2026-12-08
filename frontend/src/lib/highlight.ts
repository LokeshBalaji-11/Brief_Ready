import type { EvidenceState } from '@/components/shared/StateBadge';
import type { AnalyzeResponse } from '@/lib/api';

export interface Utf16Split {
  before: string;
  match: string;
  after: string;
}

/**
 * Split a string by UTF-16 code-unit offsets (`utf16_start`, `utf16_end`)
 * as returned by the backend citation engine.
 * JavaScript `String.prototype.slice` indexes UTF-16 code units, matching
 * Python's UTF-16 offset calculation across surrogate-pair emoji, Devanagari
 * conjuncts, and Telugu script.
 */
export function splitByUtf16Span(
  text: string,
  utf16Start: number,
  utf16End: number,
): Utf16Split | null {
  if (!text) return null;
  if (!Number.isFinite(utf16Start) || !Number.isFinite(utf16End)) return null;

  const start = Math.max(0, Math.min(text.length, Math.trunc(utf16Start)));
  const end = Math.max(0, Math.min(text.length, Math.trunc(utf16End)));
  if (end <= start) return null;

  return {
    before: text.slice(0, start),
    match: text.slice(start, end),
    after: text.slice(end),
  };
}

export interface QuoteSpan {
  text: string;
  utf16_start: number;
  utf16_end: number;
}

export interface ExtractedItem {
  id: string;
  title: string;
  note?: string;
  status: EvidenceState;
  source: string;
  quote: QuoteSpan | null;
}

function normalizeStatus(value: unknown): EvidenceState {
  if (value === 'confirmed' || value === 'unclear' || value === 'missing') {
    return value;
  }
  return 'unclear';
}

export function extractAnalysisItems(analysis: AnalyzeResponse | null): ExtractedItem[] {
  if (!analysis || typeof analysis !== 'object') return [];
  const rawItems = (analysis as Record<string, unknown>).items;
  if (!Array.isArray(rawItems)) return [];

  const parsed: ExtractedItem[] = [];
  for (let i = 0; i < rawItems.length; i += 1) {
    const raw = rawItems[i];
    if (!raw || typeof raw !== 'object') continue;
    const record = raw as Record<string, unknown>;

    const id =
      typeof record.id === 'string' && record.id.trim()
        ? record.id
        : `item-${i}`;
    const title = typeof record.title === 'string' ? record.title : '';
    const note = typeof record.note === 'string' && record.note.trim() ? record.note : undefined;
    const status = normalizeStatus(record.status);
    const source = typeof record.source === 'string' && record.source.trim() ? record.source : 'ai';

    let quote: QuoteSpan | null = null;
    if (record.quote && typeof record.quote === 'object') {
      const q = record.quote as Record<string, unknown>;
      if (
        typeof q.utf16_start === 'number' &&
        typeof q.utf16_end === 'number' &&
        Number.isFinite(q.utf16_start) &&
        Number.isFinite(q.utf16_end)
      ) {
        quote = {
          text: typeof q.text === 'string' ? q.text : '',
          utf16_start: q.utf16_start,
          utf16_end: q.utf16_end,
        };
      }
    }

    parsed.push({ id, title, note, status, source, quote });
  }

  return parsed;
}

export function extractDroppedQuotesCount(analysis: AnalyzeResponse | null): number {
  if (!analysis || typeof analysis !== 'object') return 0;
  const count = (analysis as Record<string, unknown>).dropped_quotes_count;
  if (typeof count === 'number' && Number.isFinite(count) && count >= 0) {
    return count;
  }
  return 0;
}
