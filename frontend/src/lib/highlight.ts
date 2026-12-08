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
  message_id?: string;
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
          ...(typeof q.message_id === 'string' && q.message_id.trim()
            ? { message_id: q.message_id }
            : {}),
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

export interface LexiconItem {
  id: string;
  term: string;
  category: string;
  source: string;
  span: QuoteSpan;
}

export function extractLexiconItems(analysis: AnalyzeResponse | null): LexiconItem[] {
  if (!analysis || typeof analysis !== 'object') return [];
  const raw = (analysis as Record<string, unknown>).lexicon_items;
  if (!Array.isArray(raw)) return [];

  const result: LexiconItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i];
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    const term = typeof record.term === 'string' ? record.term : '';
    const category = typeof record.category === 'string' ? record.category : 'vague';
    const source = typeof record.source === 'string' ? record.source : 'lexicon';
    const spanObj = record.span;
    if (!spanObj || typeof spanObj !== 'object') continue;
    const s = spanObj as Record<string, unknown>;
    if (
      typeof s.utf16_start !== 'number' ||
      typeof s.utf16_end !== 'number' ||
      !Number.isFinite(s.utf16_start) ||
      !Number.isFinite(s.utf16_end)
    ) {
      continue;
    }
    result.push({
      id: `lex-${i}-${s.utf16_start}`,
      term,
      category,
      source,
      span: {
        text: term,
        utf16_start: s.utf16_start,
        utf16_end: s.utf16_end,
      },
    });
  }
  return result;
}

export interface ContradictionItem {
  id: string;
  quote1: string;
  quote2: string;
  span1: QuoteSpan;
  span2: QuoteSpan;
}

export function extractContradictions(analysis: AnalyzeResponse | null): ContradictionItem[] {
  if (!analysis || typeof analysis !== 'object') return [];
  const raw = (analysis as Record<string, unknown>).contradictions;
  if (!Array.isArray(raw)) return [];

  const result: ContradictionItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i];
    if (!entry || typeof entry !== 'object') continue;
    const r = entry as Record<string, unknown>;
    if (
      typeof r.utf16_start1 !== 'number' ||
      typeof r.utf16_end1 !== 'number' ||
      typeof r.utf16_start2 !== 'number' ||
      typeof r.utf16_end2 !== 'number'
    ) {
      continue;
    }
    const quote1 = typeof r.quote1 === 'string' ? r.quote1 : '';
    const quote2 = typeof r.quote2 === 'string' ? r.quote2 : '';
    result.push({
      id: `contra-${i}-${r.utf16_start1}-${r.utf16_start2}`,
      quote1,
      quote2,
      span1: { text: quote1, utf16_start: r.utf16_start1, utf16_end: r.utf16_end1 },
      span2: { text: quote2, utf16_start: r.utf16_start2, utf16_end: r.utf16_end2 },
    });
  }
  return result;
}

export interface TextSegment {
  text: string;
  start: number;
  end: number;
  isActive: boolean;
  isFirstActive: boolean;
  lexicon: LexiconItem | null;
  isLexiconEnd: boolean;
}

export function segmentTextByAnnotations(
  text: string,
  activeSpans: QuoteSpan[],
  lexiconItems: LexiconItem[],
): TextSegment[] {
  if (!text) return [];

  const clamp = (n: number) => Math.max(0, Math.min(text.length, Math.trunc(n)));
  const boundaries = new Set<number>([0, text.length]);

  const clampedActive = activeSpans
    .map((s) => ({ start: clamp(s.utf16_start), end: clamp(s.utf16_end) }))
    .filter((s) => s.end > s.start);

  const clampedLexicon = lexiconItems
    .map((item) => ({
      item,
      start: clamp(item.span.utf16_start),
      end: clamp(item.span.utf16_end),
    }))
    .filter((l) => l.end > l.start);

  for (const s of clampedActive) {
    boundaries.add(s.start);
    boundaries.add(s.end);
  }
  for (const l of clampedLexicon) {
    boundaries.add(l.start);
    boundaries.add(l.end);
  }

  const sorted = Array.from(boundaries).sort((a, b) => a - b);
  const segments: TextSegment[] = [];
  let markedFirstActive = false;

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (end <= start) continue;

    const isActive = clampedActive.some((s) => s.start <= start && s.end >= end);
    const lexMatch = clampedLexicon.find((l) => l.start <= start && l.end >= end) ?? null;
    const isFirstActive = isActive && !markedFirstActive;
    if (isFirstActive) markedFirstActive = true;

    segments.push({
      text: text.slice(start, end),
      start,
      end,
      isActive,
      isFirstActive,
      lexicon: lexMatch ? lexMatch.item : null,
      isLexiconEnd: lexMatch ? lexMatch.end === end : false,
    });
  }

  return segments;
}

export interface ExtractedQuestion {
  key: string;
  item_id: string;
  question: string;
  priority: number;
}

function normalizePriority(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'high') return 1;
    if (lower === 'medium') return 2;
    if (lower === 'low') return 3;
    const parsed = Number(lower);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function extractAnalysisQuestions(analysis: AnalyzeResponse | null): ExtractedQuestion[] {
  if (!analysis || typeof analysis !== 'object') return [];
  const raw = (analysis as Record<string, unknown>).questions;
  if (!Array.isArray(raw)) return [];

  const parsed: ExtractedQuestion[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i];
    if (!entry || typeof entry !== 'object') continue;
    const r = entry as Record<string, unknown>;
    const itemId = typeof r.item_id === 'string' ? r.item_id : '';
    const questionText =
      typeof r.question === 'string'
        ? r.question
        : typeof r.text === 'string'
          ? r.text
          : '';
    if (!questionText) continue;

    const priority = normalizePriority(r.priority, i + 1);
    const key =
      typeof r.id === 'string' && r.id.trim()
        ? r.id
        : itemId
          ? `q-${itemId}-${i}`
          : `q-${i}`;

    parsed.push({
      key,
      item_id: itemId,
      question: questionText,
      priority,
    });
  }

  return parsed.sort((a, b) => a.priority - b.priority);
}
