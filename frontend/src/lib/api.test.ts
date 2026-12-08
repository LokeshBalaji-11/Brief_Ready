import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest, parseRfc7807Error } from './api';

describe('RFC 7807 error mapping', () => {
  it('maps RFC 7807 Problem Details with explicit code', () => {
    const err = parseRfc7807Error(
      {
        type: 'https://briefready.dev/errors/rate-limit',
        title: 'Too Many Requests',
        status: 429,
        detail: 'Rate limit exceeded for analysis endpoint.',
        instance: '/api/analyze',
        code: 'RATE_LIMIT_EXCEEDED',
      },
      429,
    );

    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(err.status).toBe(429);
    expect(err.title).toBe('Too Many Requests');
    expect(err.detail).toBe('Rate limit exceeded for analysis endpoint.');
    expect(err.instance).toBe('/api/analyze');
  });

  it('derives error code from RFC 7807 type URI when code field is absent', () => {
    const err = parseRfc7807Error(
      {
        type: 'https://briefready.dev/errors/invalid-brief-length',
        title: 'Unprocessable Entity',
        status: 422,
        detail: 'Input text is too short.',
      },
      422,
    );

    expect(err.code).toBe('INVALID_BRIEF_LENGTH');
    expect(err.status).toBe(422);
    expect(err.detail).toBe('Input text is too short.');
  });

  it('falls back to HTTP_<status> when type is about:blank and code is absent', () => {
    const err = parseRfc7807Error(
      {
        type: 'about:blank',
        title: 'Internal Server Error',
        status: 500,
      },
      500,
    );

    expect(err.code).toBe('HTTP_500');
    expect(err.status).toBe(500);
    expect(err.title).toBe('Internal Server Error');
  });

  it('handles FastAPI validation error detail arrays', () => {
    const err = parseRfc7807Error(
      {
        detail: [{ loc: ['body', 'text'], msg: 'Field required', type: 'missing' }],
      },
      422,
      'Validation Error',
    );

    expect(err.code).toBe('HTTP_422');
    expect(err.detail).toBe('Field required');
  });

  it('handles plain string error bodies', () => {
    const err = parseRfc7807Error('Bad Gateway', 502, 'Bad Gateway');

    expect(err.code).toBe('HTTP_502');
    expect(err.status).toBe(502);
    expect(err.detail).toBe('Bad Gateway');
  });
});

describe('apiRequest error handling', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('throws ApiError with NETWORK_ERROR when fetch rejects', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error('Connection refused'));

    await expect(apiRequest('/api/health')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'NETWORK_ERROR',
      status: 0,
      detail: 'Connection refused',
    });
  });

  it('throws mapped ApiError when server returns application/problem+json', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          type: 'https://briefready.dev/errors/backend-unavailable',
          title: 'Service Unavailable',
          status: 503,
          detail: 'LLM provider timeout',
          code: 'LLM_TIMEOUT',
        }),
        {
          status: 503,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      ),
    );

    await expect(apiRequest('/api/analyze', { method: 'POST', body: '{}' })).rejects.toMatchObject({
      name: 'ApiError',
      code: 'LLM_TIMEOUT',
      status: 503,
      detail: 'LLM provider timeout',
    });
  });

  it('maps FastAPI 409 PRIVACY_MODE_NO_AI to ApiError with code PRIVACY_MODE_NO_AI', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'PRIVACY_MODE_NO_AI' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await expect(
      apiRequest('/api/feasibility', { method: 'POST', body: '{}' }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'PRIVACY_MODE_NO_AI',
      status: 409,
    });
  });
});
