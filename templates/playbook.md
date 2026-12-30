---
tags: [playbook, "{{domain}}"]
status: verified
works_when: "{{stack / OS / version}}"
success_count: 1
fail_count: 0
last_verified: "{{YYYY-MM-DD}}"
last_failure: null
updated: "{{YYYY-MM-DD}}"
---

# Playbook: {{ten_task_co_ban}}

## Khi nào dùng & điều kiện (`works_when`)
- **Dùng khi:** {{mo_ta_1_cau}}
- **Đúng khi (`works_when`):** {{stack, OS, phiên bản cụ thể — khác thì hỏi user trước khi chạy}}

## Các bước thực hiện (đã kiểm chứng)
1. {{buoc_1}}
   ```bash
   {{lenh_1}}
   ```
2. {{buoc_2}}
   ```bash
   {{lenh_2}}
   ```

## Cách xác minh (`verify`)
- Chạy: `{{lenh_xac_minh}}`
- Kết quả đúng: {{dau_hieu_pass_cu_the}}

## Không làm / Bẫy hay gặp (`gotchas`)
- ~~{{cach_lam_sai_hoac_eliminated}}~~ — lý do tránh: {{...}}
- Bug liên quan: [[{{wiki/bugs/slug_neu_co}}]]
