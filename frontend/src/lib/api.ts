// =====================================================================================
// BỐI CẢNH: đây là CÂY CẦU giữa trình duyệt và backend.
// Mọi trang (ProductList, ProductDetail, Login, App) muốn lấy dữ liệu đều đi qua file này,
// không trang nào tự gọi fetch. Lợi ích: địa chỉ API, cách gửi token, cách đọc lỗi chỉ viết
// MỘT lần ở đây. Sửa ở đây là mọi trang được sửa theo.
//
// Một lần gọi API trông như thế này (cái bạn thấy ở F12 → tab Network):
//   Gửi đi  (request):  GET http://127.0.0.1:8000/products/2
//                       header Authorization: Bearer eyJ...   (chỉ khi cần đăng nhập)
//   Nhận về (response): mã 200 (ok) hoặc 4xx/5xx (lỗi)
//                       body là chữ JSON: {"i  d":2,"name":"Coffee mug","price":"7.00","stock":0}
//
// Các mã lỗi app này gặp (đã chạy thật):
//   400 = yêu cầu sai logic   (min_price 10 > max_price 5)  → {"detail": "min_price must be <= max_price"}
//   401 = chưa đăng nhập / token hỏng / sai mật khẩu        → {"detail": "Wrong email or password"}
//   403 = đăng nhập rồi nhưng không đủ quyền (khách gọi trang admin) → {"detail": "Admins only"}
//   404 = không có món đó     (/products/999)               → {"detail": "Product not found"}
//   422 = dữ liệu sai kiểu    (/products/abc)               → {"detail": [ ...một DANH SÁCH... ]}
// =====================================================================================

import type { User } from "./types";
// Kiểu dữ liệu tài khoản (id, email, role) mà /auth/register trả về.

export class ApiError extends Error {
  // Tạo một LOẠI LỖI riêng tên ApiError, là con của Error (lỗi có sẵn của JavaScript).
  // `extends Error` = "ApiError là một Error, cộng thêm vài ô". Giống Java: class ApiError extends Exception.
  // Vì sao cần: Error thường chỉ có câu chữ (message). Trang cần biết THÊM mã lỗi (404 hay 500?)
  // để hiện câu khác nhau: 404 → "Không tìm thấy", API chết → "API lỗi".
  // `export`: cho file khác import và dùng được `e instanceof ApiError`.
  status: number;
  // Khai báo: mỗi ApiError có ô status kiểu số, ví dụ 404.
  detail: string | null; // thêm: câu giải thích API trả về
  // Ô detail: câu giải thích API gửi kèm, ví dụ "min_price must be <= max_price".
  // `string | null` = "hoặc là chữ, hoặc là null (không có)". Dấu | đọc là "hoặc".
  fieldErrors: Record<string, string>; // (SHOP-015) lỗi 422 theo TỪNG Ô
  // Ô mới cho SHOP-015: "tên ô → câu lỗi", ví dụ:
  //   { name: "String should have at least 1 character", price: "Input should be greater than 0" }
  // Record<string, string> = object có khóa là chữ, giá trị là chữ (Java: Map<String, String>).
  // VÌ SAO CẦN Ô NÀY: lỗi 422 của API là một DANH SÁCH, mỗi phần tử nói rõ ô nào sai (loc) và vì
  //   sao (msg). Ô detail ở trên chỉ giữ được CHỮ, nên trước đây danh sách đó bị bỏ đi. Trang admin
  //   cần nó để hiện lỗi ngay dưới đúng ô Tên / Giá / Số lượng (AC3).
  // Lỗi không phải 422 (400, 401, 404...) thì ô này là object rỗng {}.
  constructor(status: number, detail: string | null, fieldErrors: Record<string, string> = {}) {
    // constructor: hàm chạy khi viết `new ApiError(404, "Product not found")`.
    // Giống constructor trong Java.
    // `fieldErrors = {}`: giá trị MẶC ĐỊNH. Ai gọi new ApiError(404, "...") mà không đưa tham số
    //   thứ 3 thì fieldErrors tự là {}. Nhờ vậy code cũ không phải sửa gì. (Java không có kiểu này;
    //   Java phải viết thêm một constructor thứ hai.)
    super(detail ?? `HTTP ${status}`); // e.message = câu lỗi nếu có, không thì "HTTP 400"
    // super(...): gọi constructor của lớp CHA (Error). Error cất chữ này vào ô e.message.
    //   Lớp con BẮT BUỘC gọi super trước khi dùng `this` (Java cũng vậy).
    // `a ?? b`: nếu a là null/undefined thì lấy b, còn không thì lấy a.
    //   detail = "Product not found" → message = "Product not found"
    //   detail = null                → message = "HTTP 404"
    // `HTTP ${status}`: chuỗi có dấu backtick ` cho phép nhét biến vào bằng ${...}.
    //   status = 404 → "HTTP 404". (Java viết: "HTTP " + status)
    this.status = status;
    // Cất mã lỗi vào ô status của lỗi này. `this` = chính object lỗi đang được tạo.
    this.detail = detail;
    // Cất câu giải thích (hoặc null).
    this.fieldErrors = fieldErrors;
    // Cất bảng "ô → lỗi" (hoặc {}).
  }
}

