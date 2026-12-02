/* Пересменка — английская локализация.
   Механика: язык хранится в localStorage("peresmenka.lang"). При EN слой
   проходит по текстовым узлам и атрибутам DOM и заменяет известные русские
   фрагменты на английские одной защищённой регуляркой (числа/время/ET/имена
   остаются). Перевод односторонний и идемпотентный; переключение языка просто
   перезагружает страницу. */
(function () {
  "use strict";
  var LANG_KEY = "peresmenka.lang";
  function getLang() { try { return localStorage.getItem(LANG_KEY) === "en" ? "en" : "ru"; } catch (e) { return "ru"; } }

  // Полные строки интерфейса + фрагменты конкатенаций. Длинные ключи матчатся раньше.
  var MAP = {
    // --- навигация / шапка / общее ---
    "пересменка": "handover", "Пересменка": "Handover",
    "Разделы": "Sections", "доска": "board", "задания": "tasks", "смена": "shift", "график": "schedule",
    "готово.": "done.", "готово": "done",
    "очки": "points", "игры": "games", "компании": "companies", "нет связи": "no connection",
    // --- компании / юниты / документы ---
    "Добавить компанию": "Add company", "Название компании": "Company name",
    "Убрать компанию?": "Remove company?", "Убрать": "Remove",
    "Траки": "Trucks", "Трейлеры": "Trailers",
    "всего ": "total ", " активных ": " active ", "Активных нет.": "None active.",
    "неактивные (": "inactive (", "док.: ": "docs: ",
    "Номер юнита": "Unit number", "Водитель (необяз.)": "Driver (optional)", "водитель: ": "driver: ",
    "+ добавить": "+ add", "+ загрузить документ": "+ upload document",
    "Документы ": "Documents ", "Открыть": "Open", "Скачать": "Download", "Удалить": "Delete",
    "удалить юнит": "delete unit", "сделать inactive": "set inactive", "сделать active": "set active",
    "Сделать неактивным": "MAKE INACTIVE", "Сделать активным": "MAKE ACTIVE",
    // --- юниты / статусы ---
    "юниты.": "units.", "замена масла.": "oil change.",
    "Юнит №": "Unit #", "Гос. номер": "Plate #",
    "Марка / Год": "Make / Year", "Оператор": "Operated By", "Владение": "Ownership", "Статус": "Status",
    "АКТИВЕН": "ACTIVE", "НЕАКТИВЕН": "INACTIVE",
    "Активных": "Active", "Неактивных": "Inactive",
    "активен": "active", "неактивен": "inactive",
    "Активные": "Active", "Неактивные": "Inactive",
    "Оператор-владелец": "Owner Operators", "Аренда/Лизинг": "Rented/Leased", "Компания": "Company",
    // --- вкладки карточки юнита ---
    "Общее": "General", "Замены масла": "Oil changes",
    // --- поля карточки юнита ---
    "Водитель": "Driver", "Марка": "Make",
    "Тип топлива": "Fuel Type", "Гос. номер #": "License Plate #", "Дата ввода": "In Service Date",
    "Полная масса": "Gross Weight", "Число осей": "Number of Axles", "Снаряж. масса": "Unladen Weight",
    "Цвет": "Color", "Тип покупки": "Purchase Type", "Поставщик": "Equipment Provider",
    "Вкл. в IFTA": "Include to IFTA", "IFTA Стикер №": "IFTA Sticker #", "HUT Стикер №": "HUT Sticker #",
    "Платн. дороги/PrePass": "Tolls & PrePass", "Заметки": "Additional Notes",
    "Тек. пробег": "Current Mileage",
    "След. замена": "Next Oil Change", "Следующий срок": "Next Due",
    "Дата посл. ТО": "Last PM Date", "Пробег посл. ТО": "Last PM Mileage",
    // --- форма добавления юнита ---
    "Данные юнита": "Unit Details", "Детали владения": "Ownership Details",
    "Прочее": "Other Details", "Стикеры": "Stickers", "Фото трака": "Truck Photos",
    "Оператор *": "Operated By *", "Юнит № *": "Unit # *",
    "Штат": "State", "Выбрать тип покупки": "Select Purchase Type",
    "Пока нет компаний. Добавь первую выше.": "No companies yet. Add the first above.",
    "Пока нет компаний.": "No companies yet.",
    "Пока нет документов. Загрузи первый.": "No documents yet. Upload the first one.",
    "У этого юнита пока нет документов.": "This unit has no documents yet.",
    "Сменить статус?": "Change status?", "Перенести": "Move",
    "Удалить юнит?": "Delete unit?", "Удалить документ?": "Delete document?",
    "Укажите номер юнита.": "Enter the unit number.", "Введите название компании.": "Enter the company name.",
    "Компания добавлена": "Company added", "Компания удалена": "Company removed",
    "Трак добавлен": "Truck added", "Трейлер добавлен": "Trailer added",
    "Юнит удалён": "Unit deleted", "Статус изменён": "Status changed", "Документ удалён": "Document deleted",
    "Документ загружен": "Document uploaded", "Загружено документов: ": "Documents uploaded: ",
    "ссылка #": "link #", "файл не загружен": "file not uploaded",
    "больше 25 МБ": "over 25 MB",
    "не на смене": "off shift", "Профиль и настройки": "Profile & settings",
    "предложение": "suggest", "Предложение": "Suggestion", "Любой может предложить улучшение": "Anyone can suggest an improvement",
    "Что улучшить? Опиши идею…": "What to improve? Describe the idea…", "Идея": "Idea",
    "Фото / скриншоты (по желанию)": "Photos / screenshots (optional)", "+ Фото / скрин": "+ Photo / screenshot",
    "Отправить": "Send", "Спасибо! Предложение отправлено.": "Thanks! Your suggestion was sent.",
    "или вставь скрин через Ctrl+V": "or paste a screenshot with Ctrl+V",
    "или Ctrl+V / перетащи файл": "or Ctrl+V / drag a file",
    "📋 Вставить из буфера": "📋 Paste from clipboard",
    "В буфере нет картинки или ссылки на скрин. Скопируй скрин/ссылку и нажми снова.": "No image or screenshot link in the clipboard. Copy a screenshot/link and try again.",
    "Предложения сотрудников": "Staff suggestions", "Предложения сотрудников появятся здесь.": "Staff suggestions will appear here.",
    "+ Новое": "+ New", "Решено": "Resolved", "Вернуть": "Reopen", "решено": "resolved", "· решено": "· resolved",
    "Напиши предложение или приложи фото.": "Write a suggestion or attach a photo.",
    "Выйти": "Log out", "Отмена": "Cancel", "ОК": "OK", "Позже": "Later",
    "Сохранить": "Save", "Добавить": "Add", "Убрать": "Remove", "Сгенерировать": "Generate",
    "Ещё раз": "Again", "Заново": "Restart", "повторить": "retry", "Сейчас": "Now",
    "готов?": "ready?", "Записей нет.": "No records.", "— выберите —": "— select —",
    // --- загрузчик ---
    "смену принял.": "shift accepted.", "смену сдал.": "shift handed over.",
    "подключаемся к серверу…": "connecting to the server…",
    "Загружаем…": "Loading…", "Загружаем историю…": "Loading history…",
    "загружаем карту…": "loading map…",
    // --- вход ---
    "вход.": "sign in.", "первый запуск.": "first run.", "Войти": "Sign in",
    "Задать пароль и войти": "Set password and sign in", "Пароль": "Password", "Новый пароль": "New password",
    "например, aaron": "e.g., aaron", "не короче 4 символов": "at least 4 characters",
    "Логин": "Login", "Имя": "Name", "логин латиницей": "login (latin)",
    "логин:": "login:", "Код из файла owner-code.txt": "Code from owner-code.txt",
    "Пароль ещё раз": "Repeat password", "Пароли не совпадают.": "Passwords do not match.",
    "новый пароль, от 4 символов": "new password, 4+ characters",
    "новый, от 4 символов": "new, 4+ characters", "от 4 символов": "4+ characters",
    "нет пароля": "no password", "пароль задан": "password set",
    "Нет пароля или забыл его — попроси менеджера задать новый.": "No password or forgot it — ask the manager to set a new one.",
    "Только для менеджера и только один раз. Код лежит в файле data/owner-code.txt в папке программы. Придумай свой пароль — потом в настройках задашь пароли ребятам.": "Manager only, one time. The code is in data/owner-code.txt inside the app folder. Choose your own password — later set passwords for the team in settings.",
    // --- доска ---
    "+ Новое задание": "+ New task", "+ Создать первое задание": "+ Create the first task",
    "Создать задание": "Create task", "Форма нового задания": "New task form",
    "только мои": "only mine", "Мои задания на доске": "My tasks on the board",
    "Общая очередь": "Shared queue", "По компаниям": "By company", "все компании": "all companies",
    "Поиск: трак, трейлер, водитель…": "Search: truck, trailer, driver…",
    "Открыто": "Open", "в работе": "in progress", "мои в работе": "mine in progress",
    "Начатые, но не законченные. Сверху — срочные и самые давно не обновлённые.": "Started but not finished. Urgent and the longest without updates come first.",
    "Начатые, но не законченные. Сверху — самые давно не обновлённые.": "Started but not finished. The longest without updates come first.",
    "Срочные — делаем в первую очередь.": "Urgent — handled first.",
    "Пожаров нет": "No fires", "Срочные задания появятся здесь. Пометь задание как «срочно», и оно попадёт сюда.": "Urgent tasks show up here. Mark a task as \"urgent\" and it lands here.",
    "В «срочно».": "Moved to urgent.", "Срочность снята.": "Urgency removed.",
    "Закрытые задания. За каждое — очко тому, кто закрыл.": "Closed tasks. Each gives a point to whoever closed it.",
    "Нет закрытых заданий за период.": "No tasks closed in this period.",
    "Enter в названии или Cmd/Ctrl+Enter в апдейте — сразу создать.": "Enter in the title or Cmd/Ctrl+Enter in the update — create right away.",
    "Напр.: Трак 4127 — не заводится, Ohio I-70 mm 92": "E.g.: Truck 4127 — won't start, Ohio I-70 mm 92",
    "Что уже сделано: кому звонили, где трак, что ждём…": "What's done already: who was called, where the truck is, what we're waiting for…",
    "Итог: трак на ходу, сумма инвойса, где стоит, что сказали водителю…": "Summary: truck running, invoice amount, where it stands, what the driver was told…",
    "Что сделано, с кем говорили, что дальше…": "What's done, who was spoken to, what's next…",
    // --- карточка задания / апдейты ---
    "Апдейты по заданиям": "Task updates", "Апдейтов ещё нет": "No updates yet",
    "Апдейт нужен по": "Update needed on", "+ апдейт": "+ update",
    "Добавить апдейт": "Add update", "Закрыть задание": "Close task",
    "Вернуть в работу": "Reopen", "Открыть задание": "Open task",
    "Взять себе": "Take it", "Передать…": "Hand over…", "в общую очередь": "to the shared queue",
    "Никому конкретно — задания остаются за мной": "No one specific — tasks stay with me",
    "без апдейта": "no update", "без записи за смену": "no record this shift",
    "нужен апдейт": "update needed", "Приоритет": "Priority", "срочно": "urgent",
    "срочно.": "fire.", "срочно": "urgent",
    "обычное": "normal", "создано": "created", "закрыл": "closed by", "закрыто": "closed",
    "Имя водителя": "Driver name", "Город, штат / mile marker": "City, state / mile marker",
    // --- сдача смены / закрытие ---
    "Сдать смену": "Hand over shift", "Сдаём…": "Handing over…", "Закрываем…": "Closing…",
    "Напоминания при закрытии": "Checklist on close",
    "Подтверждаю и закрываю · +1": "Confirm and close · +1", "закрыто · +1": "closed · +1",
    "Проверь, что ничего не забыто, и подтверди каждый пункт галочкой.": "Check that nothing is forgotten and confirm each item.",
    "не требуется": "not needed", "не требуется ✓ — отменить": "not needed ✓ — undo",
    "Напиши финальный апдейт.": "Write the final update.",
    "Всё подтверждено — можно закрывать.": "All confirmed — you can close.",
    "По всем заданиям есть запись — можно сдавать.": "Every task has a record — you can hand over.",
    "Напр.: Статус трака обновили в TMS?": "E.g.: Was the truck status updated in TMS?",
    "По каждому активному заданию, по которому за твою смену ничего не было, напиши апдейт — что сделано и что дальше — или закрой задание. Следующая смена увидит это первым.": "For every active task with nothing during your shift, write an update — what's done and what's next — or close the task. The next shift sees it first.",
    "Открытых заданий в передаче не было.": "No open tasks in the handover.",
    "Когда по водителю или траку появится задача — заведи её здесь: название и что уже сделано. Апдейты по ней увидит вся смена.": "When a task comes up for a driver or truck — add it here: title and what's done. The whole shift sees its updates.",
    // --- смена / доступ ---
    "Я на смене": "I'm on shift", "Сейчас на смене": "On shift now",
    "ОК, открыть на 30 минут": "OK, open for 30 minutes",
    "Продлить на 30 мин": "Extend 30 min", "Продлить на 30 минут": "Extend by 30 minutes",
    "Продолжение смены": "Shift continued", "последняя передача": "last handover",
    "Сейчас не твоя смена — только просмотр.": "Not your shift right now — view only.",
    "По графику ты сейчас не работаешь. Нажми ОК, чтобы открыть доступ на 30 минут — потом он закроется сам. Если нужно больше, сможешь продлить.": "You're not scheduled right now. Press OK to open access for 30 minutes — it will close by itself. Extend if you need more.",
    "Дополнительный доступ закрыт — сайт снова только для просмотра. Если ещё не закончил, продли.": "Extra access closed — the site is view-only again. Extend if you're not done.",
    "По графику сейчас никого — дыра в покрытии.": "No one scheduled right now — a coverage gap.",
    "работают все": "everyone works", "дыра": "gap", "выходной": "day off", "выходной:": "day off:",
    "отключён": "disabled", "скоро": "soon", "сегодня": "today",
    // --- расписание ---
    "Редактировать график": "Edit schedule", "Сохранить график": "Save schedule",
    "График смен": "Shift schedule", "График сохранён.": "Schedule saved.",
    "Eastern Time (ET) · окно": "Eastern Time (ET) · window",
    "напр. ночь · поздняя": "e.g. night · late",
    "время — Eastern Time (ET). Если конец раньше начала, смена заканчивается на следующий день.": "time is Eastern Time (ET). If the end is before the start, the shift ends the next day.",
    "время графика": "schedule time",
    // --- сотрудники / настройки ---
    "Сотрудники": "Staff", "Компании": "Companies", "Режимы": "Modes",
    "+ Добавить сотрудника": "+ Add employee", "Добавить сотрудника": "Add employee",
    "Сменить пароль": "Change password", "Название компании": "Company name",
    "+ Новая компания…": "+ New company…", "Новая компания": "New company",
    "Компаний пока нет. Добавьте те, за чьими траками следите.": "No companies yet. Add the ones whose trucks you track.",
    "Задай каждому пароль и передай его вместе с логином. Войти можно под любым из двух логинов. Сменить пароль потом можно и самому, в настройках.": "Set a password for each and share it with the login. You can sign in under either of the two logins. The password can be changed later in settings.",
    "Пароль виден, пока ты его вводишь, чтобы его можно было переписать. После сохранения он нигде не показывается. Старые входы этого человека сбросятся.": "The password is visible while you type it so you can copy it down. After saving it is never shown. This person's old sessions will be reset.",
    "Короткая: только название и первый апдейт. Подробная: ещё компания, тип, трак, трейлер, водитель, локация и срочность. Переключается сразу у всех.": "Short: title and first update only. Detailed: also company, type, truck, trailer, driver, location and urgency. Changes for everyone at once.",
    // --- связь / ошибки ---
    "Нет связи с сервером Пересменки — изменения не сохранены. Проверьте, что сервер запущен (на Маке: Мак включён, Tailscale подключён), и повторите.": "No connection to the Handover server — changes not saved. Make sure the server is running (on the Mac: Mac is on, Tailscale connected) and try again.",
    "Не удалось загрузить карту. Обнови страницу.": "Couldn't load the map. Refresh the page.",
    // --- очки ---
    "месяц": "month", "год": "year", "текущий": "current",
    "1 закрытое задание = 1 очко тому, кто его закрыл.": "1 closed task = 1 point to whoever closed it.",
    "за задания": "for tasks", "за игры": "for games",
    // --- игры ---
    "Игры": "Games", "К доске": "To the board", "← все игры": "← all games",
    "Посмотреть карту": "View map", "наведи на штат": "hover over a state",
    "найди:": "find:", "результат:": "result:", "Ни одной ошибки!": "No mistakes!",
    "Лучшие": "Leaders", "Лучшие ·": "Leaders ·", "все 50": "all 50", "30 штатов": "30 states",
    "идеальная игра": "perfect game", "идеальн. · очков": "perfect · points", "идеальн.": "perfect",
    "В тренировке очки не считаются.": "Training doesn't count toward points.",
    "аббревиатуры.": "abbreviations.",
    "Аббревиатура ⇄ название штата: пиши ответ и жми Enter. Регистр не важен.": "State abbreviation ⇄ name: type the answer and press Enter. Case doesn't matter.",
    "в название": "to name", "в аббревиатуру": "to abbreviation", "смешанный": "mixed",
    "Показываем аббревиатуру — пиши полное название штата.": "We show the abbreviation — type the full state name.",
    "Показываем название штата — пиши аббревиатуру (2 буквы).": "We show the state name — type the abbreviation (2 letters).",
    "Вперемешку: то аббревиатура, то название.": "Mixed: sometimes the abbreviation, sometimes the name.",
    "Полное название?": "Full name?", "Аббревиатура?": "Abbreviation?",
    "напиши название": "type the name", "напиши аббревиатуру": "type the abbreviation",
    "верно ✓": "correct ✓", "Результат сохранён.": "Result saved.",
    "неверно — ": "wrong — ", "верно · время ": "correct · time ",
    "Уведомления": "Notifications", "Прочитать все": "Mark all read", "всё прочитано": "all read",
    "Пока уведомлений нет.": "No notifications yet.",
    "Задание недоступно — возможно, закрыто и вне текущего периода.": "Task unavailable — it may be closed and outside the current period.",
    "новый апдейт": "new update", "новое задание": "new task", "задание закрыто": "task closed", "срочность": "urgency", "вернули в работу": "reopened", "обновление": "update",
    "Тебе передали задание": "A task was handed to you", "Задание возвращено в работу": "Task reopened",
    "Закрыть": "Close",
    "Удалить запись": "Delete entry", "удалить?": "delete?", "Запись удалена.": "Entry deleted.",
    "Запись не найдена — возможно, уже удалена.": "Entry not found — it may already be deleted.",
    "Системные уведомления не поддерживаются этим браузером.": "System notifications aren't supported by this browser.",
    "Системные уведомления включены (приходят, даже когда сайт свёрнут).": "System notifications are on (they arrive even when the site is minimized).",
    "Системные уведомления заблокированы. Нажми на замок слева от адреса сайта → «Уведомления» → «Разрешить», потом обнови страницу.": "System notifications are blocked. Click the lock to the left of the site address → “Notifications” → “Allow”, then refresh the page.",
    "Включить системные уведомления": "Enable system notifications",
    "Enter — создать задачу. Shift+Enter в апдейте — перенос строки.": "Enter — create the task. Shift+Enter in the update — new line.",
    "📎 Прикрепить фото": "📎 Attach photo", "или вставь скрин: Ctrl+V": "or paste a screenshot: Ctrl+V",
    "(изм.)": "(edited)", "изм.": "edit", "Редактировать": "Edit", "Запись изменена.": "Entry updated.",
    "Напишите текст апдейта или прикрепите фото.": "Write an update or attach a photo.",
    "Не удалось загрузить фото.": "Failed to upload photo.",
    "Системные уведомления включены.": "System notifications enabled.",
    "Разрешение не выдано — включи вручную в настройках сайта.": "Permission not granted — enable it manually in the site settings.",
    "Пиши ответ и жми Enter. Регистр и лишние пробелы не важны. Правильно — очко. 50 штатов за игру, у каждого режима своя таблица лучших.": "Type the answer and press Enter. Case and extra spaces don't matter. Correct = a point. 50 states per game, each mode has its own leaderboard.",
    "тренировка": "training", "тренировка:": "training:", "штаты сша.": "us states.", "штаты.": "states.",
    "среднее время": "average time",
    "Сохраняем результат…": "Saving result…", "Сюда будут добавляться новые игры.": "New games will be added here.",
    "Пока на линии тихо. У каждой игры своя таблица лучших — её видят все.": "Quiet on the line. Each game has its own leaderboard that everyone sees.",
    "Пока никто не играл. Будь первым.": "No one has played yet. Be the first.",
    "верно с первой попытки · время": "correct on first try · time",
    "Все 50 штатов, на каждый три попытки. Идеальная игра — все 50 с первой попытки; 10 идеальных = 1 очко на вкладке «очки».": "All 50 states, three tries each. A perfect game is all 50 on the first try; 10 perfect = 1 point on the \"points\" tab.",
    "30 случайных штатов из 50, на каждый три попытки. Разминка: в очки не идёт, только в таблицу лучших.": "30 random states out of 50, three tries each. A warm-up: no points, leaderboard only.",
    "Счёт «верно» — штаты, найденные с первой попытки. Идеальная игра — все 50 с первой попытки в режиме «все 50». 10 идеальных игр = 1 очко на вкладке «очки», максимум 5 в месяц. После трёх промахов штат подсветится, и игра пойдёт дальше. Карту можно двигать мышью и приближать колесом или кнопками — пригодится для маленьких штатов на востоке.": "The \"correct\" score is states found on the first try. A perfect game is all 50 on the first try in \"all 50\" mode. 10 perfect games = 1 point on the \"points\" tab, up to 5 per month. After three misses the state is highlighted and the game continues. Drag the map with the mouse and zoom with the wheel or buttons — handy for small eastern states.",
    // --- фрагменты конкатенаций ---
    "на смене · до": "on shift · until", "на смене до": "on shift until",
    "не по графику · доступ до": "off schedule · access until",
    "по графику": "scheduled", "Смена до": "Shift until", "Смена закончилась в": "Shift ended at",
    "Закончилась в": "Ended at", "Доступ открыт до": "Access open until",
    "Не твоя смена — доступ до": "Not your shift — access until",
    "Это не твоя смена: доступ открыт до": "Not your shift: access open until",
    "Не твоя смена: доступ открыт до": "Not your shift: access open until",
    "Следующая смена:": "Next shift:", "Следующая по графику:": "Next scheduled:",
    "следующая смена": "next shift",
    "заступает": "comes on", "до конца": "until the end", "до следующего очка ещё": "to the next point:",
    "доп. время · ": "extra time · ", "доп. время до": "extra time until",
    "Обновлялись за смену (": "Updated this shift (",
    "Осталось": "Left", "Ошибка": "Error", "Пароль для": "Password for",
    "сохранён. Передай его лично.": "saved. Share it in person.",
    "Подтверди галочкой — осталось": "Confirm with a check — left:",
    "Проверьте время у": "Check the time for",
    "Закрытые за": "Closed in", "дней задания появятся здесь.": "days, tasks will appear here.",
    "В этом месяце набран максимум:": "Monthly max reached:", "В этом месяце:": "This month:",
    "1 очко =": "1 point =",
    "конец,": "end,", "начало,": "start,", "с предыдущего дня": "from the previous day",
    "очков в месяц; каждый месяц с нуля, за год — сумма месяцев.": "points per month; each month from zero, the year is the sum of months.",
    "очков. Дальше — только на рекорд.": "points. After that — just for the record.",
    "идеальных игр «Штаты — все 50» (все с первой попытки). Не больше": "perfect \"States — all 50\" games (all on the first try). No more than",
    "идеальных игр:": "perfect games:", "сейчас в ET": "now in ET",
    "ET закончилась — по каждому заданию апдейт или закрытие": "ET ended — update or close every task",
    "ET — по каждому заданию апдейт или закрытие.": "ET — update or close every task.",
    "ET — сдай смену: по каждому активному заданию напиши апдейт или закрой его.": "ET — hand over: write an update or close every active task.",
    "ET · до конца": "ET · until the end", "ET · конец в": "ET · ends at", "ET (ещё": "ET (in",
    "по каждому заданию апдейт или закрытие": "update or close every task",
    "в конце смены без него не сдать.": "can't hand over without it at shift end.",
    "дополнить по желанию": "optional", "потом закроется сам.": "then it closes by itself.",
    "апдейт или закрытие.": "update or close.",
    // короткие служебные
    "это": "this", "смена": "shift", "до": "until", "назад": "ago",
    // дни недели (ru-RU short)
    "пн": "Mon", "вт": "Tue", "ср": "Wed", "чт": "Thu", "пт": "Fri", "сб": "Sat", "вс": "Sun",
    // месяцы (ru-RU short)
    "янв.": "Jan", "февр.": "Feb", "мар.": "Mar", "март": "Mar", "апр.": "Apr", "мая": "May",
    "июн.": "Jun", "июл.": "Jul", "авг.": "Aug", "сент.": "Sep", "окт.": "Oct", "нояб.": "Nov", "дек.": "Dec"
  };

  // Правила число+единица / порядковые — применяются до словаря.
  var RULES = [
    [/(\d+)\s*д\s+(\d+)\s*ч(?![А-Яа-яЁё])/g, "$1d $2h"],
    [/(\d+)\s*ч\s+(\d+)\s*мин(?![А-Яа-яЁё])/g, "$1h $2m"],
    [/(\d+)\s*мин\s+назад/g, "$1 min ago"],
    [/(\d+)\s*ч\s+назад/g, "$1 h ago"],
    [/(\d+)\s*дн(?![А-Яа-яЁё])/g, "$1 d"],
    [/(\d+)\s*мин(?![А-Яа-яЁё])/g, "$1 min"],
    [/(\d+)\s*ч(?![А-Яа-яЁё])/g, "$1 h"],
    [/(\d+)\s*д(?![А-Яа-яЁё])/g, "$1 d"],
    [/(\d+)\s*из\s+(\d+)/g, "$1 of $2"],
    [/(\d+)-й(?![А-Яа-яЁё])/g, "$1th"],
    [/(\d+)\s*очк[а-я]*/g, "$1 pts"],
    [/(\d+)\s*задани[а-я]*/g, "$1 tasks"]
  ];

  var keys = Object.keys(MAP).sort(function (a, b) { return b.length - a.length; });
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  var RE = new RegExp("(?<![А-Яа-яЁё])(" + keys.map(esc).join("|") + ")", "g");

  function tr(s) {
    if (!/[А-Яа-яЁё]/.test(s)) return s;
    var out = s;
    for (var i = 0; i < RULES.length; i++) out = out.replace(RULES[i][0], RULES[i][1]);
    out = out.replace(RE, function (m) { return MAP[m] != null ? MAP[m] : m; });
    return out;
  }

  var ATTRS = ["placeholder", "title", "aria-label", "alt"];
  function translateNode(root) {
    if (!root) return;
    if (root.nodeType === 3) { var t = tr(root.nodeValue); if (t !== root.nodeValue) root.nodeValue = t; return; }
    var it = document.createNodeIterator(root, NodeFilter.SHOW_TEXT, null);
    var n, changes = [];
    while ((n = it.nextNode())) { if (n.nodeValue && /[А-Яа-яЁё]/.test(n.nodeValue)) { var v = tr(n.nodeValue); if (v !== n.nodeValue) changes.push([n, v]); } }
    for (var j = 0; j < changes.length; j++) changes[j][0].nodeValue = changes[j][1];
    var els = root.nodeType === 1 ? [root] : [];
    if (root.querySelectorAll) els = els.concat([].slice.call(root.querySelectorAll("*")));
    for (var k = 0; k < els.length; k++) {
      var el = els[k];
      for (var a = 0; a < ATTRS.length; a++) {
        if (el.hasAttribute && el.hasAttribute(ATTRS[a])) {
          var cur = el.getAttribute(ATTRS[a]); if (!/[А-Яа-яЁё]/.test(cur)) continue;
          var nv = tr(cur); if (nv !== cur) el.setAttribute(ATTRS[a], nv);
        }
      }
    }
  }

  var observer = null;
  function enableEN() {
    try { document.documentElement.lang = "en"; } catch (e) {}
    try { translateNode(document.body); } catch (e) {}
    if (observer) return;
    // Наблюдатель только помечает «надо перевести»; сам перевод — в rAF,
    // вне рендер-цикла приложения, чтобы ничему не мешать. Всё в try/catch.
    var dirty = false;
    var opts = { childList: true, subtree: true, characterData: true };
    observer = new MutationObserver(function () { dirty = true; });
    observer.observe(document.body, opts);
    function tick() {
      if (dirty) {
        dirty = false;
        try { observer.disconnect(); translateNode(document.body); } catch (e) {}
        try { observer.observe(document.body, opts); } catch (e) {}
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  window.PeresmenkaI18n = {
    lang: getLang,
    _tr: tr,
    toggle: function () {
      var next = getLang() === "en" ? "ru" : "en";
      try { localStorage.setItem(LANG_KEY, next); } catch (e) {}
      // Жёсткая перезагрузка с cache-bust — браузер не подсунет старый index.html.
      try {
        var u = new URL(location.href);
        u.searchParams.set("_", Date.now().toString());
        location.replace(u.toString());
      } catch (e) { location.reload(); }
    }
  };

  function wireButton() {
    var btn = document.getElementById("langBtn");
    if (!btn) return;
    btn.textContent = getLang() === "en" ? "RU" : "EN";
    btn.setAttribute("data-noi18n", "1");
    btn.addEventListener("click", function () { window.PeresmenkaI18n.toggle(); });
  }
  function boot() { if (getLang() === "en") enableEN(); wireButton(); }
  if (document.body) boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
