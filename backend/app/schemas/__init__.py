# =====================================================================================
# TẦNG SCHEMA (DTO = Data Transfer Object): hình dạng dữ liệu ĐI QUA MẠNG (JSON vào / JSON ra).
#   auth.py → UserIn, UserOut, Token      product.py → ProductIn      order.py → OrderIn, OrderOut...
#
# Khác model (app/models/) ở đâu:
#   - Model  = một BẢNG trong database (class ...(SQLModel, table=True)).
#   - Schema = một gói JSON (class ...(BaseModel)). Không có bảng nào tương ứng.
# Vì sao tách: bảng User có hashed_password. Nếu API trả thẳng object User thì bản mã hóa mật
#   khẩu lộ ra JSON. UserOut chỉ có id/email/role → không bao giờ lộ.
#   Và khách không được tự gửi "id" hay "role": "admin" khi đăng ký → UserIn không có các ô đó.
# (Java: Entity (@Entity) vs DTO.)
#
# Quy ước tên: ...In = JSON khách GỬI LÊN, ...Out = JSON API TRẢ VỀ.
# Pydantic KIỂM dữ liệu vào: sai kiểu / sai luật → FastAPI tự trả 422, hàm của mình không chạy.
# =====================================================================================
