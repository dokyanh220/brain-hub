---
tags: [database, performance, sqlite]
source: "[[raw/_archived/2026-12-05-sqlite-wal]]"
created: "2026-12-20"
updated: "2026-12-20"
---

# SQLite chế độ WAL (Write-Ahead Logging)

## Tóm tắt

Bật `PRAGMA journal_mode = WAL;` để các thao tác đọc không bị chặn bởi thao tác ghi ngắn trong SQLite trên ổ đĩa cục bộ.

## 3 câu hỏi chưng cất

- **Liên kết với tri thức nào đã có?** [[wiki/decisions/sqlite-for-small-services]], [[wiki/lessons/sqlite-busy-timeout]]
- **Giải quyết vấn đề gì?** Cho phép đọc đồng thời khi có thao tác ghi trên SQLite mà không khóa toàn bộ tệp cơ sở dữ liệu.
- **Mâu thuẫn với note nào?** Không an toàn khi đặt tệp DB trên ổ mạng chia sẻ (NFS/SMB) — đã ghi xung đột `C-001` tại [[wiki/_conflicts]].

## Nội dung chính

- Khởi tạo kết nối:
  ```sql
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  ```
- Chế độ WAL sinh thêm hai tệp đi kèm: `*.db-wal` và `*.db-shm`. Khi sao lưu thủ công, nên dùng lệnh backup chính thức của SQLite thay vì chỉ copy tệp `.db`.

## Khi nào áp dụng / lưu ý

- **Nên dùng khi:** dịch vụ đơn node trên SSD/NVMe cục bộ (như [[projects/2026-12-url-shortener/journal]]).
- **Không nên dùng khi:** tệp DB nằm trên thư mục đồng bộ mạng hoặc container gắn ổ NFS/SMB.
