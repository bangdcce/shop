import { expect, test } from "@playwright/test";

test("trang chủ: có ít nhất 1 món, món đầu có giá", async ({ page }) => {
  await page.goto("/");
  // Mở trang chủ của web thật.
  const monDau = page.getByRole("listitem").first();
  // Món đầu tiên trong danh sách (mỗi món là một <li>, giống catalog.spec.ts).
  await expect(monDau).toBeVisible();
  // Thấy được ít nhất 1 món → web gọi được API (CORS đúng, VITE_API_URL đúng).
  await expect(monDau).toContainText(/\d+\.\d{2}/);
  // Có chữ dạng giá như "3.25" (\d+ = vài chữ số, \. = dấu chấm, \d{2} = đúng 2 chữ số).
  // Không kiểm TÊN món: dữ liệu thật thay đổi khi admin thêm hoặc xóa hàng.
});

test("mở thẳng trang chi tiết: hiện đúng tên món, không 404", async ({
  page,
}) => {
  await page.goto("/");
  const link = page.getByRole("listitem").first().getByRole("link");
  // Link tên món của món đầu tiên (ProductCard.tsx: <Link to="/products/{id}">).
  const ten = (await link.textContent())!.trim();
  // Lấy tên món, ví dụ "Notebook". Dấu ! = "chắc chắn có", để TypeScript không báo lỗi.
  const duongDan = (await link.getAttribute("href"))!;
  // Lấy đường dẫn, ví dụ "/products/3".
  await page.goto(duongDan);
  // Mở THẲNG đường dẫn đó, giống bấm F5 hoặc quét QR. Thiếu vercel.json thì chỗ này ra 404 (lỗi SHOP-018).
  await expect(page.getByRole("heading", { name: ten })).toBeVisible();
  // Trang chi tiết có tiêu đề <h1> đúng tên món → web và API đều chạy đúng.
});
