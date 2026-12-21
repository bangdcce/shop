// =====================================================================================
// BỐI CẢNH (SHOP-030): giữ giỏ hàng. Giỏ nằm ở TRÌNH DUYỆT (localStorage), không ở server:
//   - khách chưa đăng nhập vẫn bỏ hàng vào giỏ được;
//   - F5 (tải lại trang) không mất giỏ, vì localStorage còn đó.
// Server chỉ biết tới giỏ lúc bấm "Đặt hàng" (POST /orders).
//
// Ai dùng: App.tsx gọi useCart() MỘT lần rồi truyền xuống Header (số món), ProductDetail
//   (nút Thêm vào giỏ) và Cart (trang giỏ). Cùng một chỗ giữ dữ liệu → mọi nơi hiện khớp nhau.
// =====================================================================================
import { useEffect, useState } from "react";
import type { CartLine, Product } from "../lib/types";

const CART_KEY = "cart";
// Tên ngăn trong localStorage. F12 → Application → Local Storage → thấy ô "cart".

function load(): CartLine[] {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) ?? "[]");
    // localStorage chỉ giữ CHỮ → lưu dạng JSON, đọc ra thì JSON.parse thành mảng.
    // Chưa có gì (null) → dùng "[]" → giỏ rỗng.
  } catch {
    return [];
    // Ai đó sửa tay ô "cart" thành chữ hỏng → JSON.parse ném lỗi → coi như giỏ rỗng, app không sập.
  }
}

export function useCart() {
  const [lines, setLines] = useState<CartLine[]>(load);
  // load (không có ()) = React chỉ gọi hàm này LẦN ĐẦU, không gọi lại mỗi lần vẽ.

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(lines));
  }, [lines]);
  // Mỗi khi lines đổi → ghi lại vào localStorage. Một chỗ ghi duy nhất, không phải nhớ ghi ở từng hàm.

  function add(p: Product) {
    setLines((old) => {
      const found = old.find((l) => l.productId === p.id);
      if (found)
        return old.map((l) =>
          l.productId === p.id ? { ...l, quantity: Math.min(l.quantity + 1, p.stock) } : l,
        );
      // Đã có món này trong giỏ → tăng số lượng 1, nhưng không vượt quá kho.
      // { ...l, quantity: ... } = copy dòng cũ rồi đổi mỗi quantity. React cần object MỚI để biết
      //   có thay đổi (sửa thẳng l.quantity++ thì màn hình không vẽ lại).
      return [
        ...old,
        { productId: p.id, name: p.name, price: p.price, stock: p.stock, quantity: 1 },
      ];
      // Chưa có → thêm dòng mới, số lượng 1.
    });
  }

  function setQuantity(productId: number, quantity: number) {
    setLines((old) =>
      old
        .map((l) =>
          l.productId === productId
            ? { ...l, quantity: Math.max(0, Math.min(quantity, l.stock, 99)) }
            : l,
        )
        .filter((l) => l.quantity > 0),
    );
    // Kẹp số lượng trong [0, min(kho, 99)]. Về 0 → filter bỏ dòng đó ra khỏi giỏ.
    // 99 khớp với luật le=99 của backend (CartItemIn).
  }

  function clear() {
    setLines([]);
    // Gọi sau khi đặt hàng thành công.
  }

  const count = lines.reduce((sum, l) => sum + l.quantity, 0);
  // Tổng số cái trong giỏ (hiện trên Header). Ví dụ 2 áo + 4 vở = 6.
  const total = lines.reduce((sum, l) => sum + Number(l.price) * l.quantity, 0);
  // Tổng tiền TẠM TÍNH để khách xem. Number("12.50") = 12.5. Số thật là total server trả về.

  return { lines, count, total, add, setQuantity, clear };
}

export type Cart = ReturnType<typeof useCart>;
// Kiểu của object trên, để các trang khai báo prop `cart: Cart`.
