---
project: "2026-12-url-shortener"
updated: "2026-12-21"
tags: [glossary, backend]
---

# Từ điển thuật ngữ (GLOSSARY) — `url-shortener`

> Dùng thống nhất trong code, test, ADR và trao đổi giữa người dùng với AI.

| Thuật ngữ | Định nghĩa | Không gọi là | Ví dụ |
| :--- | :--- | :--- | :--- |
| `ShortCode` | Chuỗi base62 duy nhất đại diện cho một bản ghi URL | `hash`, `token`, `slug` | `"21"` |
| `TargetUrl` | URL đích đầy đủ (`http://` hoặc `https://`) để chuyển hướng | `link`, `dest`, `redirect` | `"https://example.com/docs"` |
| `LinkRecord` | Bản ghi lưu trong bảng `links` gồm `id`, `shortCode`, `targetUrl`, `createdAt` | `row`, `entry`, `item` | `{ id: 125, shortCode: "21", targetUrl: "https://example.com" }` |
