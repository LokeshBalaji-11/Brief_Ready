import { createContext, useContext, useMemo, useReducer, type ReactNode } from 'react';
import type { AnalyzeResponse, ApiError } from '@/lib/api';

export interface AnalysisState {
  sourceText: string;
  analysis: AnalyzeResponse | null;
  isLoading: boolean;
  error: ApiError | null;
  selectedItemId: string | null;
}

type AnalysisAction =
  | { type: 'SET_SOURCE_TEXT'; payload: string }
  | { type: 'START_ANALYSIS' }
  | { type: 'ANALYSIS_SUCCESS'; payload: AnalyzeResponse }
  | { type: 'ANALYSIS_ERROR'; payload: ApiError }
  | { type: 'SELECT_ITEM'; payload: string | null }
  | { type: 'RESET' };

const initialState: AnalysisState = {
  sourceText: '',
  analysis: null,
  isLoading: false,
  error: null,
  selectedItemId: null,
};

function analysisReducer(state: AnalysisState, action: AnalysisAction): AnalysisState {
  switch (action.type) {
    case 'SET_SOURCE_TEXT':
      return { ...state, sourceText: action.payload };
    case 'START_ANALYSIS':
      return { ...state, isLoading: true, error: null };
    case 'ANALYSIS_SUCCESS':
      return { ...state, isLoading: false, error: null, analysis: action.payload };
    case 'ANALYSIS_ERROR':
      return { ...state, isLoading: false, error: action.payload };
    case 'SELECT_ITEM':
      return { ...state, selectedItemId: action.payload };
    case 'RESET':
      return initialState;
    default:
      return state;
  }
}

interface AnalysisContextValue {
  state: AnalysisState;
  setSourceText: (text: string) => void;
  startAnalysis: () => void;
  setAnalysisSuccess: (analysis: AnalyzeResponse) => void;
  setAnalysisError: (error: ApiError) => void;
  selectItem: (id: string | null) => void;
  resetAnalysis: () => void;
}

const AnalysisContext = createContext<AnalysisContextValue | null>(null);

export function AnalysisProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(analysisReducer, initialState);

  const value = useMemo<AnalysisContextValue>(
    () => ({
      state,
      setSourceText: (text) => dispatch({ type: 'SET_SOURCE_TEXT', payload: text }),
      startAnalysis: () => dispatch({ type: 'START_ANALYSIS' }),
      setAnalysisSuccess: (analysis) => dispatch({ type: 'ANALYSIS_SUCCESS', payload: analysis }),
      setAnalysisError: (error) => dispatch({ type: 'ANALYSIS_ERROR', payload: error }),
      selectItem: (id) => dispatch({ type: 'SELECT_ITEM', payload: id }),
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
