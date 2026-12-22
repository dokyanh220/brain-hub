---
type: bug
category: lesson
source: "[[.agent/pending/bugs.jsonl]]"
tags: [bug, "{{domain}}", "{{category}}"]
severity: "{{low | medium | high | critical}}"
loop_prone: false
created: "{{YYYY-MM-DD}}"
updated: "{{YYYY-MM-DD}}"
---

# {{ten_loi}}

## Tầng 1 — Nhận biết (Symptom Memory)

### Triệu chứng
{{1_2_cau_mo_ta_trieu_chung_cu_the}}

### Tín hiệu sớm (`early_signals`)
- {{dau_hieu_nho_truoc_khi_bung_phat}}

### Error signature (đã chuẩn hóa)
`{{error_signature_bo_path_line_id}}`

## Tầng 2 — Sửa (Fix Memory)

### Giả thuyết đã loại trừ
- ~~{{gia_thuyet_sai_1}}~~ — lý do loại: {{bang_chung}}

### Root cause
{{1_cau_tai_sao_thuc_su}}

### Tại sao khó
{{dieu_gi_danh_lua_khi_debug}}

### Fix
{{file_line_va_mo_ta_cach_sua}}

### Phòng ngừa
- {{regression_test_hoac_guard_validation}}

## Tầng 3 — Ngữ cảnh (Context Memory — BẮT BUỘC)

### Fix đúng khi (`fix_works_when`)
- {{dieu_kien_fix_dung}}

### Fix SAI khi (`fix_fails_when`)
- {{dieu_kien_fix_sai}}

### Bug trông giống nhưng khác (`similar_but_different`)
- [[wiki/bugs/{{bug_khac_slug}}]] — giống: {{...}} / khác: {{...}} / phân biệt: {{how_to_distinguish}}

## Loop history (nếu `loop_prone: true`)
- Đã từng loop: {{so_lan}} lần
- Loại loop: {{retry | oscillation | hypothesis | escalation | blind-patch}}
- Thoát loop bằng: {{what_worked_eventually}}

## Áp dụng khi nào
{{dieu_kien_nhan_biet_lan_sau}}

## Liên kết
- Liên quan: [[{{link_du_an_hoac_wiki}}]]
