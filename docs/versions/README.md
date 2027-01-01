# Lịch sử Tài liệu theo Phiên bản (`docs/versions/`)

Từ **v2.2.0** trở đi, mọi phiên bản phát hành hoặc đề xuất kiến trúc lớn (RFC/Research) của **OEB (`@dokyanh/brain-hub`)** đều được lưu snapshot riêng tại đây để theo dõi quá trình tiến hóa kiến trúc.

- Thư mục `docs/` gốc luôn giữ tài liệu **phiên bản đang chạy hiện hành** (`USER-GUIDE.md`, `MAINTENANCE-CHECKLIST.md`, `SELF-CHECK.md`, `PUBLISH.md`).
- Thư mục `docs/versions/vX.Y/` giữ snapshot hoặc bản thiết kế cố định của từng phiên bản (không xóa bản cũ khi nâng cấp).

## Danh mục các phiên bản

| Phiên bản | Trạng thái | Tài liệu chính | Trọng tâm |
| :--- | :--- | :--- | :--- |
| **[v2.2](./v2.2/OVERVIEW.md)** | Snapshot (Archived) | [OVERVIEW.md](./v2.2/OVERVIEW.md) | 1 máy local, MCP filesystem, 3 tầng gợi nhớ lỗi, Hard Bug Protocol, Loop Detection + Phase Reset, Playbooks tự động có xác minh, Project Gate, `ACTIVITY.md`, Always-On `GEMINI.md`. |
| **[v2.3](./v2.3/RESEARCH-MULTI-MACHINE-MCP.md)** | Snapshot (Archived) | [RESEARCH-MULTI-MACHINE-MCP.md](./v2.3/RESEARCH-MULTI-MACHINE-MCP.md) | Kiến trúc **2 máy** (Windows nhà ↔ Debian công ty no-sudo): Private Git Repo sync, Local Node.js MCP 5 tool (`oeb-mcp.js` với `node:sqlite` FTS5 + Associative Recall + `reinforce`), Hard Gate `PreToolUse`, tách Sync vs Local chống Git conflict, 1 file/draft, bảo mật 2 môi trường. |
| **[v2.4](./v2.4/LAYERED-BRAIN.md)** | Snapshot (Archived) | [LAYERED-BRAIN.md](./v2.4/LAYERED-BRAIN.md) | **Layered Brain (2–3 brain cùng lúc):** 1 server `oeb-mcp` duy nhất làm Layered Router (`project > team? > global`), tự phát hiện `<repo>/.brain/` theo `cwd`, tổng top-3 giữ nguyên token budget, phân luồng `capture_draft(target)`, CLI `init-project`. |
| **[v2.5](./v2.5/AUTO-RECALL-HARNESS.md)** | Đang chạy (Stable) | [AUTO-RECALL-HARNESS.md](./v2.5/AUTO-RECALL-HARNESS.md) | **Auto-Recall Harness (`PreInvocation`) & Clean `Stop` Hook:** tự chạy `recall` mỗi lượt đổi chủ đề (`invocationNum === 0`), chống lặp theo `(conversationId, note_id)`, dọn spam `SESSION_STOP` & session file. |
