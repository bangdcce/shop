// =====================================================================================
// BỐI CẢNH (SHOP-017): đăng nhập (AC5) và token hết hạn (AC6).
// Chỉ dùng admin E2E (E2E_ADMIN), tài khoản này CHỈ có trong shop_test. Không bao giờ ghi mật khẩu
//   admin thật (backend/.env) vào code test: file test được commit lên GitHub, ai cũng đọc được.
// =====================================================================================

import { expect, test, type Page } from "@playwright/test";
// CÚ PHÁP import { a, b } from "gói": lấy ĐÚNG những thứ có tên a, b mà gói "@playwright/test" xuất ra
//   (export). Giống `from fastapi import APIRouter` của Python.
//   - test: hàm khai báo một ca test.
//   - expect: hàm kiểm (giống assert). expect(x).toXxx(...) = "x phải ...".
//   - type Page: chữ `type` = chỉ lấy KIỂU dữ liệu, dùng cho TypeScript kiểm lỗi lúc viết code.
//     Khi chạy, dòng này bị xóa đi (không có code thật). Cần nó để khai báo tham số `page: Page` bên dưới.
import { E2E_ADMIN } from "../playwright.config";
// Lấy biến E2E_ADMIN mà playwright.config.ts `export`. Đường dẫn "../playwright.config":
//   "../" = lùi ra 1 thư mục (từ e2e/tests/ ra e2e/); không cần ghi đuôi .ts.
// Giá trị: { email: "e2e-admin@shopdemo.vn", password: "..." }, admin chỉ có trong shop_test.

async function dangNhap(page: Page, email: string, matKhau: string) {
  // CÚ PHÁP:
  //   async function: hàm bất đồng bộ. Bên trong được dùng `await` (chờ trình duyệt làm xong).
  //     Hàm async luôn trả về một Promise ("lời hứa sẽ xong"), nên NƠI GỌI cũng phải `await dangNhap(...)`.
  //     Quên await ở nơi gọi → test chạy tiếp khi chưa đăng nhập xong → kiểm sai thời điểm.
  //   (page: Page, email: string, matKhau: string): 3 tham số, sau dấu `:` là KIỂU.
  //     TypeScript sẽ báo đỏ trong VS Code nếu bạn lỡ truyền số vào chỗ email.
  // VÌ SAO cần hàm: đăng nhập là 4 bước, test dùng nhiều lần. Gom lại để sửa một chỗ.
  await page.goto("/login");
  // await: chờ trang tải xong mới chạy dòng sau. page.goto(đường dẫn): mở trang.
  //   "/login" được ghép với baseURL trong config → http://localhost:5174/login.
  await page.getByPlaceholder("Email").fill(email);
  // getByPlaceholder("Email"): tìm ô <input> có chữ mờ "Email" (cách người dùng nhìn thấy ô đó).
  // .fill(chữ): xóa chữ cũ trong ô rồi gõ chữ mới. Trước khi gõ, Playwright tự chờ ô hiện ra và gõ được.
  await page.getByPlaceholder("Mật khẩu").fill(matKhau);
  // Ô mật khẩu.
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  // getByRole("button", { name }): tìm phần tử có VAI TRÒ nút, TÊN "Đăng nhập".
  //   { name: "..." } là một object (cặp tên: giá trị), truyền làm tham số thứ 2 = "tùy chọn".
  //   Mặc định name không phân biệt hoa/thường và chỉ cần CHỨA chữ đó.
  // VÌ SAO tìm theo role chứ không getByText("Đăng nhập"): header cũng có LINK "Đăng nhập".
  //   getByText sẽ ra 2 phần tử → Playwright báo lỗi "strict mode violation" (không biết bấm cái nào).
  // .click(): bấm chuột thật. Tự chờ nút hiện, không bị che, không disabled.
}

