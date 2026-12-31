---
type: bug
category: lesson
source: "[[.agent/pending/bugs.jsonl]]"
tags: [bug, database, sqlite, loop-prone]
cues: ["SQLITE_BUSY", "database is locked", "khóa DB", "thiếu ROLLBACK", "transaction treo", "sau exception"]
severity: "high"
loop_prone: true
created: "2026-12-22"
updated: "2026-12-22"
---

# SQLITE_BUSY vĩnh viễn do thiếu ROLLBACK trong nhánh catch

## Tầng 1 — Nhận biết (Symptom Memory)

### Triệu chứng
Sau một test ném lỗi dữ liệu (URL trùng hoặc không hợp lệ), mọi thao tác ghi SQLite tiếp theo trên cùng kết nối đều thất bại cho tới khi khởi động lại tiến trình.

### Tín hiệu sớm (`early_signals`)
- Lỗi chỉ xuất hiện **sau** một test case lỗi nghiệp vụ trước đó.
- Cùng error signature lặp lại sau khi tăng `busy_timeout`.

### Error signature (đã chuẩn hóa)
`SQLITE_BUSY: database is locked`

## Tầng 2 — Sửa (Fix Memory)

### Giả thuyết đã loại trừ
- ~~Tăng `busy_timeout` từ 5000 lên 15000 ms~~ — lý do loại: chỉ làm test treo lâu thêm 10 giây rồi vẫn báo `SQLITE_BUSY`.
- ~~Thêm mutex trong bộ nhớ JS~~ — lý do loại: lỗi vẫn xảy ra ngay ở 1 tiến trình/1 test đơn sau nhánh `catch`.

### Root cause
Nhánh `catch` sau `BEGIN IMMEDIATE` không gọi `ROLLBACK`, làm transaction ghi bị treo mở vô thời hạn.

### Tại sao khó
Agent ban đầu khớp triệu chứng với [[wiki/bugs/sqlite-busy-parallel-tests]] và áp fix cũ (`busy_timeout`) mà không kiểm tra Tầng 3.

### Fix
Bọc khối transaction trong `try { ... COMMIT } catch (err) { db.exec('ROLLBACK'); throw err; }` tại `src/link-repository.ts` (minh họa).

### Phòng ngừa
- Regression test: ép ném lỗi trong transaction rồi xác nhận lệnh `insert` ngay sau đó thành công mà không treo.

## Tầng 3 — Ngữ cảnh (Context Memory — BẮT BUỘC)

### Fix đúng khi (`fix_works_when`)
- Lỗi `SQLITE_BUSY` lặp lại **tất định** ngay cả khi chạy tuần tự 1 kết nối, bắt đầu từ sau một exception trước đó.

### Fix SAI khi (`fix_fails_when`)
- Tranh chấp ghi bình thường giữa nhiều worker song song không có exception treo (xem [[wiki/bugs/sqlite-busy-parallel-tests]]).

### Bug trông giống nhưng khác (`similar_but_different`)
- [[wiki/bugs/sqlite-busy-parallel-tests]] — giống: cùng `SQLITE_BUSY: database is locked` / khác: do `busy_timeout = 0` khi ghi song song / phân biệt: chạy đơn lẻ `--runInBand` sẽ **hết lỗi** nếu là `parallel-tests`, nhưng **vẫn lỗi** nếu là `unclosed-transaction`.

## Loop history
- Đã từng loop: **1 lần** (xuyên **2 phiên**, `attempts: 3`)
- Loại loop: `retry` (kèm `reasoning-error` ghi trong `.agent/pending/self-corrections.jsonl`)
- Thoát loop bằng: user yêu cầu tái hiện chỉ bằng 1 test đơn sau nhánh `catch` → phát hiện transaction còn mở.

## Áp dụng khi nào
Bất kỳ khi nào gặp `SQLITE_BUSY` sau một exception nghiệp vụ hoặc khi tăng `busy_timeout` không có tác dụng.

## Liên kết
- Liên quan: [[wiki/bugs/sqlite-busy-parallel-tests]], [[wiki/_bug-context-map]], [[projects/2026-12-url-shortener/journal]]
