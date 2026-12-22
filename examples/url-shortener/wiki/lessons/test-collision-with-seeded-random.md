---
tags: [lesson, tdd, testing]
source: "[[projects/2026-12-url-shortener/journal]]"
created: "2026-12-22"
updated: "2026-12-22"
---

# Không dùng dữ liệu ngẫu nhiên thiếu seed khi test chống va chạm

## Tóm tắt

Bài test sinh mã rút gọn dựa vào `Math.random()` không tái lập được lỗi khi thất bại và dễ cho kết quả xanh giả. Hãy tiêm hàm sinh số/đếm có thể kiểm soát vào test.

## 3 câu hỏi chưng cất

- **Liên kết với tri thức nào đã có?** [[projects/2026-12-url-shortener/lessons]], [[projects/2026-12-url-shortener/decisions#ADR-002]]
- **Giải quyết vấn đề gì?** Biến test kiểm tra va chạm mã rút gọn từ may rủi thành test tất định, tái lập được 100%.
- **Mâu thuẫn với note nào?** Không phát hiện mâu thuẫn.

## Triệu chứng & nguyên nhân gốc

- **Triệu chứng:** Trong lần thử ban đầu (trước khi chốt [[projects/2026-12-url-shortener/decisions#ADR-002]]), test gọi hàm tạo mã ngẫu nhiên 100 lần nhưng không bao giờ chạm nhánh retry nên không phát hiện lỗi ghi đè.
- **Nguyên nhân gốc:** Không kiểm soát nguồn sinh giá trị nên xác suất đi vào nhánh biên quá thấp.

## Cách xử lý & phòng tránh

- Truyền trực tiếp giá trị đầu vào giả (ví dụ `[125, 125, 126]`) hoặc ưu tiên bộ đếm tự tăng tất định (như base62 counter) để loại bỏ nhu cầu ngẫu nhiên khi không bắt buộc.
- Mọi test trong vòng TDD phải thất bại **ổn định** ở pha Đỏ trước khi viết code production.
