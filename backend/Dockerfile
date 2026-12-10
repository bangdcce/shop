FROM python:3.14-slim
# Bắt đầu từ image có sẵn trên Docker Hub: Linux (Debian) rút gọn + Python 3.14.
COPY --from=ghcr.io/astral-sh/uv:0.12.7 /uv /bin/uv
# Chép file chạy "uv" từ image chính thức của uv vào /bin/uv trong hộp mình.
WORKDIR /app
# Từ đây, mọi lệnh chạy trong thư mục /app của hộp (tự tạo nếu chưa có). Giống `cd /app`.

ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
# ENV = đặt biến môi trường bên trong hộp.
# UV_COMPILE_BYTECODE=1: dịch sẵn file Python lúc build → lúc chạy API khởi động nhanh hơn.
# UV_LINK_MODE=copy: bảo uv chép file thư viện thay vì tạo "đường tắt" (trong Docker đường tắt không dùng được, uv sẽ in cảnh báo).

COPY pyproject.toml uv.lock ./
# Chép RIÊNG 2 file danh sách thư viện vào /app (dấu ./ = thư mục hiện tại, tức /app).

RUN uv sync --frozen --no-dev --no-install-project
# RUN = chạy một lệnh lúc BUILD. Ở đây: cài thư viện vào /app/.venv (thư viện cho Linux, đúng loại).
# --frozen: cài ĐÚNG phiên bản ghi trong uv.lock, không tự nâng cấp (giống npm ci).
# --no-dev: bỏ thư viện chỉ dùng để test (pytest, hypothesis): production không cần.
# --no-install-project: chỉ cài thư viện, CHƯA cài code shop (code chưa được chép vào).

COPY . .
# Chép mọi thứ trong backend/ (trừ những gì .dockerignore cấm) vào /app.
# Dấu . thứ nhất = thư mục trên máy bạn (backend). Dấu . thứ hai = thư mục hiện tại trong hộp (/app).

RUN useradd --create-home app
# Tạo một người dùng thường tên "app" trong hộp.

USER app
# Từ đây trở xuống (kể cả lúc chạy API), dùng người "app", KHÔNG dùng root.

EXPOSE 8000
# Ghi chú cho người đọc: API trong hộp nghe cổng 8000. Dòng này KHÔNG tự mở cổng ra máy bạn (việc đó là -p ở lệnh docker run).

CMD ["/app/.venv/bin/uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
# CMD = lệnh chạy khi `docker run`. RUN chạy lúc BUILD, còn CMD chạy lúc CHẠY: hai lúc khác nhau.
# /app/.venv/bin/uvicorn: chương trình uvicorn mà dòng 6 đã cài vào hộp.
# app.main:app: file app/main.py, biến tên app (giống lệnh bạn vẫn gõ ở máy).
# --host 0.0.0.0: nghe trên mọi địa chỉ CỦA HỘP (giải thích ngay dưới).