// =====================================================================================
// BỐI CẢNH (SHOP-030): trang /orders/:id. Xem lại 1 đơn vừa đặt (cần đăng nhập).
//   GET /orders/{id} kèm token → 200 đơn | 404 không có / của người khác | 401 hết hạn
// Sau này MoMo chuyển khách quay về trang này (redirectUrl) để xem đơn đã PAID chưa.
// =====================================================================================
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import Alert from "../components/Alert";
import { ApiError, getJson, sendJson } from "../lib/api";
import { STATUS_TEXT } from "../lib/orderStatus";
import type { Order } from "../lib/types";

// QA-practice: STATUS_TEXT chuyển sang lib/orderStatus.ts để 3 trang dùng chung.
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
  const [cancelError, setCancelError] = useState<string | null>(null);
  // QA-practice: lỗi khi bấm Huỷ (vd 409 đơn đã thanh toán).

  async function cancel() {
    if (!token || !order) return;
    if (!window.confirm(`Huỷ đơn #${order.id}?`)) return;
    // Hỏi lại trước thao tác không quay lại được.
    setCancelError(null);
    try {
      setOrder(await sendJson<Order>("POST", `/orders/${order.id}/cancel`, undefined, token));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onExpired();
      else setCancelError(e instanceof Error ? e.message : String(e));
    }
  }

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
      <div className="space-y-1 text-sm text-slate-600">
        {/* QA-practice: bảng tiền đã lưu trong đơn. */}
        <p>Tạm tính: {order.subtotal}</p>
        <p>
          Giảm giá: -{order.discount}
          {order.coupon_code && ` (mã ${order.coupon_code})`}
        </p>
        <p>Phí ship: {order.shipping_fee}</p>
      </div>
      <p className="text-lg">
        Tổng:{" "}
        <span data-testid="order-total" className="font-semibold">
          {order.total}
        </span>
        {/* Tổng do SERVER tính (không phải số tạm tính ở giỏ). */}
      </p>
      {order.status === "PENDING" && (
        <button
          onClick={cancel}
          className="rounded-lg border border-red-300 px-4 py-2 text-sm text-red-700 hover:bg-red-50"
        >
          Huỷ đơn
        </button>
      )}
      {/* QA-practice: khách chỉ thấy nút Huỷ khi đơn còn PENDING (backend cũng chặn bằng 409). */}
      {cancelError && <Alert>{cancelError}</Alert>}
      <Link to="/orders" className="mr-4 text-sm font-medium text-indigo-600 hover:underline">
        ← Đơn của tôi
      </Link>
      <Link to="/" className="text-sm font-medium text-indigo-600 hover:underline">
        ← Tiếp tục mua sắm
      </Link>
    </div>
  );
}
