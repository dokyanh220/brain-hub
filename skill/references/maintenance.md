# Bảo trì định kỳ vault

> Mục tiêu: giữ cho vault gọn, bản đồ chính xác và tri thức không bị mục nát theo thời gian.

## 1. Điều kiện kích hoạt

- **Tự động theo chu kỳ:** đầu mỗi phiên (bước 0), đọc `.agent/state.json`. Nếu:
  `sessions_count - last_cleanup_session >= maintenance_every`
  *(mặc định `maintenance_every = 5`, người dùng có thể đổi)* → chạy checklist bên dưới và báo cáo trước khi bắt đầu task chính (hoặc hỏi người dùng muốn làm ngay hay hoãn).
- **Thủ công:** bất cứ khi nào người dùng yêu cầu "bảo trì vault" hoặc "chạy checklist bảo trì".
- **Định nghĩa 1 phiên:** đúng 1 lần agent hoàn thành bước 9 (cập nhật `state.json` cuối phiên và tăng `sessions_count`).

## 2. Checklist 7 mục (và cách phát hiện cụ thể)

- [ ] **Raw note quá 7 ngày chưa xử lý**
  - *Cách phát hiện:* đọc `raw/_manifest.md`, lọc các dòng `status: pending` có `added:` cách ngày hiện tại `> 7` ngày. Ngoài ra dùng `list_directory` kiểm tra có file nào trong `raw/ideas/`, `raw/web/`, `raw/inbox/` chưa xuất hiện trong `_manifest.md` không.
  - *Hành động:* **báo người dùng** danh sách file + đề xuất chưng cất hoặc xóa. Không tự xóa.

- [ ] **Wiki note orphan (không có backlink)**
  - *Cách phát hiện:* lấy danh sách file trong `wiki/` (trừ `_conflicts.md`, `_index.md`). Với mỗi file, grep `[[<relative-path-không-duôi>]]` và `[[<tên-file-không-duôi>]]` trong `wiki/`, `projects/`, `MAP.md` (không tính dòng trong `INDEX.md`). Nếu không có kết quả nào → orphan.
  - *Hành động:* đề xuất thêm liên kết từ note/dự án liên quan hoặc đề xuất xóa (**chờ người dùng xác nhận** nếu xóa).

- [ ] **Conflict trong `pending/conflicts.jsonl` hoặc `wiki/_conflicts.md` chưa giải quyết**
  - *Cách phát hiện:* kiểm tra mục `pending` trong `.agent/pending/conflicts.jsonl` (qua `_index.md` hoặc `brain-hub pending reindex`) và grep `status: open` trong `wiki/_conflicts.md`.
  - *Hành động:* liệt kê ID, 2 note mâu thuẫn, tóm tắt khác biệt và **báo người dùng** quyết định.

- [ ] **Đồng bộ `wiki/_bug-index.md` và `wiki/_bug-context-map.md`**
  - *Cách phát hiện:* đối chiếu danh sách file trong `wiki/bugs/` với hai file chỉ mục lỗi; đảm bảo bug `loop_prone: true` có tag `loop-prone`.
  - *Hành động:* báo file thiếu hoặc đề xuất cập nhật (không tự xóa).

- [ ] **`INDEX.md` lệch so với hệ thống file**
  - *Cách phát hiện:* so danh sách file `.md` thật trong `wiki/` và `projects/` (trừ `_conflicts.md`, `_template.md`, `_index.md`) với các đường dẫn liệt kê trong `INDEX.md` (và sub-index nếu có). Kiểm tra thêm `INDEX.md` có vượt 300 dòng không.
  - *Hành động:* báo rõ file thiếu dòng / dòng trỏ file không tồn tại / vượt 300 dòng. Chỉ rebuild hoặc tách sub-index **sau khi người dùng xác nhận**.

- [ ] **Dự án chưa có `lessons.md` hoặc `decisions.md`**
  - *Cách phát hiện:* với từng thư mục `projects/YYYY-MM-<slug>/`, kiểm tra sự tồn tại và nội dung tối thiểu của `decisions.md` và `lessons.md` (không còn toàn placeholder `{{...}}`).
  - *Hành động:* đề xuất bổ sung ADR hoặc bài học còn thiếu cùng người dùng.

- [ ] **`pending/` (7 file `.jsonl`) vượt quá 50 mục chưa duyệt**
  - *Cách phát hiện:* đọc dòng tổng hợp ở đầu `.agent/pending/_index.md` (hoặc chạy `brain-hub pending reindex`).
  - *Hành động:* nhắc người dùng duyệt hoặc từ chối bớt hàng đợi để không làm ứ đọng kinh nghiệm.

- [ ] **Cập nhật `state.json`**
  - *Hành động:* sau khi hoàn thành kiểm tra (và các sửa chữa đã được user duyệt), cập nhật:
    - `last_cleanup`: ngày hiện tại `YYYY-MM-DD`
    - `last_cleanup_session`: giá trị `sessions_count` hiện tại
  - Ghi 1 dòng tóm tắt `MAINTENANCE` vào `.agent/log.md`.

## 3. Mẫu báo cáo bảo trì gửi người dùng

```markdown
### Báo cáo bảo trì vault — YYYY-MM-DD (phiên #N)
1. **Raw > 7 ngày:** <số lượng> — <liệt kê file hoặc "Không có">
2. **Wiki orphan:** <số lượng> — <liệt kê + đề xuất link/xóa hoặc "Không có">
3. **Conflict đang mở:** <số lượng> — <mã C-XXX + tóm tắt hoặc "Không có">
4. **Độ lệch INDEX.md:** <số dòng hiện tại/300> — <file thiếu / link chết hoặc "Đồng bộ">
5. **Dự án thiếu lessons/decisions:** <liệt kê hoặc "Đầy đủ">
6. **Hàng đợi `pending/` > 50 mục:** <số lượng pending hiện tại — nhắc duyệt nếu > 50>
7. **Cần bạn xác nhận:** <danh sách câu hỏi rõ ràng để user duyệt>
```

*(Lưu ý: không tự xóa, đổi tên hoặc rebuild `INDEX.md` khi chưa có trả lời đồng ý của người dùng.)*
