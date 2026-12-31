# Lịch sử Tài liệu theo Phiên bản (`docs/versions/`)

Từ **v2.2.0** trở đi, mọi phiên bản phát hành hoặc đề xuất kiến trúc lớn (RFC/Research) của **OEB (`@dokyanh/brain-hub`)** đều được lưu snapshot riêng tại đây để theo dõi quá trình tiến hóa kiến trúc.

- Thư mục `docs/` gốc luôn giữ tài liệu **phiên bản đang chạy hiện hành** (`USER-GUIDE.md`, `MAINTENANCE-CHECKLIST.md`, `SELF-CHECK.md`, `PUBLISH.md`).
- Thư mục `docs/versions/vX.Y/` giữ snapshot hoặc bản thiết kế cố định của từng phiên bản (không xóa bản cũ khi nâng cấp).

## Danh mục các phiên bản

| Phiên bản | Trạng thái | Tài liệu chính | Trọng tâm |
| :--- | :--- | :--- | :--- |
| **[v2.2](./v2.2/OVERVIEW.md)** | Snapshot (Archived) | [OVERVIEW.md](./v2.2/OVERVIEW.md) | 1 máy local, MCP filesystem, 3 tầng gợi nhớ lỗi, Hard Bug Protocol, Loop Detection + Phase Reset, Playbooks tự động có xác minh, Project Gate, `ACTIVITY.md`, Always-On `GEMINI.md`. |
| **[v2.3](./v2.3/RESEARCH-MULTI-MACHINE-MCP.md)** | Đang chạy (Stable) | [RESEARCH-MULTI-MACHINE-MCP.md](./v2.3/RESEARCH-MULTI-MACHINE-MCP.md) | Kiến trúc **2 máy** (Windows nhà ↔ Debian công ty no-sudo): Private Git Repo sync, Local Node.js MCP 5 tool (`oeb-mcp.js` với `node:sqlite` FTS5 + Associative Recall + `reinforce`), tách Sync vs Local chống Git conflict, 1 file/draft, bảo mật 2 môi trường. |
