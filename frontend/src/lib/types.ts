// =====================================================================================
// BỐI CẢNH: file này mô tả HÌNH DẠNG dữ liệu mà backend gửi về.
// Backend (Python) gửi chữ JSON. JavaScript đọc JSON xong thì được một object, nhưng TypeScript
// KHÔNG biết object đó có những ô nào. Các "type" dưới đây là lời hứa: "API trả về object có
// đúng các ô này". Nhờ vậy, gõ `p.` thì VS Code gợi ý name/price/stock, và gõ sai `p.prise` thì
// báo đỏ ngay.
//
// Chú ý: type chỉ tồn tại lúc VIẾT code. Khi chạy trong trình duyệt nó biến mất, không kiểm
// gì cả. Nếu backend đổi tên ô mà mình không sửa ở đây, TypeScript không biết, và trang sẽ lỗi.
// So với Java: giống một class chỉ có field (DTO/record), không có method.
// =====================================================================================

export type Product = {
  // `export`: cho file khác import được (ProductList, ProductDetail đều dùng).
  // `type Product = {...}`: đặt tên Product cho một hình dạng object.
  // Khớp với class Product trong backend/app/models.py.
  id: number;
  // Số thứ tự do database tự đánh: 1 = Blue T-shirt, 2 = Coffee mug, 3 = Notebook.
  name: string;
  // Tên món, ví dụ "Coffee mug".
  price: string;
  // GIÁ LÀ CHỮ, không phải số. API gửi "7.00" (có ngoặc kép).
  // Vì sao: Python dùng Decimal (số tiền chính xác tuyệt đối). JSON không có kiểu Decimal, nên
  // FastAPI gửi nó dạng chữ để không mất số lẻ. Nếu đổi sang number của JavaScript thì 0.1 + 0.2
  // ra 0.30000000000000004: sai với tiền. Ghi trong docs/decisions.md (29/11).
  stock: number;
  // Số hàng còn trong kho, ví dụ 0 → trang hiện "Hết hàng".
};

export type User = {
  // Hình dạng dữ liệu của GET /auth/me (backend: class UserOut trong models.py).
  // Chạy thật ngày 30/11: {"id":2,"email":"...@shopdemo.vn","role":"customer"}
  id: number;
  // Số thứ tự người dùng trong bảng user.
  email: string;
  // Email dùng để đăng nhập. Header hiện "Xin chào <email>".
  role: string;
  // "customer" (khách) hoặc "admin". SHOP-015 dùng ô này để ẩn trang admin với khách.
  // Không có mật khẩu ở đây: backend không bao giờ gửi mật khẩu (kể cả bản đã mã hóa) ra ngoài.
};

// ===== SHOP-030: giỏ hàng + đơn hàng =====

export type CartLine = {
  // Một dòng trong giỏ, lưu ở localStorage của trình duyệt.
  productId: number;
  name: string;
  price: string;
  // Tên và giá CHỈ để hiển thị. Lúc đặt hàng, frontend chỉ gửi productId + quantity;
  //   server tự lấy giá thật trong database (khách sửa giá ở đây cũng vô ích).
  stock: number;
  // Kho lúc bấm "Thêm vào giỏ": để nút + không cho vượt quá. Server vẫn kiểm lại lần cuối.
  quantity: number;
};

export type PaymentMethod = "cash" | "momo";
// Chỉ 2 giá trị này, khớp với Literal["cash", "momo"] ở backend (models.py OrderIn).

export type OrderItem = {
  product_id: number;
  name: string;
  unit_price: string;
  quantity: number;
};

export type Order = {
  // Khớp với OrderOut ở backend. Tên ô dùng snake_case vì JSON từ Python trả về như vậy.
  id: number;
  user_email?: string | null;
  // QA-practice: chỉ có ở danh sách đơn của admin.
  subtotal: string;
  discount: string;
  shipping_fee: string;
  coupon_code: string | null;
  // QA-practice: bảng tiền (tạm tính, giảm giá, ship, mã đã dùng).
  total: string;
  payment_method: PaymentMethod;
  status: string;
  created_at: string;
  items: OrderItem[];
  pay_url: string | null;
  // MoMo: link trang thanh toán. Tiền mặt: null.
};

// QA-practice: kết quả POST /orders/quote (xem trước tiền trong giỏ).
export type Quote = {
  subtotal: string;
  discount: string;
  shipping_fee: string;
  total: string;
  coupon_code: string | null;
};

// QA-practice: các trạng thái đơn (xem docs/qa-practice-spec.md mục 4).
export type OrderStatus = "PENDING" | "PAID" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "FAILED";
