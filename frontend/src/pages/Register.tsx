// =====================================================================================
// BỐI CẢNH: trang /register. Khách chưa có tài khoản tự tạo tài khoản rồi được đăng nhập luôn.
//   1. Khách gõ email, mật khẩu, nhập lại mật khẩu → bấm "Đăng ký".
//   2. Hai mật khẩu khác nhau → báo lỗi NGAY, không gọi API (đỡ một lần gửi vô ích).
//   3. register() → POST /auth/register (JSON). Backend tạo user role "customer".
//        409 → "Email already registered".  422 → lỗi theo từng ô (email sai dạng, mật khẩu < 8 ký tự).
//   4. Thành công → gọi login() bằng chính email/mật khẩu vừa tạo → có token → onLogin(token) → về "/".
//      Vì sao tự đăng nhập: /auth/register không trả token. Bắt khách gõ lại lần nữa ở /login thì phiền.
// Trang này giống Login.tsx (cùng khung, cùng class ô), chỉ thêm ô nhập lại và lỗi theo ô.
// =====================================================================================

import { useState } from "react";
// useState: ô nhớ câu lỗi chung + lỗi theo từng ô.
import { Link, useNavigate } from "react-router";
// Link: chữ "Đăng nhập" dẫn sang /login. useNavigate: chuyển trang bằng code khi xong.
import Alert from "../components/Alert";
// Hộp báo lỗi màu đỏ (role="alert").
import { ApiError, login, register } from "../lib/api";
// register: POST /auth/register. login: POST /auth/login (lấy token sau khi tạo xong).

const INPUT =
  "w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none";
// Cùng class ô nhập với trang Login, để 2 trang nhìn giống nhau.

export default function Register({ onLogin }: { onLogin: (token: string) => void }) {
  // onLogin: hàm của useAuth (trong App). Đưa token lên đó để cất vào localStorage + hỏi /auth/me.
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  // Câu lỗi chung (409, mật khẩu nhập lại không khớp, mất mạng). null = không có lỗi.
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  // Lỗi theo từng ô từ 422, ví dụ { password: "String should have at least 8 characters" }.

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Chặn trình duyệt tải lại cả trang khi gửi form (sẽ mất hết state React).
    const form = new FormData(e.currentTarget);
    const email = form.get("email")?.toString() ?? "";
    const password = form.get("password")?.toString() ?? "";
    const confirm = form.get("confirm")?.toString() ?? "";
    setError(null);
    setFieldErrors({});
    // Xóa lỗi của lần bấm trước, để không hiện lỗi cũ lẫn với kết quả mới.

    if (password !== confirm) {
      setError("Mật khẩu nhập lại không khớp");
      return;
      // Kiểm ở trình duyệt: backend không biết ô "nhập lại" (chỉ nhận email + password).
    }

    register(email, password)
      .then(() => login(email, password))
      // Tạo xong → đăng nhập luôn. .then trả về Promise của login, nên .then sau nhận token.
      .then((token) => {
        onLogin(token);
        navigate("/");
        // Về trang chủ. Header sẽ hiện "Xin chào <email>" sau khi useAuth hỏi /auth/me.
      })
      .catch((err: Error) => {
        if (err instanceof ApiError) {
          setFieldErrors(err.fieldErrors);
          // 422: lỗi theo ô (rỗng nếu không phải 422).
          if (err.status !== 422) setError(err.message);
          // 409 → "Email already registered". 422 thì không hiện câu chung "HTTP 422" vô nghĩa.
        } else setError(`API lỗi: ${err.message}`);
        // Không có trả lời (backend tắt / Render đang ngủ dậy chậm / mất mạng).
      });
  }

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-bold">Đăng ký</h1>
      {error && <Alert>{error}</Alert>}
      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <input name="email" type="email" placeholder="Email" required className={INPUT} />
          {/* type="email": trình duyệt kiểm có @. required: ô trống thì trình duyệt chặn, không gọi API. */}
          {fieldErrors.email && <p className="mt-1 text-sm text-red-600">{fieldErrors.email}</p>}
          {/* Lỗi 422 của riêng ô email (nếu có), hiện ngay dưới ô. */}
        </div>
        <div>
          <input
            name="password"
            type="password"
            placeholder="Mật khẩu (ít nhất 8 ký tự)"
            required
            minLength={8}
            className={INPUT}
          />
          {/* minLength={8}: trình duyệt chặn mật khẩu ngắn hơn 8, khớp luật backend (UserIn: min 8).
              Backend VẪN kiểm lại: ai gọi API thẳng (Postman) thì không qua được trình duyệt. */}
          <p className="mt-1 text-xs text-slate-500">
            8–64 ký tự, có ít nhất 1 chữ cái và 1 chữ số, không có khoảng trắng.
          </p>
          {/* QA-practice: luật mật khẩu mới. Chỉ trần 64 và luật chữ/số/khoảng trắng do BACKEND kiểm
              (trình duyệt chỉ chặn < 8) → sai luật thì thấy câu lỗi của server ở dòng đỏ bên dưới. */}
          {fieldErrors.password && (
            <p className="mt-1 text-sm text-red-600">{fieldErrors.password}</p>
          )}
        </div>
        <input
          name="confirm"
          type="password"
          placeholder="Nhập lại mật khẩu"
          required
          className={INPUT}
        />
        {/* Ô nhập lại: chống gõ nhầm mật khẩu mà không biết (ô mật khẩu chỉ hiện dấu chấm). */}
        <button
          type="submit"
          className="w-full rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700"
        >
          Đăng ký
        </button>
      </form>
      <p className="text-center text-sm text-slate-600">
        Đã có tài khoản?{" "}
        {/* {" "}: chèn một dấu cách thật. JSX bỏ dấu cách ở cuối dòng, thiếu nó thì 2 chữ dính nhau. */}
        <Link to="/login" className="font-medium text-indigo-600 hover:underline">
          Đăng nhập
        </Link>
      </p>
    </div>
  );
}
