// =====================================================================================
// BỐI CẢNH: app này gồm 3 phần, chạy ở 3 nơi khác nhau
// =====================================================================================
//
//   [1] TRÌNH DUYỆT (Chrome)          [2] BACKEND (FastAPI, Python)        [3] DATABASE (PostgreSQL)
//   chạy code trong thư mục           chạy code trong thư mục              cất dữ liệu thật
//   frontend/ (file này)              backend/                             (bảng product, user)
//   địa chỉ: localhost:5173           địa chỉ: 127.0.0.1:8000
//
//   Người dùng bấm "Lọc"
//     → [1] gửi một yêu cầu HTTP:  GET http://127.0.0.1:8000/products?min_price=5
//     → [2] Python nhận yêu cầu, hỏi database bằng SQL:  SELECT * FROM product WHERE price >= 5
//     → [3] trả các dòng dữ liệu cho [2]
//     → [2] đổi các dòng đó thành chữ JSON:  [{"id":2,"name":"Coffee mug","price":"7.00","stock":0}, ...]
//     → [1] nhận chữ JSON, đổi thành object JavaScript, vẽ ra danh sách trên màn hình
//
// Câu hỏi: vì sao frontend KHÔNG viết bằng Python cho giống backend?
//   - Trình duyệt chỉ chạy được đúng MỘT ngôn ngữ lập trình: JavaScript. Chrome, Firefox, Safari
//     đều không có sẵn Python bên trong.
//   - TypeScript (đuôi .ts / .tsx) = JavaScript + kiểu dữ liệu (giống Java có kiểu). Trình duyệt
//     KHÔNG đọc được TypeScript. Vite (lệnh `npm run dev`) dịch .tsx → .js trước khi gửi cho Chrome.
//   - Backend chạy trên MÁY CHỦ (máy của mình, sau này là Render), nơi mình được chọn ngôn ngữ,
//     nên chọn Python.
//
// Câu hỏi: vì sao 2 bên nói chuyện bằng JSON?
//   - Python và JavaScript là 2 chương trình khác nhau, chạy ở 2 nơi khác nhau. Chúng không đưa
//     object cho nhau được; giữa hai bên chỉ có một dòng CHỮ chạy qua mạng (HTTP).
//   - Cần một kiểu chữ mà cả 2 bên đều đọc/viết được → JSON. Python có sẵn json, JavaScript có
//     sẵn JSON.parse / r.json(). Java cũng có (Jackson). Vì vậy gần như mọi API web dùng JSON.
//
// File NÀY là điểm bắt đầu của phần [1]: index.html có dòng
//   <script type="module" src="/src/main.tsx"></script>
// nên khi Chrome mở trang, file này chạy ĐẦU TIÊN.
// =====================================================================================

import { StrictMode } from "react";
// Lấy StrictMode từ thư viện React. `{ }` nghĩa là "lấy đúng món tên StrictMode trong thư viện đó"
// (gọi là named import). StrictMode là chế độ kiểm tra khi đang code: nó cố tình chạy useEffect
// 2 LẦN để bạn thấy lỗi sớm. Vì vậy trong log backend bạn thấy mỗi trang gọi API 2 lần. Khi build
// thật (`npm run build`) thì chỉ chạy 1 lần.

import { createRoot } from "react-dom/client";
// createRoot: hàm của React để "gắn" app React vào một thẻ HTML có sẵn trên trang.
// "react-dom" = phần React chuyên làm việc với trang web (DOM = cây các thẻ HTML).

import { BrowserRouter } from "react-router";
// BrowserRouter: theo dõi thanh địa chỉ (URL) của trình duyệt. Thiếu nó thì Routes, Link,
// useParams, useSearchParams, useNavigate đều báo lỗi đỏ, vì chúng cần biết URL hiện tại.

import "./index.css";
// Nạp file CSS (màu, cỡ chữ) cho cả trang. Không lấy món gì ra, chỉ cần "chạy" file đó.

import App from "./App.tsx";
// Không có { } → lấy món "mặc định" (export default) của file App.tsx, đặt tên là App.
// "./" = cùng thư mục với file này (src/).

createRoot(document.getElementById("root")!).render(
  // document.getElementById("root"): tìm trong index.html thẻ <div id="root"></div> (thẻ rỗng).
  // Dấu "!" ở cuối: nói với TypeScript "tôi chắc chắn thẻ này có, đừng lo nó là null".
  //   Không có "!" thì TypeScript báo lỗi, vì getElementById có thể trả null khi không tìm thấy.
  // .render(...): vẽ toàn bộ app React VÀO TRONG thẻ div đó. Cả trang web chỉ là cái div này.
  <StrictMode>
    {/* Bọc ngoài cùng: bật chế độ kiểm tra (đã giải thích ở dòng import). */}
    <BrowserRouter>
      {/* Bọc tiếp: từ đây trở vào, mọi component đều biết URL hiện tại. */}
      <App />
      {/* Component gốc của mình (file App.tsx). Mọi trang khác đều nằm bên trong App. */}
    </BrowserRouter>
  </StrictMode>,
);
