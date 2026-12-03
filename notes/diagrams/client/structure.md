# Структура клиента

```mermaid
classDiagram
    direction LR

    class Application["Core::Application"]

    class Window["Window::Controller"]
    note for Window "Note: Интерфейс"

    class Navigation["Window::SessionController"]
    note for Navigation "Note: Навигация внутри интерфейса сессии"

    class Domain["Main::Domain"]
    note for Domain "Note: Управляет аккаунтами и переключением между ними"

    class Account["Main::Account"]
    note for Account "Note: Управляет соединением конкретного аккаунта"

    class Storage["Storage::Account"]
    note for Storage "Note: Локальное хранение данных аккаунта"

    class Session["Main::Session"]
    note for Session "Note: Управляет данными и API пользователя"

    class ApiWrap

    class MTP["MTP::Instance"]
    note for MTP "Note: Запросы MTProto"

    class Updates["Api::Updates"]

    class DataSession["Data::Session"]
    note for DataSession "Note: Хранит чаты, сообщения и пользователей"

    class Histories["Data::Histories"]
    note for Histories "Note: Истории собщений всех чатов"

    class History

    class HistoryItem

    Application *-- Window
    Window *-- Navigation
    Navigation --> Session
    Application *-- Domain
    Domain *-- Account
    Account *-- Storage
    Account *-- Session : после входа
    Session *-- ApiWrap
    ApiWrap ..> MTP : запросы
    Account *-- MTP
    Session *-- Updates
    Updates ..> DataSession : изменения
    Session *-- DataSession
    DataSession *-- Histories
    Histories *-- History
    History *-- HistoryItem
```
