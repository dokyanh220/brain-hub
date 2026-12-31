# OEB v2.4 (RFC / Thiết kế) — Kiến trúc Layered Brain (2–3 Brain cùng lúc)

- **Trạng thái:** Đã triển khai (Stable — `@dokyanh/brain-hub@2.4.0`)
- **Ngày lập:** `2026-12-31`
- **Kế thừa từ:** [OEB v2.3.0](../v2.3/RESEARCH-MULTI-MACHINE-MCP.md)
- **Mục tiêu:** Cho phép 1 AI Agent vận hành đồng thời **Project Brain + (Team Brain tùy chọn) + Global Brain** mà **không tăng Tool Schema Overhead**, **không tăng token `recall`**, **không nhiễm chéo tri thức** và **có quy tắc phá xung đột rõ ràng**.

---

## 1. Xung đột thật sự nằm ở đâu?

Về mặt kỹ thuật (đường dẫn, Git, `.agent/cache.sqlite`), các brain nằm ở thư mục tách biệt nên không đè file nhau. Xung đột nằm ở **tầng nhận thức của AI Agent** tại 3 điểm:

1. **Mâu thuẫn quy tắc (Rule Conflict):** Global Brain lưu chuẩn chung (*"Luôn bật SQLite WAL"*), còn Project Brain lưu ngoại lệ dự án (*"Repo này chạy trên NFS nên cấm WAL, dùng DELETE mode"*).
2. **Nhiễm chéo tri thức (Cross-project Pollution):** Workaround đặc thù của Project B vô tình lọt vào Global rồi áp sai cho Project A.
3. **Phình token & Schema Overhead:** Nếu dựng 2–3 MCP server riêng (`oeb-global`, `oeb-project`, `oeb-team`), số lượng tool tăng gấp 2–3 lần và AI phải tự gọi `recall` nhiều lượt rồi tự gộp.

---

## 2. Kiến trúc Layered Router (1 MCP Server duy nhất — vẫn 5 tool)

```mermaid
flowchart LR
  Agent["AI Agent"] <-->|"5 tools (0 tăng schema)"| Router["oeb-mcp.js (Layered Router)"]

  subgraph Layers["Thứ tự ưu tiên (Cao → Thấp)"]
    P["1. Project Brain\n<repo>/.brain/\n(tự phát hiện theo cwd)"]
    T["2. Team / Domain Brain\n(tùy chọn trong ~/.oeb/config.json)"]
    G["3. Global Brain\n~/kupin-brain\n(fallback cá nhân, sync Git)"]
  end

  Router --> P
  Router --> T
  Router --> G
```

### Quy ước phát hiện tầng (Zero-Config cho dự án mới)
- **Tầng 1 — Project Brain (Ưu tiên cao nhất / Override):** tự động phát hiện khi thư mục làm việc (`cwd` truyền vào `recall` / `capture_draft`) hoặc thư mục cha chứa `.brain/` (hoặc `.oeb-project/`). Không cần sửa `mcp_config.json` khi mở dự án mới.
- **Tầng 2 — Team Brain (Tùy chọn):** chỉ bật khi user khai báo `"teamVaults": [...]` trong `~/.oeb/config.json`.
- **Tầng 3 — Global Brain (Nền tảng / Fallback):** vault cá nhân mặc định (`vaultPath` trong `~/.oeb/config.json`), luôn tồn tại.

---

## 3. Cơ chế ĐỌC (`recall`) & Phá xung đột

- Mở rộng 2 tham số tùy chọn trên `recall`: `cwd` (để tự phát hiện Project Brain) và `scope` (`"all"` mặc định | `"project"` | `"global"`).
- **Ngân sách cố định:** dù có 1, 2 hay 3 brain, server vẫn chỉ trả về **tổng tối đa 3 kết quả** (≤ 600 token), gắn nhãn rõ tầng nguồn: `[PROJECT]`, `[TEAM]`, `[GLOBAL]`.
- **Trọng số phân tầng:** kết quả từ tầng trên được cộng điểm ưu tiên (`project +3.0`, `team +1.5`, `global +0.0`).
- **Quy tắc phá xung đột (`project > team > global`):**
  - Nếu `project` và `global` cùng khớp 1 chủ đề / `error_signature` nhưng khác hướng xử lý → **Project Brain luôn thắng**.
  - Nếu Project Brain đang ghi đè một note `severity: high` hoặc `loop_prone: true` của Global → `recall` gắn thêm trường `override_warning` buộc agent giải thích ngắn gọn lý do ghi đè với user.

---

## 4. Cơ chế GHI (`capture_draft` & `reinforce`) — Không trộn mù

- Thêm tham số **`target`: `"project" | "global"`** cho `capture_draft`:
  - Khi **không có** Project Brain → mặc định `"global"`.
  - Khi **có** Project Brain → **bắt buộc** agent chọn rõ `target`:
    - Quyết định kiến trúc (ADR), hack/workaround gắn với codebase hiện tại, convention nội bộ → `target: "project"` (ghi vào `<repo>/.brain/raw/drafts/`).
    - Bài học kỹ thuật tái sử dụng xuyên dự án (đã ẩn danh, qua bộ lọc secret) → `target: "global"` (ghi vào `<global-vault>/raw/drafts/`).
- `reinforce(note_id, ...)` tự định tuyến theo tiền tố tầng (`project:wiki/...` → `<repo>/.brain/raw/signals/`, `global:wiki/...` → `<global-vault>/raw/signals/`).

---

## 5. Điều kiện triển khai (YAGNI Gate)

Chưa viết code v2.4 cho tới khi **v2.3.0** (1 Global Brain + 2 máy Windows/Debian + Hard Gate) chạy ổn định thực tế và bạn thật sự có ≥ 1 dự án cần tách `.brain/` riêng trong repo code.