async function toApiError(r: Response): Promise<ApiError> {
  // (SHOP-015) Hàm DÙNG CHUNG: biến một câu trả lời lỗi (400, 401, 403, 404, 422...) thành ApiError.
  // VÌ SAO TÁCH RA HÀM RIÊNG: trước đây getJson và login MỖI HÀM tự viết 3 dòng đọc lỗi giống hệt
  //   nhau. Giờ thêm postJson là chỗ thứ 3. Sửa cách đọc lỗi ở 3 chỗ thì dễ quên 1 chỗ. Viết 1 lần ở
  //   đây, 3 hàm cùng gọi.
  // Không có chữ `export`: chỉ dùng TRONG file này (giống private trong Java). Trang không cần biết.
  // r: Response = câu trả lời của fetch (có r.status, r.json()...).
  // async + Promise<ApiError>: phải chờ đọc body, nên trả về "lời hứa sẽ có một ApiError".
  const body = await r.json().catch(() => null);
  // Đọc body lỗi thành object. Ví dụ 403: '{"detail":"Admins only"}' → { detail: "Admins only" }.
  // .catch(() => null): body không phải JSON (ví dụ trang lỗi HTML) thì coi như null, đừng sập.
  const detail = typeof body?.detail === "string" ? body.detail : null;
  // Giống hệt trước đây: chỉ lấy detail khi nó là CHỮ (400/401/403/404).
  // body?.detail: body null thì ra undefined, không báo lỗi.
  const fieldErrors: Record<string, string> = {};
  // Bảng rỗng để chứa "ô → lỗi". Sẽ được điền nếu detail là danh sách (lỗi 422).
  if (Array.isArray(body?.detail)) {
    // Array.isArray(x): "x có phải là một DANH SÁCH (mảng) không?". Chỉ lỗi 422 mới có detail là mảng.
    // Body 422 thật (chạy 01/12, gửi name "", price "0", stock -1):
    //   {"detail":[{"loc":["body","name"],"msg":"String should have at least 1 character",...},
    //              {"loc":["body","price"],"msg":"Input should be greater than 0",...},
    //              {"loc":["body","stock"],"msg":"Input should be greater than or equal to 0",...}]}
    for (const d of body.detail) {
      // Đi qua TỪNG lỗi trong danh sách. `for...of` = lấy lần lượt từng phần tử
      //   (Java: for (var d : body.detail)). Vòng 1: d = lỗi của name, vòng 2: price, vòng 3: stock.
      const field = d.loc?.[d.loc.length - 1];
      // loc = ["body", "price"] → lấy phần tử CUỐI = "price" = tên ô bị sai.
      //   d.loc.length - 1: mảng 2 phần tử thì chỉ số cuối là 1 → loc[1] = "price".
      //   Vì sao lấy phần tử CUỐI chứ không viết cứng loc[1]: lỗi ở chỗ khác có loc dài hơn hoặc ngắn
      //   hơn. Ví dụ gửi sai Content-Type thì loc = ["body"] (chạy thật): phần tử cuối là "body".
      // `?.[...]`: nếu d.loc không có thì ra undefined, không sập.
      if (typeof field === "string" && typeof d.msg === "string") fieldErrors[field] = d.msg;
      // Chỉ nhận khi tên ô và câu lỗi đều là chữ (dữ liệu từ mạng: đừng tin mù quáng).
      // fieldErrors["price"] = "Input should be greater than 0".
      //   Dấu [ ] với biến bên trong = khóa do BIẾN quyết định. Viết fieldErrors.field thì sẽ ra
      //   một khóa tên đúng là "field", sai ý.
    }
  }
  return new ApiError(r.status, detail, fieldErrors);
  // Tạo lỗi đủ 3 thứ: mã (422), câu chữ (null với 422), bảng ô → lỗi.
  // Lưu ý: 422 thì detail = null, nên e.message = "HTTP 422" (xem constructor). Các trang cũ
  //   (ProductList, ProductDetail) vẫn chạy y như trước, vì chúng chỉ đọc status và message.
}

