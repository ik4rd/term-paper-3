<!-- Творение искусственного интеллекта, я тут не при чем -->

# Как устроен Telegram Desktop

Разбор локальной версии `tbuild/tdesktop`: коммит `c4bd064bcc84a359179e191fa6dfd216acda504f`, версия 7.4.1. Здесь описаны основные части клиента и два сценария: запуск и отправка текста себе.
Это чтение исходников; приложение для проверки сценариев не запускалось.

Рядом находятся [схема классов](../diagrams/client/structure.md) и [схемы последовательностей](../diagrams/client/sequences.md).

## Приложение и аккаунты

В центре находится `Core::Application`. Он держит окна, настройки и общие службы: уведомления, аудио, tray.
Аккаунтами управляет `Main::Domain`: хранит их список и выбирает активный.

У каждого `Main::Account` есть собственный `MTP::Instance` для работы с сетью и `Storage::Account` для локальных данных.
Аккаунт существует ещё до входа. Когда пользователь вошёл или вход восстановлен с диска, появляется `Main::Session`.
Она создаёт API, обработчик серверных обновлений, данные пользователя, загрузчик и отправитель файлов.
Вызов `session.mtp()` возвращает сетевой объект аккаунта.

В коде встречаются три разных `Session`. `Main::Session` объединяет всё, что относится к вошедшему пользователю.
`Data::Session` хранит его данные в памяти. `MTP::details::Session` обслуживает обмен по протоколу с дата-центром.

Эти связи видны в [Application](../../tbuild/tdesktop/Telegram/SourceFiles/core/application.h),
[Domain](../../tbuild/tdesktop/Telegram/SourceFiles/main/main_domain.h),
[Account](../../tbuild/tdesktop/Telegram/SourceFiles/main/main_account.h) и конструкторе
[Main::Session](../../tbuild/tdesktop/Telegram/SourceFiles/main/main_session.cpp).

## Данные и интерфейс

`Data::Session` позволяет найти пользователя, чат, историю или сообщение по идентификатору.
Пользователь или чат представлен объектом `PeerData`. Его переписка — это `History`, отдельное сообщение — `HistoryItem`.
Историями владеет `Data::Histories`, а сообщениями внутри каждой истории — сама `History`.
В `Data::Session` также есть индекс сообщений для быстрого поиска.

Окном управляет `Window::Controller`. Когда выбран аккаунт с активной сессией, он создаёт `Window::SessionController`:
через него открываются чаты, разделы и диалоговые окна. Внутри основного окна `MainWidget` размещает
список чатов `Dialogs::Widget` и экран переписки `HistoryWidget`. Список сообщений рисует `HistoryInner`,
а отдельные сообщения — классы из `history/view/`.

Экран подписывается на изменения данных. Например, `HistoryWidget` слушает события историй и сообщений
через `Data::Changes`, а `HistoryInner` — запросы перерисовки. Поэтому ответ сервера сначала меняет модель,
после чего нужные части интерфейса обновляются.

Владение сообщениями видно в `History::insertItem()` из [history.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/history/history.cpp).
Состав экрана — в конструкторе [MainWidget](../../tbuild/tdesktop/Telegram/SourceFiles/mainwidget.cpp).
Подписки находятся в конструкторах [HistoryWidget](../../tbuild/tdesktop/Telegram/SourceFiles/history/history_widget.cpp)
и [HistoryInner](../../tbuild/tdesktop/Telegram/SourceFiles/history/history_inner_widget.cpp).

## Запросы, сеть и хранение

`ApiWrap` готовит прикладные запросы: отправить сообщение, получить данные, изменить настройки.
Он наследует `MTP::Sender` и передаёт запросы в `MTP::Instance` своего аккаунта.
Для отдельных функций используются и собственные отправители запросов.
`Api::Updates` принимает серверные изменения и применяет их к данным пользователя.

Типы запросов и ответов описаны в [api.tl](../../tbuild/tdesktop/Telegram/SourceFiles/mtproto/scheme/api.tl),
служебные сообщения протокола — в [mtproto.tl](../../tbuild/tdesktop/Telegram/SourceFiles/mtproto/scheme/mtproto.tl).
При сборке из этих схем генерируются C++-типы, например `MTPmessages_SendMessage`.
Генерацию подключает [td_scheme.cmake](../../tbuild/tdesktop/Telegram/cmake/td_scheme.cmake),
а базовые операции сериализации предоставляет `lib_tl`.

