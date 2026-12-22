---
tags: [database, lesson, sqlite, testing]
source: "[[projects/2026-12-url-shortener/journal]]"
created: "2026-12-22"
updated: "2026-12-22"
---

# Luôn đặt `busy_timeout` khi test song song trên file SQLite

## Tóm tắt

Chạy song song các test tích hợp dùng chung một file SQLite trên đĩa dễ gây lỗi `SQLITE_BUSY` chập chờn dù đã bật chế độ WAL.

## 3 câu hỏi chưng cất

- **Liên kết với tri thức nào đã có?** [[wiki/tech/sqlite-wal]], [[wiki/patterns/repository-pattern-sqlite]], [[projects/2026-12-url-shortener/lessons]]
- **Giải quyết vấn đề gì?** Loại bỏ lỗi test chập chờn `SQLITE_BUSY` khi hai thao tác ghi ngắn diễn ra gần như cùng lúc.
- **Mâu thuẫn với note nào?** Không phát hiện mâu thuẫn.

## Triệu chứng & nguyên nhân gốc

- **Triệu chứng:** 1–2 test thất bại ngẫu nhiên với mã `SQLITE_BUSY: database is locked` khi chạy song song.
- **Nguyên nhân gốc:** WAL cho phép đọc song song với ghi nhưng vẫn chỉ cho **một** giao dịch ghi tại một thời điểm; nếu `busy_timeout` bằng `0`, thao tác ghi thứ hai lỗi ngay lập tức.

## Cách xử lý & phòng tránh

1. Unit test ưu tiên dùng `:memory:` (mỗi test 1 DB riêng).
2. Khi bắt buộc dùng file trên đĩa, luôn khởi tạo kết nối với `PRAGMA busy_timeout = 5000;`.
3. Xác nhận lại bằng cách chạy lặp bộ test tích hợp 10 lần liên tiếp không còn `SQLITE_BUSY`.
