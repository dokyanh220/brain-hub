# Xung đột tri thức (`_conflicts.md`)

> Khi hai nguồn mâu thuẫn, agent ghi vào đây với trạng thái `open` và **HỎI NGƯỜI DÙNG**.

## C-001: Dùng SQLite WAL hay chuyển về DELETE journal khi có khả năng mount ổ mạng

- **Trạng thái:** `open`
- **Phát hiện ngày:** 2026-12-21
- **Note A:** [[wiki/tech/sqlite-wal]] — Khuyến nghị bật WAL để tăng thông lượng đọc đồng thời cho dịch vụ rút gọn URL.
- **Note B:** [[raw/_archived/2026-12-05-sqlite-wal]] — Cảnh báo chính thức rằng WAL có nguy cơ hỏng dữ liệu trên ổ mạng chia sẻ (NFS/SMB) vì cần bộ nhớ chia sẻ cục bộ cho `-shm`.
- **Mô tả mâu thuẫn:** [[projects/2026-12-url-shortener/decisions#ADR-001]] giả định chạy trên ổ đĩa cục bộ, nhưng môi trường staging của người dùng chưa xác nhận là đĩa cục bộ hay volume mạng.
- **Quyết định của user:** *(chờ người dùng xác nhận môi trường staging: giữ WAL nếu đĩa cục bộ, hoặc tắt WAL / xem xét đổi DB nếu dùng NFS/SMB)*