`MTP::Instance` выбирает протокольную сессию и сохраняет обработчики ответа.
`SessionPrivate` готовит и шифрует пакеты, разбирает входящие сообщения, следит за соединением и повторными отправками.
Доставкой занимаются реализации соединения, в том числе `TcpConnection` и `HttpConnection`.
Ответ RPC возвращается к обработчику запроса, отдельное серверное обновление — к обработчику обновлений.

Интерфейс работает в цикле событий Qt. Для сетевых сессий выделены потоки `QThread`;
`SessionPrivate` переносится на выбранный поток, а результаты передаются обратно для обработки в главном.
RPL используется для подписок на изменения, CRL — для фоновой работы и передачи вызовов в главный поток.
Подписка RPL сама по себе не создаёт поток ОС.

Локальные настройки, данные входа и черновики обслуживают `Storage::Domain` и `Storage::Account`.
Файлы этих хранилищ шифруются. Для медиа есть отдельные кэши на основе `lib_storage`.
Папку `tdata` не стоит воспринимать как полную локальную копию переписок.

Опорные места: `Instance::Private::sendRequest()` и `getThreadForDc()` в
[mtp_instance.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/mtproto/mtp_instance.cpp),
`Session::tryToReceive()` в [session.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/mtproto/session.cpp),
`SessionPrivate::sendSecureRequest()` и `handleReceived()` в
[session_private.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/mtproto/session_private.cpp).
Состав локальных данных описан в [storage_account.h](../../tbuild/tdesktop/Telegram/SourceFiles/storage/storage_account.h),
запись зашифрованных файлов — в `FileWriteDescriptor::writeEncrypted()` из
[storage_file_utilities.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/storage/details/storage_file_utilities.cpp).

## Как запускается клиент

`main()` создаёт платформенный `Launcher` и вызывает `exec()`.
Тот разбирает параметры запуска, включает логи, подготавливает библиотеки и создаёт `Core::Sandbox`.
Этот класс наследуется от `QApplication` и запускает цикл событий Qt.
На macOS платформенная часть также регистрирует файл ресурсов `Telegram.rcc`.

Сначала проверяется, нет ли другого экземпляра с той же рабочей папкой.
Если он найден, новый процесс передаёт ему команду через локальный сокет и заканчивает работу.
При обычном запуске `Sandbox::launchApplication()` ставит создание `Core::Application` в очередь Qt,
а затем вызывает `Application::run()`.

`run()` читает настройки, подготавливает шрифты, стили, перевод и вспомогательные службы.
Далее создаёт контроллер окна и вызывает `startDomain()`.
Через `Storage::Domain` восстанавливаются аккаунты; каждый запускает свой MTProto.
Если сохранён вход пользователя, создаётся `Main::Session` с данными и API.

После выбора активного аккаунта вызывается `Window::Controller::showAccount()`.
При наличии сессии он создаёт `SessionController` и основной экран через `setupMain()`.
Без сессии вызывается `setupIntro()` — появляется экран входа.
Если чтению локальных данных мешает пароль, `startDomain()` вызывает `lockByPasscode()` и показывает разблокировку.

Затем идут `firstShow()` и `finishFirstShow()`: окно получает геометрию, показывается и переводит фокус на нужный экран.
Отрисовку дочерних виджетов выполняет Qt по событиям `paintEvent()`.
Появление окна не ждёт полной загрузки чатов. При запуске в tray или свёрнутом режиме результат показа зависит от настроек.

Последовательность можно проследить в [main.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/main.cpp),
`Launcher::exec()` из [launcher.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/core/launcher.cpp),
`Sandbox::start()` и `launchApplication()` из [sandbox.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/core/sandbox.cpp),
`Application::run()` и `startDomain()` из [application.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/core/application.cpp).
Выбор экрана находится в `Controller::showAccount()` из
[window_controller.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/window/window_controller.cpp),
показ окна — в `Window::MainWindow::firstShow()` из
[main_window.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/window/main_window.cpp) и
`MainWindow::finishFirstShow()` из [mainwindow.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/mainwindow.cpp).

## Как отправляется сообщение себе

Пункт Saved Messages в меню открывает историю `session().user()` — собственного пользователя.
Для API этот адресат превращается в `inputPeerSelf`.
Дальше используется обычный путь отправки сообщения через сервер.

Нажатие кнопки приходит в `HistoryWidget::sendButtonClicked()`, затем в `send()` и `sendTextWithTags()`.
Последняя собирает `Api::MessageToSend` и вызывает `ApiWrap::sendMessage()`.
Там текст подготавливается к отправке, разметка преобразуется в entities, длинный текст при необходимости делится на части.