export async function getJson<T>(path: string, token?: string): Promise<T> {
  // Hàm gọi API kiểu GET (lấy dữ liệu). Mọi trang đều dùng hàm này.
  // `async`: hàm này có chờ mạng bên trong, nên nó trả về Promise (lời hứa "lát nữa có kết quả").
  // `<T>`: generic, giống List<T> trong Java. Người gọi nói trước kiểu kết quả:
  //   getJson<Product[]>("/products") → hứa trả về mảng Product.
  //   getJson<User>("/auth/me", token) → hứa trả về một User.
  // `path`: phần đuôi địa chỉ, ví dụ "/products?min_price=5".
  // `token?: string`: dấu ? = tham số KHÔNG bắt buộc. Trang danh sách không truyền (không cần đăng nhập),
  //   App truyền khi hỏi /auth/me.
  const headers: Record<string, string> = {};
  // Tạo một object rỗng để chứa các header sẽ gửi đi.
  // Record<string, string> = "object có khóa là chữ, giá trị là chữ" (giống Map<String,String> trong Java).
  if (token) headers.Authorization = `Bearer ${token}`;
  // Nếu có token thì thêm header: Authorization: Bearer eyJhbGciOiJI...
  // Vì sao phải có chữ "Bearer " (có dấu cách): đó là chuẩn OAuth2. Backend (security.py,
  //   OAuth2PasswordBearer) chỉ nhận header bắt đầu bằng "Bearer ". Chạy thật 30/11: thiếu chữ đó
  //   thì API trả 401 "Not authenticated", y như không gửi gì.
  const r = await fetch(`${import.meta.env.VITE_API_URL}${path}`, { headers });
  // fetch: hàm có sẵn của trình duyệt để gửi yêu cầu HTTP. `await` = đứng chờ tới khi có trả lời.
  // import.meta.env.VITE_API_URL: Vite đọc từ file frontend/.env.development:
  //   VITE_API_URL=http://127.0.0.1:8000
  //   → địa chỉ đầy đủ: "http://127.0.0.1:8000" + "/products" = "http://127.0.0.1:8000/products"
  //   Vì sao không viết cứng địa chỉ: khi deploy (SHOP-018), API ở Render, chỉ cần đổi biến này.
  //   Chỉ biến bắt đầu bằng VITE_ mới vào được code frontend (để không lộ biến bí mật khác).
  // { headers }: viết tắt của { headers: headers } (tên ô trùng tên biến thì viết 1 lần).
  // r (response): kết quả trả về, có r.status (200, 404...), r.ok, và body (chưa đọc).
  // Nếu backend tắt hoặc mất mạng: fetch NÉM lỗi TypeError "Failed to fetch", không có r.
  if (!r.ok) {
    // r.ok = true khi mã từ 200 đến 299. Dấu ! = "không". Vậy: nếu là mã lỗi (400, 401, 404...).
    // Chú ý: fetch KHÔNG tự ném lỗi khi gặp 404. Nó coi 404 là "có trả lời", nên phải tự kiểm r.ok.
    throw await toApiError(r);
    // toApiError (ở trên) đọc body lỗi → tạo ApiError. Ví dụ 404 → ApiError(404, "Product not found").
    // `await`: toApiError phải chờ đọc body, nên chờ nó xong rồi mới có lỗi để ném.
    // throw: ném lỗi ra cho trang gọi hàm này bắt bằng .catch(...).
    // Sau dòng throw, hàm dừng luôn, không chạy dòng return bên dưới.
    // (Trước SHOP-015, 3 dòng đọc lỗi nằm ngay đây. Đã chuyển vào toApiError để dùng chung.)
  }
  return r.json();
  // Mã 2xx: đọc body JSON → object/mảng JavaScript → trả cho trang.
  // Ví dụ /products → [{id:3,name:"Notebook",price:"3.25",stock:42}, ...]
}

