# INDEX

Bản đồ tổng của vault mẫu `url-shortener` (OEB v2.0 — chỉ để tham khảo). Tối đa **300 dòng**.
Định dạng: `- [tag1, tag2] <relative-path> — <1 câu mô tả> — updated: YYYY-MM-DD`

## Tags
<!-- Từ điển tag kiểm soát (kebab-case) -->
architecture, backend, bug, conflict, database, decision, glossary, lesson, loop-prone, nodejs, pattern, performance, playbook, raw, sqlite, tdd, testing, typescript

## Raw
- [raw] raw/_manifest.md — Danh sách toàn bộ ghi chú thô và trạng thái xử lý — updated: 2026-12-22

## Wiki
- [architecture, database, decision, sqlite] wiki/decisions/sqlite-for-small-services.md — Chọn SQLite làm cơ sở dữ liệu mặc định cho dịch vụ đơn node quy mô nhỏ — updated: 2026-12-21
- [database, pattern, sqlite, typescript] wiki/patterns/repository-pattern-sqlite.md — Tách lớp repository mỏng cho SQLite để test dễ bằng DB trong bộ nhớ — updated: 2026-12-22
- [database, lesson, sqlite, testing] wiki/lessons/sqlite-busy-timeout.md — Luôn đặt `busy_timeout` khi chạy test song song trên cùng file SQLite — updated: 2026-12-22
- [lesson, tdd, testing] wiki/lessons/test-collision-with-seeded-random.md — Tránh dùng dữ liệu ngẫu nhiên không cố định seed khi test chống va chạm mã rút gọn — updated: 2026-12-22
- [bug, database, sqlite, testing] wiki/bugs/sqlite-busy-parallel-tests.md — Bug 3 tầng: `SQLITE_BUSY` do `busy_timeout = 0` khi test song song — updated: 2026-12-22
- [bug, database, loop-prone, sqlite] wiki/bugs/sqlite-lock-unclosed-transaction.md — Bug 3 tầng (`loop-prone`): `SQLITE_BUSY` treo vì thiếu `ROLLBACK` trong `catch` — updated: 2026-12-22
- [playbook, database, sqlite, tdd] wiki/playbooks/node-sqlite-tdd-setup.md — Quy trình khởi tạo SQLite + PRAGMA + ROLLBACK + test TDD (verified, 2 lần) — updated: 2026-12-22
- [database, performance, sqlite] wiki/tech/sqlite-wal.md — Bật chế độ WAL cho SQLite để đọc đồng thời khi có thao tác ghi — updated: 2026-12-20
- [bug, database] wiki/_bug-index.md — Symptom Index (Tầng 1) tra cứu nhanh theo triệu chứng và domain — updated: 2026-12-22
- [bug, database] wiki/_bug-context-map.md — Context Map (Tầng 3) phân biệt các bug trông giống nhau — updated: 2026-12-22
- [conflict, database, sqlite] wiki/_conflicts.md — Theo dõi xung đột tri thức chưa giải quyết (đang mở C-001) — updated: 2026-12-22

## Projects
- [backend, nodejs, sqlite, tdd, typescript] projects/2026-12-url-shortener/journal.md — Nhật ký 2 phiên phát triển dịch vụ rút gọn URL (brainstorm + TDD) — updated: 2026-12-22
- [architecture, decision, sqlite] projects/2026-12-url-shortener/decisions.md — Chứa ADR-001 (SQLite) và ADR-002 (bộ đếm base62) của dự án url-shortener — updated: 2026-12-22
- [lesson, testing] projects/2026-12-url-shortener/lessons.md — Danh sách liên kết 2 bài học rút ra từ dự án url-shortener — updated: 2026-12-22
- [backend, typescript] projects/2026-12-url-shortener/artifacts.md — Đầu ra, đường dẫn module, test và canvas của dự án url-shortener — updated: 2026-12-22
- [glossary, backend] projects/2026-12-url-shortener/GLOSSARY.md — Thuật ngữ chuẩn (`ShortCode`, `TargetUrl`, `LinkRecord`) cho dự án url-shortener — updated: 2026-12-21
