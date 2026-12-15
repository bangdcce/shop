// =====================================================================================
// BỐI CẢNH (SHOP-017): quyền admin. Khách bị chặn (AC7), admin thêm hàng (AC8).
// Dữ liệu tự tạo luôn có Date.now() trong tên/email → lần chạy nào cũng khác, không đụng nhau (409).
// =====================================================================================

import { expect, test, type Page } from "@playwright/test";
// Như auth.spec.ts: test (khai báo ca test), expect (kiểm), type Page (kiểu của tham số page).
import { E2E_ADMIN } from "../playwright.config";
// Admin chỉ có trong shop_test (do bước reset tạo).

const API = "http://127.0.0.1:8001";
// Hằng số: địa chỉ backend TEST (cổng 8001, nối shop_test). Viết 1 lần, dùng bằng ${API}.
// VÌ SAO không 8000: backend 8000 của bạn nối database thật. Tạo khách thử ở đó là rác thật.

async function dangNhap(page: Page, email: string, matKhau: string) {
  // Đăng nhập qua giao diện rồi CHỜ thấy lời chào. Cú pháp giải thích trong auth.spec.ts.
  // KHÁC bản trong auth.spec.ts ở dòng cuối: hàm chỉ "xong" khi App đã biết người dùng là ai.
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Mật khẩu").fill(matKhau);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByText(`Xin chào ${email}`)).toBeVisible();
  // Chờ header đổi thành "Xin chào <email>". Sau click, App còn phải: POST /auth/login → lưu token →
  //   GET /auth/me → setUser → vẽ lại. Dòng này chờ cả chuỗi đó xong.
  // VÌ SAO cần: AC7 kiểm "KHÔNG có link Thêm sản phẩm". Nếu kiểm khi chưa đăng nhập xong thì link
  //   đương nhiên chưa có → test xanh GIẢ (qua dù app có lỗi cho khách thấy link).
}

test("khách không thấy link thêm hàng, gõ thẳng địa chỉ cũng bị chặn", async ({
  page,
  request,
}) => {
  // ({ page, request }): xin 2 công cụ từ Playwright (destructuring lấy 2 ô).
  //   request = công cụ gọi THẲNG API bằng HTTP, không mở trang. Playwright chỉ tạo nó khi bạn xin.
  // AC7.
  const email = `khach${Date.now()}@shopdemo.vn`;
  // Date.now(): số mili giây từ 1/1/1970, ví dụ 1764750000000 → mỗi lần chạy một số khác.
  //   → email luôn mới → không bị 409 "email đã tồn tại" khi chạy lại.
  // Đuôi .vn: backend chặn đuôi .test (EmailStr coi .test là tên miền dành riêng).
  const r = await request.post(`${API}/auth/register`, {
    data: { email, password: "khach-pass-123" },
  });
  // CÚ PHÁP request.post(URL, tùy chọn):
  //   - gửi POST tới http://127.0.0.1:8001/auth/register.
  //   - data: { ... } → Playwright đổi object thành JSON và tự thêm header Content-Type: application/json.
  //   - { email, password: ... }: `email` viết tắt của `email: email` (tên ô trùng tên biến).
  //   - await: chờ server trả lời. r = câu trả lời (status, body...).
  // VÌ SAO gọi API thay vì bấm trang đăng ký: nhanh hơn, và AC7 không kiểm trang đăng ký.
  //   Chuẩn bị dữ liệu bằng API, kiểm hành vi bằng giao diện: cách làm phổ biến của QA automation.
  expect(r.ok()).toBeTruthy();
  // r.ok(): true khi mã 200-299. toBeTruthy(): phải là giá trị "đúng".
  // KHÔNG có await: r đã là kết quả có sẵn, không phải locator cần chờ trang.
  // VÌ SAO kiểm: đăng ký hỏng thì dừng NGAY ở đây với lỗi rõ ràng, khỏi đoán ở các bước sau.

  await dangNhap(page, email, "khach-pass-123");
  // Đăng nhập bằng giao diện. Hàm đã chờ lời chào → App chắc chắn biết đây là khách.
  await expect(page.getByRole("link", { name: "Thêm sản phẩm" })).toHaveCount(
    0,
  );
  // toHaveCount(0): KHÔNG có phần tử nào như vậy. Kiểm SAU khi chắc đã đăng nhập (xem hàm trên).

  await page.goto("/admin/products/new");
  // Khách cố gõ thẳng địa chỉ trang admin (ẩn link không phải là bảo mật, phải chặn cả đường này).
  await expect(page.getByRole("alert")).toHaveText(
    "Bạn không có quyền thêm sản phẩm",
  );
  // Bị chặn với câu rõ ràng.
  await expect(page.getByPlaceholder("Tên")).toHaveCount(0);
  // Và form KHÔNG được vẽ (không có ô "Tên").
});

