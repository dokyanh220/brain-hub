# Lược đồ `.agent/state.json`

> Mục tiêu: lưu trạng thái tối thiểu giữa các phiên (~30–60 dòng) để bước 2 luôn nằm trong ngân sách ≤150 token.

## 1. Giải thích từng trường

| Trường | Kiểu | Bắt buộc | Ý nghĩa |
| :--- | :--- | :--- | :--- |
| `version` | number | Có | Phiên bản lược đồ (hiện tại `1`). |
| `vault_path` | string | Có | Đường dẫn tuyệt đối tới thư mục vault (người dùng cung cấp). |
| `current_project` | string \| null | Có | Đường dẫn tương đối dự án đang làm, ví dụ `"projects/2026-12-url-shortener"`, hoặc `null`. |
| `last_session` | object | Có | Tóm tắt phiên gần nhất gồm 4 trường ngắn: `date`, `task`, `summary`, `next_steps`. |
| `last_session.date` | string | Có | Ngày phiên gần nhất (`YYYY-MM-DD`). |
| `last_session.task` | string | Có | Loại và tên task ngắn (vd `"code: thêm endpoint rút gọn URL"`). |
| `last_session.summary` | string | Có | 1–2 câu kết quả chính. |
| `last_session.next_steps` | string[] | Có | Tối đa 3 việc tiếp theo để phiên sau bắt nhịp ngay. |
| `sessions_count` | integer | Có | Tổng số phiên đã hoàn thành bước 9. |
| `last_cleanup_session` | integer | Có | Giá trị `sessions_count` ở lần bảo trì gần nhất. |
| `last_cleanup` | string \| null | Có | Ngày bảo trì gần nhất (`YYYY-MM-DD`), hoặc `null` nếu chưa chạy. |
| `maintenance_every` | integer | Có | Chu kỳ bảo trì theo số phiên (mặc định `5`; người dùng có thể chỉnh, ví dụ `3` hoặc `10`). |
| `read_set` | array | Có | Danh sách metadata/hash **chỉ của các file đọc trong phiên hiện tại**. Đặt về `[]` khi hoàn thành bước 9. |
| `read_set[].path` | string | Có | Đường dẫn tương đối từ gốc vault (dùng `/`). |
| `read_set[].sha256` | string | Có | Chuỗi SHA-256 hex 64 ký tự chữ thường, hoặc `"fallback-no-shell"`. |
| `read_set[].mtime` | string | Có | Thời điểm sửa đổi gần nhất (`ISO-8601`). |
| `read_set[].size` | integer | Có | Kích thước file tính bằng byte. |

## 2. Quy tắc giữ gọn

- **Không** lưu lịch sử mọi file từng đọc qua các phiên → `read_set` luôn được dọn về `[]` ở bước 9.
- **Không** chép nội dung note hoặc log dài vào `state.json` (lịch sử nằm ở `.agent/log.md` và `journal.md`).
- Nếu có thay đổi làm `state.json` vượt ~80 dòng, tóm tắt lại `last_session.summary` và `next_steps`.

## 3. Ví dụ hợp lệ

```json
{
  "version": 1,
  "vault_path": "C:/Users/ten-ban/Obsidian/my-second-brain",
  "current_project": "projects/2026-12-url-shortener",
  "last_session": {
    "date": "2026-12-22",
    "task": "code: bộ đếm base62 và repository SQLite",
    "summary": "Hoàn thành encodeBase62 và CRUD link qua TDD; ghi 2 bài học và 2 ADR.",
    "next_steps": [
      "Hỏi user chốt conflict C-001 (SQLite WAL trên ổ mạng)",
      "Chưng cất raw/ideas/2026-12-10-base62-vs-nanoid.md"
    ]
  },
  "sessions_count": 2,
  "last_cleanup_session": 0,
  "last_cleanup": null,
  "maintenance_every": 5,
  "read_set": []
}
```
