import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  GitCompare,
  Minus,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { SectionCard } from '@/components/shared/SectionCard';
import { SkeletonBlock } from '@/components/shared/SkeletonBlock';
import { useToast } from '@/components/shared/Toast';
import { Button } from '@/components/ui/button';
import {
  api,
  ApiError,
  type AnalyzeResponse,
  type DiffResponse,
  type PrivacyMode,
} from '@/lib/api';
import {
  computeWordDiff,
  createSnapshot,
  loadStoredSnapshots,
  saveStoredSnapshots,
  verifySnapshots,
  type VerifiedSnapshot,
} from '@/lib/snapshots';
import { cn } from '@/lib/utils';
import { extractOriginalBrief } from '@/store/analysisStore';

interface ParsedDiff {
  briefChanges: { field: string; baseValue: string; targetValue: string }[];
  added: { id: string; title: string }[];
  removed: { id: string; title: string }[];
  changed: { id: string; baseLabel: string; targetLabel: string }[];
  driftFlags: string[];
}

function parseDiffResponse(raw: DiffResponse | null): ParsedDiff | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;

  const briefChanges = Array.isArray(r.brief_changes)
    ? r.brief_changes
        .filter((c): c is Record<string, unknown> => Boolean(c) && typeof c === 'object')
        .map((c) => ({
          field: String(c.field ?? ''),
          baseValue: String(c.base_value ?? ''),
          targetValue: String(c.target_value ?? ''),
        }))
    : [];

  const mapItems = (arr: unknown) =>
    Array.isArray(arr)
      ? arr
          .filter((i): i is Record<string, unknown> => Boolean(i) && typeof i === 'object')
          .map((i, idx) => ({
            id: typeof i.id === 'string' ? i.id : `item-${idx}`,
            title: String(i.title ?? i.label ?? i.id ?? ''),
          }))
      : [];

  const changed = Array.isArray(r.changed)
    ? r.changed
        .filter((c): c is Record<string, unknown> => Boolean(c) && typeof c === 'object')
        .map((c, idx) => ({
          id: typeof c.id === 'string' ? c.id : `changed-${idx}`,
          baseLabel: String(c.base_label ?? ''),
          targetLabel: String(c.target_label ?? ''),
        }))
    : [];

  const driftFlags = Array.isArray(r.scope_drift_flags)
    ? r.scope_drift_flags
        .filter((f): f is Record<string, unknown> => Boolean(f) && typeof f === 'object')
        .map((f) => String(f.warning ?? ''))
        .filter(Boolean)
    : [];

  return {
    briefChanges,
    added: mapItems(r.added),
    removed: mapItems(r.removed),
    changed,
    driftFlags,
  };
}

interface VersionsTabProps {
  sourceText: string;
  analysis: AnalyzeResponse | null;
  editedBrief: Record<string, string>;
  privacyMode: PrivacyMode;
  onAnalysisUpdated: (newText: string, newAnalysis: AnalyzeResponse) => void;
}