export async function register(email: string, password: string): Promise<User> {
  // (Đăng ký) Tạo tài khoản KHÁCH mới: POST /auth/register với JSON {"email", "password"}.
  // Backend (routes/auth.py) luôn tạo role "customer"; không có cách tự đăng ký thành admin.
  // Kết quả 200: {"id": 5, "email": "khach1@test.com", "role": "customer"}. KHÔNG có token:
  //   muốn đăng nhập luôn thì trang Register gọi tiếp login() ở dưới.
  // Khác postJson: không cần token (người chưa có tài khoản thì làm gì có token).
  const r = await fetch(`${import.meta.env.VITE_API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // Báo backend: body là JSON (khác login gửi kiểu FORM theo chuẩn OAuth2).
    body: JSON.stringify({ email, password }),
    // { email, password } = { email: email, password: password }. JSON.stringify: object → chữ JSON.
  });
  if (!r.ok) throw await toApiError(r);
  // 409 → ApiError "Email already registered" (email đã có).
  // 422 → fieldErrors: { email: "value is not a valid email address...", password: "String should have at least 8 characters" }.
  return r.json();
}

export async function login(email: string, password: string): Promise<string> {
  // Hàm đăng nhập: gửi email + mật khẩu, nhận về token (một chuỗi chữ dài).
  // Promise<string>: lát nữa trả về một chuỗi (token).
  const body = new URLSearchParams(); // (3) ĐÚNG cái bạn học SHOP-013
  // URLSearchParams: object có sẵn của trình duyệt, chuyên tạo chuỗi kiểu  a=1&b=2.
  // SHOP-013 bạn dùng nó để tạo phần ?min_price=5 trên URL. Ở đây dùng nó làm BODY gửi đi.
  //
  // VÌ SAO KHÔNG GỬI JSON NHƯ BÌNH THƯỜNG?
  //   Backend (routes/auth.py) nhận đăng nhập bằng OAuth2PasswordRequestForm. Đây là chuẩn OAuth2
  //   (chuẩn quốc tế về đăng nhập), chuẩn này quy định: gửi kiểu FORM, giống form HTML thời xưa:
  //     Content-Type: application/x-www-form-urlencoded
  //     body:         username=ban%40shopdemo.vn&password=...
  //   Vì theo chuẩn, nút "Authorize" trong trang /docs và các công cụ khác (Postman, app mobile)
  //   đều đăng nhập được mà không cần biết gì riêng về app mình.
  //   Chạy thật 30/11: gửi JSON {"username":..,"password":..} → API trả 422 "Field required".
  body.set("username", email); // (4) tên ô là "username" dù là email — bẫy 1
  // Đặt ô username = email người gõ. Chuẩn OAuth2 đặt tên ô là "username", không phải "email".
  // Backend đọc form.username rồi tìm user có email đó (auth.py: User.email == form.username).
  body.set("password", password);
  // Đặt ô password. Lúc này body.toString() = "username=ban%40shopdemo.vn&password=..."
  // (%40 là cách viết dấu @ trong chuỗi form).
  const r = await fetch(`${import.meta.env.VITE_API_URL}/auth/login`, {
    // Gửi tới http://127.0.0.1:8000/auth/login
    method: "POST",
    // POST = gửi dữ liệu lên (GET chỉ để lấy). Mật khẩu phải đi trong body của POST, không bao giờ
    //   đặt trên URL: URL bị lưu vào lịch sử trình duyệt và log máy chủ.
    body, // (5) đưa URLSearchParams → trình duyệt tự đặt Content-Type form
    // Viết tắt của body: body. Vì body là URLSearchParams, trình duyệt TỰ thêm header
    //   Content-Type: application/x-www-form-urlencoded;charset=UTF-8 (đã kiểm thật 30/11).
  });
  if (!r.ok) {
    // Mã lỗi, ví dụ 401 khi sai mật khẩu.
    throw await toApiError(r); // 401 → detail = "Wrong email or password"
    // Đọc body lỗi {"detail":"Wrong email or password"} bằng hàm dùng chung, rồi ném cho trang Login.
  }
  const data = (await r.json()) as { access_token: string };
  // Đọc body thành công: {"access_token":"eyJhbGciOiJI...","token_type":"bearer"}
  // `as { access_token: string }`: nói với TypeScript "tin tôi, object này có ô access_token là chữ".
  //   (Ép kiểu. TypeScript không kiểm lúc chạy, nên chỉ dùng khi chắc chắn API trả đúng.)
  return data.access_token; // (6) chỉ trả chuỗi token
  // Trả về đúng chuỗi token. token_type luôn là "bearer" nên không cần giữ.
}

export async function postJson<T>(path: string, data: unknown, token: string): Promise<T> {
  // (SHOP-015) Hàm GỬI dữ liệu lên API dạng JSON, kèm token. Trang admin dùng để tạo sản phẩm.
  // So với getJson: getJson chỉ LẤY (GET). Hàm này GỬI (POST), có body.
  // <T>: kiểu kết quả người gọi mong đợi. Trang admin gọi postJson<Product>(...) → hứa trả về
  //   một Product, ví dụ {"id":7,"name":"Pen","price":"1.50","stock":5}.
  // data: unknown: dữ liệu muốn gửi, kiểu gì cũng được (object). `unknown` an toàn hơn `any`:
  //   TypeScript không cho mình đọc lung tung bên trong nó. Ở đây mình chỉ đưa nó cho JSON.stringify.
  // token: string: BẮT BUỘC (không có dấu ?), vì tạo sản phẩm luôn cần đăng nhập bằng admin.
  //
  // VÌ SAO LẦN NÀY GỬI JSON, CÒN ĐĂNG NHẬP THÌ GỬI FORM?
  //   Đăng nhập theo chuẩn OAuth2, chuẩn đó bắt gửi FORM (xem hàm login ở trên).
  //   POST /products là API do mình tự viết (backend routes/products.py, nhận model ProductIn).
  //   FastAPI mặc định nhận body JSON cho model kiểu này. JSON là kiểu phổ biến nhất giữa
  //   frontend và backend hiện nay: giữ được số, chữ, true/false, danh sách, object lồng nhau.
  //   Form (a=1&b=2) thì chỉ có chữ, và không lồng nhau được.
  const r = await fetch(`${import.meta.env.VITE_API_URL}${path}`, {
    // Gửi tới, ví dụ, http://127.0.0.1:8000/products
    method: "POST",
    // POST = tạo mới / gửi dữ liệu lên. Backend: @router.post("") trong routes/products.py.
    headers: {
      // Hai header, cả hai đều BẮT BUỘC:
      "Content-Type": "application/json",
      // Nói với backend: "body tôi gửi là JSON".
      // VÌ SAO PHẢI TỰ GHI: ở login, body là URLSearchParams nên trình duyệt TỰ ghi kiểu form.
      //   Ở đây body là một CHUỖI (kết quả JSON.stringify). Với chuỗi, trình duyệt tự ghi
      //   "text/plain;charset=UTF-8" (đã kiểm thật 01/12). Backend thấy text/plain thì KHÔNG đọc
      //   body như JSON → 422 "Input should be a valid dictionary or object" (chạy thật).
      // Tên header có dấu gạch ngang nên phải để trong ngoặc kép "Content-Type".
      Authorization: `Bearer ${token}`,
      // Token admin, giống getJson. Thiếu → 401 "Not authenticated". Token khách → 403 "Admins only".
    },
    body: JSON.stringify(data),
    // JSON.stringify: đổi object JavaScript thành CHỮ JSON để gửi qua mạng
    //   (ngược với r.json() là đổi chữ JSON thành object).
    //   { name: "Pen", price: "1.50", stock: "5" } → '{"name":"Pen","price":"1.50","stock":"5"}'
    // Vì sao phải đổi: mạng chỉ chở được chữ/byte, không chở được object trong bộ nhớ.
  });
  if (!r.ok) throw await toApiError(r);
  // Mã lỗi → ném ApiError. Với 422, e.fieldErrors có bảng "ô → lỗi" cho trang admin hiện dưới từng ô.
  // Với 403: e.status = 403, e.message = "Admins only". Với 401: e.status = 401.
  return r.json();
  // Thành công (201 Created): đọc body = món vừa tạo, có id MỚI do database cấp, ví dụ 7.
  //   Trang admin dùng id này để chuyển sang /products/7.
}

// QA-practice (24/12): gửi JSON với method bất kỳ (POST / PATCH), token KHÔNG bắt buộc.
// Vì sao thêm: /orders/quote không cần đăng nhập (postJson bắt buộc token),
//   và đổi trạng thái đơn dùng PATCH (postJson chỉ có POST).
export async function sendJson<T>(
  method: "POST" | "PATCH",
  path: string,
  data?: unknown,
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  // Có token thì gắn, không có thì thôi (khách chưa đăng nhập xem giá vẫn được).
  const r = await fetch(`${import.meta.env.VITE_API_URL}${path}`, {
    method,
    headers,
    body: data === undefined ? undefined : JSON.stringify(data),
    // POST /orders/{id}/cancel không có body → không gửi gì.
  });
  if (!r.ok) throw await toApiError(r);
  return r.json();
}
