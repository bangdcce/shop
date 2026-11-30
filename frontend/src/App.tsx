import { Route, Routes } from "react-router";
import ProductDetail from "./pages/ProductDetail";
import ProductList from "./pages/ProductList";
import "./App.css";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<ProductList />} />
      <Route path="/products/:id" element={<ProductDetail />} />
      <Route path="*" element={<p>Trang không tồn tại</p>} />
    </Routes>
  );
}
