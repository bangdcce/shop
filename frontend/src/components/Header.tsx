// =====================================================================================
// BỐI CẢNH: thanh trên cùng, có ở MỌI trang (App vẽ nó ở ngoài <Routes>).
// Bên trái: tên shop (bấm về trang chủ). Bên phải: "Đăng nhập", hoặc "Xin chào <email>" + "Đăng xuất".
// Admin thấy thêm link "Thêm sản phẩm" (SHOP-015).
// Header KHÔNG tự giữ dữ liệu: user và hàm logout do App đưa xuống qua props (App lấy từ useAuth).
// =====================================================================================

import { Link } from "react-router";
// Link: link đổi URL mà KHÔNG tải lại cả trang.
import type { User } from "../lib/types";
// Kiểu User {id, email, role}.

export default function Header({
  user,
  onLogout,
  cartCount,
}: {
  user: User | null;
  onLogout: () => void;
  cartCount: number;
}) {
  // Destructuring object ngay ở tham số: props = { user, onLogout } → 2 biến.
  //   user     = người đang đăng nhập, hoặc null.
  //   onLogout = hàm logout của useAuth; `() => void` = không nhận gì, không trả gì.
  return (
    <header className="border-b border-slate-200 bg-white">
      {/* border-b: kẻ một đường ở CẠNH DƯỚI (b = bottom). border-slate-200: màu xám rất nhạt.
          bg-white: nền trắng, nổi lên trên nền xám nhạt của trang (App đặt bg-slate-50). */}
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        {/* Hộp bên trong, căn giữa và xếp hàng ngang:
            max-w-5xl: rộng tối đa 64rem (1024px). Màn to thì không bị kéo dãn hết chiều ngang.
            mx-auto: lề trái/phải tự động → hộp nằm GIỮA màn hình (x = trục ngang).
            flex: xếp các con theo HÀNG NGANG (trái → phải).
            items-center: các con thẳng hàng theo chiều dọc (giữa).
            justify-between: con đầu dạt TRÁI, con cuối dạt PHẢI, khoảng trống ở giữa.
            gap-4: cách nhau 1rem (16px). px-4 py-3: đệm trái/phải 16px, trên/dưới 12px. */}
        <Link to="/" className="text-lg font-bold text-indigo-600">
          {/* Tên shop, bấm về trang chủ. text-lg: chữ to hơn thường một chút.
              font-bold: chữ đậm. text-indigo-600: màu chàm (màu chủ đạo của app). */}
          ShopMini
        </Link>
        <nav className="flex items-center gap-3 text-sm">
          {/* <nav>: thẻ HTML nghĩa là "khu vực điều hướng" (trình đọc màn hình hiểu được).
              text-sm: chữ nhỏ (14px) cho gọn. */}
          <Link
            to="/cart"
            className="rounded-lg px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
          >
            Giỏ hàng ({cartCount})
          </Link>
          {/* (SHOP-030) Ai cũng thấy (chưa đăng nhập vẫn bỏ hàng vào giỏ được). cartCount = tổng số cái. */}
          {user?.role === "admin" && (
            // Chỉ admin thấy link này. user?.role: user null thì ra undefined, không sập.
            // NHỚ: ẩn link chỉ để giao diện gọn, KHÔNG phải bảo mật. Ổ khóa thật là backend (403).
            <Link
              to="/admin/products/new"
              className="rounded-lg px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
            >
              {/* rounded-lg: bo góc. px-3 py-1.5: đệm 12px / 6px. font-medium: hơi đậm.
                  text-slate-700: chữ xám đậm. hover:bg-slate-100: CHỈ KHI rê chuột lên thì
                  nền xám nhạt (tiền tố "hover:" = "khi rê chuột"). */}
              Thêm sản phẩm
            </Link>
          )}
          {user?.role === "admin" && (
            <Link
              to="/admin/orders"
              className="rounded-lg px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
            >
              Quản lý đơn
            </Link>
          )}
          {user && (
            // QA-practice: ai đăng nhập cũng có link xem đơn của mình.
            <Link to="/orders" className="rounded-lg px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100">
              Đơn của tôi
            </Link>
          )}
          {user ? (
            // Có user → lời chào + nút đăng xuất. Không có → nút đăng nhập.
            <>
              <span className="text-slate-600">Xin chào {user.email}</span>
              {/* <span>: thẻ chữ nằm trong hàng (không xuống dòng). Chữ "Xin chào" và email ở
                  CHUNG một thẻ, để test E2E tìm được nguyên câu "Xin chào <email>". */}
              <button
                onClick={onLogout}
                className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
              >
                {/* onClick={onLogout}: bấm thì gọi hàm (KHÔNG viết onLogout(): có () thì chạy
                    ngay lúc vẽ). border border-slate-300: viền xám quanh nút (nút "phụ"). */}
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <Link
                to="/register"
                className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
              >
                {/* Nút "phụ" (viền xám) cho khách mới, đặt cạnh nút chính "Đăng nhập". */}
                Đăng ký
              </Link>
              <Link
                to="/login"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700"
              >
                {/* Nút "chính": nền chàm, chữ trắng. hover:bg-indigo-700: rê chuột thì đậm hơn
                  một bậc (600 → 700), để người dùng biết bấm được. */}
                Đăng nhập
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
