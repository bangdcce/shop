// =====================================================================================
// BỐI CẢNH: trang chủ "/". Hiện bộ lọc + danh sách sản phẩm.
//
// Bộ lọc nằm TRÊN URL, không nằm trong useState (SHOP-013). Lý do: URL gửi được cho người khác,
// sống qua F5, và nút Back của trình duyệt dùng được. Ví dụ:
//   http://localhost:5173/?min_price=5&max_price=7   → chỉ hiện Coffee mug (7.00)
//
// Dòng chảy khi bấm "Lọc":
//   onSubmit đọc các ô → tạo "min_price=5&max_price=7" → setParams ghi lên URL
//   → URL đổi → query đổi → useEffect chạy lại → GET /products?min_price=5&max_price=7
//   → backend (routes/products.py) lọc bằng SQL → trả JSON → setProducts → vẽ lại danh sách
//
// Một URL chỉ có MỘT nguồn sự thật: mọi thứ trên trang đều đọc từ URL (params).
// =====================================================================================

import { useEffect, useState } from "react";
// useState: ô nhớ (danh sách, câu lỗi). useEffect: gọi API sau khi vẽ, và gọi lại khi URL đổi.
import { Link, useSearchParams } from "react-router"; // ★1
// Link: link không tải lại trang. useSearchParams: đọc/ghi phần ?a=1&b=2 của URL.
import { ApiError, getJson } from "../api"; // ★2 "../" = lùi lên thư mục src
// "../" = lùi từ src/pages ra src. Lấy loại lỗi ApiError và hàm gọi API getJson.
import type { Product } from "../types";
// Kiểu Product {id, name, price, stock}, để TypeScript biết mỗi món có những ô nào.

