// =====================================================================================
// BỐI CẢNH: trang /admin/products/new (SHOP-015). Admin gõ Tên / Giá / Số lượng, bấm "Lưu".
//
// Đường đi của một lần bấm "Lưu":
//   1. Trang đọc 3 ô (FormData) → gọi postJson("/products", {...}, token)   (api.ts)
//   2. Trình duyệt gửi: POST http://127.0.0.1:8000/products
//        header  Content-Type: application/json
//        header  Authorization: Bearer <token admin>
//        body    {"name":"Pen","price":"1.50","stock":"5"}
//   3. Backend (routes/products.py, hàm add_product) làm 3 bước, theo thứ tự:
//        a. AdminUser (security.py): có token không? (không → 401) Có phải admin không? (không → 403)
//        b. ProductIn (models.py) kiểm dữ liệu: tên 1–100 ký tự, giá > 0 và tối đa 2 số lẻ,
//           số lượng >= 0. Sai → 422 kèm DANH SÁCH lỗi từng ô.
//        c. Lưu vào database → trả 201 + món mới có id do database cấp: {"id":7,"name":"Pen",...}
//   4. Trang nhận kết quả:
//        201 → chuyển sang /products/7 (trang chi tiết SHOP-012)
//        422 → hiện lỗi NGAY DƯỚI từng ô sai
//        403 → "Bạn không có quyền thêm sản phẩm"
//        401 → token hết hạn → App đá về /login
//        mất mạng → "API lỗi: Failed to fetch"
//
// TRƯỚC KHI có form: trang phải biết người đang xem là ai. Có 4 trường hợp (AC4):
//   không có token                → "Hãy đăng nhập bằng tài khoản admin" + link
//   có token, user CHƯA có         → "Đang kiểm tra quyền..." (đang chờ GET /auth/me trả lời)
//   user là khách (customer)       → "Bạn không có quyền thêm sản phẩm"
//   user là admin                  → hiện form
// =====================================================================================

import { useRef, useState } from "react";
// useState: ô nhớ của component. Trang này có 3 ô: đang lưu?, lỗi chung, lỗi từng ô.
// useRef: một "ô nhớ KHÔNG vẽ lại". Dùng làm khóa chống bấm 2 lần. Giải thích ở chỗ dùng (lockRef).
import { Link, useNavigate } from "react-router";
// Link: link "Đăng nhập" (người bấm). useNavigate: tự chuyển sang trang chi tiết sau khi tạo xong.
import Alert from "../components/Alert";
// Hộp báo lỗi đỏ, role="alert".
import { ApiError, postJson } from "../lib/api";
// ApiError: để đọc status (401/403/422) và fieldErrors. postJson: gửi POST JSON kèm token.
import type { Product, User } from "../lib/types";
// Chỉ lấy KIỂU: Product (món API trả về sau khi tạo), User (người đang đăng nhập).

