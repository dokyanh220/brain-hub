---
title: "So sánh bộ đếm base62 và nanoid cho mã rút gọn"
source: "ghi chú cá nhân"
captured: "2026-12-10"
type: "idea"
---

# So sánh bộ đếm base62 và nanoid cho mã rút gọn

## Nội dung thô

- `nanoid` sinh chuỗi ngẫu nhiên khó đoán, không lộ số lượng URL đã tạo, nhưng phải xử lý retry khi va chạm và thêm phụ thuộc ngoài.
- Bộ đếm tự tăng (`AUTOINCREMENT`) kết hợp mã hóa base62 thì không bao giờ va chạm, chuỗi ngắn dần (1–5 ký tự khi quy mô nhỏ), không cần cài thư viện.
- Nếu sau này cần ẩn số lượng URL thật, có thể xáo trộn ID bằng phép ánh xạ khả nghịch hoặc chuyển sang mã ngẫu nhiên.

## Câu hỏi / gợi ý ban đầu

- Khi nào quy mô đủ lớn để lo người dùng đoán được ID tiếp theo? *(chưa có số liệu cụ thể — để `pending` đến khi có yêu cầu bảo mật rõ ràng)*
