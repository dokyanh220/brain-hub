# Checklist bảo trì vault (bản dành cho người dùng)

- **Ngày thực hiện:** `____-__-__`
- **Phiên số (`sessions_count`):** `______`
- **Chu kỳ hiện tại (`maintenance_every`):** `5` *(có thể đổi trong `.agent/state.json`)*

## 6 mục cần rà soát

- [ ] **Raw note quá 7 ngày chưa xử lý** — kiểm tra `raw/_manifest.md` (dòng `status: pending` với `added:` > 7 ngày) và file chưa vào manifest. Quyết định chưng cất hoặc tự xóa.
- [ ] **Wiki note mồ côi (orphan)** — ghi chú trong `wiki/` không có backlink nào từ `wiki/`, `projects/`, hoặc `MAP.md`. Gắn thêm liên kết hoặc xác nhận xóa.
- [ ] **Xung đột chưa giải quyết** — rà soát mọi mục `status: open` trong `wiki/_conflicts.md` và chốt hướng xử lý.
- [ ] **Độ lệch của `INDEX.md`** — đối chiếu file thật trong `wiki/` & `projects/` với `INDEX.md` (và sub-index). Kiểm tra số dòng ≤ 300. Duyệt rebuild hoặc tách sub-index nếu lệch/vượt.
- [ ] **Dự án thiếu `lessons.md` hoặc `decisions.md`** — đảm bảo mỗi thư mục `projects/YYYY-MM-<slug>/` có đủ ADR và liên kết bài học (không để nguyên placeholder `{{...}}`).
- [ ] **Cập nhật `.agent/state.json`** — ghi `last_cleanup` (ngày hôm nay) và `last_cleanup_session` (= `sessions_count` hiện tại); ghi 1 dòng `MAINTENANCE` vào `.agent/log.md`.

## Ghi chú / quyết định của bạn trong lần bảo trì này

- ...
