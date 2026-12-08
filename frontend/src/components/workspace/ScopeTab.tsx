import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRightCircle,
  CheckCircle2,
  HelpCircle,
  Lock,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { SectionCard } from '@/components/shared/SectionCard';
import { SkeletonBlock } from '@/components/shared/SkeletonBlock';
import { useToast } from '@/components/shared/Toast';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  api,
  ApiError,
  type AnalyzeResponse,
  type PrivacyMode,
  type ScopeClassifyResponse,
} from '@/lib/api';
import { splitByUtf16Span, type QuoteSpan } from '@/lib/highlight';
import { cn } from '@/lib/utils';
import {
  SCOPE_DECISIONS_STORAGE_KEY,
  type ChangeOrderDraftItem,
  type LockedBaseline,
} from '@/store/analysisStore';

export type ScopeDecisionStatus = 'pending' | 'accepted' | 'rejected' | 'needs_change_order';

export interface ScopeDecisionEntry {
  key: string;
  item: string;
  decision: ScopeDecisionStatus;
  note: string;
  updatedAt: string;
}

function loadDecisions(): Record<string, ScopeDecisionEntry> {
  try {
    const raw = window.localStorage.getItem(SCOPE_DECISIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ScopeDecisionEntry>) : {};
  } catch {
    return {};
  }
}

function saveDecisions(map: Record<string, ScopeDecisionEntry>): void {
  try {
    window.localStorage.setItem(SCOPE_DECISIONS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore localStorage access errors
  }
}

interface ParsedScopeRequest {
  key: string;
  item: string;
  classification: 'in' | 'ambiguous' | 'out';
  newQuote: QuoteSpan | null;
  baselineQuote: QuoteSpan | null;
}

function parseQuote(raw: unknown): QuoteSpan | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.utf16_start === 'number' &&
    typeof r.utf16_end === 'number' &&
    Number.isFinite(r.utf16_start) &&
    Number.isFinite(r.utf16_end)
  ) {
    return {
      text: typeof r.text === 'string' ? r.text : '',
      utf16_start: r.utf16_start,
      utf16_end: r.utf16_end,
    };
  }
  return null;
}

function parseScopeResponse(raw: ScopeClassifyResponse | null): {
  requests: ParsedScopeRequest[];
  driftScore?: number;
  formulaText?: string;
  disclaimer?: string;
} | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const rawReqs = Array.isArray(r.requests) ? r.requests : [];
  const requests: ParsedScopeRequest[] = rawReqs
    .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object')
    .map((entry, idx) => {
      const cls =
        entry.classification === 'in' ||
        entry.classification === 'ambiguous' ||
        entry.classification === 'out'
          ? entry.classification
          : 'ambiguous';
      const item = typeof entry.item === 'string' ? entry.item : `Request ${idx + 1}`;
      return {
        key: `${idx}-${item}`,
        item,
        classification: cls,
        newQuote: parseQuote(entry.new_quote),
        baselineQuote: parseQuote(entry.baseline_quote),
      };
    });

  return {
    requests,
    driftScore:
      typeof r.drift_score === 'number' && Number.isFinite(r.drift_score)
        ? r.drift_score
        : undefined,
    formulaText: typeof r.formula_text === 'string' ? r.formula_text : undefined,
    disclaimer: typeof r.disclaimer === 'string' ? r.disclaimer : undefined,
  };
}

function ClassificationBadge({
  classification,
}: {
  classification: 'in' | 'ambiguous' | 'out';
}) {
  const { t } = useTranslation();

  if (classification === 'in') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-state-confirmed-border bg-state-confirmed-bg px-2.5 py-0.5 text-caption font-medium text-state-confirmed-fg">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t('workspace.scope.classifications.in')}</span>
      </span>
    );
  }
  if (classification === 'ambiguous') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-state-unclear-border bg-state-unclear-bg px-2.5 py-0.5 text-caption font-medium text-state-unclear-fg">
        <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t('workspace.scope.classifications.ambiguous')}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-state-missing-border bg-state-missing-bg px-2.5 py-0.5 text-caption font-medium text-state-missing-fg">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{t('workspace.scope.classifications.out')}</span>
    </span>
  );
}

