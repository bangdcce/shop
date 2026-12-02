// =====================================================================================
// BỐI CẢNH: trang một món, địa chỉ /products/:id (ví dụ /products/2 = Coffee mug).
// App.tsx có <Route path="/products/:id" element={<ProductDetail />} />.
//
// Dòng chảy: URL /products/2 → useParams cho id = "2" → GET /products/2
//   → backend (routes/products.py, get_product_by_id) tìm trong database
//   → có: 200 {"id":2,"name":"Coffee mug","price":"7.00","stock":0}
//   → không có: 404 {"detail":"Product not found"}
//   → id không phải số (/products/abc): 422 (FastAPI không đổi được "abc" thành int)
//
// Trang phải phân biệt 3 trường hợp: có món / không có món (404, 422) / máy chủ hỏng (mất mạng).
// =====================================================================================
import { QRCodeSVG } from "qrcode.react";
// (SHOP-016) Component vẽ mã QR từ thư viện qrcode.react 4.2.0 (đã kiểm bằng npm view: hỗ trợ React 19).
// `npm install` ghi thư viện vào package.json + package-lock.json, nên máy khác `npm install` ra đúng bản này.
import { useEffect, useState } from "react";
// useState: ô nhớ kết quả. useEffect: gọi API sau khi vẽ, gọi lại khi id đổi.
import { Link, useParams } from "react-router";
// Link: link về danh sách. useParams: đọc phần :id trên URL.
import { ApiError, getJson } from "../api";
// Loại lỗi ApiError (để đọc status 404/422) và hàm gọi API.
import type { Product } from "../types";
// Kiểu Product.

type Result = { id: string; product?: Product; notFound?: boolean; error?: string };
// Kiểu riêng của file này: kết quả của MỘT lần tải. Dấu ? = ô không bắt buộc.
//   Thành công: { id: "2", product: {...} }
//   Không có:   { id: "999", notFound: true }
//   Hỏng:       { id: "2", error: "Failed to fetch" }
// Vì sao cất cả id: để biết kết quả này là của món NÀO (xem dòng `result.id !== id` bên dưới).

export default function ProductDetail() {
  const { id = "" } = useParams();
  // Destructuring OBJECT kèm giá trị mặc định:
  //   useParams() trả về object các chỗ trống trên URL. URL /products/2 → { id: "2" }.
  //   `{ id }` = lấy ô id ra thành biến id.
  //   `= ""` = nếu không có ô id (undefined) thì dùng "" để id luôn là chữ.
  //   Viết dài: const params = useParams(); const id = params.id ?? "";
  // Chú ý: id LUÔN là chữ ("2"), không phải số 2. Mọi thứ trên URL đều là chữ.
  const [result, setResult] = useState<Result | null>(null);
  // Ô nhớ kết quả. null = chưa có gì (đang tải lần đầu).

  useEffect(() => {
    // Chạy sau khi vẽ, và mỗi khi id đổi.
    getJson<Product>(`/products/${id}`)
      // GET http://127.0.0.1:8000/products/2
      .then((product) => setResult({ id, product }))
      // Thành công: cất { id: "2", product: {...} }. `{ id, product }` là viết tắt của
      //   { id: id, product: product } (tên ô trùng tên biến).
      .catch((e: Error) => {
        if (e instanceof ApiError && (e.status === 404 || e.status === 422)) {
          // 404 (không có id 999) và 422 (id "abc" không phải số): với khách đều là "không có món này".
          setResult({ id, notFound: true });
        } else {
          // Còn lại: mất mạng / backend tắt. Phải hiện KHÁC, để khách biết là máy chủ hỏng,
          //   không phải món không tồn tại (AC4 của SHOP-012).
          setResult({ id, error: e.message });
        }
      });
  }, [id]);
  // [id]: từ /products/1 sang /products/2 (cùng một component), id đổi → gọi API lại.
  //   Thiếu id ở đây thì đổi món mà trang vẫn hiện món cũ.
  const back = <Link to="/">← Về danh sách</Link>;
  // Cất sẵn link quay lại vào một biến, vì 3 trường hợp bên dưới đều dùng. JSX cũng chỉ là một giá trị.
  if (!result || result.id !== id) return <p>Đang tải...</p>;
  // Chưa có kết quả → "Đang tải...".
  // `result.id !== id`: kết quả đang có là của món KHÁC (vừa đổi từ /products/1 sang /products/2,
  //   API mới chưa trả lời) → cũng coi là đang tải, để không hiện tên món cũ dưới URL mới.
  if (result.notFound)
    return (
      // Không có món: câu báo + link về.
      <>
        <p role="alert">Không tìm thấy sản phẩm</p>
        {back}
      </>
    );
  if (result.error)
    return (
      // Máy chủ hỏng: câu khác hẳn, kèm lý do, ví dụ "API lỗi: Failed to fetch".
      <>
        <p role="alert">API lỗi: {result.error}</p>
        {back}
      </>
    );
  const p = result.product!;
  // Tới đây chắc chắn có product. Dấu "!" nói với TypeScript "không phải undefined, tôi chắc".
  //   (TypeScript không tự suy ra được, vì product là ô không bắt buộc trong kiểu Result.)
  const url = `${window.location.origin}/products/${p.id}`;
  // (SHOP-016) Địa chỉ mà mã QR chứa, ví dụ "http://localhost:5173/products/2".
  // window.location.origin = "giao thức + tên máy + cổng" của trang ĐANG MỞ: lên Vercel (SHOP-018) nó
  //   tự thành "https://<tên>.vercel.app", không phải sửa code (AC2: không viết cứng localhost).
  // p.id (số từ API), KHÔNG phải id (chữ trên URL). Review 02/12: mở /products/02 thì API vẫn trả
  //   Coffee mug (Python đổi "02" thành 2), nhưng mã QR lại chứa ".../products/02" → cùng một món mà
  //   có 2 mã khác nhau. p.id luôn là 2 → mỗi món đúng MỘT mã.
  return (
    <>
      <h1>{p.name}</h1>
      {/* Tên món, chữ to. */}
      <p>Giá: {p.price}</p>
      {/* Giá dạng chữ "7.00" (xem lý do trong types.ts). */}
      <p>
        Còn: {p.stock} {p.stock === 0 && "Hết hàng"}
      </p>
      {/* Số còn lại; thêm "Hết hàng" chỉ khi stock là 0. */}
      <QRCodeSVG value={url} size={128} />
      {/* Vẽ mã QR bằng SVG (hình vẽ bằng chữ, in to không vỡ). value = chữ được mã hóa (địa chỉ),
          size = 128 điểm ảnh. Mã chỉ có ở nhánh "có món" này: lúc đang tải / không tìm thấy / lỗi
          thì hàm đã return ở trên, nên không bao giờ vẽ mã cho món không có (AC3). */}
      <p>{url}</p>
      {/* In địa chỉ bằng chữ, dùng CÙNG biến url với mã: người không quét được vẫn đọc được, tester
          so được với kết quả camera (AC4), và hai thứ không bao giờ lệch nhau. */}
      {back}
    </>
  );
}
