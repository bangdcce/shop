import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ApiError, getJson } from "../api";
import type { Product } from "../types";

type Result = { id: string; product?: Product; notFound?: boolean; error?: string };

export default function ProductDetail() {
  const { id = "" } = useParams();
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    getJson<Product>(`/products/${id}`)
      .then((product) => setResult({ id, product }))
      .catch((e: Error) => {
        if (e instanceof ApiError && (e.status === 404 || e.status === 422)) {
          setResult({ id, notFound: true });
        } else {
          setResult({ id, error: e.message });
        }
      });
  }, [id]);
  const back = <Link to="/">← Về danh sách</Link>;
  if (!result || result.id !== id) return <p>Đang tải...</p>;
  if (result.notFound)
    return (
      <>
        <p role="alert">Không tìm thấy sản phẩm</p>
        {back}
      </>
    );
  if (result.error)
    return (
      <>
        <p role="alert">API lỗi: {result.error}</p>
        {back}
      </>
    );
  const p = result.product!;
  return (
    <>
      <h1>{p.name}</h1>
      <p>Giá: {p.price}</p>
      <p>
        Còn: {p.stock} {p.stock === 0 && "Hết hàng"}
      </p>
      {back}
    </>
  );
}
