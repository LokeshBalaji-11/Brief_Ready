import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ClipboardList,
  FileDiff,
  FileText,
  Gauge,
  GitBranch,
  HelpCircle,
  Layers,
  ListChecks,
  MessageSquareReply,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Play,
  Scale,
  Search,
  Tag,
  Trash2,
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { useTranslation } from 'react-i18next';
import { CopyButton } from '@/components/shared/CopyButton';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { PageTransition } from '@/components/shared/MotionShell';
import { NotBuiltYet } from '@/components/shared/NotBuiltYet';
import { SectionCard } from '@/components/shared/SectionCard';
import { SkeletonBlock } from '@/components/shared/SkeletonBlock';
import { useToast } from '@/components/shared/Toast';
import { BriefTab } from '@/components/workspace/BriefTab';
import { ChangeOrderTab } from '@/components/workspace/ChangeOrderTab';
import { ContradictionsTab } from '@/components/workspace/ContradictionsTab';
import { FeasibilityTab } from '@/components/workspace/FeasibilityTab';
import { HighlightedText } from '@/components/workspace/HighlightedText';
import { HighlightedThread } from '@/components/workspace/HighlightedThread';
import { InputSourcesPanel } from '@/components/workspace/InputSourcesPanel';
import { ItemsTab } from '@/components/workspace/ItemsTab';
import { IntakeTab } from '@/components/workspace/IntakeTab';
import { NegotiationTab } from '@/components/workspace/NegotiationTab';
import { PrivacyModeControl } from '@/components/workspace/PrivacyModeControl';
import {
  extractPrivacyPayload,
  PrivacySummary,
} from '@/components/workspace/PrivacySummary';
import { QuestionsTab } from '@/components/workspace/QuestionsTab';
import { RiskTab } from '@/components/workspace/RiskTab';
import { ScopeTab } from '@/components/workspace/ScopeTab';
import { VagueTermsTab } from '@/components/workspace/VagueTermsTab';
import { VerificationCard } from '@/components/workspace/VerificationCard';
import { VersionsTab } from '@/components/workspace/VersionsTab';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { api, ApiError } from '@/lib/api';
import {
  extractAnalysisItems,
  extractAnalysisQuestions,
  extractContradictions,
  extractDroppedQuotesCount,
  extractLexiconItems,
} from '@/lib/highlight';
import { cn } from '@/lib/utils';
import { extractOriginalBrief, useAnalysisStore } from '@/store/analysisStore';

type WorkspaceTabId =
  | 'items'
  | 'vagueTerms'
  | 'contradictions'
  | 'brief'
  | 'questions'
  | 'feasibility'
  | 'risk'
  | 'negotiation'
  | 'versions'
  | 'scope'
  | 'changeOrder'
  | 'intake';

interface NavGroup {
  groupKey: 'analyze' | 'reality' | 'reply' | 'changes' | 'client';
  items: {
    id: WorkspaceTabId;
    labelKey: `workspace.tabs.${WorkspaceTabId}`;
    icon: typeof ListChecks;
    requiresAi: boolean;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    groupKey: 'analyze',
    items: [
      { id: 'items', labelKey: 'workspace.tabs.items', icon: ListChecks, requiresAi: false },
      { id: 'vagueTerms', labelKey: 'workspace.tabs.vagueTerms', icon: Tag, requiresAi: false },
      { id: 'contradictions', labelKey: 'workspace.tabs.contradictions', icon: Scale, requiresAi: false },
      { id: 'brief', labelKey: 'workspace.tabs.brief', icon: FileText, requiresAi: false },
      { id: 'questions', labelKey: 'workspace.tabs.questions', icon: HelpCircle, requiresAi: true },
    ],
  },
  {
    groupKey: 'reality',
    items: [
      { id: 'feasibility', labelKey: 'workspace.tabs.feasibility', icon: Gauge, requiresAi: true },
      { id: 'risk', labelKey: 'workspace.tabs.risk', icon: AlertTriangle, requiresAi: false },
    ],
  },
  {
    groupKey: 'reply',
    items: [
      { id: 'negotiation', labelKey: 'workspace.tabs.negotiation', icon: MessageSquareReply, requiresAi: true },
    ],
  },
  {
    groupKey: 'changes',
    items: [
      { id: 'versions', labelKey: 'workspace.tabs.versions', icon: GitBranch, requiresAi: false },
      { id: 'scope', labelKey: 'workspace.tabs.scope', icon: Layers, requiresAi: true },
      { id: 'changeOrder', labelKey: 'workspace.tabs.changeOrder', icon: FileDiff, requiresAi: true },
    ],
  },
  {
    groupKey: 'client',
    items: [
      { id: 'intake', labelKey: 'workspace.tabs.intake', icon: ClipboardList, requiresAi: true },
    ],
  },
];

