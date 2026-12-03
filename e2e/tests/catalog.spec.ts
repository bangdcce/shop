// =====================================================================================
// BỐI CẢNH (SHOP-017): luồng của KHÁCH: xem danh sách → lọc giá → xem chi tiết + mã QR.
// Dữ liệu sau khi reset (global-setup): id 1 Blue T-shirt 12.50 · id 2 Coffee mug 7.00 (còn 0)
//   · id 3 Notebook 3.25.
// Mỗi test tự goto trang của nó và không dựa vào test khác (ticket mục 4). Không test nào đếm
//   "đúng 3 món", vì admin.spec.ts có thể đã thêm hàng trước đó.
// =====================================================================================

import { expect, test, type Page } from "@playwright/test";
// test: khai báo một ca test. expect: kiểm. Page: KIỂU của biến page (chỉ dùng cho TypeScript,
//   chữ `type` nghĩa là dòng này không mang code nào vào lúc chạy).

const dongMon = (page: Page, ten: string) => page.getByRole("listitem").filter({ hasText: ten });
// Hàm nhỏ dùng chung: trả về LOCATOR của dòng <li> chứa tên món.
// Vì sao tách ra: 4 test đều cần "dòng của món X". Viết 1 lần, đổi cách tìm thì chỉ sửa 1 chỗ.
// Nhớ: locator chỉ là "công thức tìm", chưa tìm gì. Gọi hàm này không tốn thời gian.

test.describe("danh sách và bộ lọc", () => {
  // test.describe: gom các test cùng chủ đề. Terminal in: "catalog.spec.ts › danh sách và bộ lọc › <tên test>".

  test.beforeEach(async ({ page }) => {
    // beforeEach: chạy TRƯỚC MỖI test trong nhóm này. Cả 3 test đều bắt đầu ở trang chủ, nên
    //   viết goto 1 lần ở đây thay vì lặp lại 3 lần. Mỗi test vẫn có tab riêng → vẫn độc lập.
    await page.goto("/");
    // Mở http://localhost:5174/.
    await expect(dongMon(page, "Notebook")).toBeVisible();
    // Chờ danh sách tải XONG (React fetch API rồi vẽ) trước khi test bắt đầu bấm.
    // Thiếu dòng này: test lọc có thể gõ vào form khi danh sách đầu tiên chưa về → lần fetch cũ trả
    //   về SAU lần lọc và ghi đè kết quả (race) → lúc xanh lúc đỏ.
  });

  test("hiện đủ 3 món với giá đúng, món rẻ nhất đứng đầu", async ({ page }) => {
    // AC1. Chặn lại lỗi SHOP-012 (gọi sai địa chỉ API → danh sách lỗi, không có món nào).
    await expect(dongMon(page, "Notebook")).toContainText("3.25");
    // Dòng Notebook có giá 3.25.
    const coffee = dongMon(page, "Coffee mug");
    // Lưu locator vào biến vì dùng 2 lần ngay dưới.
    await expect(coffee).toContainText("7.00");
    // Giá Coffee mug.
    await expect(coffee).toContainText("Hết hàng");
    // stock = 0 → phải có chữ "Hết hàng".
    await expect(dongMon(page, "Blue T-shirt")).toContainText("12.50");
    // Giá Blue T-shirt.
    await expect(page.getByRole("listitem").first()).toContainText("Notebook");
    // <li> ĐẦU TIÊN là món rẻ nhất (3.25). E2E Pen của admin.spec giá 99.00 nên không chen lên đầu.
  });

  test("lọc 5–7 chỉ còn Coffee mug, lọc 100 thì báo trống, Back thì ô 'Giá từ' vẫn là 5", async ({
    page,
  }) => {
    // AC2. Chặn lại lỗi SHOP-013: bấm Back thì URL có min_price nhưng ô lọc lại trống.
    const giaTu = page.getByPlaceholder("Giá từ");
    // Ô "Giá từ" (tìm theo chữ mờ placeholder).
    const giaDen = page.getByPlaceholder("Giá đến");
    // Ô "Giá đến".
    const nutLoc = page.getByRole("button", { name: "Lọc" });
    // Nút "Lọc". Dùng 2 lần nên lưu vào biến.

    await giaTu.fill("5");
    // Gõ 5 (fill = xóa chữ cũ rồi gõ).
    await giaDen.fill("7");
    // Gõ 7.
    await nutLoc.click();
    // Gửi form → URL đổi → React gọi API có lọc.
    await expect(page).toHaveURL(/min_price=5&max_price=7/);
    // URL chứa đúng 2 ô lọc (regex: chỉ cần CHỨA, không cần y hệt).
    await expect(dongMon(page, "Coffee mug")).toBeVisible();
    // 7.00 nằm trong 5–7 → còn.
    await expect(dongMon(page, "Notebook")).toHaveCount(0);
    // 3.25 < 5 → không còn dòng nào. toHaveCount(0) = "biến mất", tự chờ React vẽ lại.
    await expect(dongMon(page, "Blue T-shirt")).toHaveCount(0);
    // 12.50 > 7 → không còn. Kiểm cả 2 phía (cái còn + cái mất), để trang trắng không qua oan.

    await giaDen.fill("");
    // Xóa "Giá đến" (để trống = không giới hạn trên).
    await giaTu.fill("100");
    // Giá từ 100: không món nào đắt vậy.
    await nutLoc.click();
    // Lọc lần 2 → URL thành /?min_price=100 → lịch sử trình duyệt có thêm 1 mục.
    await expect(page.getByText("Không có sản phẩm phù hợp")).toBeVisible();
    // Báo trống rõ ràng, không để trang trống trơn.
    // Không dùng getByRole("paragraph"): trang còn nhiều <p> khác, và "paragraph" không nói lên ý nghĩa.

    await page.goBack();
    // Nút Back → về /?min_price=5&max_price=7 (mục lịch sử của lần lọc 1).
    await expect(page).toHaveURL(/min_price=5&max_price=7/);
    // Chắc chắn đã quay về đúng chỗ, trước khi kiểm ô.
    await expect(giaTu).toHaveValue("5");
    // TRỌNG TÂM của test: ô phải hiện lại 5. Bỏ key={query} trong ProductList.tsx thì dòng này đỏ.
    await expect(giaDen).toHaveValue("7");
    // Ô "Giá đến" cũng phải về 7.
  });

  test("lọc giá từ lớn hơn giá đến thì báo lỗi, form vẫn còn để sửa", async ({ page }) => {
    // AC3. Lỗi 400 của backend phải hiện thành câu dễ hiểu, không trắng trang.
    await page.getByPlaceholder("Giá từ").fill("10");
    // Giá từ 10.
    await page.getByPlaceholder("Giá đến").fill("5");
    // Giá đến 5 (nhỏ hơn giá từ → sai).
    await page.getByRole("button", { name: "Lọc" }).click();
    // PHẢI bấm Lọc thì mới gửi lên API. Chỉ gõ thì chưa có gì xảy ra.
    await expect(page.getByRole("alert")).toContainText("min_price must be <= max_price");
    // Câu báo lỗi từ backend, hiện trong role="alert".
    await expect(page.getByRole("button", { name: "Lọc" })).toBeVisible();
    // Form vẫn còn → người dùng sửa lại được.
  });
});

