ТВОЙ МАЛЕНЬКИЙ НОВЫЙ ГОД — комплект файлов

СОДЕРЖИМОЕ
index.html, style.css, app.js — публичный сайт.
admin.html, admin.css, admin.js — панель администратора.
config.js.example — пример конфигурации Supabase.
supabase-migration.sql — SQL-функция безопасной выдачи публичных данных.

ВАЖНО ПЕРЕД ЗАГРУЗКОЙ
1. Не заменяй свой действующий config.js файлом config.js.example. В архиве намеренно нет твоих ключей.
2. Сохрани текущий config.js, где уже указаны твои Supabase URL и Publishable key. Добавь в него строку: window.SITE_TOTAL_DAYS = 14;
3. Сначала выполни supabase-migration.sql в Supabase → SQL Editor.
4. Затем загрузи/замени index.html, style.css, app.js, admin.html, admin.css, admin.js в корень GitHub-репозитория.
5. Открой сайт по адресу GitHub Pages. Админка: /admin.html.

ПРИМЕЧАНИЯ
- Старт календаря: 01.01.2027 00:00, Иркутск (UTC+8).
- Прогресс хранится в браузере посетительницы (localStorage), а не в аккаунте. При смене устройства прогресс не переносится.
- Админ-панель использует Supabase Auth email/password и таблицу admin_users.
- Не вставляй Secret key или service_role key в config.js.
- Для публикации загадок и фото сначала нужно добавить записи через admin.html. Количество дней редактируется там же и хранится в Supabase.
