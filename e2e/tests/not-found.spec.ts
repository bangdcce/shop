// =====================================================================================
// DEMO của Tech Lead (SHOP-017): các trang "không có gì để xem". Đọc file này trước, rồi viết
// các file test của bạn theo đúng khuôn này.
//
// Một test E2E = làm như người dùng thật, rồi kiểm cái người dùng THẤY:
//   1. mở trang (page.goto)          2. tìm phần tử như mắt người tìm (getByRole, getByText)
//   3. bấm / gõ (click, fill)         4. kiểm (expect ...)
// Playwright không đọc được useState hay biến trong React: nó chỉ thấy DOM, như khách.
// =====================================================================================

import { expect, test } from "@playwright/test";
// test: khai báo một ca test. expect: kiểm kết quả (giống assert của pytest).

test("địa chỉ lạ hiện 'Trang không tồn tại'", async ({ page }) => {
  // test("tên ca test", hàm). Tên viết như câu mô tả hành vi, đọc lên là biết test kiểm gì.
  // async: trong hàm có `await` (chờ trình duyệt). { page }: destructuring, Playwright đưa vào
  //   một TAB trình duyệt mới tinh cho riêng test này (không dính cookie/localStorage của test khác).
  await page.goto("/abc-xyz");
  // Mở http://localhost:5174/abc-xyz (baseURL trong config + đường dẫn). await = chờ trang tải xong.
  await expect(page.getByText("Trang KHÔNG CÓ (DEMO đỏ)")).toBeVisible();
  // getByText: tìm phần tử có đúng chữ này. toBeVisible: phải HIỆN trên màn hình.
  // expect của Playwright TỰ CHỜ (mặc định tới 5 giây) cho tới khi đúng. Vì vậy không cần sleep:
  //   React vẽ chậm một chút cũng không làm test đỏ.
});

test("sản phẩm không có hiện 'Không tìm thấy sản phẩm' và link về danh sách", async ({ page }) => {
  await page.goto("/products/999");
  // Database test chỉ có id 1, 2, 3 (đã reset) → 999 chắc chắn không có → API trả 404.
  await expect(page.getByRole("alert")).toHaveText("Không tìm thấy sản phẩm");
  // getByRole("alert"): tìm phần tử có role="alert" (lý do các ticket bắt bạn ghi role="alert").
  // toHaveText: chữ phải ĐÚNG Y như vậy (khác toContainText: chỉ cần chứa).
  await page.getByRole("link", { name: "← Về danh sách" }).click();
  // Tìm LINK có chữ "← Về danh sách" rồi bấm. Tìm theo vai trò + chữ, giống cách khách nhìn trang.
  await expect(page).toHaveURL("/");
  // URL phải về trang chủ.
  await expect(page.getByRole("link", { name: "Notebook" })).toBeVisible();
  // Kiểm danh sách đã hiện bằng một món CHẮC CHẮN có (Notebook, từ dữ liệu reset).
  // KHÔNG đếm toHaveCount(3): database chỉ reset MỘT lần mỗi lượt chạy. Nếu file admin.spec.ts của bạn
  //   (chữ "a" đứng trước "n" → chạy trước) đã thêm hàng, danh sách có 4 món → test này đỏ oan.
  //   Đó là test PHỤ THUỘC THỨ TỰ, xem mục "test độc lập" trong ticket.
});

test("API chết thì trang chi tiết báo lỗi, không trắng trang", async ({ page }) => {
  await page.route("**/products/2", (route) => route.abort());
  // page.route: CHẶN mọi request có địa chỉ khớp mẫu "**/products/2" (** = phần đầu bất kỳ).
  // route.abort(): giả như mạng đứt → fetch ném "Failed to fetch". Không cần tắt backend thật.
  // Chú ý: mẫu này khớp cả request tới API (8001/products/2) lẫn trang (5174/products/2), nên
  //   KHÔNG goto thẳng /products/2 (trang cũng bị chặn). Vào trang chủ rồi bấm link.
  await page.goto("/");
  await page.getByRole("link", { name: "Coffee mug" }).click();
  // Bấm vào Coffee mug (id 2) → React đổi URL (không tải trang) → gọi API /products/2 → bị chặn.
  await expect(page.getByRole("alert")).toContainText("API lỗi");
  // Câu đầy đủ là "API lỗi: Failed to fetch". Chỉ kiểm phần chắc chắn, vì chữ sau dấu ":" do
  //   trình duyệt quyết định (Chrome và Firefox viết khác nhau).
});
