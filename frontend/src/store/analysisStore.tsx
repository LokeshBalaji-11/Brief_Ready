import { createContext, useContext, useMemo, useReducer, type ReactNode } from 'react';
import type {
  AnalyzeResponse,
  ApiError,
  ChangeOrderResponse,
  FeasibilityResponse,
  NegotiateResponse,
  PrivacyMode,
  RiskResponse,
  ScopeClassifyResponse,
  ThreadMessage,
} from '@/lib/api';

export type InputSourceMode = 'text' | 'file' | 'thread';
import type { QuoteSpan } from '@/lib/highlight';

export const PRIVACY_MODE_STORAGE_KEY = 'briefready.privacyMode';
export const SESSION_STORAGE_KEY = 'briefready.session';
export const BASELINE_STORAGE_KEY = 'briefready.baseline';
export const SCOPE_DECISIONS_STORAGE_KEY = 'briefready.scopeDecisions';
export const CHANGE_ORDER_STORAGE_KEY = 'briefready.changeOrder';

export interface LockedBaseline {
  hash: string;
  lockedAt: string;
  items: Record<string, unknown>[];
  canonicalData: Record<string, unknown>[];
}

export interface ChangeOrderDraftItem {
  id: string;
  description: string;
  hours: number;
}

export function getSavedPrivacyMode(): PrivacyMode {
  try {
    const saved = window.localStorage.getItem(PRIVACY_MODE_STORAGE_KEY);
    if (saved === 'off' || saved === 'redact' || saved === 'no_ai') {
      return saved;
    }
  } catch {
    // Ignore localStorage access errors
  }
  return 'off';
}

export function savePrivacyMode(mode: PrivacyMode): void {
  try {
    window.localStorage.setItem(PRIVACY_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore localStorage access errors
  }
}

export function extractOriginalBrief(analysis: AnalyzeResponse | null): Record<string, string> {
  if (!analysis || typeof analysis !== 'object') return {};
  const raw = (analysis as Record<string, unknown>).brief;
  if (!raw || typeof raw !== 'object') return {};

  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'string') {
      out[k] = v;
    } else if (v != null) {
      out[k] = String(v);
    }
  }
  return out;
}

interface PersistedSession {
  sourceText: string;
  analysis: AnalyzeResponse | null;
  editedBrief: Record<string, string>;
  editedQuestions: Record<string, string>;
}

function loadSavedSession(): PersistedSession {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return { sourceText: '', analysis: null, editedBrief: {}, editedQuestions: {} };
    const parsed = JSON.parse(raw) as Partial<PersistedSession>;
    const sourceText = typeof parsed.sourceText === 'string' ? parsed.sourceText : '';
    const analysis =
      parsed.analysis && typeof parsed.analysis === 'object' ? parsed.analysis : null;
    const editedBrief: Record<string, string> = {};
    if (parsed.editedBrief && typeof parsed.editedBrief === 'object') {
      for (const [k, v] of Object.entries(parsed.editedBrief)) {
        if (typeof v === 'string') editedBrief[k] = v;
      }
    }
    const editedQuestions: Record<string, string> = {};
    if (parsed.editedQuestions && typeof parsed.editedQuestions === 'object') {
      for (const [k, v] of Object.entries(parsed.editedQuestions)) {
        if (typeof v === 'string') editedQuestions[k] = v;
      }
    }
    return { sourceText, analysis, editedBrief, editedQuestions };
  } catch {
    return { sourceText: '', analysis: null, editedBrief: {}, editedQuestions: {} };
  }
}

function saveSession(session: PersistedSession): void {
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore localStorage access errors (e.g. QuotaExceededError / SecurityError)
  }
}