test("sai mật khẩu báo lỗi, đúng mật khẩu thì chào và F5 vẫn còn đăng nhập", async ({ page }) => {
  // CÚ PHÁP test("tên", hàm):
  //   - "tên": câu mô tả hành vi, in ra terminal khi chạy.
  //   - async ({ page }) => { ... }: hàm mũi tên (arrow function). `=>` thay cho chữ `function`.
  //   - ({ page }): tham số là một OBJECT do Playwright tạo và truyền vào lúc chạy;
  //     { page } = destructuring: lấy riêng ô `page` ra thành biến. page = một tab mới tinh của test này.
  // AC5. Chặn lại lỗi SHOP-014: lỗi đăng nhập hiện "HTTP 401/422" thay vì câu dễ hiểu.
  await dangNhap(page, E2E_ADMIN.email, "mat-khau-sai-123");
  // Gọi hàm ở trên: đúng email admin, SAI mật khẩu. E2E_ADMIN.email: dấu chấm = lấy ô email của object.
  await expect(page.getByRole("alert")).toHaveText("Wrong email or password");
  // CÚ PHÁP await expect(LOCATOR).toHaveText(CHỮ):
  //   - expect(...) bọc thứ cần kiểm; .toHaveText(...) là điều kiện; cả câu phải có await.
  //   - Với locator, expect TỰ CHỜ tới 5 giây: kiểm lại liên tục cho tới khi đúng (không cần sleep).
  //   - toHaveText: chữ phải ĐÚNG Y (khác toContainText: chỉ cần chứa).
  // getByRole("alert"): phần tử có role="alert" (Login.tsx ghi role="alert" cho câu lỗi).
  await expect(page).toHaveURL("/login");
  // expect(page): kiểm cả TRANG (không phải một phần tử). toHaveURL("/login"): URL đúng y trang đăng nhập
  //   → sai mật khẩu thì không bị đưa đi đâu.

  await page.getByPlaceholder("Mật khẩu").fill(E2E_ADMIN.password);
  // Sửa mật khẩu ngay trên form đang mở (ô Email vẫn còn chữ cũ). fill xóa chữ sai rồi gõ chữ đúng.
  // VÌ SAO không gọi lại dangNhap: đỡ một lần tải trang, và giống người thật (sửa rồi bấm lại).
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  // Gửi lần 2.
  const loiChao = page.getByText(`Xin chào ${E2E_ADMIN.email}`);
  // CÚ PHÁP:
  //   - const: biến không gán lại được. Ở đây lưu một LOCATOR ("công thức tìm"), CHƯA tìm gì cả
  //     (không có await). Mỗi lần expect dùng nó, Playwright mới tìm lại trên trang lúc đó.
  //   - `...${...}...`: template string (dấu backtick `). ${E2E_ADMIN.email} được thay bằng giá trị:
  //     "Xin chào e2e-admin@shopdemo.vn".
  // VÌ SAO lưu biến: dùng 2 lần (trước và sau F5).
  await expect(loiChao).toBeVisible();
  // toBeVisible: phải ĐANG HIỆN trên màn hình → đăng nhập thành công.

  await page.reload();
  // reload() = F5: tải lại cả trang. Bộ nhớ React (mọi useState) mất sạch, chỉ localStorage còn.
  await expect(loiChao).toBeVisible();
  // Vẫn chào → App đã đọc lại token từ localStorage và gọi /auth/me thành công.
  //   Đây là điều AC5 muốn chứng minh: đăng nhập "sống sót" qua F5.
});

test("token hỏng thì bị đưa về trang đăng nhập với câu báo hết hạn", async ({ page }) => {
  // AC6. Không phải chờ 60 phút: đặt một token không hợp lệ, backend trả 401 y như token hết hạn.
  await page.addInitScript(() => localStorage.setItem("token", "abc"));
  // CÚ PHÁP page.addInitScript(hàm):
  //   - Hàm truyền vào chạy BÊN TRONG TRÌNH DUYỆT (không phải trong Node như phần còn lại của test),
  //     TRƯỚC mọi code của trang, ở MỌI lần mở trang của test này.
  //   - Vì chạy trong trình duyệt, hàm này KHÔNG đọc được biến của file test. Phải viết thẳng "abc".
  //   - () => localStorage.setItem("token", "abc"): hàm mũi tên không tham số, một lệnh.
  //     localStorage.setItem(key, value): ghi vào bộ nhớ lâu dài của trình duyệt. Key "token" =
  //     TOKEN_KEY trong App.tsx.
  // VÌ SAO phải đặt TRƯỚC goto: App đọc localStorage ngay khi khởi động. Đặt sau goto là App đọc xong rồi.
  await page.goto("/");
  // App thấy token "abc" → gọi /auth/me → backend trả 401 → expireSession() → xóa token, về /login.
  await expect(page).toHaveURL("/login");
  // Đã bị chuyển trang (expect tự chờ chuỗi việc trên làm xong).
  await expect(page.getByRole("alert")).toContainText("Phiên đăng nhập đã hết hạn");
  // toContainText: chỉ cần CHỨA. Câu đầy đủ dài hơn ("..., hãy đăng nhập lại"), kiểm phần chắc chắn.
  await expect(page.getByRole("link", { name: "Đăng nhập" })).toBeVisible();
  // Header về trạng thái chưa đăng nhập: có LINK "Đăng nhập", không còn "Xin chào".
});
