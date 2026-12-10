-- Начальная строка настроек нужна для чистого развёртывания.
INSERT INTO hoa_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
