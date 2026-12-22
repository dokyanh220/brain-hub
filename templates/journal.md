---
project: "{{YYYY-MM}}-{{slug}}"
updated: "{{YYYY-MM-DD}}"
tags: [{{tag1}}, {{tag2}}]
---

# Nhật ký dự án — {{ten_du_an}}

## Phiên {{YYYY-MM-DD}} — {{ten_task_ngan}}

- **Loại task:** {{code | không-code | spike}}
- **Tri thức đã đọc trước khi làm:** [[{{link_decisions_hoac_patterns}}]]

### Brainstorm — {{ten_tinh_nang}}
- **Mục tiêu:** {{1_2_cau_do_duoc}}
- **Ràng buộc:** {{rang_buoc_ky_thuat_hoac_nghiep_vu}}
- **Phương án cân nhắc (≥ 2):**
  1. {{phuong_an_A}} — ưu: {{...}}, nhược: {{...}}
  2. {{phuong_an_B}} — ưu: {{...}}, nhược: {{...}}
- **Rủi ro & trường hợp biên:** {{liet_ke}}
- **YAGNI — không làm gì lúc này?** {{liet_ke}}
- **Câu hỏi cần hỏi user:** {{neu_co_ghi_ro_hoac_khong_co}}
- **Quyết định chọn:** {{phuong_an_chon_va_link_ADR_neu_co}}

### Chu trình TDD (chỉ với task `code`)

- `{{ten_test_1}}` → **RED** ({{ly_do_fail}}) → **GREEN** ({{cach_sua_toi_thieu}}) → **REFACTOR** ({{don_dep}})

### Kết quả & bước tiếp theo

- **Hoàn thành:** {{tom_tat_1_2_cau}}
- **ADR tạo mới:** {{ADR-XXX_hoac_khong}}
- **Ứng viên đã append vào `.agent/pending/`:** {{L-YYYYMMDD-01_hoac_khong}}
- **Bài học đã duyệt trong wiki:** [[wiki/lessons/{{slug}}]]
- **Bước tiếp theo:**
  1. {{viec_ke_tiep}}
