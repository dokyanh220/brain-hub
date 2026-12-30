# Playbooks — Ghi nhớ tự động cách làm task lặp lại (gắn Loop Detection)

> Mục tiêu: agent tự nhận biết task cơ bản lặp lại, tự động lưu cách làm **đã kiểm chứng** vào `wiki/playbooks/` và chỉ thông báo 1 dòng — đồng thời tự phát hiện playbook sai/lỗi thời qua Loop Detection.

## 1. Ngoại lệ auto-save có kiểm soát

- **Được phép tự ghi thẳng** vào `wiki/playbooks/<slug>.md` + cập nhật `INDEX.md` (tag `playbook`) mà **không** cần chờ duyệt `pending/`.
- **Điều kiện cứng:** CHỈ tự lưu khi bước `verify` đã chạy **thành công** và task **không** đang lỗi / `loop-detected` / `paused`.
- **Thông báo bắt buộc (1 dòng gọn):**
  `[OEB] 📌 Đã lưu playbook: [[wiki/playbooks/<slug>]] (verified, <N> lần thành công)`
- Các loại khác (`lessons`, `decisions`, `patterns`, `bugs`, `conflicts`) **vẫn giữ nguyên cổng duyệt `pending/`**.

## 2. Cơ chế nhận biết task lặp lại (gần như 0 token)

1. **Task ≥ 3 bước** có lệnh/thao tác rõ ràng và đã `verify` pass → **tự lưu ngay từ lần 1** vào `wiki/playbooks/<slug>.md`.
2. **Task ngắn (2 bước):** cuối task, cập nhật bộ đếm gọn trong `.agent/task-seen.json` (do agent sở hữu, tối đa ~50 khóa dạng `{"<task-slug>": {"count": 1, "last_seen": "YYYY-MM-DD"}}`). Khi `count >= 2` và đã `verify` pass → **tự lưu thành playbook**.
3. **Không lưu** lệnh đơn 1 dòng tầm thường (`git status`, `npm install`, …).
4. **Lệnh đặc thù chỉ của 1 repo** → ghi trong `projects/<slug>/artifacts.md`, không đưa vào `wiki/playbooks/`.

## 3. Tra cứu (0 tốn thêm token)

- Đầu phiên đã đọc `INDEX.md` ở Bước 1 → lọc các dòng có tag `playbook` khớp domain/task.
- Chỉ tách thêm `wiki/_playbook-index.md` khi vượt **> 30 playbook**.
- Trước khi chạy theo playbook: bắt buộc kiểm tra **`works_when`** (stack / OS / version) và `status`. Nếu khác ngữ cảnh → **hỏi user**, không chạy mù.

## 4. Xác minh 2 chiều gắn với Loop Detection

### A. Lúc tạo playbook mới
- Nếu task chạy trơn tru & `verify` pass → ghi `status: verified`, `success_count: 1`, `fail_count: 0`, `last_verified: YYYY-MM-DD`.
- Nếu task vừa **thoát khỏi Loop Detection** → lấy `what_worked_eventually` làm các bước chính, đưa toàn bộ `eliminated` vào mục **Không làm / Bẫy hay gặp** (link tới `[[wiki/bugs/...]]` nếu có).
- Nếu task đang lỗi / `loop-detected` / `paused` → **CẤM lưu**.

### B. Lúc chạy lại playbook đã có
- **Đúng (`verify` pass, 0 lỗi):** tăng `success_count++`, cập nhật `last_verified`, giữ `status: verified`.
- **Sai / phát sinh lỗi / kích hoạt Loop Detection:**
  1. Tăng `fail_count++`, ghi `last_failure: YYYY-MM-DD` và link `bug_id`.
  2. Đổi `status: needs-review` (nếu `fail_count >= 2` → `status: broken`).
  3. Lần sau gặp playbook `needs-review` hoặc `broken` → **CẤM chạy mù**, báo user trước.
- **Sau khi sửa xong lỗi (thoát loop):** cập nhật lại các bước đúng vào playbook, đặt lại `status: verified`, `fail_count: 0`, `success_count++`, giữ lại lỗi vừa gặp ở mục **Bẫy hay gặp**, và thông báo 1 dòng:
  `[OEB] 🔄 Đã cập nhật lại playbook: [[wiki/playbooks/<slug>]] (verified sau khi sửa lỗi)`