function loadSavedBaseline(): LockedBaseline | null {
  try {
    const raw = window.localStorage.getItem(BASELINE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LockedBaseline>;
    if (
      parsed &&
      typeof parsed.hash === 'string' &&
      typeof parsed.lockedAt === 'string' &&
      Array.isArray(parsed.items)
    ) {
      return {
        hash: parsed.hash,
        lockedAt: parsed.lockedAt,
        items: parsed.items,
        canonicalData: Array.isArray(parsed.canonicalData) ? parsed.canonicalData : [],
      };
    }
  } catch {
    // Ignore localStorage access errors
  }
  return null;
}

function saveBaseline(baseline: LockedBaseline | null): void {
  try {
    if (!baseline) {
      window.localStorage.removeItem(BASELINE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(BASELINE_STORAGE_KEY, JSON.stringify(baseline));
    }
  } catch {
    // Ignore localStorage access errors
  }
}

interface PersistedChangeOrder {
  result: ChangeOrderResponse | null;
  frozen: boolean;
}

function loadSavedChangeOrder(): PersistedChangeOrder {
  try {
    const raw = window.localStorage.getItem(CHANGE_ORDER_STORAGE_KEY);
    if (!raw) return { result: null, frozen: false };
    const parsed = JSON.parse(raw) as Partial<PersistedChangeOrder>;
    const result =
      parsed.result && typeof parsed.result === 'object' ? parsed.result : null;
    const frozen = Boolean(parsed.frozen && result);
    return { result, frozen };
  } catch {
    // Ignore localStorage access errors
  }
  return { result: null, frozen: false };
}

function saveChangeOrderState(data: PersistedChangeOrder): void {
  try {
    if (!data.result) {
      window.localStorage.removeItem(CHANGE_ORDER_STORAGE_KEY);
    } else {
      window.localStorage.setItem(CHANGE_ORDER_STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore localStorage access errors
  }
}

function clearSavedSession(): void {
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    window.localStorage.removeItem(PRIVACY_MODE_STORAGE_KEY);
    window.localStorage.removeItem('briefready.snapshots');
    window.localStorage.removeItem(BASELINE_STORAGE_KEY);
    window.localStorage.removeItem(SCOPE_DECISIONS_STORAGE_KEY);
    window.localStorage.removeItem(CHANGE_ORDER_STORAGE_KEY);
  } catch {
    // Ignore localStorage access errors
  }
}

export interface AnalysisState {
  sourceText: string;
  inputMode: InputSourceMode;
  threadMessages: ThreadMessage[];
  privacyMode: PrivacyMode;
  analysis: AnalyzeResponse | null;
  feasibilityResult: FeasibilityResponse | null;
  negotiateResult: NegotiateResponse | null;
  riskResult: RiskResponse | null;
  lockedBaseline: LockedBaseline | null;
  scopeResult: ScopeClassifyResponse | null;
  changeOrderDraftItems: ChangeOrderDraftItem[];
  changeOrderResult: ChangeOrderResponse | null;
  changeOrderFrozen: boolean;
  editedBrief: Record<string, string>;
  editedQuestions: Record<string, string>;
  isLoading: boolean;
  error: ApiError | null;
  selectedItemId: string | null;
  activeSpans: QuoteSpan[];
}

type AnalysisAction =
  | { type: 'SET_SOURCE_TEXT'; payload: string }
  | { type: 'SET_INPUT_MODE'; payload: InputSourceMode }
  | { type: 'SET_THREAD_MESSAGES'; payload: ThreadMessage[] }
  | { type: 'SET_PRIVACY_MODE'; payload: PrivacyMode }
  | { type: 'START_ANALYSIS' }
  | { type: 'ANALYSIS_SUCCESS'; payload: AnalyzeResponse }
  | { type: 'ANALYSIS_ERROR'; payload: ApiError }
  | { type: 'SET_FEASIBILITY_RESULT'; payload: FeasibilityResponse | null }
  | { type: 'SET_NEGOTIATE_RESULT'; payload: NegotiateResponse | null }
  | { type: 'SET_RISK_RESULT'; payload: RiskResponse | null }
  | { type: 'SET_LOCKED_BASELINE'; payload: LockedBaseline | null }
  | { type: 'SET_SCOPE_RESULT'; payload: ScopeClassifyResponse | null }
  | { type: 'ADD_CHANGE_ORDER_DRAFT_ITEM'; payload: ChangeOrderDraftItem }
  | { type: 'UPDATE_CHANGE_ORDER_DRAFT_ITEM'; payload: { id: string; patch: Partial<Omit<ChangeOrderDraftItem, 'id'>> } }
  | { type: 'REMOVE_CHANGE_ORDER_DRAFT_ITEM'; payload: string }
  | { type: 'SET_CHANGE_ORDER_RESULT'; payload: ChangeOrderResponse | null }
  | { type: 'FREEZE_CHANGE_ORDER' }
  | { type: 'UPDATE_BRIEF_FIELD'; payload: { key: string; value: string } }
  | { type: 'RESET_BRIEF_FIELD'; payload: string }
  | { type: 'UPDATE_QUESTION'; payload: { key: string; value: string } }
  | { type: 'SELECT_ITEM'; payload: string | null }
  | { type: 'SELECT_SPANS'; payload: { key: string | null; spans: QuoteSpan[] } }
  | { type: 'CLEAR_RESULT' }
  | { type: 'RESET' };

function createInitialState(): AnalysisState {
  const session = loadSavedSession();
  const savedChangeOrder = loadSavedChangeOrder();
  const fallbackBrief =
    Object.keys(session.editedBrief).length > 0
      ? session.editedBrief
      : extractOriginalBrief(session.analysis);

  return {
    sourceText: session.sourceText,
    inputMode: 'text',
    threadMessages: [],
    privacyMode: getSavedPrivacyMode(),
    analysis: session.analysis,
    feasibilityResult: null,
    negotiateResult: null,
    riskResult: null,
    lockedBaseline: loadSavedBaseline(),
    scopeResult: null,
    changeOrderDraftItems: [],
    changeOrderResult: savedChangeOrder.result,
    changeOrderFrozen: savedChangeOrder.frozen,
    editedBrief: fallbackBrief,
    editedQuestions: session.editedQuestions,
    isLoading: false,
    error: null,
    selectedItemId: null,
    activeSpans: [],
  };
}

function analysisReducer(state: AnalysisState, action: AnalysisAction): AnalysisState {
  switch (action.type) {
    case 'SET_SOURCE_TEXT': {
      saveSession({
        sourceText: action.payload,
        analysis: state.analysis,
        editedBrief: state.editedBrief,
        editedQuestions: state.editedQuestions,
      });
      return { ...state, sourceText: action.payload };
    }
    case 'SET_INPUT_MODE':
      return { ...state, inputMode: action.payload };
    case 'SET_THREAD_MESSAGES':
      return { ...state, threadMessages: action.payload };
    case 'SET_PRIVACY_MODE':
      savePrivacyMode(action.payload);
      return { ...state, privacyMode: action.payload };
    case 'START_ANALYSIS':
      return { ...state, isLoading: true, error: null };
    case 'ANALYSIS_SUCCESS': {
      const brief = extractOriginalBrief(action.payload);
      saveSession({
        sourceText: state.sourceText,
        analysis: action.payload,
        editedBrief: brief,
        editedQuestions: {},
      });
      return {
        ...state,
        isLoading: false,
        error: null,
        analysis: action.payload,
        editedBrief: brief,
        editedQuestions: {},
        selectedItemId: null,
        activeSpans: [],
      };
    }
    case 'ANALYSIS_ERROR':
      return { ...state, isLoading: false, error: action.payload };
    case 'SET_FEASIBILITY_RESULT':
      return { ...state, feasibilityResult: action.payload };
    case 'SET_NEGOTIATE_RESULT':
      return { ...state, negotiateResult: action.payload };
    case 'SET_RISK_RESULT':
      return { ...state, riskResult: action.payload };
    case 'SET_LOCKED_BASELINE':
      saveBaseline(action.payload);
      return { ...state, lockedBaseline: action.payload };
    case 'SET_SCOPE_RESULT':
      return { ...state, scopeResult: action.payload };
    case 'ADD_CHANGE_ORDER_DRAFT_ITEM': {
      if (state.changeOrderFrozen) return state;
      const exists = state.changeOrderDraftItems.some(
        (item) => item.description === action.payload.description,
      );
      if (exists) return state;
      return {
        ...state,
        changeOrderDraftItems: [...state.changeOrderDraftItems, action.payload],
      };
    }
    case 'UPDATE_CHANGE_ORDER_DRAFT_ITEM':
      if (state.changeOrderFrozen) return state;
      return {
        ...state,
        changeOrderDraftItems: state.changeOrderDraftItems.map((item) =>
          item.id === action.payload.id ? { ...item, ...action.payload.patch } : item,
        ),
      };
    case 'REMOVE_CHANGE_ORDER_DRAFT_ITEM':
      if (state.changeOrderFrozen) return state;
      return {
        ...state,
        changeOrderDraftItems: state.changeOrderDraftItems.filter(
          (item) => item.id !== action.payload,
        ),
      };
    case 'SET_CHANGE_ORDER_RESULT':
      if (state.changeOrderFrozen) return state;
      saveChangeOrderState({ result: action.payload, frozen: false });
      return {
        ...state,
        changeOrderResult: action.payload,
        changeOrderFrozen: false,
      };
    case 'FREEZE_CHANGE_ORDER':
      if (!state.changeOrderResult) return state;
      saveChangeOrderState({ result: state.changeOrderResult, frozen: true });
      return {
        ...state,
        changeOrderFrozen: true,
      };
    case 'UPDATE_BRIEF_FIELD': {
      const nextBrief = { ...state.editedBrief, [action.payload.key]: action.payload.value };
      saveSession({
        sourceText: state.sourceText,
        analysis: state.analysis,
        editedBrief: nextBrief,
        editedQuestions: state.editedQuestions,
      });
      return { ...state, editedBrief: nextBrief };
    }
    case 'RESET_BRIEF_FIELD': {
      const original = extractOriginalBrief(state.analysis);
      const nextBrief = { ...state.editedBrief };
      if (action.payload in original) {
        nextBrief[action.payload] = original[action.payload];
      }
      saveSession({
        sourceText: state.sourceText,
        analysis: state.analysis,
        editedBrief: nextBrief,
        editedQuestions: state.editedQuestions,
      });
      return { ...state, editedBrief: nextBrief };
    }
    case 'UPDATE_QUESTION': {
      const nextQuestions = {
        ...state.editedQuestions,
        [action.payload.key]: action.payload.value,
      };
      saveSession({
        sourceText: state.sourceText,
        analysis: state.analysis,
        editedBrief: state.editedBrief,
        editedQuestions: nextQuestions,
      });
      return { ...state, editedQuestions: nextQuestions };
    }
    case 'SELECT_ITEM':
      return { ...state, selectedItemId: action.payload };
    case 'SELECT_SPANS':
      return {
        ...state,
        selectedItemId: action.payload.key,
        activeSpans: action.payload.spans,
      };
    case 'CLEAR_RESULT': {
      saveSession({
        sourceText: state.sourceText,
        analysis: null,
        editedBrief: {},
        editedQuestions: {},
      });
      return {
        ...state,
        analysis: null,
        feasibilityResult: null,
        negotiateResult: null,
        riskResult: null,
        editedBrief: {},
        editedQuestions: {},
        error: null,
        selectedItemId: null,
        activeSpans: [],
      };
    }
    case 'RESET':
      clearSavedSession();
      return {
        sourceText: '',
        inputMode: 'text',
        threadMessages: [],
        privacyMode: 'off',
        analysis: null,
        feasibilityResult: null,
        negotiateResult: null,
        riskResult: null,
        lockedBaseline: null,
        scopeResult: null,
        changeOrderDraftItems: [],
        changeOrderResult: null,
        changeOrderFrozen: false,
        editedBrief: {},
        editedQuestions: {},
        isLoading: false,
        error: null,
        selectedItemId: null,
        activeSpans: [],
      };
    default:
      return state;
  }
}

interface AnalysisContextValue {
  state: AnalysisState;
  setSourceText: (text: string) => void;
  setInputMode: (mode: InputSourceMode) => void;
  setThreadMessages: (messages: ThreadMessage[]) => void;
  setPrivacyMode: (mode: PrivacyMode) => void;
  startAnalysis: () => void;
  setAnalysisSuccess: (analysis: AnalyzeResponse) => void;
  setAnalysisError: (error: ApiError) => void;
  setFeasibilityResult: (result: FeasibilityResponse | null) => void;
  setNegotiateResult: (result: NegotiateResponse | null) => void;
  setRiskResult: (result: RiskResponse | null) => void;
  setLockedBaseline: (baseline: LockedBaseline | null) => void;
  setScopeResult: (result: ScopeClassifyResponse | null) => void;
  addChangeOrderDraftItem: (item: ChangeOrderDraftItem) => void;
  updateChangeOrderDraftItem: (id: string, patch: Partial<Omit<ChangeOrderDraftItem, 'id'>>) => void;
  removeChangeOrderDraftItem: (id: string) => void;
  setChangeOrderResult: (result: ChangeOrderResponse | null) => void;
  freezeChangeOrder: () => void;
  updateBriefField: (key: string, value: string) => void;
  resetBriefField: (key: string) => void;
  updateQuestion: (key: string, value: string) => void;
  selectItem: (id: string | null) => void;
  selectSpans: (key: string | null, spans: QuoteSpan[]) => void;
  clearResult: () => void;
  resetAnalysis: () => void;
}

const AnalysisContext = createContext<AnalysisContextValue | null>(null);

export function AnalysisProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(analysisReducer, undefined, createInitialState);

  const value = useMemo<AnalysisContextValue>(
    () => ({
      state,
      setSourceText: (text) => dispatch({ type: 'SET_SOURCE_TEXT', payload: text }),
      setInputMode: (mode) => dispatch({ type: 'SET_INPUT_MODE', payload: mode }),
      setThreadMessages: (messages) =>
        dispatch({ type: 'SET_THREAD_MESSAGES', payload: messages }),
      setPrivacyMode: (mode) => dispatch({ type: 'SET_PRIVACY_MODE', payload: mode }),
      startAnalysis: () => dispatch({ type: 'START_ANALYSIS' }),
      setAnalysisSuccess: (analysis) => dispatch({ type: 'ANALYSIS_SUCCESS', payload: analysis }),
      setAnalysisError: (error) => dispatch({ type: 'ANALYSIS_ERROR', payload: error }),
      setFeasibilityResult: (result) =>
        dispatch({ type: 'SET_FEASIBILITY_RESULT', payload: result }),
      setNegotiateResult: (result) =>
        dispatch({ type: 'SET_NEGOTIATE_RESULT', payload: result }),
      setRiskResult: (result) =>
        dispatch({ type: 'SET_RISK_RESULT', payload: result }),
      setLockedBaseline: (baseline) =>
        dispatch({ type: 'SET_LOCKED_BASELINE', payload: baseline }),
      setScopeResult: (result) =>
        dispatch({ type: 'SET_SCOPE_RESULT', payload: result }),
      addChangeOrderDraftItem: (item) =>
        dispatch({ type: 'ADD_CHANGE_ORDER_DRAFT_ITEM', payload: item }),
      updateChangeOrderDraftItem: (id, patch) =>
        dispatch({ type: 'UPDATE_CHANGE_ORDER_DRAFT_ITEM', payload: { id, patch } }),
      removeChangeOrderDraftItem: (id) =>
        dispatch({ type: 'REMOVE_CHANGE_ORDER_DRAFT_ITEM', payload: id }),
      setChangeOrderResult: (result) =>
        dispatch({ type: 'SET_CHANGE_ORDER_RESULT', payload: result }),
      freezeChangeOrder: () => dispatch({ type: 'FREEZE_CHANGE_ORDER' }),
      updateBriefField: (key, value) =>
        dispatch({ type: 'UPDATE_BRIEF_FIELD', payload: { key, value } }),
      resetBriefField: (key) => dispatch({ type: 'RESET_BRIEF_FIELD', payload: key }),
      updateQuestion: (key, value) =>
        dispatch({ type: 'UPDATE_QUESTION', payload: { key, value } }),
      selectItem: (id) => dispatch({ type: 'SELECT_ITEM', payload: id }),
      selectSpans: (key, spans) =>
        dispatch({ type: 'SELECT_SPANS', payload: { key, spans } }),
      clearResult: () => dispatch({ type: 'CLEAR_RESULT' }),
      resetAnalysis: () => dispatch({ type: 'RESET' }),
    }),
    [state],
  );

  return <AnalysisContext.Provider value={value}>{children}</AnalysisContext.Provider>;
}

export function useAnalysisStore(): AnalysisContextValue {
  const ctx = useContext(AnalysisContext);
  if (!ctx) {
    throw new Error('useAnalysisStore must be used within an AnalysisProvider');
  }
  return ctx;
}
