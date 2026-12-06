// =====================================================================================
// BỐI CẢNH: trang cho mọi địa chỉ lạ (ví dụ /abc-xyz). App.tsx: <Route path="*" element={<NotFound />} />
// Trước đây chỉ là một dòng <p> nằm thẳng trong App. Tách ra file riêng để có chỗ trang trí,
// và để App.tsx chỉ còn là "bảng URL → trang".
// =====================================================================================

import { Link } from "react-router";
// Link về trang chủ, không tải lại trang.

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      {/* py-16: đệm trên/dưới 4rem (64px) cho chữ nằm giữa vùng trống. text-center: căn giữa chữ. */}
      <p className="text-5xl font-bold text-slate-300">404</p>
      {/* text-5xl: chữ rất to (48px). text-slate-300: xám nhạt, chỉ để trang trí. */}
      <p className="mt-2 text-lg font-semibold">Trang không tồn tại</p>
      {/* mt-2: cách phía trên 8px (m = margin = lề NGOÀI, t = top). font-semibold: đậm vừa.
          Chữ này phải giữ y nguyên: test E2E not-found.spec.ts tìm đúng câu "Trang không tồn tại". */}
      <Link
        to="/"
        className="mt-4 inline-block text-sm font-medium text-indigo-600 hover:underline"
      >
        {/* inline-block: cho thẻ link nhận được mt-4 (lề trên chỉ có tác dụng với thẻ dạng khối).
            hover:underline: rê chuột thì gạch chân. */}
        ← Về danh sách
      </Link>
    </div>
  );
}
