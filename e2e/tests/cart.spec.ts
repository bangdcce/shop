// =====================================================================================
// SHOP-030: test E2E giỏ hàng + đặt hàng tiền mặt (chạy trình duyệt thật, backend thật, shop_test).
// Dữ liệu mẫu: Blue T-shirt 12.50 kho 10 | Coffee mug 7.00 kho 0 | Notebook 3.25 kho 42
// Lưu ý: workers: 1 và database KHÔNG reset giữa các test trong 1 lần chạy → test nào đặt hàng
//   thì làm kho giảm. Vì vậy test chỉ kiểm những thứ không phụ thuộc kho chính xác.
// =====================================================================================
import { expect, test, type Page } from "@playwright/test";

const API = "http://127.0.0.1:8001";

async function khachMoiDangNhap(
  page: Page,
  request: import("@playwright/test").APIRequestContext,
) {
  // Tạo 1 khách mới qua API (nhanh), rồi đăng nhập qua giao diện (giống người thật).
  const email = `mua${Date.now()}@shopdemo.vn`;
  const r = await request.post(`${API}/auth/register`, {
    data: { email, password: "mua-pass-123" },
  });
  expect(r.ok()).toBeTruthy();
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Mật khẩu").fill("mua-pass-123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByText(`Xin chào ${email}`)).toBeVisible();
}

async function themVaoGio(page: Page, tenMon: string, soLan: number) {
  // Từ trang chủ, mở chi tiết món rồi bấm "Thêm vào giỏ" soLan lần.
  await page.goto("/");
  await page.getByRole("link", { name: tenMon }).first().click();
  for (let i = 0; i < soLan; i++) {
    await page.getByRole("button", { name: "Thêm vào giỏ" }).click();
  }
}

test("hết hàng thì không bấm được Thêm vào giỏ", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Coffee mug" }).first().click();
  await expect(
    page.getByRole("button", { name: "Thêm vào giỏ" }),
  ).toBeDisabled();
});

test("giỏ còn sau khi tải lại trang (localStorage)", async ({ page }) => {
  await themVaoGio(page, "Notebook", 2);
  await expect(page.getByRole("link", { name: "Giỏ hàng (2)" })).toBeVisible();
  await page.reload();
  // F5: React vẽ lại từ đầu, giỏ đọc lại từ localStorage.
  await expect(page.getByRole("link", { name: "Giỏ hàng (2)" })).toBeVisible();
});

test("khách đặt hàng tiền mặt: tổng do server tính, giỏ được xóa", async ({
  page,
  request,
}) => {
  await khachMoiDangNhap(page, request);
  await themVaoGio(page, "Blue T-shirt", 2);
  await themVaoGio(page, "Notebook", 1);

  await page.getByRole("link", { name: "Giỏ hàng (3)" }).click();
  await page.getByRole("button", { name: "Tăng Notebook" }).click();
  await page.getByRole("button", { name: "Tăng Notebook" }).click();
  await page.getByRole("button", { name: "Tăng Notebook" }).click();
  await expect(page.getByTestId("qty-3")).toHaveText("4");
  // Notebook: 1 → 4.
  await expect(page.getByText("Tạm tính: 38.00")).toBeVisible();
  // Toán: 12.50 × 2 + 3.25 × 4 = 25.00 + 13.00 = 38.00

  await page.getByRole("button", { name: "Đặt hàng" }).click();
  await expect(page).toHaveURL(/\/orders\/\d+$/);
  // Chuyển sang trang đơn: /orders/<số>.
  await expect(page.getByTestId("order-status")).toHaveText("Chờ thanh toán");
  await expect(page.getByTestId("order-total")).toHaveText("41.00");
  // QA-practice: 38.00 tạm tính + 3.00 phí ship (dưới 50.00).
  await expect(page.getByRole("link", { name: "Giỏ hàng (0)" })).toBeVisible();
});

test("chọn MoMo khi chưa tích hợp: báo lỗi và giữ nguyên giỏ", async ({
  page,
  request,
}) => {
  await khachMoiDangNhap(page, request);
  await themVaoGio(page, "Notebook", 1);
  await page.getByRole("link", { name: "Giỏ hàng (1)" }).click();
  await page.getByLabel("Ví MoMo").check();
  await page.getByRole("button", { name: "Đặt hàng" }).click();
  await expect(
    page.getByText("MoMo payment is not implemented yet"),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Giỏ hàng (1)" })).toBeVisible();
  // Lỗi thì KHÔNG xóa giỏ, khách chọn lại tiền mặt được ngay.
});

test("chưa đăng nhập bấm đặt hàng thì sang trang đăng nhập", async ({
  page,
}) => {
  await themVaoGio(page, "Notebook", 1);
  await page.getByRole("link", { name: "Giỏ hàng (1)" }).click();
  await page.getByRole("button", { name: "Đăng nhập để đặt hàng" }).click();
  await expect(page).toHaveURL(/\/login$/);
});
