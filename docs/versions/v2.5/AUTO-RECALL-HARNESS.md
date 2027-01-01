# OEB v2.5.0 — Auto-Recall Harness (`PreInvocation`) & Clean `Stop` Hook

- **Trạng thái:** Đã triển khai (Stable — `@dokyanh/brain-hub@2.5.0`)
- **Ngày lập:** `2027-01-01`
- **Kế thừa từ:** [OEB v2.4.0](../v2.4/LAYERED-BRAIN.md)
- **Nguyên nhân thực tế cần sửa:**
  1. Ở v2.4, `on_pre_edit.js` mở khóa cả `conversationId` ngay sau lần `recall` đầu tiên → khi user **đổi chủ đề giữa phiên** (ví dụ từ `.pkt` Packet Tracer sang `alarm correlation / polling / flapping`), agent không chủ động gọi lại `recall`.
  2. Sự kiện `Stop` của Antigravity kích hoạt ở **cuối mỗi lượt trả lời**, không phải lúc đóng chat → `on_stop.js` cũ spam dòng `SESSION_STOP` vào `ACTIVITY.md` và tạo file `YYYYMMDD-HHMM.md` mỗi phút.

## 1. Giải pháp Harness Push + Dedupe (`hooks/on_prompt.js`)

- Đăng ký ở sự kiện **`PreInvocation`** (chỉ chạy khi `invocationNum === 0`, tức **đúng 1 lần đầu mỗi tin nhắn của user**).
- Tự gọi thẳng `OebIndex.recall({ topic: lastUserInput, cwd })` bên ngoài LLM (0 tốn lượt tool call).
- **Confidence Gate & Token Hygiene:**
  - `MISS` hoặc prompt quá ngắn (`< 8` ký tự) / có `[no-oeb]` → trả `{}` (**0 token**).
  - `HIGH` / `AMBIGUOUS` → lọc bỏ các `note_id` đã bơm trong cùng `conversationId` (`hook-state.json.injected_notes`), chỉ bơm note **mới** (≤ 3 note gọn) kèm nhắc gọi `oeb-mcp/inspect_detail` khi cần đọc sâu và `reinforce` sau khi kiểm chứng.
  - Ghi dòng `**AUTO_RECALL**` vào `ACTIVITY.md` và tự mở khóa `on_pre_edit.js` cho lượt đó.

## 2. Dọn sạch nhiễu ở `hooks/on_stop.js`

- Chỉ ghi file trong `.agent/sessions/` khi có `current_bug` đang mở (`investigating` / `loop-detected` / `paused`) và **ghi đè đúng 1 file theo `conversationId`** (`session-<id>.md`).
- Chỉ append `**SESSION_STOP**` vào `ACTIVITY.md` khi có thay đổi thật (`recent_edited_files`, `current_bug` hoặc `project_warnings` đổi so với `last_stop_sig`).
