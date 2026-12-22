# Thử nghiệm có kiểm soát, Loop Detection & Phase Reset

> Mục tiêu: chặn "tự mò" chứ **không** chặn "sửa". Khi chạm ngưỡng thử nghiệm, agent **dừng lại báo cáo và chuyển sang hợp tác**; khi user cung cấp thông tin mới thì thực hiện **Phase Reset** có kiểm soát.

## 0. Khởi tạo (bắt buộc trước khi thử bất kỳ hướng nào)

1. Đọc `.agent/state.json` → lấy `current_bug` nếu có.
2. Nếu chưa có bug hiện tại → tạo mới:
```json
{
  "bug_id": "bug-YYYYMMDD-NNN",
  "phase": 1,
  "phase_started_by": "initial investigation",
  "attempts_total": 0,
  "attempts_this_phase": 0,
  "hypotheses_tried": [],
  "eliminated": [],
  "files_modified": [],
  "error_signatures_seen": [],
  "last_error_signature": null,
  "status": "investigating",
  "sessions_spanned": 1
}
```
3. Ghi lại `error_signature` ban đầu vào `error_signatures_seen`.
4. Đọc session gần nhất trong `.agent/sessions/` nếu có → nạp tiến độ cũ (`investigating` / `loop-detected` / `paused`).
5. Đọc `wiki/_bug-index.md` → grep theo `error_signature`. Khớp bug cũ → đọc bug note và kiểm tra **Tầng 3 (Context)**. **Không** thử lại giả thuyết đã có trong `eliminated` của bug cũ.

## 1. Trước mỗi lần thử (bắt buộc kiểm tra 5 điều)

1. **Kiểm tra 1 — Trùng giả thuyết?** Hướng này có trong `hypotheses_tried` (hoặc `eliminated`) không? Có → **DỪNG** (trừ khi có thông tin mới — xem mục 4).
2. **Kiểm tra 2 — Trùng error signature?** Lỗi dự kiến sau khi thử có trùng `error_signatures_seen` không? Có → **DỪNG** (loop quay lại trạng thái cũ).
3. **Kiểm tra 3 — Trùng file?** File sắp sửa đã nằm trong `files_modified` ≥ 2 lần (hoặc `hook-state.json.recent_edited_files`) không? Có → **DỪNG**.
4. **Kiểm tra 4 — Escalation?** Tập file sắp sửa có phải *superset* của lần trước không? Có → **CẢNH BÁO** phạm vi đang mở rộng dần.
5. **Kiểm tra 5 — Ngưỡng cứng?** `attempts_this_phase >= 3`? Có → **DỪNG**, chuyển sang mục 3.

*5 loại loop cần nhận diện:* **Retry** (cùng fix ≥ 2 lần) · **Oscillation** (sửa A hỏng B, sửa B hỏng A) · **Hypothesis** (quay lại hướng đã loại) · **Escalation** (phạm vi phình dần) · **Blind Patch** (`try/catch`, `if null`, `sleep` không hiểu root cause).

## 2. Khi thực hiện thử nghiệm

1. Ghi hướng thử vào `hypotheses_tried`:
   `{"h": "<mô tả hướng>", "why_suspect": "<lý do>", "test": "<cách test>", "result": null}`
2. Tăng `attempts_this_phase++` và `attempts_total++`.
3. Ghi file sắp sửa vào `files_modified`.
4. Thực hiện thử nghiệm → ghi `result` → cập nhật `error_signatures_seen` & `last_error_signature`.
5. **Thành công** (lỗi hết) → sang **mục 5**.
6. **Thất bại** → thêm vào `eliminated`:
   `{"h": "<hướng>", "evidence": "<bằng chứng loại>", "phase_eliminated": <phase hiện tại>}` → quay lại **mục 1**.

## 3. Khi chạm ngưỡng (bắt buộc dừng và báo cáo)

