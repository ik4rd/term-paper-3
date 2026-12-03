# Текст курсовой

## Сборка

```sh
cd paper
npm --prefix support ci  # первая настройка / смена версии D2
latexmk -r support/latexmkrc main.tex
```

## Очистка:

```sh
latexmk -r support/latexmkrc -c main.tex
```
