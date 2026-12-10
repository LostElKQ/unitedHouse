# Единый дом

Веб-приложение для ТСЖ одного многоквартирного дома. Жители передают показания, получают квитанции и подают заявки. Правление ведёт начисления и график работ.

## Развёртывание

Нужны Docker с Compose v2 и TLS-сертификат. Скопируйте `.env.example` в `.env` и заполните `DATABASE_PASSWORD` и `BETTER_AUTH_SECRET`. Для обоих подойдут отдельные значения, сгенерированные командой `openssl rand -hex 32`. Укажите публичный HTTPS-адрес без завершающего слеша в `PUBLIC_ORIGIN`, включая порт, если он отличается от 443.

Поместите сертификат с цепочкой в `certs/selfsigned.crt` и ключ в `certs/selfsigned.key`. Для локального запуска с самоподписанным сертификатом можно использовать `npm run docker:up`.

```sh
docker compose up -d --build
```

Compose ждёт готовности PostgreSQL, применяет миграции сервисом `migrate` и запускает приложение за nginx. HTTP перенаправляется на `PUBLIC_ORIGIN`. Показания, начисления и пользователи хранятся в томе `pgdata`, фотографии — в томе `uploads`. Для диагностики используйте `docker compose ps -a` и `docker compose logs migrate app nginx`.

После первого запуска создайте администратора. Пример для Bash, где пароль считывается без эха и передаётся через stdin.

```bash
read -rsp 'Временный пароль: ' admin_password
printf '\n'
printf '%s\n' "$admin_password" | docker compose run --rm -T migrate npm run db:create-admin -- 'Иванова Мария Сергеевна' admin@example.ru
unset admin_password
```

При первом входе потребуется сменить пароль.

## Почта для восстановления пароля

Задайте `SMTP_URL` и `SMTP_FROM` в окружении. Для шифрования с начала соединения используйте адрес вида `smtps://user:password@mail.example.org:465`. Адрес вида `smtp://user:password@mail.example.org:587` требует успешного STARTTLS. Специальные символы в логине и пароле кодируйте для URL. Сертификат SMTP-сервера проверяется, отправитель должен быть разрешён почтовым сервером.

## Данные для приёмки

Для стенда используйте отдельное имя проекта Compose, отдельный файл окружения и свободные порты. Например, в `.env.acceptance` установите `DATABASE_PORT=15432`, `HTTP_PORT=8080`, `HTTPS_PORT=8443`, `PUBLIC_ORIGIN=https://localhost:8443` и отдельные секреты.

```sh
docker compose -p unitedhouse-acceptance --env-file .env.acceptance up -d --build
docker compose -p unitedhouse-acceptance --env-file .env.acceptance run --rm migrate npm run db:seed
```

Демоданные загружаются в новую БД без квартир и пользователей и включают тестового администратора `admin@edinyidom.ru`, жителя `ivanova@mail.ru` и исполнителя `dvornik@edinyidom.ru`. Тестовый пароль — `Password1`. Фото для сценариев загрузки нужно прикладывать через интерфейс. Для проверки первичного создания администратора используйте отдельную чистую БД.

Фиксируйте результаты по сборке и окружению в [матрице приёмки](docs/acceptance.md).

## Локальная разработка

```sh
npm ci
npm run db:start
npm run dev
npm run check
npm test
```

Проект использует версии Node.js и npm из `package.json`. Правила работы с репозиторием приведены в [CONTRIBUTING.md](CONTRIBUTING.md).
