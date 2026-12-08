import { createContext, useContext, useMemo, useReducer, type ReactNode } from 'react';
import type { AnalyzeResponse, ApiError, PrivacyMode } from '@/lib/api';
import type { QuoteSpan } from '@/lib/highlight';

export const PRIVACY_MODE_STORAGE_KEY = 'briefready.privacyMode';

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

export interface AnalysisState {
  sourceText: string;
  privacyMode: PrivacyMode;
  analysis: AnalyzeResponse | null;
  isLoading: boolean;
  error: ApiError | null;
  selectedItemId: string | null;
  activeSpans: QuoteSpan[];
}

type AnalysisAction =
  | { type: 'SET_SOURCE_TEXT'; payload: string }
  | { type: 'SET_PRIVACY_MODE'; payload: PrivacyMode }
  | { type: 'START_ANALYSIS' }
  | { type: 'ANALYSIS_SUCCESS'; payload: AnalyzeResponse }
  | { type: 'ANALYSIS_ERROR'; payload: ApiError }
  | { type: 'SELECT_ITEM'; payload: string | null }
  | { type: 'SELECT_SPANS'; payload: { key: string | null; spans: QuoteSpan[] } }
  | { type: 'CLEAR_RESULT' }
  | { type: 'RESET' };

function createInitialState(): AnalysisState {
  return {
    sourceText: '',
    privacyMode: getSavedPrivacyMode(),
    analysis: null,
    isLoading: false,
    error: null,
    selectedItemId: null,
    activeSpans: [],
  };
}

function analysisReducer(state: AnalysisState, action: AnalysisAction): AnalysisState {
  switch (action.type) {
    case 'SET_SOURCE_TEXT':
      return { ...state, sourceText: action.payload };
    case 'SET_PRIVACY_MODE':
      savePrivacyMode(action.payload);
      return { ...state, privacyMode: action.payload };
    case 'START_ANALYSIS':
      return { ...state, isLoading: true, error: null };
    case 'ANALYSIS_SUCCESS':
      return {
        ...state,
        isLoading: false,
        error: null,
        analysis: action.payload,
        selectedItemId: null,
        activeSpans: [],
      };
    case 'ANALYSIS_ERROR':
      return { ...state, isLoading: false, error: action.payload };
    case 'SELECT_ITEM':
      return { ...state, selectedItemId: action.payload };
    case 'SELECT_SPANS':
      return {
        ...state,
        selectedItemId: action.payload.key,
        activeSpans: action.payload.spans,
      };
    case 'CLEAR_RESULT':
      return {
        ...state,
        analysis: null,
        error: null,
        selectedItemId: null,
        activeSpans: [],
      };
    case 'RESET':
      savePrivacyMode('off');
      return {
        sourceText: '',
        privacyMode: 'off',
        analysis: null,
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
  setPrivacyMode: (mode: PrivacyMode) => void;
  startAnalysis: () => void;
  setAnalysisSuccess: (analysis: AnalyzeResponse) => void;
  setAnalysisError: (error: ApiError) => void;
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
      setPrivacyMode: (mode) => dispatch({ type: 'SET_PRIVACY_MODE', payload: mode }),
      startAnalysis: () => dispatch({ type: 'START_ANALYSIS' }),
      setAnalysisSuccess: (analysis) => dispatch({ type: 'ANALYSIS_SUCCESS', payload: analysis }),
      setAnalysisError: (error) => dispatch({ type: 'ANALYSIS_ERROR', payload: error }),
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
