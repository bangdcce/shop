// =====================================================================================
// BỐI CẢNH: trang Đăng ký (/register).
//   - Đăng ký email mới → tự đăng nhập → Header chào "Xin chào <email>".
//   - Đăng ký lại email đã có → báo "Email already registered", vẫn ở /register.
//   - Mật khẩu nhập lại không khớp → báo lỗi ngay, không gọi API.
// Database: shop_test (playwright.config.ts), bị làm sạch mỗi lần chạy → không đụng dữ liệu thật.
// =====================================================================================

import { expect, test, type Page } from "@playwright/test";

async function dangKy(
  page: Page,
  email: string,
  matKhau: string,
  nhapLai = matKhau,
) {
  // Mở /register, điền 3 ô, bấm nút. nhapLai mặc định = matKhau (trường hợp gõ đúng).
  await page.goto("/register");
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Mật khẩu (ít nhất 8 ký tự)").fill(matKhau);
  await page.getByPlaceholder("Nhập lại mật khẩu").fill(nhapLai);
  await page.getByRole("button", { name: "Đăng ký" }).click();
  // getByRole("button"): chỉ tìm NÚT. Header cũng có LINK "Đăng ký" nhưng role là link, không lẫn.
}

test("đăng ký email mới thì được đăng nhập luôn", async ({ page }) => {
  const email = `khach-${Date.now()}@test.com`;
  // Date.now(): số mili giây hiện tại → email không trùng giữa các lần chạy.
  await dangKy(page, email, "khach-pass-123");
  await expect(page).toHaveURL("/");
  // Về trang chủ.
  await expect(page.getByText(`Xin chào ${email}`)).toBeVisible();
  // Header chào đúng email vừa tạo → đã có token, /auth/me trả đúng user.
});

test("đăng ký lại email đã có thì báo lỗi", async ({ page }) => {
  const email = `trung-${Date.now()}@test.com`;
  await dangKy(page, email, "khach-pass-123");
  await expect(page.getByText(`Xin chào ${email}`)).toBeVisible();
  // Lần 1: tạo thành công (đã đăng nhập).
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  // Đăng xuất để thử lại như một người khác dùng cùng email.
  await dangKy(page, email, "khach-pass-123");
  await expect(page.getByRole("alert")).toHaveText("Email already registered");
  // Backend trả 409, trang hiện đúng câu của API.
  await expect(page).toHaveURL("/register");
});

test("mật khẩu nhập lại không khớp thì báo lỗi, không gọi API", async ({
  page,
}) => {
  let goiApi = false;
  page.on("request", (req) => {
    if (req.url().includes("/auth/register")) goiApi = true;
  });
  // Nghe mọi request trình duyệt gửi: có request tới /auth/register thì đánh dấu.
  await dangKy(
    page,
    `lech-${Date.now()}@test.com`,
    "khach-pass-123",
    "khach-pass-999",
  );
  await expect(page.getByRole("alert")).toHaveText(
    "Mật khẩu nhập lại không khớp",
  );
  expect(goiApi).toBe(false);
  // Lỗi được bắt ở trình duyệt, không có request nào tới backend.
});
