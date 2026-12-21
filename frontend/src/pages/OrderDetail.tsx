// =====================================================================================
// BỐI CẢNH (SHOP-030): trang /orders/:id. Xem lại 1 đơn vừa đặt (cần đăng nhập).
//   GET /orders/{id} kèm token → 200 đơn | 404 không có / của người khác | 401 hết hạn
// Sau này MoMo chuyển khách quay về trang này (redirectUrl) để xem đơn đã PAID chưa.
// =====================================================================================
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import Alert from "../components/Alert";
import { ApiError, getJson } from "../lib/api";
import type { Order } from "../lib/types";

const STATUS_TEXT: Record<string, string> = {
  PENDING: "Chờ thanh toán",
  PAID: "Đã thanh toán",
  FAILED: "Thanh toán thất bại",
};
// Đổi mã trạng thái của backend sang câu tiếng Việt cho khách đọc.

export default function OrderDetail({
  token,
  onExpired,
}: {
  token: string | null;
  onExpired: () => void;
}) {
  const { id = "" } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    getJson<Order>(`/orders/${id}`, token)
      .then(setOrder)
      .catch((e: Error) => {
        if (e instanceof ApiError && e.status === 401) onExpired();
        else if (e instanceof ApiError && (e.status === 404 || e.status === 422))
          setError("Không tìm thấy đơn hàng");
        else setError(e.message);
      });
  }, [id, token, onExpired]);

  if (!token) return <Alert>Hãy đăng nhập để xem đơn hàng</Alert>;
  if (error) return <Alert>{error}</Alert>;
  if (!order) return <p className="text-slate-500">Đang tải...</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Đơn hàng #{order.id}</h1>
      <p>
        Trạng thái:{" "}
        <span data-testid="order-status" className="font-semibold">
          {STATUS_TEXT[order.status] ?? order.status}
        </span>
        {" · "}
        {order.payment_method === "cash" ? "Tiền mặt khi nhận hàng" : "Ví MoMo"}
      </p>
      <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {order.items.map((i) => (
          <li key={i.product_id} className="flex justify-between p-4">
            <span>
              {i.name} × {i.quantity}
            </span>
            <span>{(Number(i.unit_price) * i.quantity).toFixed(2)}</span>
          </li>
        ))}
      </ul>
      <p className="text-lg">
        Tổng:{" "}
        <span data-testid="order-total" className="font-semibold">
          {order.total}
        </span>
        {/* Tổng do SERVER tính (không phải số tạm tính ở giỏ). */}
      </p>
      <Link to="/" className="text-sm font-medium text-indigo-600 hover:underline">
        ← Tiếp tục mua sắm
      </Link>
    </div>
  );
}
