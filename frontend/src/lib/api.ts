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
    const derivedCode = deriveCodeFromType(type);
    const code = explicitCode ?? derivedCode ?? `HTTP_${status}`;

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

export type HealthResponse = paths['/api/health']['get']['responses']['200']['content']['application/json'];
export type TrustReportResponse = paths['/api/trust-report']['get']['responses']['200']['content']['application/json'];
export type AnalyzeRequest = paths['/api/analyze']['post']['requestBody']['content']['application/json'];
export type AnalyzeResponse = paths['/api/analyze']['post']['responses']['200']['content']['application/json'];

export const api = {
  health: () => apiRequest<HealthResponse>('/api/health', { method: 'GET' }),
  trustReport: () => apiRequest<TrustReportResponse>('/api/trust-report', { method: 'GET' }),
  analyze: (payload: AnalyzeRequest) =>
    apiRequest<AnalyzeResponse>('/api/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