Dừng **ngay** khi đúng bất kỳ điều kiện nào:
`attempts_this_phase >= 3` · cùng `error_signature` ≥ 2 lần · cùng file sửa ≥ 3 lần · giả thuyết trùng `hypotheses_tried` · phạm vi file mở rộng ≥ 2 lần liên tiếp · thời gian debug > 30 phút · token > 20% budget phiên.

Báo cáo theo đúng mẫu `templates/loop-report.md` (`⚠️ CHẠM NGƯỠNG THỬ NGHIỆM — CHUYỂN SANG HỢP TÁC`, gồm: đã chắc chắn, đã loại, **hướng CHƯA thử**, câu hỏi cần user trả lời, 4 lựa chọn tiếp theo). **CHỜ user trả lời, không tự tiếp tục.**

## 4. Phase Reset — khi user cung cấp thông tin mới

Khi user cung cấp **thông tin mới thực sự** (stack trace đầy đủ hơn, manh mối nguyên nhân, context mới env/version/config, gợi ý hướng chưa thử, hoặc sửa giả định sai):

1. `phase++`
2. `attempts_this_phase = 0`
3. `phase_started_by = "<mô tả thông tin mới>"`
4. **GIỮ NGUYÊN:** `attempts_total`, `hypotheses_tried`, `eliminated`.
5. Ghi log vào `.agent/log.md`:
   `[YYYY-MM-DD HH:MM] Phase reset: phase <cũ> → <mới>. Lý do: <...>`

**Ngoại lệ — thử lại giả thuyết cũ:** nếu thông tin mới làm thay đổi lý do loại:
- ĐƯỢC PHÉP thử lại, nhưng PHẢI khai báo rõ: *"Thử lại `<h>` vì thông tin mới: `<lý do cụ thể>`"*.
- Ghi vào `hypotheses_tried` kèm `"retried_in_phase": <N>`.

## 5. Khi sửa được lỗi (ghi nhận thành công)

- Ghi `what_worked_eventually`, `final_phase = phase`, `total_attempts = attempts_total`, `status = "resolved"`.
- Hoàn thiện bug record đủ 5 giai đoạn trong `.agent/pending/bugs.jsonl`.
- Ghi bài học: *"Khi gặp bug dạng này, đừng thử `<các hướng đã loại>`, thử `<hướng thành công>` trước"*.
- Nếu bug từng loop → append bản cập nhật vào `.agent/pending/loops.jsonl` với `"outcome": "resolved"`.
- Khi user duyệt: cập nhật `wiki/bugs/<slug>.md`, `wiki/_bug-index.md` (tag `loop-prone` nếu từng loop) và `wiki/_bug-context-map.md`.

## 6. Khi user chọn Pause

- Ghi bug record với `status: "paused"`, nêu rõ `phase` hiện tại, hướng đã thử và hướng chưa thử.
- Hook `on_stop.js` lưu session summary (`.agent/sessions/YYYYMMDD-HHMM.md`) kèm đầy đủ tiến độ.
- Phiên sau `on_session_start.js` tự nạp lại từ trạng thái `paused` (**không** mất tiến độ).

## 7. 8 Nguyên tắc vàng (không được vi phạm)

1. Không bao giờ reset `attempts_total` — đó là lịch sử.
2. Không bao giờ reset `eliminated` — đó là tài sản.
3. Chỉ reset `attempts_this_phase` khi có thông tin mới thực sự.
4. Không bao giờ thử lại giả thuyết cũ trừ khi có lý do mới được khai báo rõ (`retried_in_phase`).
5. Luôn báo cáo trước khi dừng — không im lặng bỏ cuộc.
6. Luôn đề xuất hướng chưa thử — không chỉ nói "tôi bế tắc".
7. Luôn hỏi user khi không chắc — không tự đoán.
8. Lỗi hiện tại vẫn phải sửa cho được — loop detection chặn "tự mò", không chặn "sửa".
