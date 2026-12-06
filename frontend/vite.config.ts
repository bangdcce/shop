// =====================================================================================
// BỐI CẢNH: cấu hình Vite (công cụ chạy `npm run dev` và `npm run build`).
// Vite đọc các file .tsx/.css trong src/, dịch và gom chúng lại thành file JS/CSS mà trình duyệt hiểu.
// "plugin" = phần cắm thêm, dạy Vite làm thêm một việc.
// =====================================================================================

import tailwindcss from "@tailwindcss/vite";
// Plugin của Tailwind CSS v4. Việc của nó: đọc mọi file trong src/, tìm các tên class như
//   "bg-white", "p-4", "text-sm"..., rồi CHỈ sinh ra CSS cho đúng những class đã dùng.
//   Không dùng class nào thì không có dòng CSS nào cho class đó → file CSS cuối cùng rất nhỏ.
import react from "@vitejs/plugin-react";
// Plugin React: dạy Vite hiểu cú pháp JSX (<div>...</div> nằm trong code TypeScript).
import { defineConfig } from "vite";
// defineConfig: khai báo cấu hình, giúp VS Code gợi ý được từng ô.

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Bật 2 plugin. Thứ tự không quan trọng ở đây.
  //   Thiếu tailwindcss(): các class như "bg-white" vẫn nằm trong HTML nhưng không có CSS nào
  //   → trang trắng trơn, không màu, không khoảng cách.
});
