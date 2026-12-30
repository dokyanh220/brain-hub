---
tags: [playbook, database, sqlite, tdd]
status: verified
works_when: "Node.js >= 18 + TypeScript + SQLite trên ổ đĩa cục bộ"
success_count: 2
fail_count: 0
last_verified: "2026-12-22"
last_failure: null
updated: "2026-12-22"
---

# Playbook: Khởi tạo kết nối & test TDD cho SQLite

## Khi nào dùng & điều kiện (`works_when`)
- **Dùng khi:** dựng lớp lưu trữ SQLite mới cho dịch vụ Node/TypeScript và chạy bộ test tích hợp song song.
- **Đúng khi (`works_when`):** Node.js ≥ 18, ổ đĩa cục bộ (SSD/NVMe), không dùng ổ mạng NFS/SMB.

## Các bước thực hiện (đã kiểm chứng)
1. Đặt ngay hai PRAGMA sau khi mở DB:
   ```sql
   PRAGMA journal_mode = WAL;
   PRAGMA busy_timeout = 5000;
   ```
2. Bọc mọi khối `BEGIN IMMEDIATE` trong `try / catch` có `ROLLBACK` bắt buộc trong nhánh lỗi.
3. Unit test dùng `:memory:` (mỗi test 1 DB riêng); chỉ dùng file tạm cho test tích hợp song song.

## Cách xác minh (`verify`)
- Chạy song song 5 lệnh `insert` (`Promise.all`) + 1 test ép ném lỗi trong transaction rồi `insert` ngay sau đó.
- Kết quả đúng: 0 lỗi `SQLITE_BUSY` qua 10 lần chạy liên tiếp.

## Không làm / Bẫy hay gặp (`gotchas`)
- ~~Tăng `busy_timeout` lên 15000 khi lỗi xảy ra ở test đơn luồng~~ — chỉ làm treo lâu hơn nếu thiếu `ROLLBACK`.
- Bug liên quan: [[wiki/bugs/sqlite-busy-parallel-tests]], [[wiki/bugs/sqlite-lock-unclosed-transaction]].
