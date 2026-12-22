# Tạo & Kiểm tra Project (Project Check/Create Gate)

> Mục tiêu: không bao giờ viết code production khi chưa có thư mục project, và **không bao giờ tạo project trùng lặp** khi project cũ đã tồn tại.

## 0. Kiểm tra trước khi tạo (BẮT BUỘC)

Trước khi tạo project mới, agent PHẢI thực hiện đủ 4 bước:

1. Đọc `.agent/state.json` → `current_project`. Nếu có và khớp với task hiện tại → **KHÔNG tạo mới**, tiếp tục project cũ.
2. Grep / liệt kê `projects/` theo slug hoặc tên dự án:
   - Nếu thư mục đã tồn tại → **KHÔNG tạo mới**, mở project cũ.
   - Nếu tên gần giống → **HỎI USER:** *"Có phải tiếp tục project X không, hay tạo project mới?"*
3. Grep `INDEX.md` theo tag/tên dự án → nếu đã có entry → project đã tồn tại.
4. Grep `wiki/decisions/` và `wiki/patterns/` theo domain → nạp tri thức liên quan từ project cũ vào brainstorm.

Chỉ khi xác nhận **CHƯA CÓ** project nào khớp → mới tạo mới.

## 1. Trigger — Khi nào PHẢI tạo project ngay

Ngay khi xảy ra **BẤT KỲ** sự kiện nào sau đây cho dự án MỚI:
- User chốt tên dự án mới (chưa có trong `projects/`)
- User chốt kiến trúc (ADR đầu tiên) cho dự án mới
- User nói *"bắt đầu làm"*, *"code đi"*, *"triển khai đi"* cho dự án mới
- Agent bắt đầu viết code production cho dự án mới

**Hành động bắt buộc ngay lập tức** *(không chờ user nhắc, không trì hoãn sang phiên sau)*:
1. Chạy mục 0 (kiểm tra project cũ).
2. Tạo thư mục `projects/YYYY-MM-<slug>/` với **đủ 5 file**:
   - `journal.md` — brainstorm block + nhật ký phiên
   - `decisions.md` — ADR dự án
   - `lessons.md` — danh sách `[[wiki/lessons/...]]` + 1 dòng ngữ cảnh
   - `artifacts.md` — đường dẫn repo, code, test, canvas
   - `GLOSSARY.md` — ngôn ngữ chung của dự án
3. Cập nhật **NGAY**:
   - `INDEX.md` — thêm tag (nếu mới) + 5 file dự án
   - `MAP.md` — liên kết `project ↔ wiki`
   - `.agent/state.json` — `current_project: "projects/YYYY-MM-<slug>"` (hoặc `"YYYY-MM-<slug>"`)

## 2. Gate trong Application Checklist (5 mục bắt buộc)

- [ ] Nếu bắt đầu dự án mới → đã kiểm tra `projects/` và `INDEX.md` xem project đã tồn tại chưa?
- [ ] Nếu project đã tồn tại → đã tiếp tục project cũ thay vì tạo trùng?
- [ ] Nếu tạo project mới → đã tạo đủ 5 file chưa?
- [ ] Đã cập nhật `state.json` → `current_project` chưa?
- [ ] Đã cập nhật `INDEX.md` + `MAP.md` chưa?

Thiếu bất kỳ mục nào → **KHÔNG được tuyên bố hoàn thành**.

## 3. Kiểm tra tự động bằng Hook

- **`on_stop.js`:** kiểm tra `state.current_project` có thư mục tương ứng trong `projects/` không và kiểm tra slug gần giống trong `projects/` → ghi `[WARN]` vào `.agent/hook-log.md` và ghi `project_warnings` vào `.agent/hook-state.json`.
- **`on_session_start.js`:** đọc `project_warnings` (và kiểm tra trực tiếp `current_project`) → chèn cảnh báo đầu phiên để agent tạo/xử lý project trước khi code.

## 4. Cấm tuyệt đối

- Không viết code production khi chưa có thư mục project.
- Không ghi ADR khi chưa có `decisions.md` trong project.
- Không tuyên bố "xong" khi checklist còn mục chưa tick.
- Không chờ user nhắc mới tạo project.
- Không tạo project trùng lặp.
