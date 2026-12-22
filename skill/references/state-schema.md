# Lược đồ `.agent/state.json` và `.agent/hook-state.json` (v2)

## 1. `.agent/state.json` (do **agent** sở hữu)

| Trường | Kiểu | Ý nghĩa |
| :--- | :--- | :--- |
| `version` | number | `1` |
| `vault_path` | string | Đường dẫn tuyệt đối tới vault (dùng `/`). |
| `current_project` | string \| null | Dự án đang làm (vd `"projects/2026-12-url-shortener"`). |
| `current_bug` | object \| null | Trạng thái bug đang điều tra (hỗ trợ Loop Detection xuyên phiên). |
| `last_session` | object | `{ date, task, summary, next_steps }` |
| `sessions_count` | integer | Tổng số phiên đã hoàn thành bước 18. |
| `last_cleanup_session` | integer | Giá trị `sessions_count` ở lần bảo trì gần nhất. |
| `last_cleanup` | string \| null | Ngày bảo trì gần nhất (`YYYY-MM-DD`). |
| `maintenance_every` | integer | Chu kỳ bảo trì (mặc định `5`). |
| `read_set` | array | `{ path, sha256, mtime, size }` chỉ của phiên hiện tại; dọn về `[]` ở bước 18. |

### Cấu trúc `current_bug` (hỗ trợ Thử nghiệm có kiểm soát & Phase Reset)
```json
{
  "bug_id": "bug-20261221-002",
  "phase": 1,
  "phase_started_by": "initial investigation",
  "attempts_total": 2,
  "attempts_this_phase": 2,
  "hypotheses_tried": [
    {"h": "Tăng busy_timeout", "why_suspect": "Khớp Tầng 1", "test": "chạy lại test", "result": "vẫn fail"}
  ],
  "eliminated": [
    {"h": "Tăng busy_timeout", "evidence": "Treo 15s rồi vẫn fail", "phase_eliminated": 1}
  ],
  "files_modified": ["src/link-repository.ts"],
  "error_signatures_seen": ["SQLITE_BUSY: database is locked"],
  "last_error_signature": "SQLITE_BUSY: database is locked",
  "status": "investigating",
  "sessions_spanned": 1
}
```
Giá trị `status`: `investigating` | `paused` | `loop-detected` | `resolved`. Khi bug đã giải quyết xong → đặt `"current_bug": null`. **Không bao giờ** reset `attempts_total` hoặc `eliminated`; chỉ reset `attempts_this_phase = 0` khi thực hiện **Phase Reset** do user cung cấp thông tin mới.

## 2. `.agent/hook-state.json` (do **hook** sở hữu — agent chỉ đọc)

```json
{
  "index_stale": false,
  "stale_files": [],
  "recent_edited_files": {
    "projects/2026-12-url-shortener/journal.md": 1
  },
  "recovered_bug": null,
  "project_warnings": [],
  "last_event_ts": "2026-12-22T10:45:00Z"
}
```

- `recovered_bug`: do `on_session_start.js` nạp từ session mới nhất (hoặc `state.current_bug`) kèm `sessions_spanned` đã tăng `+1` để agent tiếp nối mà không đụng hash `state.json`.
- `project_warnings`: mảng cảnh báo do `on_stop.js` / `on_session_start.js` ghi khi `current_project` không có thư mục tương ứng trong `projects/` hoặc có slug gần giống nghi trùng lặp.
- `recent_edited_files`: bộ đếm số lần sửa từng file do `on_edit.js` ghi nhận (hỗ trợ phát hiện ngưỡng sửa cùng file ≥ 3 lần).
