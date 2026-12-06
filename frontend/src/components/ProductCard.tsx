// =====================================================================================
// BỐI CẢNH: MỘT ô sản phẩm trong lưới ở trang chủ (ProductList vẽ mỗi món một ô).
// Tách khỏi ProductList để file đó chỉ lo "gọi API + chọn trạng thái", còn file này lo "một món
// trông thế nào". Muốn đổi giao diện ô sản phẩm thì chỉ mở file này.
// =====================================================================================

import { Link } from "react-router";
// Link tới trang chi tiết, không tải lại trang.
import type { Product } from "../lib/types";
// Kiểu Product {id, name, price, stock}.

export default function ProductCard({ product: p }: { product: Product }) {
  // `{ product: p }`: lấy ô "product" của props rồi ĐỔI TÊN thành p cho ngắn (destructuring + đổi tên).
  //   ProductList gọi: <ProductCard product={p} />.
  const soldOut = p.stock === 0;
  // true khi hết hàng. Đặt tên biến cho điều kiện để JSX bên dưới đọc như câu: soldOut && ...
  return (
    <li className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md">
      {/* <li>: một phần tử của danh sách <ul>. Test E2E tìm từng món bằng getByRole("listitem"),
          nên PHẢI là <li>.
          flex flex-col: xếp các con theo CỘT (trên → dưới).
          rounded-xl: bo góc to. border border-slate-200: viền xám nhạt. bg-white: nền trắng.
          p-4: đệm 4 phía 16px. shadow-sm: bóng đổ nhẹ.
          transition hover:shadow-md: rê chuột thì bóng đậm hơn, đổi từ từ (transition) chứ không giật. */}
      <Link to={`/products/${p.id}`} className="font-semibold text-slate-900 hover:text-indigo-600">
        {/* Tên món, bấm sang /products/2. Chữ trong link CHỈ là tên, để test tìm được
            getByRole("link", { name: "Coffee mug" }). Rê chuột thì chữ chuyển màu chàm. */}
        {p.name}
      </Link>
      <p className="mt-2 text-2xl font-bold text-indigo-600">{p.price}</p>
      {/* Giá: chữ to (24px), đậm, màu chàm. mt-2: cách tên 8px. Giá là CHỮ "7.00" (xem lib/types.ts). */}
      <div className="mt-auto flex items-center justify-between pt-3 text-sm text-slate-500">
        {/* Hàng dưới cùng của ô.
            mt-auto: đẩy hàng này xuống ĐÁY ô (lề trên "tự giãn" chiếm hết chỗ trống). Nhờ vậy các ô
              trong cùng một hàng lưới có dòng "còn ..." thẳng hàng, dù tên món dài ngắn khác nhau.
            pt-3: đệm trên 12px. text-slate-500: chữ xám vừa (thông tin phụ). */}
        <span>còn {p.stock}</span>
        {/* Số còn lại trong kho. */}
        {soldOut && (
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
            {/* "Huy hiệu" (badge): rounded-full = bo tròn hai đầu như viên thuốc. Nền đỏ nhạt, chữ đỏ đậm,
                chữ rất nhỏ (text-xs = 12px). Chỉ vẽ khi soldOut là true. */}
            Hết hàng
          </span>
        )}
      </div>
    </li>
  );
}
