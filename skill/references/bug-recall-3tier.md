# 3 Tầng Gợi Nhớ Lỗi, Hard Bug Protocol & Recall Engine

> Mục tiêu: không chỉ nhớ *"đã gặp lỗi gì"* và *"đã sửa thế nào"*, mà bắt buộc nhớ **khi nào fix ĐÚNG và khi nào fix SAI** (Tầng 3 — Context Memory).

## 1. Kiến trúc 3 tầng gợi nhớ

| Tầng | Tên | Câu hỏi trả lời | Nơi lưu |
| :--- | :--- | :--- | :--- |
| **Tầng 1** | Nhớ lỗi (*Symptom Memory*) | "Cái này tôi đã gặp chưa?" (error signature chuẩn hóa, `early_signals`, domain) | `wiki/_bug-index.md` |
| **Tầng 2** | Nhớ cách sửa (*Fix Memory*) | "Đã gặp thì sửa thế nào?" (`root_cause`, `why_hard`, `fix`, `prevention`, `eliminated`) | `wiki/bugs/<bug-slug>.md` |
| **Tầng 3** | Nhớ ngữ cảnh (*Context Memory*) | "Lần này có giống lần trước không?" (`fix_works_when`, `fix_fails_when`, `similar_but_different`) | `wiki/_bug-context-map.md` + Tầng 3 trong bug note |

**Vì sao Tầng 3 bắt buộc:** thiếu Tầng 3, agent nhớ lỗi nhưng áp fix cũ sai ngữ cảnh và *tự tin vào cái sai* — nguy hiểm hơn cả không nhớ.

## 2. Hard Bug Protocol (5 giai đoạn)

### Định nghĩa "lỗi khó" (thỏa mãn ≥ 2 điều kiện)
- Mất > 15 phút tìm root cause
- Đã thử ≥ 2 giả thuyết sai
- Root cause nằm ngoài file đang sửa
- Chỉ tái hiện trong điều kiện cụ thể
- Fix lần đầu không giải quyết
- User phải can thiệp

### Giai đoạn 1 — Ghi triệu chứng (NGAY khi gặp)
Append dòng mới vào `.agent/pending/bugs.jsonl`:
```json
{
  "id": "bug-YYYYMMDD-NNN",
  "ts": "2026-12-22T10:30:00Z",
  "date": "2026-12-22",
  "project": "projects/2026-12-slug",
  "status": "investigating",
  "title": "Tên ngắn gọn của lỗi",
  "symptom": "1-2 câu triệu chứng cụ thể",
  "error_signature": "lỗi đã chuẩn hóa (bỏ path, line, ID)",
  "context": {"file": "...", "function": "...", "env": "...", "repro": "..."},
  "hypotheses": [],
  "eliminated": [],
  "root_cause": null,
  "why_hard": null,
  "fix": null,
  "prevention": null,
  "early_signals": [],
  "fix_works_when": [],
  "fix_fails_when": [],
  "similar_but_different": [],
  "loop_detected": false,
  "loop_type": null,
  "attempts": 0,
  "what_worked_eventually": null
}
```

### Giai đoạn 2 — Ghi giả thuyết & loại trừ (trong lúc debug)
Append dòng sự kiện mới (cùng `id`, không sửa dòng cũ):
- Giả thuyết mới: `hypotheses` thêm `{"h": "...", "why_suspect": "...", "test": "...", "result": "..."}`.
- Loại trừ: `eliminated` thêm `{"h": "...", "evidence": "..."}`.
- **BẮT BUỘC** ghi cả giả thuyết **SAI** — đây là tài sản quý nhất để phiên sau không lặp lại.

### Giai đoạn 3 — Chốt root cause
Ghi `root_cause` (1 câu tại sao thực sự), `why_hard` (điều gì đánh lừa), `fix` (file/dòng + mô tả), `status: "resolved"`.

### Giai đoạn 4 — Phòng ngừa + đủ 3 tầng (bắt buộc)
- `prevention` — **bắt buộc** tạo ≥ 1 trong 2: **regression test** HOẶC **guard/validation**.
- `early_signals`: triệu chứng nhỏ trước khi lỗi bùng phát.
- `fix_works_when`: điều kiện fix đúng.
- `fix_fails_when`: điều kiện fix sai.
- `similar_but_different`: mảng `{ "bug_id", "symptom_looks_same", "but_root_cause_differs", "how_to_distinguish" }`.

### Giai đoạn 5 — Chưng cất thành wiki (khi user duyệt `approved`)
1. Tạo `wiki/bugs/<bug-slug>.md` theo `templates/bug-note.md` (đủ 3 tầng + frontmatter `type: bug`, `category: lesson`, `severity`, `loop_prone`).
2. Cập nhật `wiki/_bug-index.md` (Symptom Index — Tầng 1).
3. Cập nhật `wiki/_bug-context-map.md` (Context Map — Tầng 3).
4. Cập nhật `INDEX.md` và append dòng `status: "approved"` vào `.agent/pending/bugs.jsonl`.

## 3. Recall Engine — 3 lớp

### Lớp 1: Symptom Index (`wiki/_bug-index.md`)
Gom theo **triệu chứng** (`"<error signature>" → [[wiki/bugs/...]]`), theo **domain** (`frontend`, `backend`, `database`, …) và mục **Bug dễ gây loop**.

### Lớp 2: Matching tự động (bắt buộc trước khi debug)
1. Đọc `wiki/_bug-index.md`.
2. Chuẩn hóa error message (bỏ đường dẫn tuyệt đối, số dòng, ID động, timestamp).
3. Grep `wiki/_bug-index.md` theo error signature.
4. Nếu khớp ≥ 1 bug → đọc `wiki/bugs/<bug-slug>.md`, kiểm tra **`Giả thuyết đã loại trừ`** (KHÔNG thử lại) và **`early_signals`**, sau đó **BẮT BUỘC chuyển sang Lớp 3**.
5. Nếu không khớp → debug từ đầu và ghi bug record mới vào `pending/bugs.jsonl`.

### Lớp 3: Context Check (`wiki/_bug-context-map.md`) — BẮT BUỘC
1. **KHÔNG** chọn ngay bug đầu tiên.
2. Đọc `similar_but_different` của từng bug khớp.
3. Đọc `fix_works_when` và `fix_fails_when`.
4. Kiểm tra ngữ cảnh hiện tại theo `how_to_distinguish`.
5. Chọn bug khớp ngữ cảnh nhất.
6. Nếu **không chắc** → **HỎI USER, KHÔNG đoán**.
7. Nếu áp dụng fix → ghi vào `journal.md`: *"Áp dụng [[wiki/bugs/...]] vì <điều kiện context khớp>"*.

## 4. Proactive Recall (chạy ngay trong Brainstorm block)
- Task liên quan domain gì?
- Grep `wiki/_bug-index.md` theo domain và `wiki/patterns/` theo tag.
- Liệt kê bug đã gặp, lesson về lỗi tương tự, decision ràng buộc.
- Có bug `loop-prone` không? → cảnh báo sớm user.
- Đánh giá rủi ro tái diễn: `cao` / `trung bình` / `thấp`.
- Phòng ngừa cụ thể sẽ áp dụng ngay từ đầu.