function HighlightedSnippet({
  fullText,
  span,
}: {
  fullText: string;
  span: QuoteSpan;
}) {
  const split = splitByUtf16Span(fullText, span.utf16_start, span.utf16_end);
  if (!split) {
    return <span className="font-sans text-caption text-ink-primary">“{span.text}”</span>;
  }
  return (
    <span className="font-sans text-caption text-ink-secondary">
      {split.before.slice(-24)}
      <mark className="rounded-sm bg-accent-soft px-1 py-0.5 font-medium text-ink-primary">
        {split.match}
      </mark>
      {split.after.slice(0, 24)}
    </span>
  );
}

interface ScopeTabProps {
  analysis: AnalyzeResponse | null;
  privacyMode: PrivacyMode;
  lockedBaseline: LockedBaseline | null;
  scopeResult: ScopeClassifyResponse | null;
  onLockBaseline: (baseline: LockedBaseline | null) => void;
  onScopeResult: (result: ScopeClassifyResponse | null) => void;
  onSendToChangeOrder: (item: ChangeOrderDraftItem) => void;
}

export function ScopeTab({
  analysis,
  privacyMode,
  lockedBaseline,
  scopeResult,
  onLockBaseline,
  onScopeResult,
  onSendToChangeOrder,
}: ScopeTabProps) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [locking, setLocking] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyValid, setVerifyValid] = useState<boolean | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [classifying, setClassifying] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [decisions, setDecisions] = useState<Record<string, ScopeDecisionEntry>>(loadDecisions);

  const rawItems =
    analysis && typeof analysis === 'object' && Array.isArray((analysis as Record<string, unknown>).items)
      ? ((analysis as Record<string, unknown>).items as Record<string, unknown>[])
      : [];
  const confirmedItems = rawItems.filter((item) => item.status === 'confirmed');

  const handleLock = async () => {
    if (confirmedItems.length === 0 || locking) return;
    setLocking(true);
    setError(null);
    setVerifyValid(null);
    try {
      const res = await api.lockBaseline({ items: confirmedItems });
      const r = res as Record<string, unknown>;
      const hash = typeof r.hash === 'string' ? r.hash : '';
      const canonicalData = Array.isArray(r.canonical_data)
        ? (r.canonical_data as Record<string, unknown>[])
        : [];
      onLockBaseline({
        hash,
        lockedAt: new Date().toISOString(),
        items: confirmedItems,
        canonicalData,
      });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err
          : new ApiError({
              code: 'UNKNOWN_ERROR',
              status: 0,
              title: t('errors.defaultTitle'),
              detail: t('errors.unknownError'),
            }),
      );
    } finally {
      setLocking(false);
    }
  };

  const handleVerify = async () => {
    if (!lockedBaseline || verifying) return;
    setVerifying(true);
    setError(null);
    try {
      const res = await api.verifyBaseline({
        hash: lockedBaseline.hash,
        items: lockedBaseline.items,
      });
      const valid = Boolean((res as Record<string, unknown>).valid);
      setVerifyValid(valid);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err
          : new ApiError({
              code: 'UNKNOWN_ERROR',
              status: 0,
              title: t('errors.defaultTitle'),
              detail: t('errors.unknownError'),
            }),
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleClassify = async () => {
    if (!lockedBaseline || !newMessage.trim() || classifying) return;
    setClassifying(true);
    setError(null);
    try {
      const res = await api.scopeClassify({
        baseline_items: lockedBaseline.items,
        new_message: newMessage,
        privacy_mode: privacyMode,
      });
      onScopeResult(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err
          : new ApiError({
              code: 'UNKNOWN_ERROR',
              status: 0,
              title: t('errors.defaultTitle'),
              detail: t('errors.unknownError'),
            }),
      );
    } finally {
      setClassifying(false);
    }
  };

  const updateDecision = (
    req: ParsedScopeRequest,
    patch: Partial<Pick<ScopeDecisionEntry, 'decision' | 'note'>>,
  ) => {
    const existing = decisions[req.key];
    const nextEntry: ScopeDecisionEntry = {
      key: req.key,
      item: req.item,
      decision: patch.decision ?? existing?.decision ?? 'pending',
      note: patch.note ?? existing?.note ?? '',
      updatedAt: new Date().toISOString(),
    };
    const nextMap = { ...decisions, [req.key]: nextEntry };
    setDecisions(nextMap);
    saveDecisions(nextMap);
  };

  const baselineFullText = lockedBaseline
    ? lockedBaseline.items
        .map((bi) => {
          const q = bi.quote;
          if (q && typeof q === 'object' && typeof (q as Record<string, unknown>).text === 'string') {
            return String((q as Record<string, unknown>).text);
          }
          if (typeof q === 'string') return q;
          return typeof bi.title === 'string' ? bi.title : '';
        })
        .filter(Boolean)
        .join('\n')
    : '';

  const parsedScope = parseScopeResponse(scopeResult);

  return (
    <div className="space-y-4">
      {/* 1. Baseline lock & verify */}
      <SectionCard
        title={t('workspace.scope.title')}
        subtitle={t('workspace.scope.subtitle')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={confirmedItems.length === 0 || locking}
              onClick={() => void handleLock()}
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {locking ? t('workspace.scope.locking') : t('workspace.scope.lockBaseline')}
              </span>
            </Button>

            {lockedBaseline ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={verifying}
                onClick={() => void handleVerify()}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {verifying
                    ? t('workspace.scope.verifying')
                    : t('workspace.scope.verifyBaseline')}
                </span>
              </Button>
            ) : null}
          </div>
        }
      >
        {!lockedBaseline ? (
          <EmptyState
            title={t('workspace.scope.noBaselineTitle')}
            description={t('workspace.scope.noBaselineBody')}
          />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-subtle/60 p-3 text-caption">
              <div className="space-y-1">
                <p>
                  <strong className="text-ink-primary">{t('workspace.scope.hashLabel')}: </strong>
                  <span className="font-mono text-ink-secondary">{lockedBaseline.hash}</span>
                </p>
                <p>
                  <strong className="text-ink-primary">{t('workspace.scope.lockedAtLabel')}: </strong>
                  <span className="text-ink-secondary">
                    {new Date(lockedBaseline.lockedAt).toLocaleString()}
                  </span>
                </p>
              </div>

              {verifyValid !== null ? (
                verifyValid ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-state-confirmed-border bg-state-confirmed-bg px-2.5 py-0.5 font-medium text-state-confirmed-fg">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('workspace.scope.baselineVerified')}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-danger-border bg-danger-bg px-2.5 py-0.5 font-medium text-danger-fg">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('workspace.scope.baselineMismatch')}</span>
                  </span>
                )
              ) : null}
            </div>

            <div>
              <p className="mb-1.5 text-caption font-semibold uppercase tracking-wider text-ink-muted">
                {t('workspace.scope.readOnlyBaselineTitle')}
              </p>
              <ul
                aria-label={t('workspace.scope.readOnlyBaselineTitle')}
                className="space-y-1.5 rounded-md border border-border bg-canvas p-3 text-body-sm text-ink-primary"
              >
                {lockedBaseline.items.map((item, idx) => (
                  <li key={String(item.id ?? idx)} className="flex items-start gap-2">
                    <Lock className="mt-1 h-3 w-3 shrink-0 text-ink-muted" aria-hidden="true" />
                    <span>{String(item.title ?? item.id ?? '')}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </SectionCard>

      {/* 2. Classify new message */}
      {lockedBaseline ? (
        <SectionCard>
          <div className="space-y-3">
            <label
              htmlFor="scope-new-message"
              className="block text-caption font-medium text-ink-secondary"
            >
              {t('workspace.scope.newMessageLabel')}
            </label>
            <textarea
              id="scope-new-message"
              rows={3}
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder={t('workspace.scope.newMessagePlaceholder')}
              className="w-full resize-y rounded-md border border-border bg-canvas p-3 font-sans text-body-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <Button
              type="button"
              size="sm"
              disabled={!newMessage.trim() || classifying}
              onClick={() => void handleClassify()}
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {classifying ? t('workspace.scope.classifying') : t('workspace.scope.classify')}
              </span>
            </Button>
          </div>
        </SectionCard>
      ) : null}

      {error ? <ErrorState error={error} /> : null}

      {classifying ? (
        <SkeletonBlock lines={4} />
      ) : parsedScope ? (
        <div className="space-y-4">
          {/* Drift Score + Formula + Disclaimer */}
          <SectionCard>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-body-sm font-semibold text-ink-primary">
                {t('workspace.scope.driftScoreLabel')}
              </span>
              {parsedScope.driftScore !== undefined ? (
                <span className="font-mono text-h2 text-ink-primary">
                  {parsedScope.driftScore}
                </span>
              ) : null}
            </div>
            {(parsedScope.formulaText || parsedScope.disclaimer) ? (
              <div className="mt-3 space-y-1.5 border-t border-border pt-3 text-caption text-ink-secondary">
                {parsedScope.formulaText ? (
                  <p>
                    <strong className="text-ink-primary">{t('workspace.risk.formulaLabel')}: </strong>
                    <span className="font-mono">{parsedScope.formulaText}</span>
                  </p>
                ) : null}
                {parsedScope.disclaimer ? (
                  <p>
                    <strong className="text-ink-primary">
                      {t('workspace.risk.disclaimerLabel')}:{' '}
                    </strong>
                    <span>{parsedScope.disclaimer}</span>
                  </p>
                ) : null}
              </div>
            ) : null}
          </SectionCard>

          {/* Classified requests + Decision log + Send to change order */}
          <div className="space-y-3">
            {parsedScope.requests.map((req) => {
              const entry = decisions[req.key];
              const currentDecision = entry?.decision ?? 'pending';
              const currentNote = entry?.note ?? '';

              return (
                <div
                  key={req.key}
                  className={cn('space-y-3 rounded-lg border border-border bg-surface p-4 shadow-soft')}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <ClassificationBadge classification={req.classification} />
                      <h3 className="text-body-sm font-semibold text-ink-primary">{req.item}</h3>
                    </div>

                    {req.classification === 'out' ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          onSendToChangeOrder({
                            id: `co-${Date.now()}-${req.key}`,
                            description: req.item,
                            hours: 4,
                          });
                          showToast({ title: t('workspace.scope.sentToChangeOrderToast') });
                        }}
                      >
                        <ArrowRightCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('workspace.scope.sendToChangeOrder')}</span>
                      </Button>
                    ) : null}
                  </div>

                  {/* Highlighted quotes */}
                  {req.newQuote || req.baselineQuote ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {req.newQuote ? (
                        <div className="rounded-sm border border-border bg-subtle/50 p-2.5">
                          <p className="mb-1 text-caption font-medium text-ink-muted">
                            {t('workspace.scope.messageQuoteLabel')}
                          </p>
                          <HighlightedSnippet fullText={newMessage} span={req.newQuote} />
                        </div>
                      ) : null}

                      {req.baselineQuote ? (
                        <div className="rounded-sm border border-border bg-subtle/50 p-2.5">
                          <p className="mb-1 text-caption font-medium text-ink-muted">
                            {t('workspace.scope.baselineQuoteLabel')}
                          </p>
                          <HighlightedSnippet
                            fullText={baselineFullText}
                            span={req.baselineQuote}
                          />
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Local decision log */}
                  <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-12 sm:items-center">
                    <div className="sm:col-span-4">
                      <Select
                        value={currentDecision}
                        onValueChange={(v) =>
                          updateDecision(req, { decision: v as ScopeDecisionStatus })
                        }
                      >
                        <SelectTrigger aria-label={`${t('workspace.scope.decisionLogTitle')} ${req.item}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">
                            {t('workspace.scope.decisions.pending')}
                          </SelectItem>
                          <SelectItem value="accepted">
                            {t('workspace.scope.decisions.accepted')}
                          </SelectItem>
                          <SelectItem value="rejected">
                            {t('workspace.scope.decisions.rejected')}
                          </SelectItem>
                          <SelectItem value="needs_change_order">
                            {t('workspace.scope.decisions.needs_change_order')}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        value={currentNote}
                        onChange={(e) => updateDecision(req, { note: e.target.value })}
                        placeholder={t('workspace.scope.decisionNotePlaceholder')}
                        aria-label={`${t('workspace.scope.decisionNotePlaceholder')} ${req.item}`}
                        className="h-9 w-full rounded-md border border-border bg-canvas px-3 text-caption text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>

                    <div className="text-right font-mono text-[11px] text-ink-muted sm:col-span-3">
                      {entry?.updatedAt
                        ? new Date(entry.updatedAt).toLocaleTimeString()
                        : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
