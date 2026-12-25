// =====================================================================================
// BỐI CẢNH: trang chủ "/". Hiện bộ lọc + lưới sản phẩm.
// Sau khi dọn: phần form lọc nằm ở components/ProductFilters.tsx, một ô sản phẩm nằm ở
// components/ProductCard.tsx. File này chỉ còn: đọc URL → gọi API → chọn 1 trong 4 trạng thái để vẽ.
//
// Dòng chảy: URL đổi (bấm Lọc, Back, Xóa lọc) → query đổi → useEffect gọi
//   GET /products?min_price=5&max_price=7 → backend lọc bằng SQL → trả JSON → setProducts → vẽ lại.
// Một nguồn sự thật: mọi thứ trên trang đều đọc từ URL.
// =====================================================================================

import { useEffect, useState } from "react";
// useState: ô nhớ (danh sách, câu lỗi). useEffect: gọi API sau khi vẽ, và gọi lại khi URL đổi.
import { useSearchParams } from "react-router";
// useSearchParams: đọc phần ?a=1&b=2 của URL.
import Alert from "../components/Alert";
// Hộp báo lỗi màu đỏ, role="alert".
import ProductCard from "../components/ProductCard";
// Một ô sản phẩm.
import ProductFilters from "../components/ProductFilters";
// Thanh bộ lọc.
import { ApiError, getJson } from "../lib/api";
// "../lib/api" = lùi từ src/pages ra src, vào src/lib/api.ts.
import type { Product } from "../lib/types";
// Kiểu Product {id, name, price, stock}.

export default function ProductList() {
  const [params] = useSearchParams();
  // Chỉ cần ĐỌC URL (ghi là việc của ProductFilters), nên chỉ lấy phần tử đầu của mảng.
  const query = params.toString();
  // Đổi thành chuỗi, ví dụ "min_price=5&max_price=7". URL "/" → "" (chuỗi rỗng).
  // Vì sao cần chuỗi: useEffect so giá trị cũ/mới bằng ===. Hai chuỗi giống chữ thì bằng nhau.
  //   params là object, mỗi lần vẽ có thể là object MỚI, so === luôn khác → gọi API mãi.

  const [products, setProducts] = useState<Product[] | null>(null);
  // null = chưa có (đang tải). [] = có trả lời nhưng không món nào khớp.
  const [error, setError] = useState<string | null>(null);
  // Câu lỗi. null = không lỗi.

  useEffect(() => {
    getJson<Product[]>(`/products?${query}`)
      // GET <API>/products?min_price=5 (query rỗng → "/products?", vẫn hợp lệ).
      .then((list) => {
        setProducts(list);
        // Cất danh sách (đã xếp rẻ nhất trước) → vẽ lại.
        setError(null);
        // Xóa lỗi cũ (vừa lọc 10/5 bị lỗi, giờ lọc đúng thì lỗi phải biến mất).
      })
      .catch((e: Error) => {
        setProducts(null);
        // Bỏ danh sách cũ, để không hiện danh sách sai cạnh câu lỗi.
        if (e instanceof ApiError && e.status === 400) setError(e.message);
        // 400: backend gửi câu rõ ràng "min_price must be <= max_price" → hiện nguyên câu.
        else if (e instanceof ApiError && e.status === 422) setError("Bộ lọc không hợp lệ");
        // 422: sai kiểu dữ liệu (?min_price=abc). detail là danh sách dài khó đọc → tự viết câu ngắn.
        else setError(`API lỗi: ${e.message}`);
        // Còn lại (backend tắt, mất mạng): "API lỗi: Failed to fetch".
      });
  }, [query]);
  // Chỉ gọi API lại khi chuỗi lọc đổi.

  return (
    <div className="space-y-6">
      {/* space-y-6: mọi con cách nhau 1.5rem (24px) theo chiều dọc (y), không cần đặt mt từng thẻ. */}
      <h1 className="text-2xl font-bold">Sản phẩm</h1>
      {/* Tiêu đề trang: 24px, đậm. */}
      <ProductFilters key={query} />
      {/* key={query}: URL đổi (Back, Xóa lọc) → key đổi → React coi đây là form KHÁC → bỏ form cũ,
          dựng form mới → các ô đọc lại defaultValue từ URL. Không có key thì bấm Back về
          /?min_price=100 nhưng ô vẫn trống (lỗi thật bắt được ở review SHOP-013, 30/11). */}

      {/* 4 trường hợp, mỗi lúc chỉ đúng MỘT cái được vẽ. `a && <X/>`: a đúng thì vẽ, sai thì bỏ. */}
      {error && <Alert>{error}</Alert>}
      {/* 1. Có lỗi → chỉ hiện lỗi (form vẫn ở trên để sửa). */}
      {!error && products === null && <p className="text-slate-500">Đang tải...</p>}
      {/* 2. Chưa có dữ liệu → đang chờ API (Render free có thể mất ~40 giây lần đầu). */}
      {!error && products !== null && products.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-slate-500">
          {/* 3. Mảng rỗng → báo rõ. border-dashed: viền nét đứt (kiểu "chỗ trống"). */}
          Không có sản phẩm phù hợp
        </p>
      )}
      {!error && products !== null && products.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* 4. Có món → vẽ LƯỚI (grid).
              grid-cols-1: điện thoại: 1 cột.
              sm:grid-cols-2: màn từ 640px trở lên (tiền tố sm:): 2 cột.
              lg:grid-cols-3: màn từ 1024px trở lên (lg:): 3 cột.
              Đây là "responsive": viết kiểu điện thoại trước, rồi thêm tiền tố cho màn to hơn.
              gap-4: các ô cách nhau 16px. */}
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
          {/* Mỗi món một ProductCard. key={p.id}: mã riêng để React biết ô nào thêm/bớt. */}
        </ul>
      )}
    </div>
  );
}
