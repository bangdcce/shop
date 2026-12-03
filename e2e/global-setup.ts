// =====================================================================================
// BỐI CẢNH: chạy MỘT lần trước mọi test (playwright.config.ts → globalSetup).
// Việc duy nhất: gọi script Python reset shop_test, để lần chạy nào cũng bắt đầu từ cùng dữ liệu:
//   id 1 Blue T-shirt · id 2 Coffee mug · id 3 Notebook · admin E2E.
// =====================================================================================

import { execSync } from "node:child_process";
// execSync: chạy một lệnh terminal từ trong Node và CHỜ nó xong (giống gõ lệnh trong PowerShell).
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { E2E_ADMIN } from "./playwright.config";
// Lấy email/mật khẩu admin E2E từ file cấu hình, để chỉ khai báo ở MỘT chỗ.

export default function globalSetup() {
  // Playwright gọi hàm export default này trước khi chạy test.
  const { TEST_DATABASE_URL } = parseEnv(readFileSync("../backend/.env", "utf8"));
  // Destructuring object: lấy đúng ô TEST_DATABASE_URL từ .env.
  execSync("uv run python -m scripts.reset_e2e_db", {
    // Chạy backend/scripts/reset_e2e_db.py (xóa sạch shop_test, đổ lại dữ liệu mẫu).
    cwd: "../backend",
    // Chạy trong thư mục backend (để Python thấy app/, alembic.ini).
    env: {
      ...process.env,
      // Chép mọi biến môi trường hiện có (PATH... để tìm thấy lệnh uv).
      TEST_DATABASE_URL,
      ADMIN_EMAIL: E2E_ADMIN.email,
      ADMIN_PASSWORD: E2E_ADMIN.password,
    },
    stdio: "inherit",
    // In output của script ra terminal luôn: thấy dòng "shop_test reset: 3 products + 1 admin".
  });
}
