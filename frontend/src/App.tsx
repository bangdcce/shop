// =====================================================================================
// BỐI CẢNH: App là component GỐC. Mọi trang đều nằm bên trong nó (main.tsx vẽ <App />).
// App làm 2 việc:
//   1. Vẽ HEADER (thanh trên cùng): "Đăng nhập" hoặc "Xin chào <email> [Đăng xuất]".
//   2. Chọn TRANG theo URL (router):
//        /               → ProductList   (danh sách + bộ lọc)
//        /products/2     → ProductDetail (trang 1 món)
//        /login          → Login         (form đăng nhập)
//        /admin/products/new → AdminNewProduct (form thêm hàng, chỉ admin; SHOP-015)
//        địa chỉ khác    → "Trang không tồn tại"
//
// Vì sao "người đang đăng nhập" (token, user) đặt Ở ĐÂY, không đặt trong trang Login?
//   Header cần ĐỌC email. Trang Login cần GHI token. Hai component khác nhau cùng cần một dữ liệu
//   → đặt dữ liệu ở CHA CHUNG (App), rồi truyền xuống. React gọi việc này là "lifting state up"
//   (nâng state lên cha). Nếu đặt trong Login, header không thấy được, vì dữ liệu trong React chỉ
//   chảy từ cha xuống con.
//
// Dòng chảy đăng nhập:
//   Login gọi API → nhận token → gọi onLogin(token) (hàm của App)
//   → App cất token (localStorage + state) → useEffect thấy token đổi → gọi GET /auth/me
//   → API trả {"email": ...} → setUser → header vẽ lại "Xin chào ..."
// =====================================================================================

import { useCallback, useEffect, useState } from "react";
// useState: tạo một "ô nhớ" của component. Đổi ô nhớ → React vẽ lại màn hình.
// useEffect: chạy một việc SAU khi vẽ xong (ví dụ gọi API), và chạy lại khi giá trị theo dõi đổi.
// useCallback (SHOP-015): giữ MỘT hàm không đổi giữa các lần vẽ. Giải thích ở chỗ dùng (expireSession).
import { Link, Route, Routes, useNavigate } from "react-router";
// Link: thẻ link đổi URL mà KHÔNG tải lại cả trang (khác thẻ <a> thường).
// Routes + Route: bảng "URL nào → vẽ trang nào".
// useNavigate: chuyển trang bằng code (không cần người bấm link).
import ProductDetail from "./pages/ProductDetail";
// Lấy component mặc định của file pages/ProductDetail.tsx. Đuôi .tsx được Vite tự hiểu, không cần viết.
import ProductList from "./pages/ProductList";
import Login from "./pages/Login";
import AdminNewProduct from "./pages/AdminNewProduct";
// (SHOP-015) Trang form thêm sản phẩm, file pages/AdminNewProduct.tsx.
import { ApiError, getJson } from "./api";
// Lấy 2 món từ api.ts: loại lỗi ApiError (để kiểm 401) và hàm getJson (để gọi /auth/me).
import type { User } from "./types";
// `import type`: chỉ lấy KIỂU (hình dạng {id, email, role}). Khi build, dòng này biến mất hoàn toàn.
import "./App.css";
// Nạp CSS riêng của App.

const TOKEN_KEY = "token";
// Tên "ngăn kéo" trong localStorage để cất token. Để thành hằng số dùng chung, vì viết chuỗi
// "token" ở 3 chỗ thì dễ gõ sai 1 chỗ (ví dụ "tokne") mà TypeScript không bắt được.