const ALL_TABS = NAV_GROUPS.flatMap((g) => g.items);

export function WorkspacePage() {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const {
    state,
    setSourceText,
    setInputMode,
    setThreadMessages,
    setPrivacyMode,
    startAnalysis,
    setAnalysisSuccess,
    setAnalysisError,
    setFeasibilityResult,
    setNegotiateResult,
    setRiskResult,
    setLockedBaseline,
    setScopeResult,
    addChangeOrderDraftItem,
    updateChangeOrderDraftItem,
    removeChangeOrderDraftItem,
    setChangeOrderResult,
    freezeChangeOrder,
    updateBriefField,
    resetBriefField,
    updateQuestion,
    selectSpans,
    clearResult,
    resetAnalysis,
  } = useAnalysisStore();
  const [activeTab, setActiveTab] = useState<WorkspaceTabId>('items');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [leftPanePercent, setLeftPanePercent] = useState(44);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  const isNoAiMode = state.privacyMode === 'no_ai';
  const activeTabMeta = ALL_TABS.find((tab) => tab.id === activeTab) ?? ALL_TABS[0];
  const privacyPayload = state.analysis
    ? extractPrivacyPayload((state.analysis as Record<string, unknown>).privacy)
    : null;
  const extractedItems = extractAnalysisItems(state.analysis);
  const extractedQuestions = extractAnalysisQuestions(state.analysis);
  const lexiconItems = extractLexiconItems(state.analysis);
  const contradictions = extractContradictions(state.analysis);
  const droppedQuotesCount = extractDroppedQuotesCount(state.analysis);
  const originalBrief = extractOriginalBrief(state.analysis);
  const isThreadInput = state.inputMode === 'thread' && state.threadMessages.length > 0;
  const sourceMeasure = isThreadInput
    ? state.threadMessages.length.toLocaleString()
    : state.sourceText.length.toLocaleString();

  const tabCounts: Partial<Record<WorkspaceTabId, number>> = state.analysis
    ? {
        items: extractedItems.length,
        vagueTerms: lexiconItems.length,
        contradictions: contradictions.length,
        questions: extractedQuestions.length,
      }
    : {};
  const searchTabs = ALL_TABS.filter((tab) => {
    const group = NAV_GROUPS.find((entry) => entry.items.some((item) => item.id === tab.id));
    const label = `${t(tab.labelKey)} ${group ? t(`workspace.groups.${group.groupKey}`) : ''}`;
    return label.toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase());
  });

  const handleClearLocalData = () => {
    try {
      window.localStorage.clear();
    } catch {
      // Ignore localStorage access errors
    }
    resetAnalysis();
    setClearDialogOpen(false);
    showToast({ title: t('common.clearDataSuccess') });
  };

  useEffect(() => {
    if (isNoAiMode && activeTabMeta.requiresAi) {
      setActiveTab('items');
    }
  }, [isNoAiMode, activeTabMeta.requiresAi]);

  const canAnalyze = isThreadInput
    ? state.threadMessages.length > 0
    : Boolean(state.sourceText.trim());

  const handleAnalyze = useCallback(async () => {
    if (!canAnalyze || state.isLoading) return;
    startAnalysis();
    try {
      const response = await api.analyze(
        isThreadInput
          ? {
              thread: state.threadMessages as unknown as Record<string, unknown>[],
              privacy_mode: state.privacyMode,
              output_language: 'match_input',
            }
          : {
              text: state.sourceText,
              privacy_mode: state.privacyMode,
              output_language: 'match_input',
            },
      );
      setAnalysisSuccess(response);
    } catch (err) {
      setAnalysisError(
        err instanceof ApiError
          ? err
          : new ApiError({
              code: 'UNKNOWN_ERROR',
              status: 0,
              title: t('errors.defaultTitle'),
              detail: t('errors.unknownError'),
            }),
      );
    }
  }, [
    canAnalyze,
    isThreadInput,
    state.threadMessages,
    state.sourceText,
    state.privacyMode,
    state.isLoading,
    startAnalysis,
    setAnalysisSuccess,
    setAnalysisError,
    t,
  ]);

  const handlePointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;

    const onMove = (moveEvent: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const rawPercent = ((moveEvent.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.min(72, Math.max(28, rawPercent));
      setLeftPanePercent(Math.round(clamped));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }, []);

  const handleResizeKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setLeftPanePercent((prev) => Math.max(28, prev - 2));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setLeftPanePercent((prev) => Math.min(72, prev + 2));
    }
  }, []);

  return (
    <PageTransition>
      <div className="workspace-mesh-bg relative min-h-[calc(100vh-4.5rem)] overflow-x-clip">
        <div
          aria-hidden="true"
          className="ambient-orb pointer-events-none absolute -top-16 left-1/4 h-72 w-72 rounded-full bg-sky-500/12 blur-[100px]"
        />
        <div
          aria-hidden="true"
          className="ambient-orb-slow pointer-events-none absolute bottom-10 right-1/4 h-80 w-80 rounded-full bg-indigo-500/10 blur-[110px]"
        />
        <div className="relative mx-auto flex min-h-[calc(100vh-4.5rem)] max-w-[100rem] flex-col gap-4 px-2 py-4 sm:px-4 lg:flex-row lg:gap-4 lg:px-6 lg:py-6">
          <section className="workspace-overview glass-panel w-full rounded-2xl p-5 sm:p-6 lg:absolute lg:left-6 lg:right-6 lg:top-6 lg:z-10 lg:w-auto lg:p-5" aria-labelledby="workspace-overview-title">
            <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
              <div className="min-w-0">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="workspace-eyebrow">{t('workspace.dashboard.eyebrow')}</span>
                  <span className={cn('workspace-live-badge', state.analysis && 'workspace-live-badge--active')}>
                    <span className="workspace-live-dot" />
                    {state.analysis ? t('workspace.dashboard.complete') : t('workspace.dashboard.ready')}
                  </span>
                </div>
                <h1 id="workspace-overview-title" className="text-h2 font-semibold tracking-tight text-ink-primary sm:text-h1">
                  {t('workspace.dashboard.title')}
                </h1>
                <p className="mt-1 max-w-xl text-body-sm text-ink-secondary">
                  {t('workspace.dashboard.subtitle')}
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center xl:min-w-[620px]">
                <div className="grid min-w-0 flex-1 grid-cols-3 gap-2 sm:gap-3">
                  <WorkspaceMetric icon={FileText} label={isThreadInput ? t('workspace.dashboard.messages') : t('workspace.dashboard.characters')} value={sourceMeasure} />
                  <WorkspaceMetric icon={ListChecks} label={t('workspace.dashboard.evidence')} value={state.analysis ? extractedItems.length.toLocaleString() : '—'} />
                  <WorkspaceMetric icon={HelpCircle} label={t('workspace.dashboard.openQuestions')} value={state.analysis ? extractedQuestions.length.toLocaleString() : '—'} />
                </div>
                <Button type="button" variant="secondary" className="shrink-0 justify-center" onClick={() => { setSearchQuery(''); setSearchOpen(true); }}>
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>{t('workspace.dashboard.search')}</span>
                </Button>
              </div>
            </div>
          </section>
          <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
            <DialogContent closeLabel={t('common.close')} className="max-w-xl">
              <DialogHeader>
                <DialogTitle>{t('workspace.dashboard.searchTitle')}</DialogTitle>
                <DialogDescription>{t('workspace.dashboard.searchDescription')}</DialogDescription>
              </DialogHeader>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
                <input autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder={t('workspace.dashboard.searchPlaceholder')} className="h-11 w-full rounded-xl border border-white/[0.12] bg-black/25 pl-10 pr-3 text-body-sm text-ink-primary placeholder:text-ink-muted focus:border-sky-300/50 focus:outline-none" />
              </div>
              <div className="workspace-search-results max-h-[min(52vh,420px)] space-y-1 overflow-y-auto">
                {searchTabs.length ? searchTabs.map((tab) => {
                  const Icon = tab.icon;
                  const disabled = isNoAiMode && tab.requiresAi;
                  const group = NAV_GROUPS.find((entry) => entry.items.some((item) => item.id === tab.id));
                  return (
                    <button key={tab.id} type="button" disabled={disabled} onClick={() => { setActiveTab(tab.id); setSearchOpen(false); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-body-sm transition-colors hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-45">
                      <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
                      <span className="flex-1 font-medium text-ink-primary">{t(tab.labelKey)}</span>
                      <span className="text-caption text-ink-muted">{group ? t(`workspace.groups.${group.groupKey}`) : ''}</span>
                    </button>
                  );
                }) : <p className="px-3 py-6 text-center text-body-sm text-ink-muted">{t('workspace.dashboard.noSearchResults')}</p>}
              </div>
            </DialogContent>
          </Dialog>
          {/* Floating translucent grouped sidebar */}
          <aside
            aria-label={t('workspace.sidebar.navigationAria')}
            className={cn(
              'glass-panel shrink-0 rounded-2xl transition-[width] duration-300 ease-out lg:self-start',
              sidebarOpen ? 'lg:mt-[210px] lg:w-56 xl:mt-[154px]' : 'lg:mt-[210px] lg:w-14 xl:mt-[154px]',
            )}
          >
            <div className="flex items-center justify-between border-b border-border/70 px-3 py-2.5 dark:border-white/[0.1]">
            {sidebarOpen ? (
              <span className="text-caption font-semibold uppercase tracking-wider text-ink-muted">
                {t('nav.workspace')}
              </span>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label={t('workspace.sidebar.toggleAria')}
              aria-expanded={sidebarOpen}
              className="hidden h-7 w-7 lg:inline-flex"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </div>

          <nav className="workspace-tab-nav flex gap-3 overflow-x-auto p-2.5 lg:block lg:space-y-4 lg:overflow-x-visible lg:p-3">
            {NAV_GROUPS.map((group) => (
              <div key={group.groupKey} className="flex shrink-0 items-center gap-1 lg:block lg:space-y-1">
                {sidebarOpen ? (
                  <p className="hidden px-2 pb-1 text-caption font-semibold uppercase tracking-wider text-ink-muted lg:block">
                    {t(`workspace.groups.${group.groupKey}`)}
                  </p>
                ) : null}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isDisabled = isNoAiMode && item.requiresAi;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isDisabled}
                      aria-disabled={isDisabled}
                      onClick={() => setActiveTab(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      title={
                        isDisabled
                          ? `${t(item.labelKey)} — ${t('workspace.privacy.noAiDisabledNotice')}`
                          : t(item.labelKey)
                      }
                      className={cn(
                        'flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-body-sm font-medium transition-all duration-200 whitespace-nowrap lg:w-full',
                        isDisabled
                          ? 'cursor-not-allowed opacity-45 text-ink-muted'
                          : isActive
                            ? 'bg-accent-soft text-accent'
                            : 'text-ink-secondary hover:bg-subtle hover:text-ink-primary dark:hover:bg-white/[0.06]',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {sidebarOpen ? <span>{t(item.labelKey)}</span> : null}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </aside>

          {/* Resizable two-pane workspace */}
          <div
            ref={splitContainerRef}
            className="flex min-w-0 flex-1 flex-col gap-4 lg:mt-[210px] lg:flex-row lg:gap-0 xl:mt-[154px]"
          >
          {/* Left pane: Privacy mode control + Original text */}
          <div
            style={{ '--left-pane': `${leftPanePercent}%` } as React.CSSProperties}
            className="flex min-w-0 flex-col lg:w-[var(--left-pane)] lg:pr-3"
          >
            <SectionCard
              title={t('workspace.panes.originalTextTitle')}
              actions={
                <div className="flex items-center gap-2">
                  {state.sourceText ? <CopyButton value={state.sourceText} /> : null}
                  {state.analysis ? (
                    <Button type="button" variant="secondary" size="sm" onClick={clearResult}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('workspace.actions.editInput')}</span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleAnalyze()}
                      disabled={!canAnalyze || state.isLoading}
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {state.isLoading
                          ? t('workspace.actions.analyzing')
                          : t('workspace.actions.analyze')}
                      </span>
                    </Button>
                  )}
                </div>
              }
              className="flex h-full flex-col"
            >
              <PrivacyModeControl
                value={state.privacyMode}
                onChange={setPrivacyMode}
                disabled={state.isLoading}
                className="mb-4"
              />

              {state.analysis ? (
                isThreadInput ? (
                  <HighlightedThread
                    messages={state.threadMessages}
                    activeSpans={state.activeSpans}
                    activeKey={state.selectedItemId}
                  />
                ) : (
                  <HighlightedText
                    text={state.sourceText}
                    activeSpans={state.activeSpans}
                    lexiconItems={lexiconItems}
                    activeKey={state.selectedItemId}
                  />
                )
              ) : (
                <InputSourcesPanel
                  inputMode={state.inputMode}
                  sourceText={state.sourceText}
                  threadMessages={state.threadMessages}
                  disabled={state.isLoading}
                  onModeChange={setInputMode}
                  onSourceTextChange={setSourceText}
                  onThreadMessagesChange={setThreadMessages}
                />
              )}

              {privacyPayload ? (
                <PrivacySummary privacy={privacyPayload} className="mt-3" />
              ) : !state.sourceText ? (
                <p className="mt-2 text-caption text-ink-muted">
                  {t('workspace.panes.emptyOriginalText')}
                </p>
              ) : null}

              <div className="mt-4 flex justify-end border-t border-border pt-3">
                <Dialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
                  <DialogTrigger asChild>
                    <Button type="button" variant="ghost" size="sm">
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('common.clearData')}</span>
                    </Button>
                  </DialogTrigger>
                  <DialogContent closeLabel={t('common.close')}>
                    <DialogHeader>
                      <DialogTitle>{t('common.clearDataConfirmTitle')}</DialogTitle>
                      <DialogDescription>{t('common.clearDataConfirmBody')}</DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setClearDialogOpen(false)}
                      >
                        {t('common.cancel')}
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={handleClearLocalData}
                      >
                        {t('common.confirm')}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </SectionCard>
          </div>

          {/* Resize handle (desktop) */}
          <div
            role="separator"
            tabIndex={0}
            aria-orientation="vertical"
            aria-label={t('workspace.panes.resizeHandleAria')}
            aria-valuemin={28}
            aria-valuemax={72}
            aria-valuenow={leftPanePercent}
            onPointerDown={handlePointerDown}
            onKeyDown={handleResizeKeyDown}
            className="hidden cursor-col-resize items-center justify-center px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:flex"
          >
            <div className="h-12 w-1 rounded-full bg-border-strong transition-colors hover:bg-accent" />
          </div>

          {/* Right pane: Tab strip with sliding indicator + tab content */}
          <div className="flex min-w-0 flex-1 flex-col lg:pl-3">
            <SectionCard className="flex h-full flex-col">
              <div
                role="tablist"
                aria-label={t('workspace.sidebar.navigationAria')}
                className="mb-5 flex items-center gap-1 overflow-x-auto border-b border-border pb-2"
              >
                {ALL_TABS.map((tab) => {
                  const isDisabled = isNoAiMode && tab.requiresAi;
                  const isActive = activeTab === tab.id;
                  const count = tabCounts[tab.id];
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      disabled={isDisabled}
                      aria-disabled={isDisabled}
                      aria-selected={isActive}
                      title={
                        isDisabled
                          ? `${t(tab.labelKey)} — ${t('workspace.privacy.noAiDisabledNotice')}`
                          : t(tab.labelKey)
                      }
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'relative shrink-0 rounded-sm px-3 py-1.5 text-body-sm font-medium transition-colors',
                        isDisabled
                          ? 'cursor-not-allowed opacity-45 text-ink-muted'
                          : isActive
                            ? 'text-accent'
                            : 'text-ink-muted hover:text-ink-secondary',
                      )}
                    >
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        <span>{t(tab.labelKey)}</span>
                        {typeof count === 'number' ? (
                          <span
                            data-testid={`tab-count-${tab.id}`}
                            className="inline-flex items-center rounded-full border border-border bg-subtle px-1.5 py-0 font-mono text-[11px] leading-4 text-ink-secondary"
                          >
                            {count}
                          </span>
                        ) : null}
                      </span>
                      {isActive ? (
                        <m.span
                          layoutId="workspace-tab-indicator"
                          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                          className="absolute inset-x-1 -bottom-2 h-0.5 rounded-full bg-accent"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {state.isLoading ? (
                <SkeletonBlock lines={4} />
              ) : state.error ? (
                <ErrorState
                  error={state.error}
                  onRetry={() => void handleAnalyze()}
                />
              ) : (
                <AnimatePresence mode="wait">
                  <m.div
                    key={activeTab}
                    role="tabpanel"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    className="flex-1"
                  >
                    {activeTab === 'items' ? (
                      state.analysis ? (
                        <div className="space-y-5">
                          <VerificationCard
                            validatedCount={extractedItems.length}
                            droppedCount={droppedQuotesCount}
                          />
                          <ItemsTab
                            items={extractedItems}
                            selectedItemId={state.selectedItemId}
                            onSelectItem={(id) => {
                              const found = extractedItems.find((i) => i.id === id);
                              selectSpans(id, found?.quote ? [found.quote] : []);
                            }}
                          />
                        </div>
                      ) : (
                        <EmptyState
                          title={t('empty.workspaceTitle')}
                          description={t('empty.workspaceBody')}
                        />
                      )
                    ) : activeTab === 'vagueTerms' ? (
                      <VagueTermsTab
                        items={lexiconItems}
                        selectedKey={state.selectedItemId}
                        onSelect={(item) => selectSpans(item.id, [item.span])}
                      />
                    ) : activeTab === 'contradictions' ? (
                      <ContradictionsTab
                        items={contradictions}
                        selectedKey={state.selectedItemId}
                        onSelect={(item) =>
                          selectSpans(item.id, [item.span1, item.span2])
                        }
                      />
                    ) : activeTab === 'brief' ? (
                      <BriefTab
                        analysis={state.analysis}
                        originalBrief={originalBrief}
                        editedBrief={state.editedBrief}
                        onUpdateField={updateBriefField}
                        onResetField={resetBriefField}
                      />
                    ) : activeTab === 'questions' ? (
                      <QuestionsTab
                        questions={extractedQuestions}
                        items={extractedItems}
                        editedQuestions={state.editedQuestions}
                        onUpdateQuestion={updateQuestion}
                        onHighlightItem={(item) =>
                          selectSpans(item.id, item.quote ? [item.quote] : [])
                        }
                      />
                    ) : activeTab === 'feasibility' ? (
                      <FeasibilityTab
                        sourceText={state.sourceText}
                        privacyMode={state.privacyMode}
                        result={state.feasibilityResult}
                        onResult={setFeasibilityResult}
                        onHighlightQuote={(key, quote) => selectSpans(key, [quote])}
                      />
                    ) : activeTab === 'risk' ? (
                      <RiskTab
                        analysis={state.analysis}
                        feasibilityResult={state.feasibilityResult}
                        result={state.riskResult}
                        onResult={setRiskResult}
                        onHighlightQuote={(key, quote) => selectSpans(key, [quote])}
                      />
                    ) : activeTab === 'negotiation' ? (
                      <NegotiationTab
                        analysis={state.analysis}
                        items={extractedItems}
                        editedBrief={state.editedBrief}
                        privacyMode={state.privacyMode}
                        result={state.negotiateResult}
                        onResult={setNegotiateResult}
                      />
                    ) : activeTab === 'versions' ? (
                      <VersionsTab
                        sourceText={state.sourceText}
                        analysis={state.analysis}
                        editedBrief={state.editedBrief}
                        privacyMode={state.privacyMode}
                        onAnalysisUpdated={(newText, newAnalysis) => {
                          setSourceText(newText);
                          setAnalysisSuccess(newAnalysis);
                        }}
                      />
                    ) : activeTab === 'scope' ? (
                      <ScopeTab
                        analysis={state.analysis}
                        privacyMode={state.privacyMode}
                        lockedBaseline={state.lockedBaseline}
                        scopeResult={state.scopeResult}
                        onLockBaseline={setLockedBaseline}
                        onScopeResult={setScopeResult}
                        onSendToChangeOrder={addChangeOrderDraftItem}
                      />
                    ) : activeTab === 'changeOrder' ? (
                      <ChangeOrderTab
                        items={state.changeOrderDraftItems}
                        privacyMode={state.privacyMode}
                        result={state.changeOrderResult}
                        frozen={state.changeOrderFrozen}
                        onUpdateItem={updateChangeOrderDraftItem}
                        onRemoveItem={removeChangeOrderDraftItem}
                        onResult={setChangeOrderResult}
                        onFreeze={freezeChangeOrder}
                      />
                    ) : activeTab === 'intake' ? (
                      <IntakeTab />
                    ) : (
                      <NotBuiltYet tabName={t(activeTabMeta.labelKey)} />
                    )}
                  </m.div>
                </AnimatePresence>
              )}
            </SectionCard>
          </div>
        </div>
        </div>
      </div>
    </PageTransition>
  );
}

function WorkspaceMetric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof ListChecks;
  label: string;
  value: string;
}) {
  return (
    <div className="workspace-metric min-w-0 rounded-xl px-3 py-2.5 sm:px-4 sm:py-3">
      <div className="mb-2 flex items-center gap-1.5 text-ink-muted">
        <Icon className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
        <span className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] sm:text-[11px]">{label}</span>
      </div>
      <p className="font-mono text-xl font-medium leading-none tracking-tight text-ink-primary sm:text-2xl" aria-live="polite">{value}</p>
    </div>
  );
}
