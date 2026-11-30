export class ApiError extends Error {
  status: number;
  detail: string | null; // thêm: câu giải thích API trả về
  constructor(status: number, detail: string | null) {
    super(detail ?? `HTTP ${status}`); // e.message = câu lỗi nếu có, không thì "HTTP 400"
    this.status = status;
    this.detail = detail;
  }
}

export async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(`${import.meta.env.VITE_API_URL}${path}`);
  if (!r.ok) {
    const body = await r.json().catch(() => null); // đọc body lỗi; nếu không phải JSON thì null
    const detail = typeof body?.detail === "string" ? body.detail : null; // (★)
    throw new ApiError(r.status, detail);
  }
  return r.json();
}
