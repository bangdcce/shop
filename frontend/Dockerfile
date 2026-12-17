FROM node:24-slim AS build
# Giai đoạn 1, đặt tên "build": lấy máy có sẵn Node 24 (cùng bản Node trên máy bạn: v24.22.2).
WORKDIR /app
# Mọi lệnh sau chạy trong thư mục /app của container.
COPY package.json package-lock.json ./
# Chép 2 file danh sách thư viện vào TRƯỚC code, để Docker dùng lại cache: sửa code mà không đổi thư viện thì không phải cài lại.
RUN npm ci
# Cài đúng các phiên bản ghi trong package-lock.json (ci = cài sạch, không tự nâng bản).
COPY . .
# Chép toàn bộ code frontend vào (trừ những thứ ghi trong .dockerignore).
ARG VITE_API_URL=http://127.0.0.1:8000
# Biến dùng LÚC BUILD: địa chỉ API mà trình duyệt sẽ gọi. Mặc định là cổng 8000 trên máy bạn.
ENV VITE_API_URL=$VITE_API_URL
# Đưa biến đó cho Vite đọc. Vite "in cứng" giá trị này vào file JS lúc build.
RUN npm run build
# Chạy tsc + vite build → tạo thư mục /app/dist (HTML, JS, CSS đã gom gọn).

FROM nginx:1.29-alpine
# Giai đoạn 2: máy rất nhẹ, chỉ có nginx (chương trình phát file web). Node và node_modules của giai đoạn 1 bị BỎ LẠI.
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Thay cấu hình mặc định của nginx bằng file của mình (Bước 2).
COPY --from=build /app/dist /usr/share/nginx/html
# Chỉ lấy thư mục dist từ giai đoạn "build" sang, đặt vào chỗ nginx phát file.