// =====================================================================================
// BỐI CẢNH: "custom hook" useAuth = MỌI THỨ về đăng nhập, gom vào một chỗ.
// Trước đây (SHOP-014, SHOP-015) đoạn này nằm thẳng trong App.tsx. Khi dọn thư mục, nó được tách ra
// đây để App.tsx chỉ còn làm 1 việc: chọn trang theo URL. Code bên trong KHÔNG đổi hành vi.
//
// Custom hook là gì: một hàm bình thường, tên bắt đầu bằng "use", bên trong được gọi các hook của
//   React (useState, useEffect...). Component nào gọi useAuth() thì các ô nhớ này thuộc về component
//   đó. Ở đây chỉ App gọi, nên mọi thứ vẫn sống trong App như trước (lifting state up, SHOP-014).
// Java: giống tách một nhóm field + method liên quan ra một class riêng (AuthService), cho class
//   chính gọn lại.
//
// Vì sao "người đang đăng nhập" (token, user) nằm ở App, không nằm trong trang Login?
//   Header cần ĐỌC email. Trang Login cần GHI token. Hai component khác nhau cùng cần một dữ liệu
//   → đặt dữ liệu ở CHA CHUNG (App), rồi truyền xuống. Dữ liệu trong React chỉ chảy từ cha xuống con.
//
// Dòng chảy đăng nhập:
//   Login gọi API → nhận token → gọi onLogin(token) (hàm trong file này)
//   → cất token (localStorage + state) → useEffect thấy token đổi → gọi GET /auth/me
//   → API trả {"email": ...} → setUser → Header vẽ lại "Xin chào ..."
// =====================================================================================

import { useCallback, useEffect, useState } from "react";
// useState: tạo một "ô nhớ". Đổi ô nhớ → React vẽ lại màn hình.
// useEffect: chạy một việc SAU khi vẽ xong (ví dụ gọi API), và chạy lại khi giá trị theo dõi đổi.
// useCallback: giữ MỘT hàm không đổi giữa các lần vẽ. Giải thích ở chỗ dùng (expireSession).
import { useNavigate } from "react-router";
// useNavigate: chuyển trang bằng code (không cần người bấm link).
import { ApiError, getJson } from "../lib/api";
// "../lib/api" = lùi từ src/hooks ra src, rồi vào src/lib/api.ts.
// ApiError: loại lỗi để kiểm 401. getJson: hàm gọi API GET.
import type { User } from "../lib/types";
// `import type`: chỉ lấy KIỂU (hình dạng {id, email, role}). Khi build, dòng này biến mất hoàn toàn.

const TOKEN_KEY = "token";
// Tên "ngăn kéo" trong localStorage để cất token. Để thành hằng số dùng chung, vì viết chuỗi
// "token" ở 3 chỗ thì dễ gõ sai 1 chỗ (ví dụ "tokne") mà TypeScript không bắt được.

