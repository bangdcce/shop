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
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import Alert from "../components/Alert";
import type { Cart as CartState } from "../hooks/useCart";
import { ApiError, postJson, sendJson } from "../lib/api";
import type { Order, PaymentMethod, Quote, User } from "../lib/types";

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

  // ---- QA-practice: mã giảm giá + bảng tiền lấy từ server (POST /orders/quote) ----
  const [couponInput, setCouponInput] = useState("");
  // Chữ đang gõ trong ô mã (chưa áp dụng).
  const [coupon, setCoupon] = useState<string | null>(null);
  // Mã ĐÃ áp dụng thành công; gửi kèm khi đặt hàng.
  const [couponError, setCouponError] = useState<string | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  // Bảng tiền server tính: tạm tính, giảm, ship, tổng. Frontend KHÔNG tự tính giảm giá
  //   (tự tính thì luật ở 2 nơi, sớm muộn lệch nhau).
  const itemsKey = JSON.stringify(cart.lines.map((l) => [l.productId, l.quantity]));
  // Chuỗi đại diện cho giỏ: đổi số lượng → chuỗi đổi → useEffect chạy lại để hỏi giá mới.

  useEffect(() => {
    if (cart.lines.length === 0) return;
    const items = cart.lines.map((l) => ({ product_id: l.productId, quantity: l.quantity }));
    sendJson<Quote>("POST", "/orders/quote", { items, coupon_code: coupon })
      .then((q) => setQuote(q))
      .catch((e) => {
        if (coupon && e instanceof ApiError && e.status === 400) {
          setCouponError(e.message);
          setCoupon(null);
          // Mã không còn hợp lệ (vd giảm số lượng xuống dưới mức tối thiểu) → bỏ mã, báo lý do.
        } else setQuote(null);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey, coupon]);

  function applyCoupon() {
    setCouponError(null);
    setCoupon(couponInput.trim() || null);
    // Ô trống → bỏ mã. Server tự viết hoa và kiểm tra mã.
  }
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
          coupon_code: coupon,
          // QA-practice: mã đã áp dụng (null nếu không có).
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

      <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
        {/* QA-practice: ô nhập mã giảm giá. */}
        <label htmlFor="coupon" className="font-medium">
          Mã giảm giá
        </label>
        <div className="flex gap-2">
          <input
            id="coupon"
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value)}
            maxLength={20}
            placeholder="VD: SAVE10"
            className="w-48 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            onClick={applyCoupon}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-100"
          >
            Áp dụng
          </button>
        </div>
        {coupon && <p className="text-sm text-green-700">Đã áp dụng mã {quote?.coupon_code ?? coupon}</p>}
        {couponError && <p role="alert" className="text-sm text-red-600">{couponError}</p>}
      </div>

      <div className="flex items-end justify-between">
        <div className="space-y-1" data-testid="price-breakdown">
          <p className="text-lg">
            Tạm tính: <span className="font-semibold">{cart.total.toFixed(2)}</span>
          </p>
          {quote && (
            <>
              <p className="text-sm text-slate-600">Giảm giá: -{quote.discount}</p>
              <p className="text-sm text-slate-600">Phí ship: {quote.shipping_fee}</p>
              <p className="text-lg">
                Tổng thanh toán: <span className="font-semibold">{quote.total}</span>
              </p>
            </>
          )}
        </div>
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
