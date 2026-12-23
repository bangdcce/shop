// =====================================================================================
// BỐI CẢNH: trang /login. Khách gõ email + mật khẩu, bấm "Đăng nhập".
//   1. Trang gọi login() trong lib/api.ts → POST /auth/login (kiểu FORM, xem lý do trong api.ts).
//   2. Backend tìm user theo email, so mật khẩu với bản đã mã hóa trong database.
//      Đúng → trả {"access_token": "eyJ..."}. Sai → 401 {"detail": "Wrong email or password"}.
//   3. Đúng: trang đưa token lên App (onLogin), rồi chuyển về "/". Sai: hiện câu lỗi, vẫn ở /login.
// Trang này KHÔNG tự cất token. Việc cất là của useAuth (trong App), vì Header cũng cần biết.
// =====================================================================================

import { useState } from "react";
// useState: ô nhớ câu lỗi.
import { Link, useNavigate } from "react-router";
// useNavigate: chuyển trang bằng code sau khi đăng nhập xong.
import Alert from "../components/Alert";
// Hộp báo: đỏ cho lỗi, vàng cho "hết hạn".
import { ApiError, login } from "../lib/api";
// ApiError: loại lỗi API trả về. login: hàm gọi POST /auth/login.

const INPUT =
  "w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none";
// Class chung cho 2 ô. w-full: rộng hết chiều ngang của thẻ chứa. Còn lại giống ô lọc giá
//   (ProductFilters.tsx): bo góc, viền xám, đang gõ thì viền + vòng sáng màu chàm.

export default function Login({
  onLogin,
  message,
}: {
  onLogin: (token: string) => void;
  message: string | null;
}) {
  // Destructuring object ngay ở tham số: props = { onLogin, message } → 2 biến.
  //   onLogin: hàm của cha (useAuth), con gọi lên khi có token. message: câu "hết hạn" hoặc null.
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  // Câu lỗi đăng nhập. null = chưa có lỗi → không hiện gì.

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    // Chạy khi bấm "Đăng nhập" hoặc nhấn Enter trong ô.
    e.preventDefault();
    // Mặc định trình duyệt gửi form bằng cách TẢI LẠI CẢ TRANG → mất hết ô nhớ React. Chặn lại.
    const form = new FormData(e.currentTarget);
    // Đọc giá trị mọi ô có thuộc tính name.
    const email = form.get("email")?.toString() ?? "";
    // ?.toString(): đổi thành chữ (null thì dừng). ?? "": null/undefined thì lấy "".
    const password = form.get("password")?.toString() ?? "";
    login(email, password)
      .then((token) => {
        onLogin(token);
        // Báo lên cha: "đây là token". useAuth cất token rồi tự hỏi /auth/me.
        navigate("/");
        // CODE quyết định chuyển trang (chỉ khi thành công), nên dùng navigate chứ không dùng <Link>.
      })
      .catch((err: Error) => {
        if (err instanceof ApiError) setError(err.message);
        // API trả lời nhưng báo lỗi (401): câu API gửi, "Wrong email or password".
        else setError(`API lỗi: ${err.message}`);
        // Không có trả lời (backend tắt / mất mạng) → "API lỗi: Failed to fetch".
      });
  }

  return (
    <div className="mx-auto max-w-sm space-y-4">
      {/* max-w-sm: rộng tối đa 24rem (384px), form đăng nhập không nên rộng. mx-auto: căn giữa.
          space-y-4: các con cách nhau 16px theo chiều dọc. */}
      <h1 className="text-2xl font-bold">Đăng nhập</h1>
      {message && <Alert kind="warning">{message}</Alert>}
      {/* Câu "Phiên đăng nhập đã hết hạn..." màu vàng: không phải lỗi của khách, chỉ là thông báo. */}
      {error && <Alert>{error}</Alert>}
      {/* Câu lỗi đăng nhập (màu đỏ). */}
      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {/* Form là một thẻ trắng có bóng nhẹ. p-6: đệm trong 24px. */}
        <input name="email" type="email" placeholder="Email" required className={INPUT} />
        {/* name="email": tên để FormData tìm. type="email": trình duyệt kiểm có dấu @.
            required: ô trống thì TRÌNH DUYỆT chặn và hiện bong bóng, KHÔNG gọi API (review SHOP-014). */}
        <input name="password" type="password" placeholder="Mật khẩu" required className={INPUT} />
        {/* type="password": chữ gõ vào hiện thành dấu chấm. */}
        <button
          type="submit"
          className="w-full rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700"
        >
          {/* w-full: nút rộng hết form. Nút chính: nền chàm, chữ trắng. */}
          Đăng nhập
        </button>
      </form>
      <p className="text-center text-sm text-slate-600">
        Chưa có tài khoản? {/* {" "}: một dấu cách thật, để chữ và link không dính nhau. */}
        <Link to="/register" className="font-medium text-indigo-600 hover:underline">
          Đăng ký
        </Link>
        {/* Dẫn sang trang đăng ký cho khách mới. */}
      </p>
    </div>
  );
}
