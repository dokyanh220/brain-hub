---
tags: [database, pattern, sqlite, typescript]
source: "[[projects/2026-12-url-shortener/decisions#ADR-001]]"
created: "2026-12-22"
updated: "2026-12-22"
---

# Repository pattern mỏng cho SQLite (Node/TypeScript)

## Tóm tắt

Đóng gói toàn bộ câu lệnh SQL vào một module repository nhận kết nối DB đã khởi tạo từ bên ngoài, không dùng ORM và không tạo interface trừu tượng khi chỉ có một cách cài đặt. Nhờ đó test chạy cực nhanh với SQLite `:memory:`.

## 3 câu hỏi chưng cất

- **Liên kết với tri thức nào đã có?** [[wiki/decisions/sqlite-for-small-services]], [[wiki/lessons/sqlite-busy-timeout]]
- **Giải quyết vấn đề gì?** Giúp tách truy vấn SQL khỏi logic HTTP/base62 để kiểm thử TDD nhanh và độc lập mà không phình thành ORM nặng.
- **Mâu thuẫn với note nào?** Không phát hiện mâu thuẫn.

## Cấu trúc tối thiểu

- `createLinkRepository(db)` trả về object chỉ gồm các hàm thật sự cần: `insert(targetUrl)`, `findById(id)`, `findByCode(shortCode)`.
- Không tạo generic `BaseRepository<T>` hay lớp `UnitOfWork` khi chỉ có một bảng `links`.
- Test tạo `db` bằng `:memory:`, chạy schema khởi tạo 10 dòng và gọi trực tiếp hàm repository.

## Khi nào áp dụng / lưu ý

- **Nên dùng khi:** dịch vụ nhỏ 1–3 bảng dùng SQLite, ưu tiên tốc độ test và ít phụ thuộc.
- **Không nên dùng khi:** cần chuyển đổi liên tục giữa nhiều hệ quản trị DB hoặc có quan hệ nghiệp vụ rất phức tạp.
- **Ví dụ thực tế:** [[projects/2026-12-url-shortener/journal]].
