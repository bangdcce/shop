// =====================================================================================
// BỐI CẢNH: cấu hình Playwright. Chạy `npm test` trong thư mục e2e/ thì Playwright TỰ:
//   1. reset database TEST (global-setup.ts → backend/scripts/reset_e2e_db.py);
//   2. bật backend RIÊNG ở cổng 8001, nối vào shop_test (không phải Neon/production);
//   3. bật frontend RIÊNG ở cổng 5174, gọi API ở 8001;
//   4. mở Chromium, chạy các file trong tests/, rồi tắt hết.
//
// Vì sao cổng RIÊNG (8001, 5174) chứ không dùng 8000/5173 như mọi khi:
//   - bạn có thể đang chạy server của mình ở 8000/5173 → trùng cổng → lỗi;
//   - quan trọng hơn: backend 8000 của bạn nối vào database thật. Test thêm hàng "E2E Pen" mà chạy
//     vào đó là rác nằm trong cửa hàng thật.
// =====================================================================================

import { readFileSync, existsSync } from "node:fs";
// Đọc file thành chữ (để đọc backend/.env).
import { parseEnv } from "node:util";
// parseEnv (có sẵn trong Node 21+): đổi chữ dạng "A=1\nB=2" thành object { A: "1", B: "2" }.
//   Chỉ ĐỌC, không nạp vào môi trường → không vô tình mang DATABASE_URL (Neon) sang.
import { defineConfig, devices } from "@playwright/test";
// Giống dòng đầu của playwright.config.ts. KHÔNG import gì từ playwright.config.ts:
//   import file đó là chạy luôn dòng đòi TEST_DATABASE_URL → smoke chết.
const WEB_URL = process.env.WEB_URL;

const fromProcess = process.env.TEST_DATABASE_URL;
// Đọc biến môi trường để lấy database URL
const fromFile = existsSync("../backend/.env")
  ? parseEnv(readFileSync("../backend/.env", "utf8")).TEST_DATABASE_URL
  : undefined;
// Đọc biến database URL từ file nếu có file tồn tại và biến không bị rỗng
export const TEST_DATABASE_URL = fromProcess ?? fromFile;
// Nếu có biến môi trường từ máy thì lấy không có thì lấy trong file
if (!TEST_DATABASE_URL)
  throw new Error(
    "Thiếu TEST_DATABASE_URL (biến môi trường hoặc backend/.env)",
  );
// Không có thì dừng ngay, không chạy nhầm vào database khác.

export const E2E_ADMIN = {
  email: "e2e-admin@shopdemo.vn",
  password: "e2e-admin-pass-123",
};
// Tài khoản admin CHỈ tồn tại trong shop_test, do bước reset tạo ra. Không phải admin thật.
//   Ghi thẳng trong code được, vì nó chỉ mở được database test trên máy bạn (giống "cus-pass-123"
//   trong tests/conftest.py). `export`: file test import để đăng nhập.

const testEnv = {
  // Biến môi trường đưa cho backend E2E và cho bước reset.
  DATABASE_URL: TEST_DATABASE_URL,
  // Ghi đè: backend E2E dùng shop_test. Biến môi trường thắng dòng DATABASE_URL trong .env.
  ADMIN_EMAIL: E2E_ADMIN.email,
  ADMIN_PASSWORD: E2E_ADMIN.password,
  // seed_admin() đọc 2 biến này để tạo admin E2E.
  CORS_ORIGINS: "http://localhost:5174",
  // Cho phép trang ở cổng 5174 gọi API (CORS, SHOP-011). Thiếu dòng này → mọi lời gọi bị chặn.
};

export default defineConfig({
  testDir: "./tests",
  // Thư mục chứa test: mọi file *.spec.ts trong e2e/tests/.
  workers: 1,
  // Chạy từng test MỘT, lần lượt. Các test dùng chung một database: chạy song song thì test A
  //   thêm hàng đúng lúc test B đang đếm danh sách → lúc xanh lúc đỏ.
  globalSetup: "./global-setup.ts",
  // Chạy MỘT lần trước mọi test: reset shop_test.
  reporter: [["list"], ["html", { open: "never" }]],
  // In từng test ra terminal: ✓ tên test (thời gian).
  use: {
    baseURL: "http://localhost:5174",
    // page.goto("/products/2") → tự thành http://localhost:5174/products/2.
    trace: "retain-on-failure",
    // Test đỏ → giữ lại "băng ghi hình" (từng bước, ảnh, request). Mở bằng: npx playwright show-trace <file>.
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Chạy trên Chromium cỡ màn hình máy tính. `...` = chép mọi ô của devices["Desktop Chrome"] vào đây.
  webServer: [
    // Playwright tự bật 2 server này, chờ chúng sẵn sàng, chạy test xong thì tắt.
    {
      command: "uv run --directory ../backend uvicorn app.main:app --port 8001",
      // Bật FastAPI ở cổng 8001. --directory ../backend: chạy trong thư mục backend (để thấy .env, app/).
      url: "http://127.0.0.1:8001/health",
      // Playwright gọi địa chỉ này liên tục, tới khi trả 200 thì coi như backend đã sẵn sàng.
      env: testEnv,
      // Các biến ở trên: shop_test, admin E2E, CORS cho 5174.
      reuseExistingServer: false,
      // Luôn bật server mới. Dùng lại một server lạ ở 8001 thì không chắc nó nối vào shop_test.
      timeout: 120_000,
      // Chờ tối đa 120 giây (120_000 mili giây; dấu _ chỉ để dễ đọc).
    },
    {
      command:
        "npm run dev --prefix ../frontend -- --port 5174 --strictPort --bypass-lock",
      // Bật Vite của frontend ở cổng 5174. `--` = phần sau đưa thẳng cho vite.
      // --bypass-lock: cho phép chạy CÙNG LÚC với `npm run dev` (5173) của bạn. Thiếu nó thì Vite báo
      //   "Found another Vite dev process" (lỗi bạn đã gặp).
      url: "http://localhost:5174",
      env: { VITE_API_URL: "http://127.0.0.1:8001" },
      // Trang E2E gọi API ở 8001 (backend test), không phải 8000. Biến môi trường thắng .env.development.
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
