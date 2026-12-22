# Pending Queue Index

> Sinh tự động bởi hook/CLI (append-only, 7 file). Tổng: 3 pending | 5 approved | 1 rejected

- [sc-20261222-001] (self-correction) Áp fix busy_timeout cũ mà bỏ qua kiểm tra Tầng 3 (Context)
- [loop-20261222-001] (loop) Loop xuyên 2 phiên trên lỗi SQLITE_BUSY thiếu ROLLBACK
- [C-20261221-01] (conflict) SQLite WAL trên ổ đĩa cục bộ vs nguy cơ ổ mạng NFS/SMB — `projects/2026-12-url-shortener`