export function VersionsTab({
  sourceText,
  analysis,
  editedBrief,
  privacyMode,
  onAnalysisUpdated,
}: VersionsTabProps) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [snapshots, setSnapshots] = useState<VerifiedSnapshot[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [updatedMessage, setUpdatedMessage] = useState('');
  const [targetTextForWordDiff, setTargetTextForWordDiff] = useState(sourceText);
  const [diffResult, setDiffResult] = useState<DiffResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    let cancelled = false;
    const stored = loadStoredSnapshots();
    void verifySnapshots(stored).then((verified) => {
      if (cancelled) return;
      setSnapshots(verified);
      if (verified.length > 0) {
        setSelectedId((prev) => prev ?? verified[0].id);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const hasTampered = snapshots.some((s) => !s.verified);
  const selectedSnapshot = snapshots.find((s) => s.id === selectedId) ?? null;

  const handleCreateSnapshot = async () => {
    if (!analysis || !sourceText.trim()) return;
    const rawItems = Array.isArray((analysis as Record<string, unknown>).items)
      ? ((analysis as Record<string, unknown>).items as Record<string, unknown>[])
      : [];
    const brief =
      Object.keys(editedBrief).length > 0 ? editedBrief : extractOriginalBrief(analysis);

    const created = await createSnapshot({
      originalText: sourceText,
      items: rawItems,
      brief,
    });
    const next = [created, ...snapshots];
    setSnapshots(next);
    setSelectedId(created.id);
    saveStoredSnapshots(
      next.map(({ id, createdAt, payload, sha256 }) => ({
        id,
        createdAt,
        payload,
        sha256,
      })),
    );
    showToast({ title: t('workspace.versions.snapshotCreated') });
  };

  const handleCompareWithCurrent = async () => {
    if (!selectedSnapshot || !analysis || loading) return;
    setLoading(true);
    setError(null);
    const currentItems = Array.isArray((analysis as Record<string, unknown>).items)
      ? ((analysis as Record<string, unknown>).items as Record<string, unknown>[])
      : [];
    const currentBrief =
      Object.keys(editedBrief).length > 0 ? editedBrief : extractOriginalBrief(analysis);

    try {
      const res = await api.diff({
        base: {
          brief: selectedSnapshot.payload.brief,
          items: selectedSnapshot.payload.items,
        },
        target: {
          brief: currentBrief,
          items: currentItems,
        },
      });
      setTargetTextForWordDiff(sourceText);
      setDiffResult(res);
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
      setLoading(false);
    }
  };

  const handleReanalyzeAndDiff = async () => {
    if (!selectedSnapshot || !updatedMessage.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const newAnalysis = await api.analyze({
        text: updatedMessage,
        privacy_mode: privacyMode,
        output_language: 'match_input',
      });
      onAnalysisUpdated(updatedMessage, newAnalysis);

      const newItems = Array.isArray((newAnalysis as Record<string, unknown>).items)
        ? ((newAnalysis as Record<string, unknown>).items as Record<string, unknown>[])
        : [];
      const newBrief = extractOriginalBrief(newAnalysis);

      const res = await api.diff({
        base: {
          brief: selectedSnapshot.payload.brief,
          items: selectedSnapshot.payload.items,
        },
        target: {
          brief: newBrief,
          items: newItems,
        },
      });
      setTargetTextForWordDiff(updatedMessage);
      setDiffResult(res);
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
      setLoading(false);
    }
  };

  const parsedDiff = parseDiffResponse(diffResult);
  const wordDiffTokens =
    parsedDiff && selectedSnapshot
      ? computeWordDiff(selectedSnapshot.payload.originalText, targetTextForWordDiff)
      : [];

  return (
    <div className="space-y-4">
      <SectionCard
        title={t('workspace.versions.title')}
        subtitle={t('workspace.versions.subtitle')}
        actions={
          <Button
            type="button"
            size="sm"
            disabled={!analysis || !sourceText.trim()}
            onClick={() => void handleCreateSnapshot()}
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('workspace.versions.createSnapshot')}</span>
          </Button>
        }
      >
        {hasTampered ? (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-md border border-danger-border bg-danger-bg p-3 text-body-sm text-danger-fg"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('workspace.versions.tamperWarning')}</span>
          </div>
        ) : null}

        {snapshots.length === 0 ? (
          <EmptyState
            title={t('workspace.versions.emptyTimelineTitle')}
            description={t('workspace.versions.emptyTimelineBody')}
          />
        ) : (
          <div className="space-y-2" aria-label={t('workspace.versions.timelineTitle')}>
            {snapshots.map((snap) => {
              const isSelected = snap.id === selectedId;
              return (
                <button
                  key={snap.id}
                  type="button"
                  onClick={() => setSelectedId(snap.id)}
                  aria-pressed={isSelected}
                  className={cn(
                    'flex w-full flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isSelected
                      ? 'border-accent bg-accent-soft/35 shadow-soft'
                      : 'border-border bg-canvas/60 hover:bg-subtle/60',
                  )}
                >
                  <div className="space-y-0.5">
                    <p className="text-body-sm font-medium text-ink-primary">
                      {new Date(snap.createdAt).toLocaleString()}
                    </p>
                    <p className="font-mono text-caption text-ink-muted">
                      SHA-256: {snap.sha256.slice(0, 16)}…
                    </p>
                  </div>

                  {snap.verified ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-state-confirmed-border bg-state-confirmed-bg px-2.5 py-0.5 text-caption font-medium text-state-confirmed-fg">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('workspace.versions.verifiedBadge')}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-danger-border bg-danger-bg px-2.5 py-0.5 text-caption font-medium text-danger-fg">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('workspace.versions.tamperBadge')}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </SectionCard>

      {selectedSnapshot ? (
        <SectionCard>
          <div className="space-y-3">
            <label
              htmlFor="versions-updated-message"
              className="block text-caption font-medium text-ink-secondary"
            >
              {t('workspace.versions.updatedMessageLabel')}
            </label>
            <textarea
              id="versions-updated-message"
              rows={3}
              value={updatedMessage}
              onChange={(e) => setUpdatedMessage(e.target.value)}
              placeholder={t('workspace.versions.updatedMessagePlaceholder')}
              className="w-full resize-y rounded-md border border-border bg-canvas p-3 font-sans text-body-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-ring"
            />

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                disabled={!updatedMessage.trim() || loading}
                onClick={() => void handleReanalyzeAndDiff()}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {loading
                    ? t('workspace.versions.comparing')
                    : t('workspace.versions.reanalyzeAndDiff')}
                </span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!analysis || loading}
                onClick={() => void handleCompareWithCurrent()}
              >
                <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('workspace.versions.compareWithCurrent')}</span>
              </Button>
            </div>
          </div>
        </SectionCard>
      ) : null}

      {loading ? (
        <SkeletonBlock lines={4} />
      ) : error ? (
        <ErrorState error={error} />
      ) : parsedDiff ? (
        <div className="space-y-4">
          {parsedDiff.driftFlags.length > 0 ? (
            <div
              role="alert"
              className="rounded-md border border-state-unclear-border bg-state-unclear-bg/50 p-4 text-state-unclear-fg"
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h3 className="text-body-sm">{t('workspace.versions.driftFlagsTitle')}</h3>
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-body-sm">
                {parsedDiff.driftFlags.map((flag, idx) => (
                  <li key={idx}>{flag}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <SectionCard title={t('workspace.versions.wordDiffTitle')}>
            <p
              data-testid="word-diff-output"
              className="flex flex-wrap gap-1.5 font-sans text-body-sm leading-relaxed"
            >
              {wordDiffTokens.map((tok, idx) => {
                if (tok.type === 'added') {
                  return (
                    <ins
                      key={idx}
                      className="inline-flex items-center rounded-sm border border-state-confirmed-border bg-state-confirmed-bg px-1.5 py-0.5 text-state-confirmed-fg no-underline"
                    >
                      <span aria-hidden="true" className="mr-0.5 font-bold">
                        +
                      </span>
                      {tok.text}
                    </ins>
                  );
                }
                if (tok.type === 'removed') {
                  return (
                    <del
                      key={idx}
                      className="inline-flex items-center rounded-sm border border-state-missing-border bg-state-missing-bg px-1.5 py-0.5 text-state-missing-fg"
                    >
                      <span aria-hidden="true" className="mr-0.5 font-bold">
                        -
                      </span>
                      {tok.text}
                    </del>
                  );
                }
                return (
                  <span key={idx} className="py-0.5 text-ink-primary">
                    {tok.text}
                  </span>
                );
              })}
            </p>
          </SectionCard>

          <SectionCard title={t('workspace.versions.itemChangesTitle')}>
            {parsedDiff.added.length === 0 &&
            parsedDiff.removed.length === 0 &&
            parsedDiff.changed.length === 0 &&
            parsedDiff.briefChanges.length === 0 ? (
              <p className="text-body-sm text-ink-muted">
                {t('workspace.versions.noChanges')}
              </p>
            ) : (
              <div className="space-y-3">
                {parsedDiff.added.map((item) => (
                  <div
                    key={`add-${item.id}`}
                    className="flex items-center gap-2 rounded-sm border border-state-confirmed-border bg-state-confirmed-bg/60 px-3 py-2 text-body-sm text-state-confirmed-fg"
                  >
                    <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="font-medium">{t('workspace.versions.addedLabel')}:</span>
                    <span>{item.title}</span>
                  </div>
                ))}

                {parsedDiff.removed.map((item) => (
                  <div
                    key={`rem-${item.id}`}
                    className="flex items-center gap-2 rounded-sm border border-state-missing-border bg-state-missing-bg/60 px-3 py-2 text-body-sm text-state-missing-fg"
                  >
                    <Minus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="font-medium">{t('workspace.versions.removedLabel')}:</span>
                    <span>{item.title}</span>
                  </div>
                ))}

                {parsedDiff.changed.map((c) => (
                  <div
                    key={`chg-${c.id}`}
                    className="rounded-sm border border-state-unclear-border bg-state-unclear-bg/40 px-3 py-2 text-body-sm text-state-unclear-fg"
                  >
                    <span className="font-medium">{t('workspace.versions.changedLabel')}: </span>
                    <span>{c.baseLabel}</span> → <span>{c.targetLabel}</span>
                  </div>
                ))}

                {parsedDiff.briefChanges.map((bc) => (
                  <div
                    key={`brief-${bc.field}`}
                    className="rounded-sm border border-border bg-subtle/60 px-3 py-2 text-body-sm text-ink-primary"
                  >
                    <span className="font-semibold">{bc.field}: </span>
                    <del className="text-state-missing-fg">- {bc.baseValue}</del>{' '}
                    <ins className="text-state-confirmed-fg no-underline">+ {bc.targetValue}</ins>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      ) : null}
    </div>
  );
}
