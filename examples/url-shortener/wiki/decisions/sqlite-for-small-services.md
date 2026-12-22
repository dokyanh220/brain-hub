---
tags: [architecture, database, decision, sqlite]
source: "[[projects/2026-12-url-shortener/decisions#ADR-001]]"
created: "2026-12-21"
updated: "2026-12-21"
---

# Chọn SQLite cho dịch vụ đơn node quy mô nhỏ

## Tóm tắt

Với dịch vụ nội bộ hoặc MVP chạy trên một máy chủ có ổ đĩa cục bộ, ưu tiên SQLite thay vì dựng PostgreSQL riêng. Giảm chi phí vận hành, đơn giản hóa backup và giúp bộ test TDD chạy nhanh trong bộ nhớ.

## 3 câu hỏi chưng cất

- **Liên kết với tri thức nào đã có?** [[wiki/tech/sqlite-wal]], [[wiki/patterns/repository-pattern-sqlite]], [[projects/2026-12-url-shortener/decisions#ADR-001]]
- **Giải quyết vấn đề gì?** Tránh gánh nặng vận hành hệ quản trị DB rời khi lưu lượng ghi còn thấp và chỉ có 1 tiến trình ứng dụng.
- **Mâu thuẫn với note nào?** Nếu triển khai trên ổ mạng chia sẻ, cần xem xung đột `C-001` tại [[wiki/_conflicts]].

## Điều kiện áp dụng

- **Chọn SQLite khi:** 1 node ứng dụng, lưu lượng ghi vừa phải, ổ đĩa cục bộ, dữ liệu dưới vài chục GB.
- **Cân nhắc chuyển sang Postgres khi:** cần nhiều node ghi đồng thời, nhân bản phức tạp hoặc lưu trữ trên network filesystem.

## Nguồn gốc

Promote từ [[projects/2026-12-url-shortener/decisions#ADR-001]] vì có thể tái sử dụng cho nhiều dịch vụ nhỏ khác.
