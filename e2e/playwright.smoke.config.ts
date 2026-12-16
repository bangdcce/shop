import { defineConfig, devices } from "@playwright/test";
// Giống dòng đầu của playwright.config.ts. KHÔNG import gì từ playwright.config.ts:
//   import file đó là chạy luôn dòng đòi TEST_DATABASE_URL → smoke chết.
const WEB_URL = process.env.WEB_URL;
// Địa chỉ web cần kiểm, lấy từ biến môi trường của tiến trình (như os.environ của Python).

if (!WEB_URL) throw new Error("Thiếu WEB_URL");
// Quên đặt biến thì dừng ngay, với câu dễ hiểu.

export default defineConfig({
  testDir: "./smoke",
  // Chỉ chạy test trong e2e/smoke/. 13 test cũ ở e2e/tests/ không bị lẫn vào.
  reporter: [["list"], ["html", { open: "never" }]],
  expect: { timeout: 60_000 },
  // Mỗi expect chờ tối đa 60 giây (mặc định chỉ 5 giây): Render free đang ngủ thì mất 30–45 giây mới thức.
  use: { baseURL: WEB_URL, trace: "retain-on-failure" },
  // page.goto("/") → WEB_URL + "/". Test đỏ thì giữ lại trace để xem.
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Chép tay từ config E2E (không import).
  // KHÔNG có globalSetup (xóa database) và KHÔNG có webServer (bật server): production đã chạy sẵn.
});