export default function AdminNewProduct({
  token,
  user,
  onExpired,
}: {
  token: string | null;
  // Token App đang giữ. null = chưa đăng nhập.
  user: User | null;
  // Người dùng App đã hỏi được từ /auth/me. null = chưa đăng nhập HOẶC chưa hỏi xong.
  onExpired: () => void;
  // Hàm expireSession của App. Trang gọi nó khi API trả 401. `() => void` = hàm không nhận gì,
  //   không trả gì.
}) {
  // Destructuring object ngay ở tham số (giống Login.tsx): App vẽ
  //   <AdminNewProduct token={token} user={user} onExpired={expireSession} />
  //   React gom thành props = { token: "eyJ...", user: {...}, onExpired: <hàm> } rồi tách ra 3 biến.
  const navigate = useNavigate();
  // Hàm chuyển trang bằng code.
  const [saving, setSaving] = useState(false);
  // Ô nhớ "đang lưu?". false lúc đầu. true trong lúc chờ API trả lời.
  // Dùng cho bẫy số 5 (AC5): khi true thì nút "Lưu" bị khóa và đổi chữ thành "Đang lưu...".
  // Không ghi <boolean>: TypeScript tự đoán kiểu từ giá trị đầu false.
  const lockRef = useRef(false);
  // KHÓA THẬT chống bấm nhiều lần (bẫy số 5). lockRef.current = true khi đang gửi.
  // VÌ SAO CÓ `saving` RỒI MÀ VẪN CẦN CÁI NÀY (Tech Lead thử thật 01/12):
  //   setSaving(true) KHÔNG đổi giá trị ngay. Nó chỉ HẸN React vẽ lại. Trước lần vẽ đó, nút vẫn
  //   chưa bị khóa, và biến `saving` trong onSubmit vẫn là false. Thử bấm "Lưu" 3 lần liền trong cùng
  //   một khoảnh khắc: ngay sau cú bấm đầu, nút vẫn `disabled: false` → cả 3 cú đều gửi → database
  //   có 3 món Pen (id 7, 8, 9).
  //   useRef thì khác: lockRef.current = true đổi NGAY LẬP TỨC, như gán một biến bình thường. Cú
  //   bấm thứ 2 đọc thấy true ngay → dừng.
  // Vì sao không dùng biến thường `let locked = false`: mỗi lần vẽ lại, React gọi lại cả hàm
  //   AdminNewProduct, biến thường bị tạo lại thành false. useRef thì React GIỮ qua mọi lần vẽ
  //   (giống useState), nhưng đổi nó không làm vẽ lại (khác useState).
  // Vậy: lockRef để CHẶN (nhanh, đúng tuyệt đối), saving để HIỆN "Đang lưu..." (cần vẽ lại).
  // Java: giống một field `boolean locked` của object, đổi là có ngay. (Java có AtomicBoolean
  //   cho nhiều luồng; trình duyệt chạy một luồng nên không cần.)
  const [error, setError] = useState<string | null>(null);
  // Ô nhớ lỗi CHUNG (không thuộc ô nào): 403, API chết... null = không có lỗi.
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  // Ô nhớ lỗi TỪNG Ô (422): { name: "...", price: "...", stock: "..." }. {} = không ô nào sai.
  // Vì sao tách khỏi `error`: lỗi 422 phải hiện DƯỚI đúng ô của nó (AC3), còn 403 thì hiện một câu
  //   chung ở trên form. Hai loại hiện ở hai chỗ khác nhau → hai ô nhớ.

  if (!token) {
    // TRƯỜNG HỢP 1: không có token = chưa đăng nhập (AC4).
    // Dòng `if` này nằm SAU mọi useState. Luật của React: các hook (useState, useNavigate...) phải
    //   được gọi ĐỦ và ĐÚNG THỨ TỰ mỗi lần vẽ. Đặt `return` trước một hook thì có lần vẽ gọi 3 hook,
    //   có lần gọi 4 → React lẫn lộn ô nhớ của nhau. Vì vậy: hook trước, `if ... return` sau.
    return (
      <Alert kind="warning">
        Hãy đăng nhập bằng tài khoản admin.{" "}
        <Link to="/login" className="font-medium underline">
          Đăng nhập
        </Link>
      </Alert>
    );
    // Trả về câu báo (Alert màu vàng, vẫn có role="alert") + link, KHÔNG vẽ form.
    // {" "}: một dấu cách thật trước link (JSX bỏ dấu cách khi xuống dòng). underline: gạch chân link.
  }
  if (!user) return <p className="text-slate-500">Đang kiểm tra quyền...</p>;
  // TRƯỜNG HỢP 2: CÓ token nhưng CHƯA có user (bẫy số 4).
  // Chuyện xảy ra khi nhấn F5 trên trang này:
  //   lần vẽ 1: token đọc ngay từ localStorage → có. user = null vì GET /auth/me CHƯA trả lời.
  //   lần vẽ 2 (vài phần nghìn giây sau trên máy, khoảng 0.4 giây trên Render): user mới có.
  // Nếu bỏ dòng này, lần vẽ 1 rơi xuống dòng dưới (user?.role !== "admin" → đúng) → hiện "Bạn
  //   không có quyền" với chính ADMIN, rồi chớp sang form. Tệ hơn: nếu API chậm, admin tưởng mình
  //   mất quyền. Nên phải có trạng thái thứ ba: "đang kiểm".
  // Nhận ra "đang kiểm" bằng 2 ô: token có (đã qua if ở trên) + user chưa có = App đang hỏi API.
  if (user.role !== "admin") return <Alert>Bạn không có quyền thêm sản phẩm</Alert>;
  // TRƯỜNG HỢP 3: đã biết user, nhưng là khách (role "customer") → không vẽ form (AC4).
  // Đây chỉ là để khách thấy câu dễ hiểu. Nếu khách gọi API bằng tay, backend vẫn trả 403.
  // TỪ ĐÂY TRỞ XUỐNG: chắc chắn là admin → vẽ form (TRƯỜNG HỢP 4).

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    // Chạy khi bấm "Lưu" (hoặc Enter trong một ô).
    e.preventDefault();
    // Chặn việc trình duyệt tải lại cả trang khi gửi form (giống SHOP-013, SHOP-014).
    if (lockRef.current) return;
    // Đang gửi rồi → dừng, KHÔNG gửi thêm POST nào (bẫy số 5, AC5).
    //   Chặn ở đây chứ không chỉ dựa vào `disabled` trên nút, vì 2 lý do:
    //   1. `disabled` chỉ có hiệu lực SAU khi React vẽ lại (xem giải thích ở lockRef).
    //   2. Nhấn Enter trong một ô cũng gửi form, không đi qua nút.
    lockRef.current = true;
    // Khóa NGAY. Cú bấm tiếp theo (dù chỉ sau 1 phần nghìn giây) sẽ dừng ở dòng trên.
    const form = new FormData(e.currentTarget);
    // Đọc giá trị mọi ô có `name` trong form. e.currentTarget = chính thẻ <form>.
    const data = {
      // Object sẽ được gửi lên API (postJson đổi nó thành chữ JSON).
      name: form.get("name")?.toString() ?? "",
      // Ô Tên. Ví dụ "Pen". Không có ô → "" (luôn là chữ).
      price: form.get("price")?.toString() ?? "",
      // Ô Giá, ví dụ "1.50". Gửi dạng CHỮ, không đổi sang số:
      //   1. API nhận chữ "1.50" và tự đổi thành Decimal (chạy thật: 201).
      //   2. Đổi sang number của JavaScript thì có thể mất độ chính xác của tiền (0.1 + 0.2 =
      //      0.30000000000000004). Giá trong app này luôn đi dạng chữ (docs/decisions.md, 29/11).
      stock: form.get("stock")?.toString() ?? "",
      // Ô Số lượng, ví dụ "5". API tự đổi chữ "5" thành số nguyên 5 (chạy thật: 201).
      //   Để trống thì gửi "" → API trả 422 "unable to parse string as an integer" → hiện dưới ô.
    };
    setSaving(true);
    // Bật "đang lưu": nút khóa lại, chữ đổi thành "Đang lưu...".
    setError(null);
    // Xóa lỗi chung của lần bấm trước.
    setFieldErrors({});
    // Xóa lỗi từng ô của lần bấm trước. Nhờ vậy sửa xong một ô rồi Lưu lại thì lỗi cũ biến mất (AC3).
    postJson<Product>("/products", data, token!)
      // Gửi POST /products. Kết quả: Promise<Product> (lát nữa có món mới, hoặc ném lỗi).
      // `token!`: dấu ! nói với TypeScript "chỗ này chắc chắn không null". Đúng vậy: dòng `if
      //   (!token) return` ở trên đã chặn trường hợp null. Nhưng TypeScript không nhớ điều đó bên
      //   trong một hàm con (onSubmit), nên phải nói rõ.
      .then((p) => navigate(`/products/${p.id}`))
      // 201: p = {"id":7,"name":"Pen","price":"1.50","stock":5} → chuyển sang /products/7.
      //   Trang chi tiết (SHOP-012) tự gọi GET /products/7 và hiện Pen, giá 1.50.
      // Không cần mở khóa (lockRef, saving): trang này bị gỡ khỏi màn hình khi chuyển trang. Lần sau
      //   vào lại /admin/products/new là một trang mới, khóa bắt đầu lại từ false.
      .catch((err: Error) => {
        // Có lỗi. Kiểm từng loại, theo thứ tự:
        lockRef.current = false;
        // Mở khóa thật, để admin sửa rồi bấm Lưu lại được. Quên dòng này: lỗi một lần là form khóa
        //   vĩnh viễn, bấm gì cũng không gửi.
        setSaving(false);
        // Nút hết xám, chữ về lại "Lưu".
        if (err instanceof ApiError && err.status === 401) return onExpired();
        // 401: token hết hạn đúng lúc đang điền form → App xóa token và đá về /login (AC6).
        // `return onExpired()`: gọi hàm rồi dừng luôn, không chạy các dòng dưới.
        if (err instanceof ApiError && err.status === 403)
          return setError("Bạn không có quyền thêm sản phẩm");
        // 403 "Admins only": tài khoản không phải admin. (Bình thường không tới đây được, vì trang
        //   đã chặn khách ở trên. Nhưng role có thể bị đổi trong database khi admin đang mở form.)
        if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0)
          return setFieldErrors(err.fieldErrors);
        // 422 có lỗi theo ô: { name: "...", price: "..." } → hiện dưới từng ô.
        // Object.keys(x): danh sách các khóa của object, ví dụ ["name","price"]. length > 0 = có ít
        //   nhất một ô sai.
        setError(err instanceof ApiError ? err.message : `API lỗi: ${err.message}`);
        // Mọi lỗi còn lại:
        //   ApiError khác (ví dụ 500) → câu API gửi, hoặc "HTTP 500".
        //   Không phải ApiError = không có trả lời (backend tắt) → "API lỗi: Failed to fetch".
        // Form vẫn còn trên trang, chữ trong ô vẫn còn (AC6).
      });
  }

  return (
    <div className="mx-auto max-w-lg space-y-4">
      {/* max-w-lg: rộng tối đa 32rem (512px). mx-auto: căn giữa. space-y-4: các con cách nhau 16px. */}
      <h1 className="text-2xl font-bold">Thêm sản phẩm</h1>
      {error && <Alert>{error}</Alert>}
      {/* Lỗi chung (403, API chết). Cổng &&: có chữ thì vẽ, null thì không vẽ gì. */}
      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {/* Gửi form → chạy onSubmit ở trên. Form là một thẻ trắng, các ô cách nhau 16px.
            CHỮ TRONG Ô CÓ BỊ MẤT KHI LỖI KHÔNG? Không. Các ô ở đây là "uncontrolled": trình duyệt tự
            giữ chữ trong ô. React chỉ vẽ lại phần lỗi, KHÔNG dựng lại thẻ <input>, nên chữ còn nguyên.
            (Khác ProductFilters: ở đó CỐ Ý thêm key={query} để dựng lại form khi URL đổi.) */}
        <Field label="Tên" error={fieldErrors.name}>
          <input name="name" placeholder="Tên" className={INPUT} />
        </Field>
        {/* Ô Tên. name="name" khớp với form.get("name") VÀ khớp tên ô của API (loc ["body","name"]),
            nên fieldErrors.name rơi đúng dưới ô này. Không có `required`: để API kiểm và trả câu lỗi thật.
            <Field>: khung nhãn + ô + lỗi, viết ở cuối file này. */}
        <Field label="Giá" error={fieldErrors.price}>
          <input name="price" placeholder="Giá" type="number" step="0.01" className={INPUT} />
        </Field>
        {/* Ô Giá. type="number": bàn phím số trên điện thoại, chặn chữ "abc". step="0.01": trình duyệt
            tự chặn "1.999" (3 số lẻ). "0" và "-1" thì cho qua → API trả 422 "greater than 0". */}
        <Field label="Số lượng" error={fieldErrors.stock}>
          <input name="stock" placeholder="Số lượng" type="number" step="1" className={INPUT} />
        </Field>
        {/* Ô Số lượng. step="1": chỉ số nguyên. "-1" vẫn qua → API trả 422. */}
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Đang lưu..." : "Lưu"}
        </button>
        {/* disabled={saving}: đang lưu thì nút KHÔNG bấm được. Việc CHẶN thật là lockRef trong onSubmit
              (disabled chỉ có sau khi vẽ lại; thử thật: 3 cú bấm liền, chỉ có disabled → 3 món Pen).
            disabled:opacity-50: KHI nút bị khóa thì mờ đi một nửa (tiền tố "disabled:" = "khi bị khóa").
            disabled:cursor-not-allowed: con trỏ chuột thành biển cấm.
            {saving ? "Đang lưu..." : "Lưu"}: đổi chữ để admin biết đang chờ. */}
      </form>
    </div>
  );
}

