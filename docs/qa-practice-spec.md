# Đặc tả yêu cầu (spec) cho tester: 4 tính năng QA-practice

> Nhánh `feature/QA-practice` (24/12/2026). Tester viết test case **từ tài liệu này**, không đọc code.
> Mỗi luật có mã `REQ-x.y` để ghi vào cột **Requirement** trong file test case (truy vết, traceability).
> App chạy trên máy: web http://localhost:5180 · API http://127.0.0.1:8010/docs

## Dữ liệu có sẵn (database `shop_qa_dev`)

| id | Tên | Giá | Kho |
|---|---|---|---|
| 1 | Blue T-shirt | 12.50 | 10 |
| 2 | Coffee mug | 7.00 | 0 |
| 3 | Notebook | 3.25 | 42 |
| 4 | Desk | 50.00 | 6 |
| 5 | Phone case | 19.99 | 1 |
| 6 | USB cable | 9.99 | 25 |
| 7 | 50% Off Sticker | 0.50 | 100 |
| 8 | Notebook Pro | 3.25 | 0 |

Tài khoản admin: email và mật khẩu là `ADMIN_EMAIL` / `ADMIN_PASSWORD` trong `workplace/shop-qa/backend/.env`.
Tài khoản khách: tự tạo ở trang Đăng ký (dữ liệu chỉ nằm trên máy, đăng ký thoải mái).

---

## 1. Tìm kiếm và sắp xếp sản phẩm (trang chủ)

| Mã | Luật |
|---|---|
| REQ-1.1 | Ô "Tìm theo tên": hiện các sản phẩm có **tên chứa** chữ đã gõ, không phân biệt hoa thường ("MUG" tìm ra "Coffee mug"). |
| REQ-1.2 | Khoảng trắng ở 2 đầu bị bỏ qua. Ô toàn khoảng trắng = không tìm (hiện tất cả). |
| REQ-1.3 | Ký tự đặc biệt được tìm đúng nghĩa đen: gõ `%` chỉ ra sản phẩm có dấu `%` trong tên. |
| REQ-1.4 | Tối đa 50 ký tự. Ô nhập không cho gõ quá 50; gọi API với 51 ký tự → lỗi 422. |
| REQ-1.5 | Sắp xếp: Giá tăng dần (mặc định), Giá giảm dần, Tên A → Z. Hai món cùng giá thì món có id nhỏ hơn đứng trước. |
| REQ-1.6 | Tìm kiếm, giá từ, giá đến, chỉ còn hàng, sắp xếp **dùng cùng lúc** được (điều kiện "VÀ"). |
| REQ-1.7 | Không có kết quả → hiện "Không có sản phẩm phù hợp". Giá từ > giá đến → báo lỗi, form vẫn giữ để sửa. |

## 2. Đăng ký: luật mật khẩu

| Mã | Luật |
|---|---|
| REQ-2.1 | Mật khẩu dài **8 đến 64** ký tự (8 và 64 đều hợp lệ). |
| REQ-2.2 | Có ít nhất **1 chữ cái** và ít nhất **1 chữ số**. |
| REQ-2.3 | Không được có khoảng trắng (ở bất kỳ vị trí nào). |
| REQ-2.4 | Sai luật → không tạo tài khoản, vẫn ở trang Đăng ký, hiện câu lỗi đỏ dưới ô mật khẩu, **đúng nguyên văn**:<br>• dưới 8 ký tự: trình duyệt chặn trước bằng bong bóng (chưa gửi lên server); nếu gọi thẳng API: `String should have at least 8 characters`<br>• trên 64 ký tự: `String should have at most 64 characters`<br>• không có chữ số: `Value error, Password must contain at least one digit`<br>• không có chữ cái: `Value error, Password must contain at least one letter`<br>• có khoảng trắng: `Value error, Password must not contain spaces` |
| REQ-2.5 | Email phải đúng định dạng; email đã có → "Email already registered". Ô nhập lại phải khớp. |

## 3. Giỏ hàng: mã giảm giá và phí ship

**Định nghĩa:** Tạm tính = tổng (giá × số lượng). Tổng thanh toán = Tạm tính − Giảm giá + Phí ship.