test("admin nhập sai thấy 3 lỗi đúng ô, sửa lại thì lưu được và món hiện trong danh sách", async ({
  page,
}) => {
  // AC8.
  const ten = `E2E Pen ${Date.now()}`;
  // Tên riêng mỗi lần chạy, ví dụ "E2E Pen 1764750000000". Dùng để tìm đúng món này ở cuối test.
  await dangNhap(page, E2E_ADMIN.email, E2E_ADMIN.password);
  // Admin đăng nhập (đã chờ lời chào).
  await page.getByRole("link", { name: "Thêm sản phẩm" }).click();
  // Bấm link trên header (chỉ admin thấy). Bấm như người thật, không goto thẳng.
  await expect(page).toHaveURL("/admin/products/new");
  // Đã vào đúng trang.
  await expect(
    page.getByRole("heading", { name: "Thêm sản phẩm" }),
  ).toBeVisible();
  // Chờ tiêu đề <h1>Thêm sản phẩm</h1> của FORM hiện ra. URL đổi chưa chắc trang đã vẽ xong:
  //   trên CI (máy chậm) có lúc URL đã mới mà màn hình vẫn là trang danh sách. await expect(page).toHaveURL("/admin/products/new");
  // Đã vào đúng trang.

  const oTen = page.getByPlaceholder("Tên");
  const oGia = page.getByPlaceholder("Giá", { exact: true });
  // exact: true = placeholder phải ĐÚNG BẰNG "Giá". Không có nó thì "Giá từ", "Giá đến"
  //   (ô lọc ở trang danh sách) cũng khớp vì chúng CHỨA chữ "Giá" → lỗi strict mode trên CI.
  const oSoLuong = page.getByPlaceholder("Số lượng");
  const nutLuu = page.getByRole("button", { name: "Lưu" });
  // 4 locator lưu vào biến vì dùng 2 lượt (nhập sai, nhập đúng). Nhắc lại: chưa tìm gì ở đây.

  await oGia.fill("0");
  // Giá 0 → sai (backend: price > 0).
  await oSoLuong.fill("-1");
  // Số lượng -1 → sai (backend: stock >= 0). Ô Tên không gõ gì → trống → sai (name ít nhất 1 ký tự).
  await nutLuu.click();
  // Gửi → backend trả 422 với 3 lỗi → trang hiện mỗi lỗi dưới ô của nó.
  const loi = page.getByRole("alert");
  // Mọi phần tử role="alert". Ở đây là 3 thẻ <small role="alert">, theo thứ tự trên trang.
  await expect(loi).toHaveCount(3);
  // Đếm ĐÚNG 3. Được đếm ở đây vì 3 lỗi này thuộc form của chính test này, test khác không thêm vào.
  //   (Khác với đếm số món trong danh sách: test khác có thể thêm món.)
  await expect(loi.nth(0)).toContainText("at least 1 character");
  // CÚ PHÁP .nth(i): lấy phần tử thứ i, ĐẾM TỪ 0 (nth(0) = cái thứ nhất). Cái thứ nhất nằm dưới ô Tên.
  // Chữ lỗi là câu tiếng Anh của pydantic (backend). Đã chạy thật để lấy đúng chữ, không đoán.
  await expect(loi.nth(1)).toContainText("greater than 0");
  // Lỗi thứ 2: ô Giá.
  await expect(loi.nth(2)).toContainText("greater than or equal to 0");
  // Lỗi thứ 3: ô Số lượng.
  await expect(oGia).toHaveValue("0");
  // toHaveValue: giá trị ĐANG NẰM TRONG Ô (input không có "text" nên không dùng toHaveText được).
  //   Bị lỗi mà chữ đã gõ không bị xóa (AC3 của SHOP-015).

  await oTen.fill(ten);
  await oGia.fill("99.00");
  // Giá CAO (99): món test không được thành món rẻ nhất. Nếu giá thấp hơn 3.25, test AC1
  //   (first() = Notebook) sẽ đỏ, vì file này (chữ "a") chạy trước catalog.spec.ts.
  await oSoLuong.fill("5");
  await nutLuu.click();
  // Lưu lần 2 → 201 → React chuyển sang trang chi tiết món mới.
  await expect(page).toHaveURL(/\/products\/\d+$/);
  // REGEX (mẫu chữ) viết giữa 2 dấu /:
  //   \/      = ký tự "/" (thêm \ vì / là dấu mở-đóng regex)
  //   \d+     = một hoặc nhiều chữ số (id do database đánh, không biết trước là mấy)
  //   $       = hết chuỗi tại đây
  //   → URL phải kết thúc bằng "/products/<số>".
  await expect(page.getByRole("heading", { name: ten })).toBeVisible();
  // heading = thẻ <h1>..<h6>. Tiêu đề trang phải là tên vừa đặt.

  await page.getByRole("link", { name: "← Về danh sách" }).click();
  // Về danh sách bằng link trên trang (như khách thật).
  await expect(
    page.getByRole("listitem").filter({ hasText: ten }),
  ).toContainText("99.00");
  // CÚ PHÁP .filter({ hasText }): trong mọi <li>, chỉ giữ <li> có chứa tên món này.
  // Món mới có trong danh sách, đúng giá.
});