const INPUT =
  "w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none";
// Class chung cho 3 ô (giống Login.tsx): rộng hết, bo góc, viền xám, đang gõ thì viền + vòng sáng chàm.
// Đặt ở cuối file vẫn dùng được ở trên: hàm onSubmit/JSX chỉ ĐỌC biến này lúc chạy, khi đó file
//   đã được nạp xong.

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  // Component NHỎ chỉ dùng trong file này (không export): nhãn ở trên, ô ở giữa, lỗi ở dưới.
  //   Có nó thì 3 ô ở trên không phải lặp lại cùng một khung 3 lần.
  // label: chữ nhãn ("Tên"). error: câu lỗi 422 của ô này, hoặc undefined (dấu ? = không bắt buộc).
  // children: thẻ <input> nằm giữa <Field> và </Field>.
  return (
    <label className="block space-y-1">
      {/* <label> bọc cả ô: bấm vào chữ nhãn thì con trỏ nhảy vào ô. block: chiếm trọn một hàng.
          space-y-1: nhãn / ô / lỗi cách nhau 4px. */}
      <span className="text-sm font-medium text-slate-700">{label}</span>
      {children}
      {error && (
        <small role="alert" className="block text-sm text-red-600">
          {error}
        </small>
      )}
      {/* Lỗi của ô, nếu có: "String should have at least 1 character". Chữ đỏ, ngay dưới ô.
          role="alert": test E2E đếm được 3 lỗi khi cả 3 ô sai. block: tự xuống dòng riêng. */}
    </label>
  );
}
