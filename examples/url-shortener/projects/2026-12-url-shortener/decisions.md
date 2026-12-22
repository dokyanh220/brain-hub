---
project: "2026-12-url-shortener"
updated: "2026-12-22"
tags: [architecture, decision, sqlite]
---

# Quyết định kiến trúc (ADR) — `url-shortener`

## ADR-001: Chọn SQLite làm cơ sở dữ liệu chính cho MVP

- **Ngày:** 2026-12-21
- **Trạng thái:** Accepted
- **Promoted:** [[wiki/decisions/sqlite-for-small-services]]
- **Liên kết:** [[wiki/tech/sqlite-wal]], [[wiki/patterns/repository-pattern-sqlite]], [[wiki/_conflicts]]

### Bối cảnh

Dịch vụ rút gọn URL phiên bản đầu chỉ chạy trên một máy chủ, cần tốc độ đọc nhanh, ít chi phí vận hành và bộ test TDD chạy nhanh trong bộ nhớ.

### Quyết định

Dùng SQLite với lớp repository mỏng (không ORM), bật `PRAGMA busy_timeout = 5000;` và dự kiến bật `WAL` nếu môi trường staging xác nhận là ổ đĩa cục bộ (theo dõi tại `C-001` trong [[wiki/_conflicts]]).

### Các phương án đã cân nhắc

1. **SQLite** — Ưu: không cần server DB rời, test `:memory:` cực nhanh | Nhược: giới hạn 1 node ghi, không an toàn trên NFS/SMB khi bật WAL.
2. **PostgreSQL** — Ưu: sẵn sàng cho nhiều node ghi | Nhược: tăng chi phí vận hành và cài đặt ngay từ MVP.

### Hệ quả

- **Tích cực:** Triển khai gọn, dễ sao lưu, vòng phản hồi TDD rất nhanh.
- **Đánh đổi:** Nếu sau này cần chạy nhiều container ghi song song sẽ phải chuyển DB.
- **Cần theo dõi:** Đóng xung đột `C-001` trước khi đưa lên staging.

---

## ADR-002: Sinh `ShortCode` bằng bộ đếm tự tăng và mã hóa base62

- **Ngày:** 2026-12-22
- **Trạng thái:** Accepted
- **Promoted:** *(chưa promote — đặc thù cho bài toán rút gọn URL hiện tại)*
- **Liên kết:** [[projects/2026-12-url-shortener/GLOSSARY]], [[wiki/lessons/test-collision-with-seeded-random]]

### Bối cảnh

Cần biến ID duy nhất của `LinkRecord` thành chuỗi `ShortCode` ngắn, chỉ gồm ký tự an toàn trên URL, không phát sinh va chạm và không thêm thư viện ngoài.

### Quyết định

Dùng khóa chính tự tăng của SQLite (`INTEGER PRIMARY KEY`) làm nguồn số tất định, rồi mã hóa bằng bảng chữ cái base62 (`0-9a-zA-Z`) bằng hàm thuần TypeScript.

### Các phương án đã cân nhắc

1. **Counter + base62** — Ưu: 0% va chạm, chuỗi ngắn, 0 dependency, test tất định | Nhược: có thể đoán thứ tự tăng của ID.
2. **`nanoid` ngẫu nhiên** — Ưu: khó đoán | Nhược: thêm package, phải xử lý retry khi va chạm.

### Hệ quả

- **Tích cực:** Giữ nguyên tắc YAGNI, code đơn giản dưới 15 dòng, kiểm thử rõ ràng.
- **Đánh đổi:** Chưa che giấu tổng số lượng URL đã tạo; nếu có yêu cầu bảo mật mới sẽ tạo ADR thay thế.
- **Cần theo dõi:** Ghi chú ý tưởng `raw/ideas/2026-12-10-base62-vs-nanoid.md` còn ở trạng thái `pending` trong `raw/_manifest.md`.
