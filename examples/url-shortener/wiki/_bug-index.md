# Bug Symptom Index (`_bug-index.md` — Tầng 1)

> Nguồn tra cứu nhanh triệu chứng (Layer 1 Recall). Chuẩn hóa error message trước khi grep.

## Theo triệu chứng
- `"SQLITE_BUSY: database is locked"` → [[wiki/bugs/sqlite-busy-parallel-tests]], [[wiki/bugs/sqlite-lock-unclosed-transaction]]

## Theo domain

### database
- [[wiki/bugs/sqlite-busy-parallel-tests]] — Ghi song song trên cùng file SQLite khi `busy_timeout = 0`.
- [[wiki/bugs/sqlite-lock-unclosed-transaction]] — Treo write-lock vì thiếu `ROLLBACK` trong nhánh `catch` (`loop-prone`).

### backend
- [[wiki/bugs/sqlite-lock-unclosed-transaction]] — Lỗi transaction sau exception ở lớp repository.

## Bug dễ gây loop (`loop-prone`)
- [[wiki/bugs/sqlite-lock-unclosed-transaction]] — từng loop **1 lần** (3 attempts, xuyên 2 phiên) vì nhầm với `sqlite-busy-parallel-tests`.