test.describe("trang chi tiết và mã QR", () => {
  test("bấm Notebook mở /products/3, có giá, chữ dưới QR kết thúc bằng /products/3", async ({
    page,
  }) => {
    // AC4. Chặn lại lỗi SHOP-012 (link /product thiếu chữ s → "Không tìm thấy").
    await page.goto("/");
    // Bắt đầu từ danh sách, giống khách thật.
    await page.getByRole("link", { name: "Notebook" }).click();
    // Bấm tên món → <Link> đổi URL, không tải lại trang.
    await expect(page).toHaveURL("/products/3");
    // Chuỗi (không phải regex) → URL phải ĐÚNG Y http://localhost:5174/products/3.
    await expect(page.getByRole("heading", { name: "Notebook" })).toBeVisible();
    // Tiêu đề <h1> là tên món → trang chi tiết đã tải xong (không phải "Không tìm thấy").
    await expect(page.getByText("3.25")).toBeVisible();
    // Có giá.
    await expect(page.getByText(/\/products\/3$/)).toBeVisible();
    // Chữ dưới mã QR. Regex /\/products\/3$/: kết thúc bằng "/products/3".
    //   \/ = ký tự "/" (thêm \ vì / là dấu mở-đóng regex). $ = "hết chuỗi tại đây".
    // Không kiểm cả "http://localhost:5174": phần đầu đổi theo máy (lên Vercel thì khác).
    await expect(page.locator("svg")).toBeVisible();
    // Có hình mã QR (QRCodeSVG vẽ ra một thẻ <svg>). Đây là cách tìm theo thẻ, dùng được vì
    //   trang chi tiết chỉ có ĐÚNG MỘT <svg>. Nếu sau này thêm icon svg, phải đổi cách tìm.
  });

  test("mở bằng /products/03 thì mã QR vẫn là /products/3 (một món chỉ một mã)", async ({ page }) => {
    // AC4 mở rộng. Chặn lại lỗi SHOP-016: QR lấy id từ URL người gõ ("03") thay vì id từ API (3)
    //   → cùng một món có nhiều mã QR khác nhau.
    await page.goto("/products/03");
    // Gõ thẳng địa chỉ có số 0 thừa. Backend đổi "03" → số 3 → vẫn trả Notebook.
    await expect(page.getByRole("heading", { name: "Notebook" })).toBeVisible();
    // Trang đã tải xong món Notebook.
    await expect(page.getByText(/\/products\/3$/)).toBeVisible();
    // QR vẫn dùng id chuẩn 3 (p.id từ API).
    await expect(page.getByText(/\/products\/03$/)).toHaveCount(0);
    // Và KHÔNG có dạng /products/03. Đổi p.id thành id trong ProductDetail.tsx thì 2 dòng này đỏ.
  });
});
