export class ApiError extends Error {
  status: number;
  data?: Record<string, unknown>;

  constructor(message: string, status: number, data?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export class ConnectionError extends Error {
  constructor(message = 'Koneksi ke server atau database gagal. Periksa jaringan Anda lalu coba lagi.') {
    super(message);
    this.name = 'ConnectionError';
  }
}

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  try {
    res = await fetch(url, { ...options, headers });
  } catch {
    throw new ConnectionError();
  }

  let payload: Record<string, unknown> = {};
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = (await res.json()) as Record<string, unknown>;
    } catch {
      payload = {};
    }
  }

  if (!res.ok) {
    if (res.status >= 502) {
      throw new ConnectionError();
    }
    const msg =
      typeof payload.error === 'string'
        ? payload.error
        : 'Terjadi kesalahan saat memproses permintaan.';
    throw new ApiError(msg, res.status, payload);
  }

  return payload as T;
}
