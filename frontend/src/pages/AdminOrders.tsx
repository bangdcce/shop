// QA-practice (24/12): trang /admin/orders = admin xem MỌI đơn và đổi trạng thái.
//   GET /orders?status=...  → danh sách (lọc theo trạng thái)
//   PATCH /orders/{id}/status {status} → đổi trạng thái; sai luật → 409, hiện câu lỗi của server.
// Nút nào hiện ra lấy từ NEXT_STATUSES (lib/orderStatus.ts). Luật thật nằm ở backend.
import { useCallback, useEffect, useState } from "react";
import Alert from "../components/Alert";
import { ApiError, getJson, sendJson } from "../lib/api";
import { NEXT_STATUSES, STATUS_TEXT } from "../lib/orderStatus";
import type { Order, User } from "../lib/types";

type Props = { token: string | null; user: User | null; onExpired: () => void };

export default function AdminOrders({ token, user, onExpired }: Props) {
  const [filter, setFilter] = useState("");
  // "" = mọi trạng thái; khác "" thì gửi ?status=... lên API.
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handle = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) onExpired();
      else if (e instanceof ApiError && e.status === 403) setError("Chỉ admin được xem trang này");
      else setError(e instanceof Error ? e.message : String(e));
    },
    [onExpired],
  );

  const load = useCallback(() => {
    if (!token) return;
    getJson<Order[]>(`/orders${filter ? `?status=${filter}` : ""}`, token)
      .then((list) => {
        setOrders(list);
      })
      .catch(handle);
  }, [token, filter, handle]);

  useEffect(load, [load]);

  async function move(order: Order, status: string) {
    setError(null);
    try {
      await sendJson<Order>("PATCH", `/orders/${order.id}/status`, { status }, token);
      load();
      // Tải lại danh sách để thấy trạng thái mới (và đơn biến mất nếu đang lọc).
    } catch (e) {
      handle(e);
    }
  }

  if (!token) return <Alert>Hãy đăng nhập bằng tài khoản admin</Alert>;
  if (user && user.role !== "admin") return <Alert>Chỉ admin được xem trang này</Alert>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Quản lý đơn hàng</h1>
      <select
        aria-label="Lọc trạng thái"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        <option value="">Tất cả trạng thái</option>
        {Object.entries(STATUS_TEXT).map(([code, text]) => (
          <option key={code} value={code}>
            {text}
          </option>
        ))}
      </select>
      {error && <Alert>{error}</Alert>}
      {!orders ? (
        <p className="text-slate-500">Đang tải...</p>
      ) : orders.length === 0 ? (
        <p className="text-slate-600">Không có đơn nào.</p>
      ) : (
        <table className="w-full rounded-xl border border-slate-200 bg-white text-sm">
          <thead className="bg-slate-100 text-left">
            <tr>
              <th className="p-3">Đơn</th>
              <th className="p-3">Khách</th>
              <th className="p-3">Tổng</th>
              <th className="p-3">Trạng thái</th>
              <th className="p-3">Chuyển sang</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-t border-slate-200">
                <td className="p-3">#{o.id}</td>
                <td className="p-3">{o.user_email}</td>
                <td className="p-3">{o.total}</td>
                <td className="p-3" data-testid={`admin-status-${o.id}`}>
                  {STATUS_TEXT[o.status] ?? o.status}
                </td>
                <td className="space-x-2 p-3">
                  {(NEXT_STATUSES[o.status] ?? []).map((s) => (
                    <button
                      key={s}
                      onClick={() => move(o, s)}
                      className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-100"
                    >
                      {STATUS_TEXT[s]}
                    </button>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