До сетевого запроса создаётся локальный `HistoryItem` с временным идентификатором и состоянием `BeingSent`.
Так сообщение может появиться на экране сразу. Отдельно генерируется случайный `random_id`,
и клиент запоминает его связь с локальным сообщением.

Через `Data::Histories::sendPreparedMessage()` отправляется `messages.sendMessage`:
адресат `inputPeerSelf`, текст, `random_id` и параметры отправки.
Этот код сохраняет связь с предыдущим запросом отправки той же истории.
Дальше MTProto сериализует запрос, ставит его в очередь, шифрует и передаёт соединению.

После ответа RPC обработчик в `Data::Histories` вызывает `ApiWrap::applyUpdates()`,
который передаёт результат в `Api::Updates`.
В обновлении `updateMessageID` есть `random_id` и серверный id: по ним находится локальное сообщение.
Если ответ пришёл в короткой форме `updateShortSentMessage`, берётся `random_id`, сохранённый в обработчике запроса.
Оба пути приводят к сопоставлению локальной записи с серверной.

`HistoryItem::setRealId()` заменяет временный id, снимает флаги `BeingSent` и `Local`,
обновляет индекс и запрашивает перерисовку. Для сообщения самому себе здесь нет отдельного шага
«получатель прочитал»: на схеме показано завершение отправки.

Идентификаторы относятся к разным вещам. Временный `MsgId` обозначает локальную запись;
серверный id заменяет его после отправки. `random_id` связывает запрос с этой записью.
Протокольный MTProto `msg_id` используется при обмене пакетами и сопоставлении ответа RPC с запросом.

При ошибке выполняется обработчик `fail`. В зависимости от ошибки сообщение может получить состояние ошибки,
быть удалено или вернуться в черновик. В частности, обычная неудачная отправка может перенести текст в пустой черновик
и удалить локальное сообщение. Схема показывает успешный случай.

Открытие «Избранного» находится в [window_main_menu.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/window/window_main_menu.cpp),
преобразование адресата — в `PeerData::input()` из [data_peer.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/data/data_peer.cpp).
Отправка начинается в [history_widget.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/history/history_widget.cpp)
и продолжается в `ApiWrap::sendMessage()` из [apiwrap.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/apiwrap.cpp).
Обработчик ответа находится в `Histories::sendPreparedMessage()` из
[data_histories.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/data/data_histories.cpp),
сопоставление идентификаторов — в `Updates::applyUpdates()` и `feedUpdate()` из
[api_updates.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/api/api_updates.cpp),
смена состояния — в `HistoryItem::setRealId()` из [history_item.cpp](../../tbuild/tdesktop/Telegram/SourceFiles/history/history_item.cpp).

## Где искать остальное

Пути ниже указаны относительно `tbuild/tdesktop/Telegram/`. Это карта крупных частей;
внутренние сценарии звонков, медиа, платежей и других функций здесь не разобраны.

| Папки                                              | Что находится внутри                                          |
| -------------------------------------------------- | ------------------------------------------------------------- |
| `SourceFiles/core/`, `main/`                       | Запуск, общие службы, аккаунты и пользовательские сессии      |
| `SourceFiles/window/`, `dialogs/`, `history/`      | Окна, навигация, список чатов, модель и отображение переписки |
| `SourceFiles/data/`, `api/`, `mtproto/`            | Данные, прикладные запросы, сетевой протокол                  |
| `SourceFiles/storage/`                             | Локальное хранение, загрузка и отправка файлов                |
| `SourceFiles/media/`, `calls/`                     | Воспроизведение медиа и звонки                                |
| `SourceFiles/intro/`, `settings/`, `info/`         | Вход, настройки, профили и сведения о чатах                   |
| `SourceFiles/inline_bots/`, `payments/`, `export/` | Боты и мини-приложения, платежи, экспорт данных               |
| `SourceFiles/iv/`, `wallet/`                       | Instant View, редактор документов и кошелёк в этой версии     |
| `SourceFiles/platform/`                            | Реализации для конкретных ОС                                  |
| `lib_ui/`, `lib_base/`, `lib_rpl/`, `lib_crl/`     | Общие виджеты, утилиты, подписки на события и фоновая работа  |
| `lib_storage/`, `lib_tl/`                          | Файловый кэш и базовая сериализация TL                        |

Более подробная карта есть в [SourceFiles/AGENTS.md](../../tbuild/tdesktop/Telegram/SourceFiles/AGENTS.md).
Состав сборки и подключаемые библиотеки — в [Telegram/CMakeLists.txt](../../tbuild/tdesktop/Telegram/CMakeLists.txt).
