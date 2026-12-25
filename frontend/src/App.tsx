// =====================================================================================
// BỐI CẢNH: App là component GỐC. Mọi trang đều nằm bên trong nó (main.tsx vẽ <App />).
// Sau khi dọn thư mục, App chỉ còn 2 việc:
//   1. Dựng KHUNG trang: Header ở trên + vùng nội dung ở giữa.
//   2. Chọn TRANG theo URL (router):
//        /                   → ProductList     (danh sách + bộ lọc)
//        /products/2         → ProductDetail   (trang 1 món)
//        /login              → Login           (form đăng nhập)
//        /register           → Register        (form đăng ký tài khoản khách)
//        /admin/products/new → AdminNewProduct (form thêm hàng, chỉ admin)
//        địa chỉ khác        → NotFound        ("Trang không tồn tại")
// Phần đăng nhập (token, user, đăng xuất, hết hạn) nằm trong hooks/useAuth.ts.
//
// Bản đồ thư mục src/ (đọc từ trên xuống: chung → riêng):
//   main.tsx        điểm bắt đầu, gắn React vào trang
//   App.tsx         khung + bảng URL → trang (file này)
//   index.css       nạp Tailwind
//   pages/          mỗi file = MỘT trang, ứng với một URL
//   components/     mảnh giao diện dùng lại ở nhiều trang (Header, Alert, ProductCard...)
//   hooks/          logic có state dùng lại được (useAuth)
//   lib/            code không vẽ gì: gọi API (api.ts), kiểu dữ liệu (types.ts)
// =====================================================================================

import { Route, Routes } from "react-router";
// Routes + Route: bảng "URL nào → vẽ trang nào".
import Header from "./components/Header";
// Thanh trên cùng (file components/Header.tsx).
import { useAuth } from "./hooks/useAuth";
import { useCart } from "./hooks/useCart";
// Hook đăng nhập. Có { } vì file đó export theo TÊN (export function useAuth), không phải default.
import AdminNewProduct from "./pages/AdminNewProduct";
import AdminOrders from "./pages/AdminOrders";
import Cart from "./pages/Cart";
import Login from "./pages/Login";
import MyOrders from "./pages/MyOrders";
import NotFound from "./pages/NotFound";
import OrderDetail from "./pages/OrderDetail";
import ProductDetail from "./pages/ProductDetail";
import ProductList from "./pages/ProductList";
import Register from "./pages/Register";
// Mỗi trang một file trong pages/. Đuôi .tsx Vite tự hiểu, không cần viết.

export default function App() {
  const { token, user, authMessage, expireSession, onLogin, logout } = useAuth();
  const cart = useCart();
  // (SHOP-030) Giỏ hàng: tạo MỘT lần ở đây rồi truyền xuống, để Header và trang giỏ cùng một dữ liệu.
  // Gọi hook → nhận object { token, user, ... } → destructuring object tách thành 6 biến.
  // Các ô nhớ bên trong useAuth thuộc về App, nên sống suốt (App không bao giờ bị gỡ).

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Khung ngoài cùng của cả app.
          min-h-screen: cao ÍT NHẤT bằng màn hình, để nền xám phủ kín cả khi trang ít nội dung.
          bg-slate-50: nền xám-xanh rất nhạt (thẻ trắng đặt lên sẽ nổi bật).
          text-slate-900: màu chữ mặc định gần đen (dễ đọc hơn đen tuyền). */}
      <Header user={user} onLogout={logout} cartCount={cart.count} />
      {/* Header có ở mọi trang vì nằm NGOÀI <Routes>. Truyền xuống user (để chào) và logout. */}
      <main className="mx-auto max-w-5xl px-4 py-8">
        {/* <main>: thẻ HTML nghĩa là "nội dung chính". max-w-5xl + mx-auto: cùng bề rộng và căn
            giữa giống Header, nên lề trái của logo thẳng hàng với lề trái nội dung.
            py-8: đệm trên/dưới 2rem (32px) cho thoáng. */}
        <Routes>
          {/* React Router xem URL hiện tại rồi vẽ ĐÚNG MỘT Route khớp nhất. */}
          <Route path="/" element={<ProductList />} />
          {/* "/" (có hoặc không có ?min_price=...) → danh sách. Phần ?... không tính khi so path. */}
          <Route path="/products/:id" element={<ProductDetail onAdd={cart.add} />} />
          {/* ":id" = chỗ trống: /products/2 khớp, và id = "2". ProductDetail đọc bằng useParams. */}
          <Route path="/login" element={<Login onLogin={onLogin} message={authMessage} />} />
          <Route path="/register" element={<Register onLogin={onLogin} />} />
          {/* Trang đăng ký. Dùng chung onLogin với Login: đăng ký xong là đăng nhập luôn. */}
          {/* Props cho Login: onLogin = hàm báo token lên; message = câu "hết hạn" (hoặc null). */}
          <Route
            path="/admin/products/new"
            element={<AdminNewProduct token={token} user={user} onExpired={expireSession} />}
          />
          {/* token để gửi Authorization, user để biết có phải admin, onExpired khi API trả 401. */}
          <Route
            path="/cart"
            element={<Cart cart={cart} token={token} user={user} onExpired={expireSession} />}
          />
          {/* (SHOP-030) Trang giỏ hàng + đặt hàng. */}
          <Route path="/orders" element={<MyOrders token={token} onExpired={expireSession} />} />
          {/* QA-practice: Đơn của tôi + trang quản lý đơn của admin. */}
          <Route
            path="/admin/orders"
            element={<AdminOrders token={token} user={user} onExpired={expireSession} />}
          />
          <Route
            path="/orders/:id"
            element={<OrderDetail token={token} onExpired={expireSession} />}
          />
          {/* (SHOP-030) Xem 1 đơn. MoMo sau này cũng đưa khách quay về đây. */}
          <Route path="*" element={<NotFound />} />
          {/* "*" = mọi địa chỉ còn lại (ví dụ /abc-xyz). Chỉ dùng khi không route nào khác khớp. */}
        </Routes>
      </main>
    </div>
  );
}
