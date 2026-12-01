// =====================================================================================
// BỐI CẢNH: trang /login. Khách gõ email + mật khẩu, bấm "Đăng nhập".
//   1. Trang gọi login() trong api.ts → POST /auth/login (kiểu FORM, xem lý do trong api.ts).
//   2. Backend (routes/auth.py) tìm user theo email, so mật khẩu với bản đã mã hóa trong database.
//      Đúng → tạo token (security.py, create_token) → trả {"access_token": "eyJ..."}.
//      Sai  → 401 {"detail": "Wrong email or password"}.
//   3. Đúng: trang đưa token lên App (onLogin), rồi chuyển về "/".
//      Sai:  trang hiện câu lỗi, vẫn ở /login.
// Trang này KHÔNG tự cất token. Việc cất là của App (cha), vì header cũng cần biết (xem App.tsx).
// =====================================================================================

import { useState } from "react";
// useState: ô nhớ của component (ở đây: câu lỗi).
import { useNavigate } from "react-router";
// useNavigate: chuyển trang bằng code sau khi đăng nhập xong.
import { ApiError, login } from "../api";
// "../" = lùi ra một thư mục (từ src/pages ra src), rồi vào file api.ts.
// Lấy loại lỗi ApiError và hàm login.

export default function Login({
  onLogin,
  message,
}: {
  onLogin: (token: string) => void; // hàm của CHA, con gọi lên (giống onSave trong demo)
  message: string | null; // câu "hết hạn" cha truyền xuống
}) {
  // CÚ PHÁP Ở ĐÂY: DESTRUCTURING OBJECT (tách object) ngay trong tham số.
  //   App vẽ <Login onLogin={onLogin} message={authMessage} />. React gom các thuộc tính đó thành
  //   MỘT object gọi là props:  { onLogin: <hàm>, message: null }  rồi truyền vào hàm Login.
  //   Viết dài sẽ là:
  //     export default function Login(props) {
  //       const onLogin = props.onLogin;
  //       const message = props.message;
  //   `{ onLogin, message }` ở chỗ tham số = lấy 2 ô đó ra thành 2 biến luôn, gọn hơn.
  //   (Destructuring MẢNG dùng [ ], như useState; destructuring OBJECT dùng { }, lấy theo TÊN ô.)
  // Phần sau dấu `:` là KIỂU của object props:
  //   onLogin: (token: string) => void  = một hàm nhận chữ (token), không trả gì (void).
  //   message: string | null            = chữ hoặc null.
  const navigate = useNavigate();
  // Hàm để chuyển trang.
  const [error, setError] = useState<string | null>(null);
  // Ô nhớ câu lỗi đăng nhập. null = chưa có lỗi → không hiện gì.

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    // Chạy khi form được gửi: bấm nút "Đăng nhập" hoặc nhấn Enter trong ô.
    // e = sự kiện "gửi form" trình duyệt đưa cho mình. Kiểu của nó: FormEvent của thẻ <form>.
    e.preventDefault(); // y hệt SHOP-013
    // Mặc định trình duyệt gửi form bằng cách TẢI LẠI CẢ TRANG (cách web làm từ trước khi có React).
    // Tải lại thì mất hết ô nhớ React. preventDefault = "đừng làm việc mặc định đó", để mình tự xử lý.
    const form = new FormData(e.currentTarget);
    // e.currentTarget = chính thẻ <form>. FormData đọc giá trị của mọi ô có thuộc tính name trong form.
    const email = form.get("email")?.toString() ?? "";
    // form.get("email"): giá trị ô <input name="email">, ví dụ "ban@shopdemo.vn".
    // ?.toString(): đổi thành chữ; nếu không có ô đó (null) thì dừng, ra undefined.
    // ?? "": nếu ra null/undefined thì lấy chuỗi rỗng. Vậy email LUÔN là chữ.
    const password = form.get("password")?.toString() ?? "";
    // Tương tự cho ô mật khẩu.
    login(email, password)
      // Gọi API đăng nhập (api.ts). Nó trả Promise: lát nữa có token, hoặc ném lỗi.
      .then((token) => {
        // Thành công: token = "eyJhbGciOiJI..."
        onLogin(token); // báo lên cha: "đây là token"
        // Gọi hàm của App. App cất token, rồi tự hỏi /auth/me để lấy email.
        navigate("/"); // code tự chuyển trang, không cần người bấm
        // Đưa khách về trang chủ.
        // Vì sao dùng navigate mà không dùng <Link>: Link là thứ NGƯỜI bấm. Ở đây CODE quyết định
        //   chuyển trang, và chỉ chuyển khi đăng nhập thành công.
      })
      .catch((err: Error) => {
        // Thất bại.
        if (err instanceof ApiError)
          setError(err.message); // "Wrong email or password"
        // API có trả lời nhưng báo lỗi (401 sai mật khẩu): err.message là câu API gửi
        //   (ApiError đặt message = detail).
        else setError(`API lỗi: ${err.message}`);
        // Không phải ApiError = không có trả lời (backend tắt / mất mạng) → "API lỗi: Failed to fetch".
      });
  }

  return (
    <>
      {/* Hộp vô hình gom nhiều thẻ (Fragment). */}
      {message && <p role="alert">{message}</p>} {/* cổng && như SHOP-013 */}
      {/* `a && <p>...</p>`: nếu message có chữ thì vẽ <p>, nếu null thì không vẽ gì.
          role="alert": báo cho trình đọc màn hình (người khiếm thị) và cho test tìm được câu lỗi. */}
      {error && <p role="alert">{error}</p>}
      {/* Câu lỗi đăng nhập (nếu có). */}
      <form onSubmit={onSubmit}>
        {/* onSubmit={onSubmit}: khi form được gửi thì React gọi hàm onSubmit ở trên. */}
        <input name="email" type="email" placeholder="Email" required />
        {/* name="email": tên để FormData tìm (form.get("email")).
            type="email": trình duyệt tự kiểm có dấu @ trước khi cho gửi.
            placeholder: chữ mờ gợi ý khi ô còn trống. */}
        <input name="password" type="password" placeholder="Mật khẩu" required />
        {/* type="password": chữ gõ vào hiện thành dấu chấm. */}
        {/* required (Tech Lead thêm ở review): ô trống thì TRÌNH DUYỆT chặn, hiện bong bóng
            "Please fill out this field", KHÔNG gọi API. Trước đó: bấm khi trống → API trả 422
            (detail là danh sách) → trang hiện "HTTP 422", khách không hiểu. */}
        <button type="submit">Đăng nhập</button>
        {/* type="submit": bấm nút này = gửi form → chạy onSubmit. */}
      </form>
    </>
  );
}
