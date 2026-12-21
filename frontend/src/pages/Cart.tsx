// =====================================================================================
// BỐI CẢNH (SHOP-030): trang /cart. Khách xem giỏ, sửa số lượng, chọn cách trả tiền, đặt hàng.
//
// Dòng chảy khi bấm "Đặt hàng" (đây là chỗ FRONTEND NỐI VỚI BACKEND):
//   1. chưa đăng nhập → chuyển /login (API /orders cần token)
//   2. postJson("/orders", {items, payment_method}, token)   ← fetch POST, header Authorization
//   3. backend trả 201 + đơn (Order) → xóa giỏ → chuyển /orders/{id}
//      backend trả 409 (hết hàng) / 501 (momo chưa làm) → hiện câu lỗi, GIỮ giỏ để khách sửa
//      backend trả 401 (token hết hạn) → onExpired() → về /login
// =====================================================================================
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import Alert from "../components/Alert";
import type { Cart as CartState } from "../hooks/useCart";
import { ApiError, postJson } from "../lib/api";
import type { Order, PaymentMethod, User } from "../lib/types";

type Props = {
  cart: CartState;
  token: string | null;
  user: User | null;
  onExpired: () => void;
};

export default function Cart({ cart, token, user, onExpired }: Props) {
  const navigate = useNavigate();
  const [method, setMethod] = useState<PaymentMethod>("cash");
  // Cách trả tiền đang chọn. Mặc định tiền mặt.
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // true trong lúc chờ server trả lời → khóa nút, tránh bấm 2 lần tạo 2 đơn.

  async function placeOrder() {
    if (!token || !user) {
      navigate("/login");
      return;
    }
    setError(null);
    setSending(true);
    try {
      const order = await postJson<Order>(
        "/orders",
        {
          items: cart.lines.map((l) => ({ product_id: l.productId, quantity: l.quantity })),
          // CHỈ gửi id + số lượng. Không gửi giá (server tự tính).
          // Đổi tên ô: frontend dùng productId (kiểu JS), backend chờ product_id (kiểu Python).
          payment_method: method,
        },
        token,
      );
      cart.clear();
      if (order.pay_url) {
        window.location.href = order.pay_url;
        // MOMO: server trả link thanh toán → đưa khách sang trang MoMo (rời khỏi app của mình).
        //   Dùng window.location chứ không dùng navigate: navigate chỉ đi trong app React.
        return;
      }
      navigate(`/orders/${order.id}`);
      // Tiền mặt: sang trang đơn vừa tạo.
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onExpired();
      else setError(e instanceof Error ? e.message : String(e));
      // 409 → e.message = "Not enough stock for Coffee mug" (detail của backend).
    } finally {
      setSending(false);
      // finally: chạy dù thành công hay lỗi → luôn mở khóa nút.
    }
  }

  if (cart.lines.length === 0)
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Giỏ hàng</h1>
        <p className="text-slate-600">Giỏ hàng trống.</p>
        <Link to="/" className="text-sm font-medium text-indigo-600 hover:underline">
          ← Tiếp tục mua sắm
        </Link>
      </div>
    );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Giỏ hàng</h1>
      <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {/* divide-y: kẻ đường ngang giữa các dòng. */}
        {cart.lines.map((l) => (
          <li key={l.productId} className="flex items-center justify-between gap-4 p-4">
            <div>
              <p className="font-medium">{l.name}</p>
              <p className="text-sm text-slate-500">{l.price} / cái</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                aria-label={`Giảm ${l.name}`}
                onClick={() => cart.setQuantity(l.productId, l.quantity - 1)}
                className="h-8 w-8 rounded-lg border border-slate-300 hover:bg-slate-100"
              >
                −
              </button>
              {/* aria-label: tên cho trình đọc màn hình VÀ cho Playwright (getByRole("button",
                  { name: "Giảm Notebook" })). Chữ "−" một mình không nói nút này của món nào. */}
              <span data-testid={`qty-${l.productId}`} className="w-8 text-center">
                {l.quantity}
              </span>
              <button
                aria-label={`Tăng ${l.name}`}
                onClick={() => cart.setQuantity(l.productId, l.quantity + 1)}
                disabled={l.quantity >= l.stock}
                className="h-8 w-8 rounded-lg border border-slate-300 hover:bg-slate-100 disabled:opacity-40"
              >
                +
              </button>
              {/* disabled khi đã bằng kho: không cho thêm quá số hàng còn. */}
            </div>
          </li>
        ))}
      </ul>

      <fieldset className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
        {/* fieldset + legend: nhóm các ô radio, trình đọc màn hình đọc tên nhóm "Thanh toán". */}
        <legend className="px-1 font-medium">Thanh toán</legend>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="method"
            checked={method === "cash"}
            onChange={() => setMethod("cash")}
          />
          Tiền mặt khi nhận hàng
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="method"
            checked={method === "momo"}
            onChange={() => setMethod("momo")}
          />
          Ví MoMo
        </label>
        {/* Cùng name="method" → chọn ô này thì ô kia tự bỏ chọn.
            MoMo vẫn chọn được: backend đang trả 501, trang sẽ hiện câu lỗi. Khi bạn làm xong
            ticket MoMo, backend trả pay_url và nhánh window.location ở trên tự chạy. */}
      </fieldset>

      <div className="flex items-center justify-between">
        <p className="text-lg">
          Tạm tính: <span className="font-semibold">{cart.total.toFixed(2)}</span>
          {/* toFixed(2): 38 → "38.00", cùng kiểu với giá server trả. */}
        </p>
        <button
          onClick={placeOrder}
          disabled={sending}
          className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {sending ? "Đang đặt..." : user ? "Đặt hàng" : "Đăng nhập để đặt hàng"}
        </button>
      </div>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