export default function ProductList() {
  // Component trang danh sách. App.tsx vẽ nó khi URL là "/".
  const [params, setParams] = useSearchParams();
  // Destructuring mảng (giống useState): useSearchParams trả về [đọc, ghi].
  //   params    = phần ?... của URL hiện tại. Ví dụ URL /?min_price=5 → params.get("min_price") = "5".
  //   setParams = hàm GHI phần ?... mới lên URL, và thêm một bước vào lịch sử (nên Back chạy được).
  const query = params.toString();
  // Đổi params thành chuỗi. Ví dụ "min_price=5&max_price=7". URL "/" (không lọc) → "" (chuỗi rỗng).
  // Vì sao cần chuỗi: useEffect so sánh giá trị cũ/mới bằng ===. Hai chuỗi giống chữ thì bằng nhau.
  //   Còn params là object, mỗi lần vẽ có thể là object MỚI, so === luôn khác → gọi API mãi.

  const [products, setProducts] = useState<Product[] | null>(null);
  // Ô nhớ danh sách. null = chưa có (đang tải). [] = có trả lời nhưng không món nào khớp.
  // Product[] = mảng các Product.
  const [error, setError] = useState<string | null>(null);
  // Ô nhớ câu lỗi. null = không lỗi.

  useEffect(() => {
    // Chạy sau khi vẽ lần đầu, và mỗi khi query đổi (xem mảng [query] ở cuối).
    getJson<Product[]>(`/products?${query}`)
      // Gọi GET http://127.0.0.1:8000/products?min_price=5 (query rỗng → "/products?", vẫn hợp lệ).
      .then((list) => {
        // Thành công: list = mảng món, đã xếp rẻ nhất trước (backend order_by price).
        setProducts(list);
        // Cất danh sách → vẽ lại.
        setError(null);
        // Xóa lỗi cũ (ví dụ vừa lọc 10/5 bị lỗi, giờ lọc lại đúng thì lỗi phải biến mất).
      })
      .catch((e: Error) => {
        // Thất bại.
        setProducts(null);
        // Bỏ danh sách cũ, để không hiện danh sách sai cạnh câu lỗi.
        if (e instanceof ApiError && e.status === 400) setError(e.message);
        // 400: lỗi logic, backend gửi câu chữ rõ ràng: "min_price must be <= max_price". Hiện nguyên câu đó (AC4).
        else if (e instanceof ApiError && e.status === 422) setError("Giá không hợp lệ");
        // 422: sai kiểu dữ liệu (ví dụ gõ link ?min_price=abc). detail của 422 là một danh sách dài
        //   khó đọc, nên tự viết câu ngắn.
        else setError(`API lỗi: ${e.message}`);
        // Còn lại (backend tắt, mất mạng): "API lỗi: Failed to fetch".
      });
  }, [query]);
  // [query]: chỉ gọi API lại khi chuỗi lọc đổi. Thiếu query ở đây thì lọc lần 2 vẫn hiện kết quả lần 1.
  // Thread "dependency": [id] ở SHOP-012, [query] ở đây, [token] ở App.

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    // Chạy khi bấm "Lọc" (hoặc Enter trong một ô).
    e.preventDefault();
    // Chặn trình duyệt tải lại cả trang (việc mặc định khi gửi form).
    const form = new FormData(e.currentTarget);
    // Đọc giá trị mọi ô có name trong form.
    const next = new URLSearchParams();
    // Tạo một bộ ?... MỚI, rỗng. Sẽ thêm từng ô vào nếu có giá trị.
    const min = form.get("min_price")?.toString().trim();
    // Giá trị ô "Giá từ", ví dụ "5". trim() bỏ dấu cách thừa ở hai đầu. Ô trống → "".
    const max = form.get("max_price")?.toString().trim();
    // Giá trị ô "Giá đến".

    if (min) next.set("min_price", min); // (G) ô trống thì KHÔNG ghi lên URL
    // `if (min)`: chuỗi rỗng "" được coi là SAI, nên ô trống thì bỏ qua.
    // Vì sao: gửi ?min_price= (rỗng) thì backend trả 422 (chạy thật 30/11). Python nhận "" và không đổi
    //   được thành số Decimal.
    if (max) next.set("max_price", max);
    // Tương tự cho "Giá đến".
    if (form.get("in_stock")) next.set("in_stock", "true"); // tick thì mới ghi; không tick thì bỏ
    // Ô tick: FormData chỉ có giá trị ("on") khi được tick. Không tick → null → bỏ qua.
    // Không ghi in_stock=false, vì không có nó thì backend đã hiểu là false (mặc định), URL gọn hơn.
    setParams(next); // ghi URL → useEffect chạy lại
    // Ghi lên URL, ví dụ /?min_price=5&max_price=7. URL đổi → query đổi → useEffect gọi API mới.
  }
  return (
    <>
      {/* Hộp vô hình gom form + danh sách. */}
      {/* key={query}: URL đổi (Back, Xóa lọc) → React dựng form mới → defaultValue đọc lại URL */}
      {/* Chi tiết: defaultValue chỉ được đọc MỘT LẦN, lúc ô mới được tạo. Không có key thì bấm Back
          về /?min_price=100 nhưng ô vẫn trống (lỗi thật bắt được ở review 30/11). key đổi → React
          coi đây là form KHÁC → bỏ form cũ, tạo form mới → các ô đọc lại giá trị từ URL. */}
      <form key={query} onSubmit={onSubmit}>
        {/* Ô "Giá từ". type="number": chỉ cho gõ số, có mũi tên lên/xuống. step="0.01": cho phép
            2 số lẻ (3.25). defaultValue = giá trị ban đầu, lấy từ URL; không có thì "".
            `params.get("min_price") ?? ""`: get trả null khi URL không có ô đó → đổi thành "". */}
        <input
          type="number"
          name="min_price"
          placeholder="Giá từ"
          step="0.01"
          defaultValue={params.get("min_price") ?? ""}
        />{" "}
        {/* (H) điền lại từ URL */}
        {/* {" "} ở trên: một dấu cách thật giữa 2 ô. JSX bỏ dấu cách khi xuống dòng, nên phải viết rõ. */}
        {/* Ô "Giá đến", giống ô trên. */}
        <input
          type="number"
          name="max_price"
          placeholder="Giá đến"
          step="0.01"
          defaultValue={params.get("max_price") ?? ""}
        />
        <label>
          {/* <label> bọc ô tick + chữ: bấm vào chữ "Chỉ còn hàng" cũng tick được. */}
          {/* defaultChecked: tick sẵn khi URL có in_stock=true (AC2). */}
          <input
            type="checkbox"
            name="in_stock"
            defaultChecked={params.get("in_stock") === "true"}
          />{" "}
          Chỉ còn hàng
        </label>
        <button type="submit">Lọc</button>
        {/* Bấm = gửi form → onSubmit. */}
        <Link to="/">Xóa lọc</Link> {/* AC5 */}
        {/* Về "/" (không có ?...) → query = "" → hiện đủ 3 món, và form được dựng lại trống. */}
      </form>

      {/* 4 trường hợp, mỗi lúc chỉ đúng MỘT dòng được vẽ. `a && <p/>`: a đúng thì vẽ, sai thì bỏ. */}
      {error && <p role="alert">{error}</p>}
      {/* 1. Có lỗi → chỉ hiện lỗi (form vẫn còn ở trên để sửa). */}
      {!error && products === null && <p>Đang tải...</p>}
      {/* 2. Không lỗi, chưa có dữ liệu → đang chờ API. */}
      {!error && products !== null && products.length === 0 && <p>Không có sản phẩm phù hợp</p>}
      {/* 3. Có trả lời nhưng mảng rỗng (ví dụ Giá từ 100) → báo rõ, không để trang trống trơn (AC6). */}
      {!error && products !== null && products.length > 0 && (
        // 4. Có món → vẽ danh sách.
        <ul>
          {/* products.map: đi qua từng món p, mỗi món đổi thành một <li>. Giống vòng for trong Java,
              nhưng trả về một mảng mới gồm các thẻ <li>. */}
          {products.map((p) => (
            <li key={p.id}>
              {/* key={p.id}: React cần một mã riêng cho mỗi dòng để biết dòng nào thêm/bớt khi
                  danh sách đổi. Dùng id vì không bao giờ trùng. */}
              {/* Link tới trang chi tiết, ví dụ /products/2. `${p.id}` nhét số id vào chuỗi.
                  Sau đó: giá "7.00", "còn 0", và chữ "Hết hàng" chỉ khi stock === 0. */}
              <Link to={`/products/${p.id}`}>{p.name}</Link> {p.price} còn {p.stock}{" "}
              {p.stock === 0 && "Hết hàng"}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
