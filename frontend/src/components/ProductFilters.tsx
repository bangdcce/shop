// =====================================================================================
// BỐI CẢNH: thanh bộ lọc ở trang chủ: Giá từ / Giá đến / Chỉ còn hàng / [Lọc] / Xóa lọc.
// Bộ lọc nằm TRÊN URL, không nằm trong useState (SHOP-013): URL gửi được cho người khác, sống qua
// F5, và nút Back dùng được. Ví dụ /?min_price=5&max_price=7 → chỉ hiện Coffee mug (7.00).
//
// Dòng chảy khi bấm "Lọc":
//   onSubmit đọc các ô → tạo "min_price=5&max_price=7" → setParams ghi lên URL
//   → ProductList thấy URL đổi → gọi lại API.
// File này KHÔNG gọi API. Nó chỉ đọc và ghi URL. Việc gọi API là của ProductList.
//
// QUAN TRỌNG: ProductList vẽ <ProductFilters key={query} />. Giải thích key ở chỗ đó.
// =====================================================================================

import { Link, useSearchParams } from "react-router";
// useSearchParams: đọc/ghi phần ?a=1&b=2 của URL. Link: "Xóa lọc" về "/".

const INPUT =
  "w-32 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none";
// Dãy class dùng chung cho 2 ô giá (viết một lần, dùng 2 chỗ):
//   w-32: rộng 8rem (128px). rounded-lg: bo góc. border border-slate-300: viền xám.
//   px-3 py-2: đệm 12px / 8px. text-sm: chữ 14px.
//   focus:...: CHỈ KHI ô đang được gõ (focus): viền chàm + vòng sáng chàm nhạt 2px (ring-2),
//     bỏ viền xanh mặc định của trình duyệt (outline-none). Người dùng thấy rõ đang gõ ô nào.

export default function ProductFilters() {
  const [params, setParams] = useSearchParams();
  // params = phần ?... hiện tại; setParams = ghi ?... mới lên URL (thêm một bước vào lịch sử → Back chạy).

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    // Chạy khi bấm "Lọc" (hoặc Enter trong một ô).
    e.preventDefault();
    // Chặn trình duyệt tải lại cả trang (việc mặc định khi gửi form).
    const form = new FormData(e.currentTarget);
    // Đọc giá trị mọi ô có name trong form.
    const next = new URLSearchParams();
    // Bộ ?... MỚI, rỗng. Chỉ thêm ô nào có giá trị.
    const min = form.get("min_price")?.toString().trim();
    // Giá trị ô "Giá từ", ví dụ "5". trim() bỏ dấu cách thừa. Ô trống → "".
    const max = form.get("max_price")?.toString().trim();
    // Giá trị ô "Giá đến".
    if (min) next.set("min_price", min);
    // Ô trống ("" bị coi là SAI) thì KHÔNG ghi lên URL. Gửi ?min_price= (rỗng) thì backend trả 422.
    if (max) next.set("max_price", max);
    if (form.get("in_stock")) next.set("in_stock", "true");
    // Ô tick: chỉ có giá trị ("on") khi được tick. Không tick thì bỏ (backend mặc định là false).
    setParams(next);
    // Ghi lên URL, ví dụ /?min_price=5&max_price=7.
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4"
    >
      {/* Thanh lọc là một "thẻ" trắng.
          flex flex-wrap: xếp hàng ngang, HẾT CHỖ thì xuống dòng (điện thoại màn hẹp vẫn đủ ô).
          items-center: thẳng hàng dọc. gap-3: cách nhau 12px. */}
      <input
        type="search"
        name="q"
        placeholder="Tìm theo tên"
        maxLength={50}
        defaultValue={params.get("q") ?? ""}
        className="w-48 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
      />
      {/* QA-practice: ô tìm kiếm. maxLength={50}: trình duyệt không cho gõ quá 50 ký tự
          (API cũng chặn >50 bằng 422, phòng ai sửa thẳng URL). */}
      <input
        type="number"
        name="min_price"
        placeholder="Giá từ"
        step="0.01"
        defaultValue={params.get("min_price") ?? ""}
        className={INPUT}
      />
      {/* type="number": chỉ gõ số. step="0.01": cho 2 số lẻ (3.25).
          defaultValue: giá trị ban đầu lấy từ URL; không có thì "". Chỉ đọc MỘT LẦN lúc ô được tạo. */}
      <input
        type="number"
        name="max_price"
        placeholder="Giá đến"
        step="0.01"
        defaultValue={params.get("max_price") ?? ""}
        className={INPUT}
      />
      <label className="flex items-center gap-2 text-sm text-slate-700">
        {/* <label> bọc ô tick + chữ: bấm vào chữ "Chỉ còn hàng" cũng tick được. flex gap-2: ô và chữ
            nằm ngang, cách 8px. */}
        <input
          type="checkbox"
          name="in_stock"
          defaultChecked={params.get("in_stock") === "true"}
          className="size-4 accent-indigo-600"
        />
        {/* defaultChecked: tick sẵn khi URL có in_stock=true. size-4: vuông 16px.
            accent-indigo-600: dấu tick màu chàm thay vì xanh mặc định. */}
        Chỉ còn hàng
      </label>
      <select
        name="sort"
        defaultValue={params.get("sort") ?? "price_asc"}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        aria-label="Sắp xếp"
      >
        {/* QA-practice: 3 kiểu sắp xếp, value là đúng chữ API nhận (?sort=...). */}
        <option value="price_asc">Giá tăng dần</option>
        <option value="price_desc">Giá giảm dần</option>
        <option value="name_asc">Tên A → Z</option>
      </select>
      <button
        type="submit"
        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
      >
        {/* Nút chính (nền chàm, chữ trắng). Bấm = gửi form → onSubmit. */}
        Lọc
      </button>
      <Link to="/" className="text-sm text-slate-500 hover:text-slate-900 hover:underline">
        {/* Về "/" (không có ?...) → hiện đủ món, form được dựng lại trống. Trông như chữ phụ. */}
        Xóa lọc
      </Link>
    </form>
  );
}
