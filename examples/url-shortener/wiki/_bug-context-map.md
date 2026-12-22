# Bug Context Map (`_bug-context-map.md` — Tầng 3)

> BẮT BUỘC kiểm tra file này khi ≥ 1 bug khớp triệu chứng ở `_bug-index.md`.

## Nhóm bug trông giống nhau

### Nhóm: `"SQLITE_BUSY: database is locked"`
- [[wiki/bugs/sqlite-busy-parallel-tests]] — root cause: `busy_timeout = 0` khi nhiều worker ghi song song — fix works when: test chạy song song, ổ đĩa cục bộ.
- [[wiki/bugs/sqlite-lock-unclosed-transaction]] — root cause: thiếu `ROLLBACK` trong `catch` — fix works when: lỗi lặp lại tất định ngay cả khi chạy tuần tự sau một exception.
- **Phân biệt:** chạy lại **1 test đơn tuần tự**. Hết lỗi → `parallel-tests`; vẫn lỗi sau exception → `unclosed-transaction`.

## Bug có fix dễ sai context
- [[wiki/bugs/sqlite-busy-parallel-tests]] — fix fails when: có transaction mở treo — cảnh báo: tăng `busy_timeout` chỉ làm treo lâu hơn.

## Bug loop-prone
- [[wiki/bugs/sqlite-lock-unclosed-transaction]] — từng loop **1 lần** (xuyên 2 phiên) — cẩn thận hỏi user tái hiện đơn luồng trước khi tăng timeout.
