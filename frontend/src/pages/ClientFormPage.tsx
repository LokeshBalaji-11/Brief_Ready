import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SectionCard } from '@/components/shared/SectionCard';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { PageTransition } from '@/components/shared/MotionShell';
import { useToast } from '@/components/shared/Toast';
import { decodeIntakeFragment, IntakeFormPayload } from '@/lib/intakeCodec';

export function ClientFormPage() {
  const { t } = useTranslation();
  const { showToast } = useToast();

  const [formPayload, setFormPayload] = useState<IntakeFormPayload | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const hash = window.location.hash;
    const decoded = decodeIntakeFragment(hash);
    if (decoded) {
      setFormPayload(decoded);
    }
  }, []);

  const handleAnswerChange = (itemId: string, text: string) => {
    setAnswers((prev) => ({ ...prev, [itemId]: text }));
  };

  const handleCopyAnswers = () => {
    if (!formPayload) return;
    const formattedAnswers = {
      answers: formPayload.questions.map((q) => ({
        question_id: `q_${q.item_id}`,
        item_id: q.item_id,
        answer_text: answers[q.item_id] || '',
      })),
    };
    const jsonStr = JSON.stringify(formattedAnswers, null, 2);
    navigator.clipboard.writeText(jsonStr);
    setCopied(true);
    showToast({ title: t('clientForm.copiedAnswers') });
    setTimeout(() => setCopied(false), 4000);
  };

  return (
    <PageTransition>
      <div className="mx-auto max-w-xl px-4 py-8 sm:px-6 sm:py-12 space-y-6">
        <header className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <h1 className="text-h1 text-ink-primary">
              {formPayload?.title || t('clientForm.title')}
            </h1>
            <p className="text-body text-ink-secondary">{t('clientForm.subtitle')}</p>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </header>

        {!formPayload ? (
          <SectionCard>
            <div className="py-12 text-center text-ink-muted space-y-3">
              <AlertCircle className="mx-auto h-10 w-10 text-amber-500 opacity-80" aria-hidden="true" />
              <p className="text-body font-medium text-ink-primary">{t('clientForm.emptyForm')}</p>
              <p className="text-caption">
                Make sure you opened the complete link provided by your freelancer including the URL hash.
              </p>
            </div>
          </SectionCard>
        ) : (
          <div className="space-y-6">
            <div className="space-y-4">
              {formPayload.questions.map((q, idx) => (
                <SectionCard key={q.item_id || idx} className="space-y-3">
                  <label className="block text-body font-medium text-ink-primary">
                    <span className="font-mono text-xs text-ink-muted mr-2">Q{idx + 1}.</span>
                    {q.question_text}
                    {q.required ? <span className="ml-1 text-red-500">*</span> : null}
                  </label>
                  <textarea
                    value={answers[q.item_id] || ''}
                    onChange={(e) => handleAnswerChange(q.item_id, e.target.value)}
                    placeholder="Type your answer here..."
                    rows={3}
                    className="w-full rounded-md border border-border bg-surface p-3 min-h-[44px] text-body text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </SectionCard>
              ))}
            </div>

            <div className="sticky bottom-4 flex justify-end bg-canvas/80 backdrop-blur-sm p-4 border border-border rounded-xl shadow-lg">
              <Button
                type="button"
                size="lg"
                onClick={handleCopyAnswers}
                className="w-full sm:w-auto min-h-[44px] px-6 text-body font-semibold"
              >
                {copied ? <CheckCircle2 className="mr-2 h-5 w-5" /> : <Copy className="mr-2 h-5 w-5" />}
                <span>{t('clientForm.copyAnswers')}</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
