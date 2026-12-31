# Checklist bảo trì vault OEB (7 mục — mỗi 5 phiên)

- **Ngày thực hiện:** `____-__-__`
- **Phiên số (`sessions_count`):** `______`
- **Chu kỳ hiện tại (`maintenance_every`):** `5` *(đổi trong `.agent/state.json`)*

## 7 mục cần rà soát

- [ ] **Raw note quá 7 ngày chưa xử lý** — kiểm tra `raw/_manifest.md` (dòng `status: pending` có `added:` > 7 ngày) và file chưa vào manifest. Báo user quyết định chưng cất hoặc xóa.
- [ ] **Wiki note mồ côi (orphan)** — ghi chú trong `wiki/` không có backlink từ `wiki/`, `projects/`, hoặc `MAP.md`. Đề xuất gắn liên kết hoặc archive/xóa (chờ user duyệt).
- [ ] **Conflict chưa giải quyết** — kiểm tra các mục `pending` trong `.agent/pending/conflicts.jsonl` và mục `status: open` trong `wiki/_conflicts.md`. Báo user chọn hướng.
- [ ] **`INDEX.md` lệch so với filesystem** — đối chiếu file thật trong `wiki/` & `projects/` với `INDEX.md` (và kiểm tra `.agent/hook-state.json`, số dòng ≤ 300). Chỉ rebuild hoặc tách sub-index khi user xác nhận.
- [ ] **Dự án chưa có `lessons.md` hoặc `decisions.md`** — kiểm tra mọi thư mục `projects/YYYY-MM-<slug>/` (không để toàn placeholder `{{...}}`). Đề xuất bổ sung.
- [ ] **Hàng đợi `pending/` > 50 mục** — xem dòng tổng hợp của `.agent/pending/_index.md` (hoặc chạy `brain-hub pending reindex`). Nhắc user duyệt bớt để tránh ứ đọng.
- [ ] **Playbooks cần rà soát** — kiểm tra `wiki/playbooks/` có file nào bị hạ `status: needs-review` hoặc `broken` (do chạy lại gặp lỗi/dính loop) để cập nhật hoặc gỡ bỏ.
- [ ] **Cập nhật `.agent/state.json`** — ghi `last_cleanup` (ngày hôm nay) và `last_cleanup_session` (= `sessions_count` hiện tại); ghi 1 dòng `MAINTENANCE` vào `.agent/log.md`.

## Ghi chú / quyết định của bạn

- ...
