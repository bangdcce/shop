import { useEffect, useState } from "react";
import type { Product } from "./types";
import "./App.css";

export default function App() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/products`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setProducts)
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p role="alert">API lỗi: {error}</p>;
  if (!products) return <p>Đang tải...</p>;
  return (
    <ul>
      {products.map((p) => (
        <li key={p.id}>
          {p.name} {p.price} còn {p.stock} {p.stock === 0 && "Hết hàng"}
        </li>
      ))}
    </ul>
  );
}
