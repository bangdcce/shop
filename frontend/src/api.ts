export class ApiError extends Error {
  status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

export async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(`${import.meta.env.VITE_API_URL}${path}`);
  if (!r.ok) throw new ApiError(r.status);
  return r.json();
}
