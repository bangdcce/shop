// =====================================================================================
// BỐI CẢNH: trang một món, địa chỉ /products/:id (ví dụ /products/2 = Coffee mug).
//
// Dòng chảy: URL /products/2 → useParams cho id = "2" → GET /products/2
//   → có: 200 {"id":2,"name":"Coffee mug","price":"7.00","stock":0}
//   → không có: 404 · id không phải số (/products/abc): 422
// Trang phải phân biệt 3 trường hợp: có món / không có món (404, 422) / máy chủ hỏng (mất mạng).
// =====================================================================================

import { QRCodeSVG } from "qrcode.react";
// (SHOP-016) Component vẽ mã QR (thư viện qrcode.react 4.2.0).
import { useEffect, useState } from "react";
// useState: ô nhớ kết quả. useEffect: gọi API sau khi vẽ, gọi lại khi id đổi.
import { Link, useParams } from "react-router";
// Link: link về danh sách. useParams: đọc phần :id trên URL.
import Alert from "../components/Alert";
// Hộp báo lỗi đỏ, role="alert".
import { ApiError, getJson } from "../lib/api";
import type { Product } from "../lib/types";

type Result = { id: string; product?: Product; notFound?: boolean; error?: string };
// Kết quả của MỘT lần tải. Dấu ? = ô không bắt buộc.
//   Thành công: { id: "2", product: {...} } · Không có: { id: "999", notFound: true }
//   Hỏng: { id: "2", error: "Failed to fetch" }
// Cất cả id để biết kết quả này là của món NÀO (xem `result.id !== id` bên dưới).

export default function ProductDetail({ onAdd }: { onAdd: (p: Product) => void }) {
  // (SHOP-030) onAdd = cart.add từ App.tsx: bỏ món đang xem vào giỏ.
  const { id = "" } = useParams();
  // Destructuring object + giá trị mặc định: URL /products/2 → { id: "2" } → biến id = "2".
  //   Không có ô id thì dùng "". id LUÔN là chữ: mọi thứ trên URL đều là chữ.
  const [result, setResult] = useState<Result | null>(null);
  // null = chưa có gì (đang tải lần đầu).

  useEffect(() => {
    getJson<Product>(`/products/${id}`)
      .then((product) => setResult({ id, product }))
      // `{ id, product }` = { id: id, product: product }.
      .catch((e: Error) => {
        if (e instanceof ApiError && (e.status === 404 || e.status === 422)) {
          setResult({ id, notFound: true });
          // 404 và 422: với khách đều là "không có món này".
        } else {
          setResult({ id, error: e.message });
          // Mất mạng / backend tắt: báo KHÁC, để khách biết là máy chủ hỏng.
        }
      });
  }, [id]);
  // Từ /products/1 sang /products/2 (cùng component): id đổi → gọi API lại.

  const back = (
    <Link to="/" className="inline-block text-sm font-medium text-indigo-600 hover:underline">
      ← Về danh sách
    </Link>
  );
  // Link quay lại, 3 trường hợp bên dưới đều dùng → cất vào biến. JSX cũng chỉ là một giá trị.
  //   inline-block: để link nhận khoảng cách như một khối nhỏ. hover:underline: rê chuột thì gạch chân.

  if (!result || result.id !== id) return <p className="text-slate-500">Đang tải...</p>;
  // Chưa có kết quả, HOẶC kết quả đang có là của món khác (vừa đổi id, API mới chưa trả lời).
  if (result.notFound)
    return (
      <div className="space-y-4">
        {/* space-y-4: câu báo và link cách nhau 16px theo chiều dọc. */}
        <Alert>Không tìm thấy sản phẩm</Alert>
        {back}
      </div>
    );
  if (result.error)
    return (
      <div className="space-y-4">
        <Alert>API lỗi: {result.error}</Alert>
        {back}
      </div>
    );

  const p = result.product!;
  // Tới đây chắc chắn có product. "!" nói với TypeScript "không phải undefined, tôi chắc".
  const url = `${window.location.origin}/products/${p.id}`;
  // (SHOP-016) Địa chỉ trong mã QR, ví dụ "https://shop-delta-ruddy-86.vercel.app/products/2".
  // window.location.origin = giao thức + tên máy + cổng của trang ĐANG MỞ: không viết cứng localhost.
  // p.id (số từ API), KHÔNG dùng id (chữ trên URL): mở /products/02 thì mã QR vẫn là .../products/2.
  return (
    <div className="space-y-6">
      {back}
      <div className="grid gap-6 rounded-xl border border-slate-200 bg-white p-6 md:grid-cols-[1fr_auto]">
        {/* Thẻ trắng chứa thông tin + mã QR.
            grid: chia ô. Mặc định (điện thoại) 1 cột: thông tin ở trên, QR ở dưới.
            md:grid-cols-[1fr_auto]: màn từ 768px (md:) chia 2 cột: cột trái giãn hết chỗ còn lại
              (1fr), cột phải vừa đúng bề rộng mã QR (auto). Dấu [ ] = giá trị tự chọn, "_" = dấu cách.
            gap-6: 2 cột cách nhau 24px. p-6: đệm trong 24px. */}
        <div className="space-y-3">
          <h1 className="text-3xl font-bold">{p.name}</h1>
          {/* Tên món: 30px, đậm. */}
          <p className="text-2xl font-semibold text-indigo-600">Giá: {p.price}</p>
          {/* Giá dạng chữ "7.00". */}
          <p className="flex items-center gap-2 text-slate-600">
            {/* flex gap-2: số lượng và huy hiệu nằm ngang, cách 8px. */}
            Còn: {p.stock}
            {p.stock === 0 && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                Hết hàng
              </span>
            )}
            {/* Huy hiệu "Hết hàng" chỉ khi stock là 0 (giống ProductCard). */}
          </p>
          <button
            onClick={() => onAdd(p)}
            disabled={p.stock === 0}
            className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Thêm vào giỏ
          </button>
          {/* (SHOP-030) Hết hàng → nút xám, không bấm được. Bấm nhiều lần = tăng số lượng
              (useCart.add không cho vượt quá kho). */}
        </div>
        <div className="flex flex-col items-center gap-2">
          {/* Cột mã QR: xếp dọc, căn giữa. */}
          <QRCodeSVG value={url} size={128} />
          {/* Mã QR dạng SVG (in to không vỡ). value = địa chỉ được mã hóa. size = 128 điểm ảnh.
              Chỉ có ở nhánh "có món": đang tải / không tìm thấy / lỗi thì đã return ở trên. */}
          <p className="max-w-48 text-center text-xs break-all text-slate-500">{url}</p>
          {/* Địa chỉ bằng chữ, CÙNG biến url với mã: người không quét được vẫn đọc được.
              max-w-48: rộng tối đa 12rem. break-all: địa chỉ dài thì được ngắt dòng ở bất kỳ ký tự nào
              (địa chỉ không có dấu cách nên không tự xuống dòng được). text-xs: chữ 12px. */}
        </div>
      </div>
    </div>
  );
}
