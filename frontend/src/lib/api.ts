import type {
  AccessibilityInfo,
  ComparisonResponse,
  FloydWarshallTrace,
  GraphData,
  PathResponse,
  RoutePreferences,
  ScheduleStatus,
  AlgorithmType,
} from '@/types';

/**
 * Backend base URL. Set NEXT_PUBLIC_API_URL in production; in development it
 * falls back to port 8000 on the same hostname as the page, so both
 * localhost and 127.0.0.1 work with the backend's CORS settings.
 */
function getApiBase(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, '');
  }
  if (typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:8000`;
  }
  return 'http://localhost:8000';
}

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${getApiBase()}${endpoint}`, {
    signal: AbortSignal.timeout(20_000), // a hung request counts as a failure so it can be retried
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(error.detail || `API Error: ${response.status}`);
  }
  return response.json();
}

export const api = {
  getGraph: () => request<GraphData>('/api/graph'),

  getAccessibility: () =>
    request<{ buildings: AccessibilityInfo[]; total: number; standards: Record<string, string> }>(
      '/api/accessibility',
    ),

  getScheduleStatus: (time?: string) =>
    request<ScheduleStatus>(`/api/schedules/status${time ? `?time=${encodeURIComponent(time)}` : ''}`),

  findPath: (start: string, end: string, algorithm: AlgorithmType, preferences?: RoutePreferences) =>
    request<PathResponse>('/api/path', {
      method: 'POST',
      body: JSON.stringify({ start, end, algorithm, preferences: preferences ?? null }),
    }),

  getFloydWarshallMatrix: (preferences?: RoutePreferences) =>
    request<FloydWarshallTrace>('/api/floyd-warshall/matrix', {
      method: 'POST',
      body: JSON.stringify({ preferences: preferences ?? null }),
    }),

  compareAlgorithms: (start: string, end: string, preferences?: RoutePreferences) =>
    request<ComparisonResponse>('/api/compare', {
      method: 'POST',
      body: JSON.stringify({ start, end, preferences: preferences ?? null }),
    }),
};
