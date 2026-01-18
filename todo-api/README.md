# TODO API - Menadżer Zadań

**Autor:** [Michał Matusiewicz]  
**Nr albumu:** [82957]  
**Grupa:** [ININ4(hybryda)_PR2]  
**Data:** [23.11.2025]

---

## Opis projektu

Projekt jest prostym REST API dla menadżera zadań (TODO lista).  
Umożliwia:

- sprawdzenie statusu API,
- pobieranie listy zadań,
- dodawanie nowych zadań,
- modyfikowanie istniejących zadań.

Zgodnie z wymaganiami zadania:

- dane zadań są przechowywane **w pliku JSON** (`tasks.json`) w katalogu projektu,
- przy każdym zapytaniu `GET /tasks` dane są **odczytywane z pliku**,
- przy każdym `POST /tasks` i `PUT /tasks/:id` dane są **zapisywane do pliku**,
- jeżeli plik `tasks.json` nie istnieje, aplikacja zakłada, że lista zadań jest pusta i przy pierwszym zapisie plik zostanie utworzony.

Dane **nie są** trzymane w pamięci na stałe, plik JSON jest głównym źródłem prawdy.

---

## Technologie

- **Język:** Python 3.10+
- **Framework backend:** FastAPI
- **Serwer HTTP:** Uvicorn
- **Format danych:** JSON
- **Biblioteka pomocnicza:** Requests (do skryptu testującego API)

---

## Wymagania systemowe

- Python 3.10 lub nowszy
- Menedżer pakietów `pip`
- Dostęp do internetu przy instalowaniu zależności (FastAPI, Uvicorn, Requests)

---