export function useAuth() {
  // `export function` (không có default): file khác lấy bằng `import { useAuth } from "..."`.
  const navigate = useNavigate();
  // Lấy hàm navigate. Gọi navigate("/login") thì URL đổi sang /login, router vẽ trang Login.
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  // DESTRUCTURING mảng: useState trả về [giá_trị_hiện_tại, hàm_để_đổi_giá_trị].
  //   Viết dài: const pair = useState(...); const token = pair[0]; const setToken = pair[1];
  // <string | null>: ô này chứa chữ (token) hoặc null (chưa đăng nhập).
  // `() => localStorage.getItem(TOKEN_KEY)`: giá trị ban đầu.
  //   localStorage = kho nhỏ của trình duyệt, nằm trên ổ đĩa, KHÔNG mất khi nhấn F5 hay tắt tab.
  //   Viết dạng hàm `() => ...` để React chỉ đọc localStorage MỘT lần lúc mở trang.
  // → Đây là lý do F5 vẫn còn đăng nhập.
  // KHI NÀO ô useState MẤT giá trị? Chỉ 2 lúc:
  //   1. JavaScript chạy lại từ đầu: F5, đóng tab, mở link trong tab mới.
  //   2. Component bị GỠ khỏi màn hình. App (nơi gọi useAuth) KHÔNG BAO GIỜ bị gỡ, nên các ô này
  //      sống tới khi F5, và mình phải TỰ xóa khi đăng xuất / hết hạn.
  const [user, setUser] = useState<User | null>(null);
  // Ô nhớ "người dùng là ai": {id, email, role} lấy từ API, hoặc null khi chưa biết.
  // Vì sao không cất email vào localStorage luôn cho nhanh: ai cũng sửa được localStorage bằng F12.
  //   Token thì có CHỮ KÝ của backend, sửa 1 ký tự là backend biết ngay (401). Vì vậy chỉ cất
  //   token, còn email thì luôn hỏi lại API.
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  // Ô nhớ câu báo cho trang Login, ví dụ "Phiên đăng nhập đã hết hạn...". null = không có gì để báo.

  const expireSession = useCallback(() => {
    // "Token hỏng / hết hạn → đá về trang đăng nhập". Có HAI chỗ cần việc này:
    //   1. useEffect bên dưới, khi GET /auth/me trả 401;
    //   2. trang admin, khi POST /products trả 401 (token hết hạn đúng lúc đang điền form).
    // VÌ SAO BỌC useCallback:
    //   Một hàm viết thẳng trong hook bị TẠO MỚI mỗi lần App vẽ lại. Hàm này nằm trong mảng phụ
    //   thuộc của useEffect bên dưới. Nếu nó là hàm MỚI mỗi lần vẽ thì React tưởng "phụ thuộc đã đổi"
    //   → chạy lại effect → gọi /auth/me → setUser → vẽ lại → hàm mới → gọi API mãi không dừng.
    //   useCallback(hàm, [navigate]) = "giữ NGUYÊN hàm cũ, chỉ tạo hàm mới khi navigate đổi".
    localStorage.removeItem(TOKEN_KEY);
    // Xóa token hỏng khỏi ổ đĩa. Không xóa thì F5 lại dùng đúng token hỏng đó, mãi bị 401.
    setToken(null);
    // Xóa khỏi ô nhớ. Token có HAI bản sao: ổ đĩa (localStorage) và RAM (state). Xóa bản nào thì
    //   bản đó mới mất. navigate("/login") KHÔNG tải lại trang, nên không tự xóa bản trong RAM.
    setUser(null);
    // Không còn ai đăng nhập → Header về nút "Đăng nhập".
    setAuthMessage("Phiên đăng nhập đã hết hạn, hãy đăng nhập lại");
    // Để trang Login hiện câu báo.
    navigate("/login");
    // Chuyển sang trang đăng nhập.
  }, [navigate]);
  // Chỉ tạo hàm mới khi navigate đổi (thực tế không bao giờ).
  // setToken/setUser/setAuthMessage không cần ghi: React hứa các hàm set... không bao giờ đổi.

  useEffect(() => {
    // Chạy SAU khi vẽ, lần đầu mở trang, và mỗi khi token (hoặc expireSession) đổi.
    if (!token) return;
    // Chưa đăng nhập → không có gì để hỏi → dừng.
    getJson<User>("/auth/me", token)
      // GET <API>/auth/me kèm header Authorization: Bearer <token>.
      // Backend giải mã token → biết id người dùng → trả {"id":2,"email":"...","role":"customer"}.
      .then((u) => setUser(u))
      // Thành công: u = object User → Header vẽ lại "Xin chào ...".
      .catch((e: Error) => {
        // Có lỗi (ApiError do getJson ném, hoặc mất mạng).
        if (e instanceof ApiError && e.status === 401) expireSession();
        // 401 = backend KHÔNG nhận token này: hết hạn, bị sửa, hoặc người dùng đã bị xóa.
        // Lỗi khác (API chết, mất mạng) → không làm gì → không đá khách ra vô lý.
      });
  }, [token, expireSession]);
  // Mảng phụ thuộc: token đổi (vừa đăng nhập) → gọi lại /auth/me để lấy email mới.

  function onLogin(newToken: string) {
    // Trang Login gọi hàm này khi đăng nhập thành công (App đưa nó xuống qua props).
    // Vì sao con gọi hàm này lại đổi được state ở đây? CLOSURE: một hàm NHỚ các biến ở nơi nó được
    //   VIẾT RA (ở đây thấy setToken, setAuthMessage). Login chỉ cầm "cái nút"; code chạy là code này.
    localStorage.setItem(TOKEN_KEY, newToken);
    // Cất token vào ổ đĩa (sống qua F5). F12 → Application → Local Storage để xem.
    setAuthMessage(null);
    // Đăng nhập lại rồi thì bỏ câu "hết hạn".
    setToken(newToken);
    // Đổi ô nhớ token → React vẽ lại → useEffect thấy token đổi → gọi /auth/me → có email.
  }

  function logout() {
    // Chạy khi bấm nút "Đăng xuất" ở Header.
    localStorage.removeItem(TOKEN_KEY);
    // Xóa trên ổ đĩa. Quên dòng này: màn hình báo đã ra, nhưng F5 lại vào (lỗi kinh điển).
    setToken(null);
    // Xóa trong ô nhớ.
    setUser(null);
    // Header vẽ lại thành nút "Đăng nhập".
  }

  return { token, user, authMessage, expireSession, onLogin, logout };
  // Trả về một object gồm mọi thứ App cần. `{ token, user }` là viết tắt của { token: token, user: user }.
  // App lấy ra bằng destructuring: const { token, user, ... } = useAuth();
}
