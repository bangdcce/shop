// =====================================================================================
// DEMO MẪU (Tech Lead, 03/12) cho người MỚI học Playwright. Tính năng "chị em" với AC1/AC2:
//   ô tick "Chỉ còn hàng" + link "Xóa lọc" (AC này KHÔNG có trong ticket của bạn).
// Đọc từng dòng: mỗi dòng code có comment "làm gì / vì sao". Rồi viết catalog.spec.ts theo khuôn này.
//
// Dữ liệu sau khi reset (global-setup): id 1 Blue T-shirt 12.50 (còn hàng) · id 2 Coffee mug 7.00
//   (còn 0 = Hết hàng) · id 3 Notebook 3.25 (còn hàng).
// =====================================================================================

import { expect, test } from "@playwright/test";
// Lấy 2 thứ từ thư viện: `test` (khai báo một ca test) và `expect` (kiểm, giống assert của pytest).

test("tick 'Chỉ còn hàng' thì Coffee mug biến mất, 'Xóa lọc' thì hiện lại", async ({ page }) => {
  // test(tên, hàm). Playwright gọi hàm này và ĐƯA VÀO một object; ta lấy ô `page` ra (destructuring).
  // page = một tab Chromium mới tinh, localStorage trống, chỉ dành cho test này.
  // async: hàm có `await` bên trong. Mỗi lệnh điều khiển trình duyệt đều phải await (chờ xong mới đi tiếp).

  // ---------- BƯỚC 1: MỞ TRANG ----------
  await page.goto("/");
  // Mở http://localhost:5174/ (baseURL trong config + "/"). Chờ trang tải xong (sự kiện load).
  // Chưa chắc danh sách đã hiện: React còn phải fetch API → setState → vẽ. Bước sau sẽ CHỜ việc đó.

  // ---------- BƯỚC 2: TÌM PHẦN TỬ (locator) ----------
  const dongCoffee = page.getByRole("listitem").filter({ hasText: "Coffee mug" });
  // getByRole("listitem") = mọi thẻ <li> trên trang (vai trò "listitem" trong cây accessibility).
  // .filter({ hasText }) = chỉ giữ <li> nào có chứa chữ "Coffee mug".
  // CHÚ Ý: dòng này CHƯA tìm gì cả, chưa có await. Locator chỉ là "công thức tìm", giống câu SELECT
  //   chưa chạy. Mỗi lần expect/click dùng nó thì Playwright mới tìm LẠI trên trang lúc đó.
  //   Nhờ vậy React vẽ lại bao nhiêu lần, locator vẫn trỏ đúng <li> mới nhất.
  const dongNotebook = page.getByRole("listitem").filter({ hasText: "Notebook" });
  // Tương tự cho Notebook: dùng làm "món chắc chắn còn hàng" để so sánh.

  await expect(dongCoffee).toContainText("Hết hàng");
  // Kiểm: <li> của Coffee mug phải chứa chữ "Hết hàng" (stock = 0).
  // expect(locator) TỰ CHỜ tới 5 giây: lúc đầu danh sách chưa có → thử lại mỗi ~100ms → khi React
  //   vẽ xong thì qua. Vì vậy KHÔNG cần sleep. Đây cũng là cách test "chờ trang tải xong dữ liệu".

  // ---------- BƯỚC 3: HÀNH ĐỘNG (bấm, tick, gõ) ----------
  await page.getByRole("checkbox", { name: "Chỉ còn hàng" }).check();
  // Tìm ô tick có TÊN "Chỉ còn hàng". Tên lấy từ <label> bọc nó (ProductList.tsx dòng 122-131).
  //   Đây là lý do nên bọc input bằng <label>: vừa bấm chữ được, vừa có tên cho máy đọc / test tìm.
  // .check() = tick vào (nếu đã tick thì để nguyên). Ngược lại là .uncheck().
  await page.getByRole("button", { name: "Lọc" }).click();
  // Tìm nút có chữ "Lọc" rồi bấm → form submit → onSubmit của React → đổi URL thành /?in_stock=true.
  // Trước khi bấm, Playwright tự kiểm nút có hiện, không disabled, không bị che (actionability).

  // ---------- BƯỚC 4: KIỂM KẾT QUẢ ----------
  await expect(page).toHaveURL(/in_stock=true/);
  // URL phải khớp mẫu. /.../ là regex: chỉ cần CHỨA "in_stock=true" ở đâu đó (không cần y hệt cả URL).
  await expect(dongCoffee).toHaveCount(0);
  // Không còn <li> nào chứa "Coffee mug". toHaveCount(0) = "biến mất". Cũng tự chờ: React cần
  //   fetch lại API với in_stock=true rồi vẽ lại, nên lúc đầu Coffee mug vẫn còn một chút.
  // Đếm 0 ở đây KHÔNG phụ thuộc thứ tự test: không test nào thêm một "Coffee mug" khác.
  await expect(dongNotebook).toBeVisible();
  // Notebook (còn hàng) vẫn phải hiện. Kiểm cả 2 phía: cái phải mất đã mất, cái phải còn vẫn còn.
  //   Nếu chỉ kiểm "Coffee mug mất" thì một trang TRẮNG cũng qua test → test vô dụng.
  await expect(page.getByRole("checkbox", { name: "Chỉ còn hàng" })).toBeChecked();
  // Ô tick vẫn được tick sau khi lọc (form dựng lại từ URL nhờ key={query}).

  // ---------- BƯỚC 5: HÀNH ĐỘNG TIẾP + KIỂM ----------
  await page.getByRole("link", { name: "Xóa lọc" }).click();
  // Bấm link "Xóa lọc" → về "/".
  await expect(page).toHaveURL("/");
  // Chuỗi (không phải regex) → phải ĐÚNG Y: baseURL + "/" = http://localhost:5174/ (không còn ?in_stock).
  await expect(dongCoffee).toBeVisible();
  // Coffee mug hiện lại.
  await expect(page.getByRole("checkbox", { name: "Chỉ còn hàng" })).not.toBeChecked();
  // .not = phủ định: ô tick phải TRỐNG lại.
});
