export interface LanguageEvalResult {
  language: string;
  count?: number;
  verifiedRate?: number;
  label?: string;
}

export interface ParsedTrustReport {
  status: 'no_evaluation_run_yet' | 'ok';
  message?: string;
  date?: string;
  model?: string;
  droppedItems?: number;
  verifiedQuoteRate?: number;
  countsPerState?: {
    confirmed: number;
    unclear: number;
    missing: number;
  };
  perLanguageResults: LanguageEvalResult[];
  rawMarkdown?: string;
}

function toNum(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const cleaned = value.replace(/%/g, '').trim();
    if (!cleaned) return undefined;
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function parseMarkdownReport(md: string): ParsedTrustReport {
  const getField = (regex: RegExp): string | undefined => {
    const match = md.match(regex);
    return match?.[1]?.trim() || undefined;
  };

  const date = getField(/(?:Date|Run date)\s*:\s*([^\n\r]+)/i);
  const model = getField(/(?:Model)\s*:\s*([^\n\r]+)/i);
  const droppedItems = toNum(getField(/(?:Dropped items|Dropped quotes)\s*:\s*([0-9]+)/i));
  const verifiedQuoteRate = toNum(
    getField(/(?:Verified[- ]quote rate)\s*:\s*([0-9.]+%?)/i),
  );

  const confirmed = toNum(getField(/\bConfirmed\b\s*:\s*([0-9]+)/i));
  const unclear = toNum(getField(/\bUnclear\b\s*:\s*([0-9]+)/i));
  const missing = toNum(getField(/\bMissing\b\s*:\s*([0-9]+)/i));

  const countsPerState =
    confirmed !== undefined || unclear !== undefined || missing !== undefined
      ? {
          confirmed: confirmed ?? 0,
          unclear: unclear ?? 0,
          missing: missing ?? 0,
        }
      : undefined;

  const perLanguageResults: LanguageEvalResult[] = [];
  const lines = md.split(/\r?\n/);
  for (const line of lines) {
    const langMatch = line.match(
      /^\s*\|\s*(en|hi|te|hinglish|english|hindi|telugu)\s*\|\s*([^|]+)\|\s*([^|]*)/i,
    );
    if (langMatch) {
      const lang = langMatch[1].trim();
      const firstNum = toNum(langMatch[2]);
      const secondNum = toNum(langMatch[3]);
      perLanguageResults.push({
        language: lang,
        count: firstNum,
        verifiedRate: secondNum,
      });
    }
  }

  return {
    status: 'ok',
    date,
    model,
    droppedItems,
    verifiedQuoteRate,
    countsPerState,
    perLanguageResults,
    rawMarkdown: md,
  };
}

export function parseTrustReport(raw: unknown): ParsedTrustReport {
  if (!raw || typeof raw !== 'object') {
    return { status: 'no_evaluation_run_yet', perLanguageResults: [] };
  }

  const r = raw as Record<string, unknown>;
  if (r.status === 'no_evaluation_run_yet') {
    return {
      status: 'no_evaluation_run_yet',
      message: typeof r.message === 'string' ? r.message : undefined,
      perLanguageResults: [],
    };
  }

  if (typeof r.markdown === 'string') {
    return parseMarkdownReport(r.markdown);
  }

  const countsObj =
    r.counts_per_state && typeof r.counts_per_state === 'object'
      ? (r.counts_per_state as Record<string, unknown>)
      : null;

  const countsPerState = countsObj
    ? {
        confirmed: toNum(countsObj.confirmed) ?? 0,
        unclear: toNum(countsObj.unclear) ?? 0,
        missing: toNum(countsObj.missing) ?? 0,
      }
    : undefined;

  const perLanguageResults: LanguageEvalResult[] = [];
  if (Array.isArray(r.per_language)) {
    for (const entry of r.per_language) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      if (typeof e.language !== 'string') continue;
      perLanguageResults.push({
        language: e.language,
        count: toNum(e.count ?? e.items),
        verifiedRate: toNum(e.verified_quote_rate ?? e.rate),
      });
    }
  } else if (r.per_language && typeof r.per_language === 'object') {
    for (const [lang, val] of Object.entries(r.per_language as Record<string, unknown>)) {
      if (val && typeof val === 'object') {
        const v = val as Record<string, unknown>;
        perLanguageResults.push({
          language: lang,
          count: toNum(v.count ?? v.items),
          verifiedRate: toNum(v.verified_quote_rate ?? v.rate),
        });
      } else {
        perLanguageResults.push({
          language: lang,
          verifiedRate: toNum(val),
        });
      }
    }
  }

  return {
    status: 'ok',
    date: typeof r.date === 'string' ? r.date : undefined,
    model: typeof r.model === 'string' ? r.model : undefined,
    droppedItems: toNum(r.dropped_items ?? r.dropped_quotes_count),
    verifiedQuoteRate: toNum(r.verified_quote_rate),
    countsPerState,
    perLanguageResults,
  };
}
