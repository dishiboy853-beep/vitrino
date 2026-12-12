# Ma'lumotlar bazasi

| Guruh | Jadvallar |
|---|---|
| Foydalanuvchi | profiles, user_roles |
| Portfolio | projects, project_categories, project_images, services |
| Kontent | media_items, blog_posts, news_posts, guides, pages, reviews |
| Buyurtma va CRM | orders, order_files, order_events, clients, client_notes |
| Boshqaruv | tasks, finance_records, social_links, site_settings, notifications |
| Tizim | analytics_events, audit_logs, rate_limits |

## Server funksiyalari (faqat service role)
- `create_order(...)` — buyurtma, mijoz, tarix va bildirishnomani birga yaratadi; kuzatuv kodini bir marta qaytaradi.
- `track_order(raqam, kod)` — faqat holat va sanalarni qaytaradi.
- `check_rate_limit(kalit, limit, soniya)` — urinishlar sonini cheklaydi.

`status <> 'draft'` va `published_at <= now()` bo'lgan kontent ommaga ko'rinadi, shuning uchun
rejalashtirilgan nashr uchun alohida cron kerak emas.
