---
title: "Ghi chú nhanh về SQLite chế độ WAL"
source: "tài liệu chính thức SQLite"
captured: "2026-12-05"
type: "web"
---

# Ghi chú nhanh về SQLite chế độ WAL

## Nội dung thô

- Bật `PRAGMA journal_mode = WAL;` cho phép nhiều luồng đọc chạy song song với một luồng ghi.
- Thường đi kèm `PRAGMA busy_timeout = 5000;` để tránh lỗi `SQLITE_BUSY` khi hai ghi ngắn chạm nhau.
- Lưu ý lớn: tài liệu SQLite cảnh báo WAL **không hoạt động an toàn trên ổ mạng chia sẻ** (NFS/SMB) vì cần bộ nhớ chia sẻ cục bộ cho file `-shm`.
- Với dịch vụ nhỏ chạy trên một máy chủ có ổ đĩa cục bộ (SSD/NVMe), WAL giúp tăng độ trễ ổn định rõ rệt so với `DELETE` journal.
