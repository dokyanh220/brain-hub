<p align="center">
  <img src="./assets/logo.webp" alt="OEB brain-hub logo" width="180" />
</p>

<h1 align="center">OEB — Obsidian Experience Brain (v2.0)</h1>

<p align="center">
  <strong>@dokyanh/brain-hub</strong> — CLI, skill, templates và hooks vận hành <strong>Second Brain</strong> trên <strong>Obsidian</strong> cho AI Agent với <strong>3 tầng gợi nhớ lỗi</strong>, <strong>Loop Detection xuyên phiên</strong>, <strong>Self-Correction</strong> và <strong>Pending Queue</strong> có duyệt.
</p>

<p align="center">
  Tác giả: <strong>dokyanh</strong>
</p>

---

## Điểm đột phá của OEB v2.0: 3 Tầng Gợi Nhớ Lỗi

| Tầng | Tên | Câu hỏi trả lời | File trong vault |
| :--- | :--- | :--- | :--- |
| **Tầng 1** | Nhớ lỗi (*Symptom*) | "Cái này tôi đã gặp chưa?" | `wiki/_bug-index.md` |
| **Tầng 2** | Nhớ cách sửa (*Fix*) | "Đã gặp thì sửa thế nào?" | `wiki/bugs/<bug-slug>.md` |
| **Tầng 3** | Nhớ ngữ cảnh (*Context*) | "Lần này có giống lần trước không?" | `wiki/_bug-context-map.md` |

> Thiếu Tầng 3, agent nhớ lỗi nhưng áp fix cũ sai ngữ cảnh và *tự tin vào cái sai* — nguy hiểm hơn không nhớ.

### Năng lực cốt lõi
- **Hard Bug Protocol (5 giai đoạn):** triệu chứng → giả thuyết & loại trừ (lưu cả giả thuyết *sai*) → root cause → phòng ngừa + 3 tầng → chưng cất wiki khi user duyệt.
- **Recall Engine (3 lớp) & Proactive Recall:** chuẩn hóa error signature, kiểm tra context trước khi áp fix, cảnh báo sớm ngay trong brainstorm.
- **Loop Detection (3 lớp, 5 loại, xuyên phiên):** phát hiện *Retry / Oscillation / Hypothesis / Escalation / Blind Patch*; giữ nguyên `attempts` và `eliminated` qua `.agent/sessions/`; chạm ngưỡng → **DỪNG** và báo cáo.
- **Self-Correction (4 loại):** `knowledge-gap`, `reasoning-error`, `pattern-misuse`, `recall-failure`.
- **12 Anti-Hallucination Rules & Application Checklist 17 mục** (tổng hợp Ponytail, Superpowers, Matt Pocock, ui-ux-pro-max, Anthropic Skills).
- **Pending Queue (7 file `.jsonl` append-only):** agent tự động *ghi chép*, user là người *phán xét*.
- **Hooks Node.js (0 token) & SHA-256 precondition:** tách quyền sở hữu file giữa hook và agent để không xung đột hash.

---

## Cấu trúc package (`@dokyanh/brain-hub`)

```text
brain-hub/
├── package.json                     # "@dokyanh/brain-hub" v2.0.0, bin: brain-hub
├── bin/brain-hub.js                 # CLI (commander): init | validate | pending reindex | install-skill
├── lib/                             # init.js, validate.js, pending.js, fsutil.js
├── hooks/                           # on_session_start.js, on_edit.js, on_stop.js + JSON mẫu
├── skill/
│   ├── SKILL.md                     # name: oeb, 12 Anti-Hallucination, 18 bước, 15 cấm, 14 bắt buộc
│   └── references/                  # 12 tài liệu progressive disclosure
├── templates/                       # Raw, Wiki, Project, ADR, Bug, Self-Correction, Session, Loop...
├── examples/url-shortener/          # Ví dụ đầy đủ: project + 2 bug 3 tầng + loop xuyên phiên + SC
├── docs/                            # USER-GUIDE, MAINTENANCE-CHECKLIST, SELF-CHECK, PUBLISH
└── assets/logo.webp
```

---

## Cài đặt & Bắt đầu nhanh

```bash
# 1. Cài CLI (hoặc từ source: npm install && npm link)
npm install -g @dokyanh/brain-hub

# 2. Tự tạo vault trong Obsidian (để sinh .obsidian/)
# 3. Khởi tạo OEB trong vault (+ hook global Antigravity + Claude Code + skill dự án tùy chọn)
brain-hub init --vault "C:/Users/ten-ban/Obsidian/my-second-brain" --global --claude

# 4. Cài skill global `oeb` cho Antigravity
brain-hub install-skill

# 5. Kiểm tra sức khỏe vault
brain-hub validate
brain-hub pending reindex
```

Cần cài skill cấp dự án riêng lẻ? Thêm `--project-skill "<đường-dẫn-repo>"` khi chạy `brain-hub init`.

---

## Tài liệu

- [Hướng dẫn sử dụng đầy đủ](./docs/USER-GUIDE.md)
- [Checklist bảo trì 7 mục](./docs/MAINTENANCE-CHECKLIST.md)
- [Báo cáo tự kiểm tra (SELF-CHECK)](./docs/SELF-CHECK.md)
- [Hướng dẫn publish GitHub & npm](./docs/PUBLISH.md)
- [Ví dụ `url-shortener` (2 bug giống signature, khác root cause + loop xuyên phiên)](./examples/url-shortener/INDEX.md)

---

**Tác giả:** dokyanh