| Mã | Luật |
|---|---|
| REQ-3.1 | Phí ship = **3.00** nếu Tạm tính **< 50.00**; = **0.00** nếu Tạm tính **≥ 50.00**. Mốc xét trên Tạm tính (trước giảm giá). |
| REQ-3.2 | `SAVE10`: giảm **10%** Tạm tính, cần Tạm tính **≥ 20.00**, giảm **tối đa 10.00**. Làm tròn 2 số lẻ, ≥ 0.005 thì làm tròn lên. |
| REQ-3.3 | `FLAT5`: giảm **5.00**, cần Tạm tính **≥ 30.00**. |
| REQ-3.4 | `FREESHIP`: Phí ship = 0.00, không cần mức tối thiểu. |
| REQ-3.5 | `EXPIRED24`: báo "Coupon expired". Mã không có trong danh sách: "Invalid coupon". Thiếu mức tối thiểu: "<MÃ> needs a subtotal of at least <mức>". |
| REQ-3.10 | Thông báo trên trang Giỏ hàng (dưới ô mã): mã được nhận → chữ xanh `Đã áp dụng mã <MÃ>` (mã in hoa, vd `Đã áp dụng mã SAVE10`). Mã bị từ chối → chữ đỏ, nguyên văn câu ở REQ-3.5, ô mã không được áp. Không nhập mã → không có thông báo. REQ-3.7 dùng cùng câu đỏ của REQ-3.5. |
| REQ-3.6 | Mã không phân biệt hoa thường, bỏ khoảng trắng 2 đầu. Mỗi đơn dùng **1 mã**. Tối đa 20 ký tự. |
| REQ-3.7 | Mã đang áp dụng mà giỏ thay đổi làm mất điều kiện → mã bị bỏ và hiện lý do. |
| REQ-3.8 | Đơn đã đặt lưu đúng Tạm tính, Giảm giá, Phí ship, Mã, Tổng như lúc đặt (xem ở trang chi tiết đơn). |
| REQ-3.9 | Mã sai lúc đặt hàng → không tạo đơn, kho không bị trừ. |

## 4. Trạng thái đơn hàng

| Mã | Luật |
|---|---|
| REQ-4.1 | Đơn mới: **PENDING** ("Chờ thanh toán"). |
| REQ-4.2 | Admin chuyển được: PENDING → PAID hoặc CANCELLED; PAID → SHIPPED hoặc CANCELLED; SHIPPED → DELIVERED. |
| REQ-4.3 | DELIVERED và CANCELLED là trạng thái cuối, không chuyển đi đâu nữa. SHIPPED **không** huỷ được. |
| REQ-4.4 | Khách chỉ huỷ được đơn **của mình** khi đơn đang **PENDING** (nút "Huỷ đơn" ở trang chi tiết đơn, nút chỉ hiện khi đơn PENDING; bấm nút → hộp xác nhận "Huỷ đơn #<số>?", bấm OK mới huỷ, bấm Cancel thì không đổi gì). Huỷ đơn không ở PENDING (gọi API) → `Cannot cancel an order in status <X>`. |
| REQ-4.5 | Huỷ đơn → số lượng từng món được **cộng trả lại kho**. |
| REQ-4.6 | Chuyển sai luật → lỗi 409 "Cannot change status from X to Y", trạng thái giữ nguyên. |
| REQ-4.7 | Trang "Quản lý đơn" chỉ admin vào được; lọc theo trạng thái; khách gọi API này → 403. |
| REQ-4.8 | Khách không xem / huỷ được đơn của người khác (trả 404; trên web hiện `Không tìm thấy đơn hàng`). |

## API (để test bằng Postman / Swagger ở /docs)

| Method | Đường dẫn | Cần đăng nhập |
|---|---|---|
| GET | `/products?q=&min_price=&max_price=&in_stock=&sort=` | Không |
| POST | `/auth/register` `{email, password}` | Không |
| POST | `/orders/quote` `{items:[{product_id, quantity}], coupon_code}` | Không |
| POST | `/orders` `{items, payment_method:"cash", coupon_code}` | Khách |
| GET | `/orders/mine`, `/orders/{id}` | Khách |
| POST | `/orders/{id}/cancel` | Khách (chủ đơn) |
| GET | `/orders?status=` | Admin |
| PATCH | `/orders/{id}/status` `{status}` | Admin |
