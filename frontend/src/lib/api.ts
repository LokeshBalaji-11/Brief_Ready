import type { paths } from './api.types';

export interface Rfc7807Problem {
  type?: string;
  title?: string;
  status?: number;
  detail?: string | unknown;
  instance?: string;
  code?: string;
  [key: string]: unknown;
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly title: string;
  readonly detail?: string;
  readonly type?: string;
  readonly instance?: string;
  readonly raw?: unknown;

  constructor(options: {
    code: string;
    status: number;
    title: string;
    detail?: string;
    type?: string;
    instance?: string;
    raw?: unknown;
  }) {
    super(options.detail || options.title || options.code);
    this.name = 'ApiError';
    this.code = options.code;
    this.status = options.status;
    this.title = options.title;
    this.detail = options.detail;
    this.type = options.type;
    this.instance = options.instance;
    this.raw = options.raw;
  }
}

function deriveCodeFromType(typeUri: string | undefined): string | undefined {
  if (!typeUri || typeUri === 'about:blank') return undefined;
  const cleaned = typeUri.replace(/\/+$/, '');
  const lastSegment = cleaned.split('/').pop()?.split(':').pop();
  if (!lastSegment) return undefined;
  return lastSegment.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
}

function formatDetail(detail: unknown): string | undefined {
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0];
    if (first && typeof first === 'object' && 'msg' in first) {
      return String((first as { msg: unknown }).msg);
    }
    return JSON.stringify(detail);
  }
  return undefined;
}

export function parseRfc7807Error(
  payload: unknown,
  fallbackStatus: number,
  fallbackTitle = 'Request failed',
): ApiError {
  if (payload && typeof payload === 'object') {
    const problem = payload as Rfc7807Problem;
    const status = typeof problem.status === 'number' ? problem.status : fallbackStatus;
    const title = typeof problem.title === 'string' && problem.title.trim() ? problem.title : fallbackTitle;
    const detail = formatDetail(problem.detail);
    const type = typeof problem.type === 'string' ? problem.type : undefined;
    const instance = typeof problem.instance === 'string' ? problem.instance : undefined;

    const explicitCode =
      typeof problem.code === 'string' && problem.code.trim() ? problem.code.trim() : undefined;
    const detailCode =
      detail === 'PRIVACY_MODE_NO_AI' ? 'PRIVACY_MODE_NO_AI' : undefined;
    const derivedCode = deriveCodeFromType(type);
    const code = explicitCode ?? detailCode ?? derivedCode ?? `HTTP_${status}`;

    return new ApiError({
      code,
      status,
      title,
      detail,
      type,
      instance,
      raw: payload,
    });
  }

  return new ApiError({
    code: `HTTP_${fallbackStatus}`,
    status: fallbackStatus,
    title: fallbackTitle,
    detail: typeof payload === 'string' && payload.trim() ? payload : undefined,
    raw: payload,
  });
}

function getBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.replace(/\/+$/, '');
  }
  return '';
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getBaseUrl()}${path}`;
  let response: Response;

  try {
    response = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, application/problem+json',
        ...init?.headers,
      },
    });
  } catch (err) {
    throw new ApiError({
      code: 'NETWORK_ERROR',
      status: 0,
      title: 'Network error',
      detail: err instanceof Error ? err.message : 'Failed to reach API server',
      raw: err,
    });
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson =
    contentType.includes('application/json') || contentType.includes('application/problem+json');

  let body: unknown = null;
  if (response.status !== 204) {
    try {
      body = isJson ? await response.json() : await response.text();
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    throw parseRfc7807Error(body, response.status, response.statusText || 'Request failed');
  }

  return body as T;
}

export type PrivacyMode = 'off' | 'redact' | 'no_ai';

export type HealthResponse = paths['/api/health']['get']['responses']['200']['content']['application/json'];
export type TrustReportResponse = paths['/api/trust-report']['get']['responses']['200']['content']['application/json'];
export type AnalyzeRequest = paths['/api/analyze']['post']['requestBody']['content']['application/json'];
export type AnalyzeResponse = paths['/api/analyze']['post']['responses']['200']['content']['application/json'];
export type FeasibilityRequest = paths['/api/feasibility']['post']['requestBody']['content']['application/json'];
export type FeasibilityResponse = paths['/api/feasibility']['post']['responses']['200']['content']['application/json'];
export type RiskRequest = paths['/api/risk']['post']['requestBody']['content']['application/json'];
export type RiskResponse = paths['/api/risk']['post']['responses']['200']['content']['application/json'];
export type NegotiateRequest = paths['/api/negotiate']['post']['requestBody']['content']['application/json'];
export type NegotiateResponse = paths['/api/negotiate']['post']['responses']['200']['content']['application/json'];
export type ScopeClassifyRequest = paths['/api/scope/classify']['post']['requestBody']['content']['application/json'];
export type ScopeClassifyResponse = paths['/api/scope/classify']['post']['responses']['200']['content']['application/json'];
export type ChangeOrderRequest = paths['/api/change-order']['post']['requestBody']['content']['application/json'];
export type ChangeOrderResponse = paths['/api/change-order']['post']['responses']['200']['content']['application/json'];
export type IntakeFormRequest = paths['/api/intake/form']['post']['requestBody']['content']['application/json'];
export type IntakeFormResponse = paths['/api/intake/form']['post']['responses']['200']['content']['application/json'];
export type IntakeMergeRequest = paths['/api/intake/merge']['post']['requestBody']['content']['application/json'];
export type IntakeMergeResponse = paths['/api/intake/merge']['post']['responses']['200']['content']['application/json'];
export type DiffRequest = paths['/api/diff']['post']['requestBody']['content']['application/json'];
export type DiffResponse = paths['/api/diff']['post']['responses']['200']['content']['application/json'];
export type BaselineRequest = paths['/api/baseline/lock']['post']['requestBody']['content']['application/json'];
export type BaselineResponse = paths['/api/baseline/lock']['post']['responses']['200']['content']['application/json'];
export type BaselineVerifyRequest = paths['/api/baseline/verify']['post']['requestBody']['content']['application/json'];
export type BaselineVerifyResponse = paths['/api/baseline/verify']['post']['responses']['200']['content']['application/json'];
export type IngestFileResponse = paths['/api/ingest/file']['post']['responses']['200']['content']['application/json'];
export type ThreadParseRequest = paths['/api/thread/parse']['post']['requestBody']['content']['application/json'];
export type ThreadParseResponse = paths['/api/thread/parse']['post']['responses']['200']['content']['application/json'];
export type ExportRequest = paths['/api/export/markdown']['post']['requestBody']['content']['application/json'];

export interface ThreadMessage {
  id: string;
  speaker: string;
  text: string;
}

async function apiExport(
  path: string,
  payload: ExportRequest,
  accept: string,
  mode: 'text' | 'blob',
): Promise<string | Blob> {
  const url = `${getBaseUrl()}${path}`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: `${accept}, application/problem+json, application/json`,
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    throw new ApiError({
      code: 'NETWORK_ERROR',
      status: 0,
      title: 'Network error',
      detail: err instanceof Error ? err.message : 'Failed to reach API server',
      raw: err,
    });
  }

  if (!response.ok) {
    const contentType = response.headers.get('content-type') ?? '';
    const isJson =
      contentType.includes('application/json') || contentType.includes('application/problem+json');
    let body: unknown = null;
    try {
      body = isJson ? await response.json() : await response.text();
    } catch {
      body = null;
    }
    throw parseRfc7807Error(body, response.status, response.statusText || 'Request failed');
  }

  return mode === 'blob' ? response.blob() : response.text();
}

export const api = {
  health: () => apiRequest<HealthResponse>('/api/health', { method: 'GET' }),
  trustReport: async (): Promise<TrustReportResponse> => {
    const url = `${getBaseUrl()}/api/trust-report`;
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json, text/markdown, text/plain, application/problem+json',
        },
      });
    } catch (err) {
      throw new ApiError({
        code: 'NETWORK_ERROR',
        status: 0,
        title: 'Network error',
        detail: err instanceof Error ? err.message : 'Failed to reach API server',
        raw: err,
      });
    }

    const contentType = response.headers.get('content-type') ?? '';
    const isJson =
      contentType.includes('application/json') || contentType.includes('application/problem+json');
    let body: unknown = null;
    try {
      body = isJson ? await response.json() : await response.text();
    } catch {
      body = null;
    }

    if (
      response.status === 404 &&
      body &&
      typeof body === 'object' &&
      (body as Record<string, unknown>).status === 'no_evaluation_run_yet'
    ) {
      return body as TrustReportResponse;
    }

    if (!response.ok) {
      throw parseRfc7807Error(body, response.status, response.statusText || 'Request failed');
    }

    if (typeof body === 'string') {
      return { status: 'ok', markdown: body } as TrustReportResponse;
    }
    return body as TrustReportResponse;
  },
  analyze: (payload: AnalyzeRequest) =>
    apiRequest<AnalyzeResponse>('/api/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  feasibility: (payload: FeasibilityRequest) =>
    apiRequest<FeasibilityResponse>('/api/feasibility', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  risk: (payload: RiskRequest) =>
    apiRequest<RiskResponse>('/api/risk', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  negotiate: (payload: NegotiateRequest) =>
    apiRequest<NegotiateResponse>('/api/negotiate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  scopeClassify: (payload: ScopeClassifyRequest) =>
    apiRequest<ScopeClassifyResponse>('/api/scope/classify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  changeOrder: (payload: ChangeOrderRequest) =>
    apiRequest<ChangeOrderResponse>('/api/change-order', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  intakeForm: (payload: IntakeFormRequest) =>
    apiRequest<IntakeFormResponse>('/api/intake/form', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  intakeMerge: (payload: IntakeMergeRequest) =>
    apiRequest<IntakeMergeResponse>('/api/intake/merge', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  diff: (payload: DiffRequest) =>
    apiRequest<DiffResponse>('/api/diff', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  lockBaseline: (payload: BaselineRequest) =>
    apiRequest<BaselineResponse>('/api/baseline/lock', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyBaseline: (payload: BaselineVerifyRequest) =>
    apiRequest<BaselineVerifyResponse>('/api/baseline/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  ingestFile: async (file: File): Promise<IngestFileResponse> => {
    const url = `${getBaseUrl()}/api/ingest/file`;
    const formData = new FormData();
    formData.append('file', file);
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        body: formData,
      });
    } catch (err) {
      throw new ApiError({
        code: 'NETWORK_ERROR',
        status: 0,
        title: 'Network Error',
        detail: err instanceof Error ? err.message : 'Unable to reach the server.',
      });
    }

    const contentType = response.headers.get('content-type') ?? '';
    const isJson =
      contentType.includes('application/json') ||
      contentType.includes('application/problem+json');
    let body: unknown = null;
    try {
      body = isJson ? await response.json() : await response.text();
    } catch {
      body = null;
    }

    if (!response.ok) {
      throw parseRfc7807Error(body, response.status, response.statusText || 'Request failed');
    }

    return body as IngestFileResponse;
  },
  threadParse: (payload: ThreadParseRequest) =>
    apiRequest<ThreadParseResponse>('/api/thread/parse', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  exportMarkdown: (payload: ExportRequest) =>
    apiExport('/api/export/markdown', payload, 'text/markdown', 'text') as Promise<string>,
  exportPdf: (payload: ExportRequest) =>
    apiExport('/api/export/pdf', payload, 'application/pdf', 'blob') as Promise<Blob>,
};
