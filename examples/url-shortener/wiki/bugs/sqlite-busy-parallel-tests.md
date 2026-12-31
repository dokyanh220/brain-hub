---
type: bug
category: lesson
source: "[[.agent/pending/bugs.jsonl]]"
tags: [bug, database, sqlite, testing]
cues: ["SQLITE_BUSY", "database is locked", "khóa DB", "test song song", "busy_timeout"]
severity: "medium"
loop_prone: false
created: "2026-12-21"
updated: "2026-12-22"
---

# SQLITE_BUSY khi chạy test tích hợp song song trên cùng file DB

## Tầng 1 — Nhận biết (Symptom Memory)

### Triệu chứng
1–2 test tích hợp thất bại chập chờn với lỗi khóa DB khi chạy song song trên cùng một tệp SQLite trên đĩa.

### Tín hiệu sớm (`early_signals`)
- Test pass khi chạy đơn lẻ (`--runInBand`) nhưng fail ngẫu nhiên khi chạy song song.
- Lỗi xuất hiện chỉ ở thao tác ghi thứ hai trong khoảng vài mili giây.

### Error signature (đã chuẩn hóa)
`SQLITE_BUSY: database is locked`

## Tầng 2 — Sửa (Fix Memory)

### Giả thuyết đã loại trừ
- ~~Thiếu index trên cột `short_code`~~ — lý do loại: bảng chỉ có vài dòng trong test, query plan không quét lâu.

### Root cause
WAL vẫn chỉ cho 1 tiến trình/kết nối ghi tại một thời điểm, và mặc định `busy_timeout = 0` nên kết nối ghi thứ hai lỗi ngay lập tức.

### Tại sao khó
Chỉ xuất hiện không tất định khi hai worker test chạm cùng file `.db` cùng lúc.

### Fix
Khởi tạo kết nối SQLite trong `src/link-repository.ts` (minh họa) với `PRAGMA busy_timeout = 5000;`; ưu tiên `:memory:` cho unit test.

### Phòng ngừa
- Regression test: chạy song song 5 lệnh `insert` qua `Promise.all` trên file tạm sau khi đặt `busy_timeout`.

## Tầng 3 — Ngữ cảnh (Context Memory — BẮT BUỘC)

### Fix đúng khi (`fix_works_when`)
- Lỗi xảy ra giữa **nhiều kết nối/worker song song** thực hiện giao dịch ghi ngắn (< 100 ms) trên ổ đĩa cục bộ.

### Fix SAI khi (`fix_fails_when`)
- Một kết nối giữ transaction mở treo (thiếu `ROLLBACK`/`COMMIT`) trong chính tiến trình đơn — tăng `busy_timeout` chỉ làm treo lâu hơn rồi vẫn lỗi!
- Tệp SQLite nằm trên ổ mạng chia sẻ (NFS/SMB) — xem `C-001` tại [[wiki/_conflicts]].

### Bug trông giống nhưng khác (`similar_but_different`)
- [[wiki/bugs/sqlite-lock-unclosed-transaction]] — giống: cùng `SQLITE_BUSY: database is locked` / khác: do transaction không đóng sau exception / phân biệt: lỗi **tất định** ngay cả khi chạy **1 test đơn lẻ**.

## Áp dụng khi nào
Khi gặp `SQLITE_BUSY` ở môi trường đa kết nối/test song song trên ổ đĩa cục bộ.

## Liên kết
- Liên quan: [[wiki/lessons/sqlite-busy-timeout]], [[wiki/tech/sqlite-wal]], [[projects/2026-12-url-shortener/journal]]
