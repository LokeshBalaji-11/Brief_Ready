import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ClipboardList, Link, Merge, Trash2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SectionCard } from '@/components/shared/SectionCard';
import { useToast } from '@/components/shared/Toast';
import { api, ApiError } from '@/lib/api';
import { encodeIntakeFragment, IntakeQuestionPayload } from '@/lib/intakeCodec';
import { useAnalysisStore } from '@/store/analysisStore';
import { extractAnalysisItems } from '@/lib/highlight';

export function IntakeTab() {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const { state, setAnalysisSuccess } = useAnalysisStore();

  const [questions, setQuestions] = useState<IntakeQuestionPayload[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mergeBlob, setMergeBlob] = useState('');
  const [isMerging, setIsMerging] = useState(false);
  const [contradictions, setContradictions] = useState<Record<string, unknown>[]>([]);

  const items = extractAnalysisItems(state.analysis);
  const unclearOrMissing = items.filter((i) => i.status === 'unclear' || i.status === 'missing');

  const handleGenerateForm = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    setError(null);
    try {
      const res = await api.intakeForm({
        items: items as unknown as Record<string, unknown>[],
        output_language: 'en',
        privacy_mode: state.privacyMode,
      });
      const rawRes = res as Record<string, unknown> | null;
      if (rawRes && Array.isArray(rawRes.questions)) {
        setQuestions(rawRes.questions as IntakeQuestionPayload[]);
        showToast({ title: 'Intake form questions generated successfully' });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail || err.title : 'Failed to generate intake form');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCreateClientLink = () => {
    if (questions.length === 0) return;
    const encoded = encodeIntakeFragment({ questions });
    const link = `${window.location.origin}/client-form#form=${encoded}`;
    navigator.clipboard.writeText(link);
    showToast({ title: t('workspace.intake.linkCopied') });
  };

  const handleMergeAnswers = async () => {
    if (!mergeBlob.trim() || isMerging) return;
    setIsMerging(true);
    setError(null);
    setContradictions([]);

    try {
      type MergeAnswer = { question_id: string; item_id: string; answer_text: string };
      let parsedAnswers: MergeAnswer[] = [];
      const trimmed = mergeBlob.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        const obj = JSON.parse(trimmed) as MergeAnswer[] | { answers?: MergeAnswer[] };
        parsedAnswers = Array.isArray(obj) ? obj : obj.answers || [];
      } else {
        const decoded = JSON.parse(atob(trimmed.replace(/-/g, '+').replace(/_/g, '/'))) as
          | MergeAnswer[]
          | { answers?: MergeAnswer[] };
        parsedAnswers = Array.isArray(decoded) ? decoded : decoded.answers || [];
      }

      const res = await api.intakeMerge({
        items: items as unknown as Record<string, unknown>[],
        answers: parsedAnswers,
      });

      const rawMerge = res as Record<string, unknown> | null;
      if (rawMerge && state.analysis) {
        const updatedAnalysis = {
          ...state.analysis,
          items: Array.isArray(rawMerge.items) ? rawMerge.items : state.analysis.items,
        };
        setAnalysisSuccess(updatedAnalysis);
        if (Array.isArray(rawMerge.contradictions) && rawMerge.contradictions.length > 0) {
          setContradictions(rawMerge.contradictions as Record<string, unknown>[]);
          showToast({ title: 'Merged with contradictions detected', variant: 'error' });
        } else {
          showToast({ title: t('workspace.intake.mergeSuccess') });
        }
        setMergeBlob('');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail || err.title : 'Failed to merge answers. Check JSON format.');
    } finally {
      setIsMerging(false);
    }
  };

  if (!state.analysis) {
    return (
      <SectionCard title={t('workspace.tabs.intake')}>
        <div className="py-12 text-center text-ink-muted">
          <ClipboardList className="mx-auto mb-3 h-10 w-10 opacity-40" aria-hidden="true" />
          <p className="text-body font-medium">{t('workspace.intake.emptyTitle')}</p>
          <p className="mt-1 text-caption">{t('workspace.intake.emptyBody')}</p>
        </div>
      </SectionCard>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-h2 text-ink-primary">{t('workspace.intake.title')}</h2>
          <p className="text-body-sm text-ink-secondary">{t('workspace.intake.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            onClick={() => void handleGenerateForm()}
            disabled={isGenerating || unclearOrMissing.length === 0}
          >
            <ClipboardList className="mr-1.5 h-4 w-4" aria-hidden="true" />
            <span>{isGenerating ? t('workspace.intake.generating') : t('workspace.intake.generate')}</span>
          </Button>
          {questions.length > 0 ? (
            <Button type="button" variant="secondary" onClick={handleCreateClientLink}>
              <Link className="mr-1.5 h-4 w-4" aria-hidden="true" />
              <span>{t('workspace.intake.createLink')}</span>
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-body-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
          {error}
        </div>
      ) : null}

      {questions.length > 12 ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-body-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          {t('workspace.intake.overCapWarning')}
        </div>
      ) : null}

      {questions.length > 0 ? (
        <SectionCard title={`Intake Questions (${questions.length})`}>
          <div className="space-y-4">
            {questions.map((q, idx) => (
              <div key={q.item_id || idx} className="flex items-start gap-3 rounded-lg border border-border p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-subtle font-mono text-xs font-semibold text-ink-secondary">
                  {idx + 1}
                </span>
                <div className="flex-1 space-y-1">
                  <input
                    type="text"
                    value={q.question_text}
                    onChange={(e) => {
                      const next = [...questions];
                      next[idx] = { ...next[idx], question_text: e.target.value };
                      setQuestions(next);
                    }}
                    className="w-full rounded-md border border-border bg-surface px-3 py-1.5 text-body-sm text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <div className="text-[11px] text-ink-muted">Item ID: {q.item_id}</div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setQuestions(questions.filter((_, i) => i !== idx))}
                  aria-label="Remove question"
                >
                  <Trash2 className="h-4 w-4 text-ink-muted hover:text-red-600" aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
        </SectionCard>
      ) : null}

      {/* Merge section */}
      <SectionCard title={t('workspace.intake.mergeTitle')}>
        <div className="space-y-4">
          <p className="text-body-sm text-ink-secondary">
            Paste the JSON answers blob copied from the client intake form below to merge into project items and update the brief.
          </p>
          <textarea
            value={mergeBlob}
            onChange={(e) => setMergeBlob(e.target.value)}
            placeholder={t('workspace.intake.mergePlaceholder')}
            rows={4}
            className="w-full rounded-md border border-border bg-surface p-3 font-mono text-body-sm text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="flex justify-end">
            <Button
              type="button"
              onClick={() => void handleMergeAnswers()}
              disabled={!mergeBlob.trim() || isMerging}
            >
              <Merge className="mr-1.5 h-4 w-4" aria-hidden="true" />
              <span>{isMerging ? 'Merging...' : t('workspace.intake.mergeButton')}</span>
            </Button>
          </div>

          {contradictions.length > 0 ? (
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-4 space-y-2 dark:border-amber-900/50 dark:bg-amber-950/30">
              <div className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
                <span>Contradictions detected with original quotes:</span>
              </div>
              <ul className="list-disc pl-5 text-body-sm text-amber-800 dark:text-amber-300 space-y-1">
                {contradictions.map((c, idx) => (
                  <li key={idx}>
                    Item <strong>{String(c.item_id ?? '')}</strong>: Client answer conflicts with original quote &ldquo;{String(c.original_quote ?? '')}&rdquo;
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}
