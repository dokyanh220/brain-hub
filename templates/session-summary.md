---
session: "{{YYYYMMDD-HHMM}}"
date: "{{YYYY-MM-DD}}"
bug_id: "{{bug-YYYYMMDD-NNN hoặc none}}"
status: "{{investigating | paused | loop-detected | resolved | idle}}"
phase: 1
phase_started_by: "{{initial investigation}}"
attempts_total: 0
attempts_this_phase: 0
sessions_spanned: 1
---

# Session Summary — {{YYYYMMDD-HHMM}}

## Trạng thái bug đang xử lý

- **bug_id:** `{{bug-id hoặc none}}`
- **status:** `{{investigating | paused | loop-detected | resolved | idle}}`
- **phase:** `1` (`{{phase_started_by}}`)
- **attempts_total:** `0`
- **attempts_this_phase:** `0`
- **sessions_spanned:** `1`
- **hypotheses_tried:** {{danh sách hoặc none}}
- **eliminated:** {{danh sách hoặc none}}
- **untested_directions:** {{hướng chưa thử hoặc none}}

## Tóm tắt phiên

- **Task:** {{ten_task}}
- **Kết quả:** {{tom_tat_1_2_cau}}
- **File đã sửa:** {{danh_sach}}
- **Bước tiếp theo:** {{next_steps}}
