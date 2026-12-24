// QA-practice: chữ tiếng Việt cho từng trạng thái đơn, dùng chung cho 3 trang
//   (Chi tiết đơn, Đơn của tôi, Quản lý đơn của admin). Luật chuyển: docs/qa-practice-spec.md mục 4.
export const STATUS_TEXT: Record<string, string> = {
  PENDING: "Chờ thanh toán",
  PAID: "Đã thanh toán",
  SHIPPED: "Đang giao",
  DELIVERED: "Đã giao",
  CANCELLED: "Đã huỷ",
  FAILED: "Thanh toán thất bại",
};

// Admin được bấm chuyển sang đâu từ mỗi trạng thái (giống bảng TRANSITIONS ở backend).
// Frontend chỉ dùng để VẼ nút; luật thật vẫn do backend kiểm (gửi sai → 409).
export const NEXT_STATUSES: Record<string, string[]> = {
  PENDING: ["PAID", "CANCELLED"],
  PAID: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
};