export default function App() {
  // `export default`: đây là món mặc định của file. main.tsx viết `import App from "./App.tsx"`.
  // Component React = một hàm trả về giao diện (JSX). React gọi lại hàm này MỖI LẦN cần vẽ lại.
  const navigate = useNavigate();
  // Lấy hàm navigate. Gọi navigate("/login") thì URL đổi sang /login, router vẽ trang Login.
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY)); // (A)
  // CÚ PHÁP `const [a, setA] = ...` gọi là DESTRUCTURING (tách mảng):
  //   useState trả về một MẢNG 2 phần tử: [giá_trị_hiện_tại, hàm_để_đổi_giá_trị].
  //   Viết dài sẽ là:  const pair = useState(...); const token = pair[0]; const setToken = pair[1];
  //   Destructuring chỉ là cách viết gọn của 3 dòng đó. Tên do mình đặt (token / setToken).
  // <string | null>: ô này chứa chữ (token) hoặc null (chưa đăng nhập).
  // `() => localStorage.getItem(TOKEN_KEY)`: giá trị ban đầu.
  //   localStorage = kho nhỏ của trình duyệt, nằm trên ổ đĩa, KHÔNG mất khi nhấn F5 hay tắt tab.
  //     (useState thì mất khi F5, vì F5 chạy lại toàn bộ JavaScript từ đầu.)
  //   getItem("token") → chuỗi token đã cất, hoặc null nếu chưa có.
  //   Viết dạng hàm `() => ...` để React chỉ đọc localStorage MỘT lần lúc mở trang, không đọc lại
  //   mỗi lần vẽ.
  // → Đây là lý do F5 vẫn còn đăng nhập (AC4).
  // KHI NÀO ô useState MẤT giá trị? Chỉ 2 lúc:
  //   1. JavaScript chạy lại từ đầu: F5, đóng tab, mở link trong tab mới, gõ địa chỉ rồi Enter.
  //   2. Component bị GỠ khỏi màn hình. Ví dụ đi từ "/" sang "/products/2": ProductList bị gỡ → các
  //      ô của ProductList mất; quay lại "/" thì nó bắt đầu từ null (nên lại "Đang tải...").
  // App KHÔNG BAO GIỜ bị gỡ (nó là gốc, Routes nằm BÊN TRONG nó). navigate()/Link chỉ đổi URL rồi
  //   vẽ lại, KHÔNG tải lại trang. Vì vậy ô của App sống mãi cho tới khi F5, và mình phải TỰ xóa.
  const [user, setUser] = useState<User | null>(null);
  // Ô nhớ "người dùng là ai": {id, email, role} lấy từ API, hoặc null khi chưa biết.
  // Vì sao không cất email vào localStorage luôn cho nhanh: ai cũng sửa được localStorage bằng F12.
  //   Token thì có CHỮ KÝ của backend, sửa 1 ký tự là backend biết ngay (chạy thật: 401). Vì vậy
  //   chỉ cất token, còn email thì luôn hỏi lại API.
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  // Ô nhớ câu báo cho trang Login, ví dụ "Phiên đăng nhập đã hết hạn...". null = không có gì để báo.

  const expireSession = useCallback(() => {
    // (SHOP-015) "Token hỏng / hết hạn → đá về trang đăng nhập". Gom thành MỘT hàm vì giờ có HAI
    //   chỗ cần làm việc này:
    //   1. useEffect bên dưới, khi GET /auth/me trả 401 (có từ SHOP-014);
    //   2. trang admin, khi POST /products trả 401 (token hết hạn đúng lúc đang điền form, AC6).
    //   Viết 2 lần 5 dòng giống nhau thì sau này sửa 1 chỗ dễ quên chỗ kia.
    // VÌ SAO BỌC useCallback:
    //   Một hàm viết thẳng trong component bị TẠO MỚI mỗi lần App vẽ lại (React gọi lại cả hàm App).
    //   Hàm này nằm trong mảng phụ thuộc của useEffect bên dưới. Nếu nó là hàm MỚI mỗi lần vẽ thì
    //   React tưởng "phụ thuộc đã đổi" → chạy lại effect → gọi /auth/me → setUser → vẽ lại → hàm
    //   mới → lại gọi /auth/me... gọi API mãi không dừng.
    //   useCallback(hàm, [navigate]) = "giữ NGUYÊN hàm cũ, chỉ tạo hàm mới khi navigate đổi".
    //   navigate không bao giờ đổi, nên expireSession cũng không đổi → effect không chạy thừa.
    //   Java không có chuyện này, vì Java không gọi lại cả một hàm để vẽ giao diện.
    localStorage.removeItem(TOKEN_KEY);
    // Xóa token hỏng khỏi ổ đĩa. Không xóa thì F5 lại dùng đúng token hỏng đó, mãi bị 401.
    setToken(null);
    // Xóa khỏi ô nhớ. Vì sao phải tự xóa, không để navigate lo: navigate("/login") KHÔNG tải lại
    //   trang, App không bị gỡ → ô token vẫn giữ "abc" (token hỏng). Token có HAI bản sao:
    //   một trên ổ đĩa (localStorage), một trong RAM (state). Xóa bản nào thì bản đó mới mất.
    setUser(null);
    // Không còn ai đăng nhập → header về "Đăng nhập". (Nếu lúc trước user đã có, không xóa thì
    //   header vẫn "Xin chào ..." dù token đã hỏng.)
    setAuthMessage("Phiên đăng nhập đã hết hạn, hãy đăng nhập lại");
    // Để trang Login hiện câu báo (AC6 của SHOP-014 và SHOP-015).
    navigate("/login");
    // Chuyển sang trang đăng nhập.
  }, [navigate]);
  // Mảng phụ thuộc của useCallback: chỉ tạo hàm mới khi navigate đổi (thực tế không bao giờ).
  // setToken/setUser/setAuthMessage không cần ghi: React hứa các hàm set... không bao giờ đổi.

  useEffect(() => {
    // Việc này chạy SAU khi vẽ, lần đầu mở trang, và mỗi khi token (hoặc expireSession) đổi.
    if (!token) return; // (B) không có token thì thôi
    // Chưa đăng nhập → không có gì để hỏi → dừng.
    getJson<User>("/auth/me", token) // (C) hỏi API "tôi là ai"
      // Gửi GET http://127.0.0.1:8000/auth/me kèm header Authorization: Bearer <token>.
      // Backend giải mã token → biết id người dùng → trả {"id":2,"email":"...","role":"customer"}.
      .then((u) => setUser(u))
      // .then(...): chạy khi API trả thành công. u = object User. setUser(u) → header vẽ lại "Xin chào ...".
      // `(u) => setUser(u)` là arrow function: hàm không tên, nhận u, làm setUser(u).
      .catch((e: Error) => {
        // .catch(...): chạy khi có lỗi (ApiError do getJson ném, hoặc mất mạng).
        if (e instanceof ApiError && e.status === 401) expireSession(); // (D) token hỏng/hết hạn
        // instanceof: "e có phải là ApiError không?". Lỗi mất mạng là TypeError, không phải ApiError.
        // 401 nghĩa là backend KHÔNG nhận token này: hết 60 phút, bị sửa, hoặc người dùng đã bị xóa.
        //   → gọi expireSession ở trên: xóa token cả 2 nơi, báo "hết hạn", về /login.
        // API chết (KHÔNG phải 401) → không làm gì → không đá khách ra (câu Nghĩ trước 3)
        // Vì sao: mất mạng chưa chắc token hỏng. Đá khách ra thì họ phải đăng nhập lại vô lý.
      });
  }, [token, expireSession]);
  // Mảng phụ thuộc: effect chạy lại khi token hoặc expireSession đổi.
  //   token đổi (đăng nhập xong) → gọi lại /auth/me để lấy email mới. Đây là bài học [id] (SHOP-012)
  //   và [query] (SHOP-013), lần thứ ba.
  //   expireSession: React yêu cầu ghi mọi thứ từ bên ngoài mà effect dùng. Nhờ useCallback, nó không
  //   đổi giữa các lần vẽ, nên thực tế không làm effect chạy thêm.

  function onLogin(newToken: string) {
    // Hàm App đưa xuống cho trang Login. Login gọi onLogin(token) khi đăng nhập thành công.
    // Đây là cách CON báo lên CHA trong React: cha đưa hàm xuống, con gọi hàm đó.
    // Vì sao con gọi hàm này lại đổi được state của App? CLOSURE: một hàm NHỚ các biến ở nơi nó được
    //   VIẾT RA (ở đây: bên trong App, nên nó thấy setToken, setAuthMessage). Truyền xuống Login là
    //   truyền THAM CHIẾU tới chính hàm này (cùng một hàm, không phải bản sao). Login vẫn không thấy
    //   setToken; nó chỉ cầm "cái nút", và code chạy khi bấm nút là code của App.
    //   Java: lambda / anonymous class bên trong một object vẫn đọc được field của object đó.
    localStorage.setItem(TOKEN_KEY, newToken); // cất ổ đĩa (sống qua F5)
    // Cất token vào ổ đĩa: localStorage["token"] = "eyJhbGciOiJI...". F12 → Application → Local Storage để xem.
    setAuthMessage(null);
    // Đăng nhập lại rồi thì bỏ câu "hết hạn".
    setToken(newToken); // bấm chuông → effect chạy → gọi /auth/me
    // Đổi ô nhớ token → React vẽ lại → useEffect thấy token đổi → gọi /auth/me → có email.
  }

  function logout() {
    // Chạy khi bấm nút "Đăng xuất".
    localStorage.removeItem(TOKEN_KEY); // xóa CẢ HAI nơi
    // Xóa trên ổ đĩa. Quên dòng này: màn hình báo đã ra, nhưng F5 lại vào (lỗi kinh điển).
    setToken(null);
    // Xóa trong ô nhớ.
    setUser(null);
    // Header vẽ lại thành link "Đăng nhập" (AC5).
  }

  return (
    // Phần giao diện. Cú pháp trông như HTML nằm trong JavaScript gọi là JSX.
    // Vite dịch nó thành lời gọi hàm của React. Trình duyệt không hiểu JSX trực tiếp.
    <>
      {/* <> </> là "Fragment": cái hộp vô hình để gom nhiều thẻ. Một hàm chỉ được trả về MỘT thứ,
          nên phải gom header + Routes vào chung một hộp. Hộp này không tạo thẻ nào trên trang. */}
      <header>
        {/* Thanh trên cùng, có ở MỌI trang vì nó nằm ngoài <Routes>. */}
        {/* `{ }` trong JSX = "chỗ này là JavaScript". `điều_kiện ? A : B` = có user thì vẽ A, không thì B. */}
        {user ? (
          <>
            Xin chào {user.email} <button onClick={logout}>Đăng xuất</button>
          </>
        ) : (
          <Link to="/login">Đăng nhập</Link>
        )}
        {/* Có user: "Xin chào ban@shopdemo.vn [Đăng xuất]". onClick={logout}: bấm thì React gọi
            hàm logout. Chú ý viết logout, KHÔNG viết logout(): có () thì hàm chạy ngay lúc vẽ.
            Không có user: link sang /login. */}
        {user?.role === "admin" && <Link to="/admin/products/new"> Thêm sản phẩm</Link>}
        {/* (SHOP-015, AC1) Chỉ admin thấy link này.
            user?.role: user là null (chưa đăng nhập) thì ra undefined, không sập. Khách: "customer".
            `điều_kiện && <Link>`: đúng thì vẽ link, sai thì không vẽ gì (cổng && từ SHOP-013).
            NHỚ: ẩn link chỉ để giao diện gọn, KHÔNG phải bảo mật. Khách vẫn gõ thẳng được địa chỉ.
            Ổ khóa thật là backend (AdminUser trong security.py) trả 403 "Admins only". */}
      </header>
      <Routes>
        {/* Bảng chọn trang: React Router xem URL hiện tại rồi vẽ ĐÚNG MỘT Route khớp nhất. */}
        <Route path="/" element={<ProductList />} />
        {/* URL "/" (trang chủ, có hoặc không có ?min_price=...) → danh sách. Phần ?... không tính khi so path. */}
        <Route path="/products/:id" element={<ProductDetail />} />
        {/* ":id" = chỗ trống: /products/2 khớp, và id = "2". ProductDetail đọc nó bằng useParams. */}
        <Route path="/login" element={<Login onLogin={onLogin} message={authMessage} />} />
        {/* Trang đăng nhập. Truyền xuống 2 "props" (tham số cho component con):
              onLogin = hàm để Login báo token lên App;
              message = câu báo "hết hạn" (hoặc null).
            PROPS = THAM SỐ của component. <Login onLogin={onLogin} message={authMessage} /> nghĩa là
              React gọi Login({ onLogin: onLogin, message: authMessage }), giống gọi hàm có tham số.
            Vì sao truyền cả HÀM: dữ liệu React chỉ chảy TỪ CHA XUỐNG CON. Login không với tới được
              setToken (nó nằm trong App). Nên App đưa xuống một hàm của chính App; Login gọi
              onLogin("eyJ...") thì code BÊN TRONG App chạy (cất token, setToken). Giống truyền
              listener/callback trong Java: button.addActionListener(e -> ...). */}
        <Route
          path="/admin/products/new"
          element={<AdminNewProduct token={token} user={user} onExpired={expireSession} />}
        />
        {/* (SHOP-015) Trang thêm sản phẩm. Truyền xuống 3 props:
              token     = để gửi header Authorization khi POST /products;
              user      = để trang biết đây là admin, khách, hay CHƯA BIẾT (user null mà có token);
              onExpired = hàm expireSession của App: trang gọi khi API trả 401.
            Vì sao trang không tự đọc localStorage: token "chính thức" do App giữ (lifting state up,
              SHOP-014). Đọc ở 2 nơi thì có lúc 2 nơi lệch nhau (ví dụ vừa đăng xuất). */}
        <Route path="*" element={<p>Trang không tồn tại</p>} />
        {/* "*" = mọi địa chỉ còn lại (ví dụ /abc-xyz). Router chọn route CỤ THỂ nhất trước,
            nên "*" chỉ được dùng khi không route nào khác khớp. */}
      </Routes>
    </>
  );
}
