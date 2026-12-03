# Сценарии работы клиента

## Запуск

```mermaid
sequenceDiagram
    participant Main as main()
    participant Launcher as Core::Launcher
    participant Qt as Core::Sandbox / Qt
    participant App as Core::Application
    participant Domain as Main::Domain
    participant Window as Окно
    Main ->> Launcher: exec()
    Launcher ->> Qt: start()
    Qt ->> Qt: Запускает event loop
    Qt ->> App: launchApplication(): создает, дергает run()
    App ->> App: Настройки, шрифты, стили, службы
    App ->> Window: Создает Window::Controller
    App ->> Domain: start()
    Domain ->> Domain: Читает Storage::Domain
    Domain ->> Domain: Создает Account, MTP::Instance, Main::Session
    Domain -->> App: Изменился активный аккаунт
    App ->> Window: showAccount()
    Window ->> Window: SessionController, setupMain(), MainWidget
    App ->> Window: firstShow(), finishFirstShow()
    Qt ->> Window: Отрисовка виджетов
```

## Saved Messages

```mermaid
sequenceDiagram
    actor User as Пользователь
    participant UI as HistoryWidget
    participant API as ApiWrap
    participant Data as Данные
    participant MTP as MTProto
    participant Server as Сервер
    participant Updates as Api::Updates
    User ->> UI: Отправляет текст
    UI ->> API: sendMessage()
    API ->> Data: Создает сообщение, сохраняет random_id
    Data -->> UI: Изменение истории
    API ->> MTP: messages.sendMessage
    MTP ->> Server: Зашифрованный запрос: inputPeerSelf, текст, random_id
    Server -->> MTP: Результат Updates
    MTP -->> API: Callback Data::Histories: applyUpdates()
    API ->> Updates: applyUpdates(result, randomId)
    Updates ->> Data: Найти сообщение, присвоить серверный id
    Data -->> UI: Снимает состояние отправки, перерисовывает интерфейс
```
