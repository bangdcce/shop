import { useEffect, useState } from "react";
import { Link } from "react-router"; // ★1
import { getJson } from "../api"; // ★2 "../" = lùi lên thư mục src
import type { Product } from "../types";

export default function ProductList() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getJson<Product[]>("/products")
      .then(setProducts)
      .catch((e: Error) => setError(e.message));
  }, []);
  if (error) return <p role="alert">API lỗi: {error}</p>;
  if (!products) return <p>Đang tải...</p>;
  return (
    <ul>
      {products.map((p) => (
        <li key={p.id}>
          <Link to={`/products/${p.id}`}>{p.name}</Link> {p.price} còn {p.stock}{" "}
          {p.stock === 0 && "Hết hàng"}
        </li>
      ))}
    </ul>
  );
}
