---
project: "{{YYYY-MM}}-{{slug}}"
status: "{{active | paused | done}}"
created: "{{YYYY-MM-DD}}"
updated: "{{YYYY-MM-DD}}"
tags: [{{tag1}}, {{tag2}}]
---

# Dự án: {{ten_du_an}}

> Template cho `projects/_template.md`. Khi bắt đầu dự án mới, sao chép cấu trúc thư mục này vào `projects/YYYY-MM-<slug>/`.

## Cấu trúc thư mục dự án

```
projects/{{YYYY-MM}}-{{slug}}/
├── journal.md      # Nhật ký phiên + Brainstorm block + chu trình TDD
├── decisions.md    # Toàn bộ ADR của dự án (ADR-001, ADR-002...)
├── lessons.md      # Danh sách [[wiki/lessons/...]] + 1 dòng ngữ cảnh
├── artifacts.md    # Đầu ra, đường dẫn repo/PR/tài liệu kiểm thử
└── GLOSSARY.md     # Ngôn ngữ chung của dự án
```

## Mục tiêu & phạm vi

- **Mục tiêu:** {{1_2_cau_muc_tieu_do_duoc}}
- **Trong phạm vi:** {{danh_sach_ngan}}
- **Ngoài phạm vi (YAGNI):** {{nhung_thu_co_tinh_chua_lam}}

## Tri thức liên quan

- Quyết định: [[wiki/decisions/{{slug}}]]
- Mẫu thiết kế: [[wiki/patterns/{{slug}}]]
- Thuật ngữ: [[projects/{{YYYY-MM}}-{{slug}}/GLOSSARY]]

## Danh sách file dự án

- [[projects/{{YYYY-MM}}-{{slug}}/journal]]
- [[projects/{{YYYY-MM}}-{{slug}}/decisions]]
- [[projects/{{YYYY-MM}}-{{slug}}/lessons]]
- [[projects/{{YYYY-MM}}-{{slug}}/artifacts]]
- [[projects/{{YYYY-MM}}-{{slug}}/GLOSSARY]]
