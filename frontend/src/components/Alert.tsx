// =====================================================================================
// BỐI CẢNH: hộp báo lỗi dùng chung. Trước đây mỗi trang tự viết <p role="alert">...</p>.
// Giờ có màu (đỏ / vàng) thì 6 chỗ phải lặp cùng một dãy class dài → gom vào MỘT component.
// Sửa màu ở đây là mọi trang đổi theo. Java: giống tách một method dùng chung.
// role="alert" VẪN giữ: trình đọc màn hình đọc ngay câu này, và test E2E tìm bằng getByRole("alert").
// =====================================================================================

import type { ReactNode } from "react";
// ReactNode = "bất cứ thứ gì vẽ được": chữ, số, thẻ JSX, hoặc nhiều thẻ.

const COLORS = {
  // Bảng màu theo loại. `as const` ở cuối = các giá trị này cố định, TypeScript biết đúng 2 khóa.
  error: "border-red-200 bg-red-50 text-red-700",
  // Lỗi: viền đỏ nhạt (200), nền đỏ rất nhạt (50), chữ đỏ đậm (700).
  //   Số càng lớn màu càng đậm: 50 gần trắng, 900 gần đen.
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  // Cảnh báo (ví dụ "Phiên đăng nhập đã hết hạn"): màu hổ phách (vàng cam).
} as const;

export default function Alert({
  children,
  kind = "error",
}: {
  children: ReactNode;
  kind?: keyof typeof COLORS;
}) {
  // children: phần nằm GIỮA thẻ mở và thẻ đóng. <Alert>Sai mật khẩu</Alert> → children = "Sai mật khẩu".
  // kind = "error": không truyền kind thì mặc định là "error".
  // `keyof typeof COLORS` = "error" | "warning": chỉ cho phép 2 chữ này, gõ "eror" là VS Code báo đỏ.
  return (
    <p role="alert" className={`rounded-lg border px-4 py-3 text-sm ${COLORS[kind]}`}>
      {/* className dạng `...${...}`: chuỗi template, ghép phần cố định với màu theo kind.
          rounded-lg: bo góc. border: có viền 1px (màu viền nằm trong COLORS).
          px-4 py-3: đệm 16px / 12px. text-sm: chữ 14px. */}
      {children}
    </p>
  );
}
