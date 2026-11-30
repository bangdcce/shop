import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router"; // ★1
import { ApiError, getJson } from "../api"; // ★2 "../" = lùi lên thư mục src
import type { Product } from "../types";

export default function ProductList() {
  const [params, setParams] = useSearchParams();
  const query = params.toString();

  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getJson<Product[]>(`/products?${query}`)
      .then((list) => {
        setProducts(list);
        setError(null);
      })
      .catch((e: Error) => {
        setProducts(null);
        if (e instanceof ApiError && e.status === 400) setError(e.message);
        else if (e instanceof ApiError && e.status === 422) setError("Giá không hợp lệ");
        else setError(`API lỗi: ${e.message}`);
      });
  }, [query]);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const next = new URLSearchParams();
    const min = form.get("min_price")?.toString().trim();
    const max = form.get("max_price")?.toString().trim();

    if (min) next.set("min_price", min); // (G) ô trống thì KHÔNG ghi lên URL
    if (max) next.set("max_price", max);
    if (form.get("in_stock")) next.set("in_stock", "true"); // tick thì mới ghi; không tick thì bỏ
    setParams(next); // ghi URL → useEffect chạy lại
  }
  return (
    <>
      {/* key={query}: URL đổi (Back, Xóa lọc) → React dựng form mới → defaultValue đọc lại URL */}
      <form key={query} onSubmit={onSubmit}>
        <input
          type="number"
          name="min_price"
          placeholder="Giá từ"
          step="0.01"
          defaultValue={params.get("min_price") ?? ""}
        />{" "}
        {/* (H) điền lại từ URL */}
        <input
          type="number"
          name="max_price"
          placeholder="Giá đến"
          step="0.01"
          defaultValue={params.get("max_price") ?? ""}
        />
        <label>
          <input
            type="checkbox"
            name="in_stock"
            defaultChecked={params.get("in_stock") === "true"}
          />{" "}
          Chỉ còn hàng
        </label>
        <button type="submit">Lọc</button>
        <Link to="/">Xóa lọc</Link> {/* AC5 */}
      </form>

      {error && <p role="alert">{error}</p>}
      {!error && products === null && <p>Đang tải...</p>}
      {!error && products !== null && products.length === 0 && <p>Không có sản phẩm phù hợp</p>}
      {!error && products !== null && products.length > 0 && (
        <ul>
          {products.map((p) => (
            <li key={p.id}>
              <Link to={`/products/${p.id}`}>{p.name}</Link> {p.price} còn {p.stock}{" "}
              {p.stock === 0 && "Hết hàng"}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
