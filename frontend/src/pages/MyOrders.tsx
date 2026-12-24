// QA-practice (24/12): trang /orders = "Đơn của tôi". Gọi GET /orders/mine (cần đăng nhập),
//   hiện mỗi đơn 1 dòng: số đơn, ngày, trạng thái, tổng tiền; bấm vào để xem chi tiết.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import Alert from "../components/Alert";
import { ApiError, getJson } from "../lib/api";
import { STATUS_TEXT } from "../lib/orderStatus";
import type { Order } from "../lib/types";

export default function MyOrders({ token, onExpired }: { token: string | null; onExpired: () => void }) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    getJson<Order[]>("/orders/mine", token)
      .then(setOrders)
      .catch((e: Error) => {
        if (e instanceof ApiError && e.status === 401) onExpired();
        // Token hết hạn → App đưa về trang đăng nhập.
        else setError(e.message);
      });
  }, [token, onExpired]);

  if (!token) return <Alert>Hãy đăng nhập để xem đơn hàng</Alert>;
  if (error) return <Alert>{error}</Alert>;
  if (!orders) return <p className="text-slate-500">Đang tải...</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Đơn của tôi</h1>
      {orders.length === 0 ? (
        <p className="text-slate-600">Bạn chưa có đơn nào.</p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {orders.map((o) => (
            <li key={o.id}>
              <Link to={`/orders/${o.id}`} className="flex justify-between gap-4 p-4 hover:bg-slate-50">
                <span className="font-medium">Đơn #{o.id}</span>
                <span className="text-sm text-slate-500">
                  {new Date(o.created_at).toLocaleString("vi-VN")}
                </span>
                {/* toLocaleString("vi-VN"): giờ theo máy người xem, kiểu 24/12/2026 17:05:00. */}
                <span data-testid={`status-${o.id}`}>{STATUS_TEXT[o.status] ?? o.status}</span>
                <span className="font-semibold">{o.total}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
