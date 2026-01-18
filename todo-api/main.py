from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List
from pathlib import Path
from datetime import datetime, timezone
import json

app = FastAPI()

# Ścieżka do pliku z zadaniami (tasks.json w tym samym katalogu co main.py)
TASKS_FILE = Path(__file__).parent / "tasks.json"

# Ograniczenia długości pola title i description
MAX_TITLE_LEN = 100
MAX_DESC_LEN = 1000


def current_timestamp() -> str:
    """
    Zwraca aktualny czas w formacie ISO 8601 z Z na końcu, np. 2024-11-15T10:30:00Z
    """
    dt = datetime.now(timezone.utc).replace(microsecond=0)
    return dt.isoformat().replace("+00:00", "Z")


def read_tasks_from_file() -> List[dict]:
    """
    Czyta zadania z pliku JSON.
    Zwraca listę zadań (listę słowników).
    Jeśli plik nie istnieje albo jest pusty, zwraca pustą listę [].
    """
    if not TASKS_FILE.exists():
        # Plik nie istnieje - zwracamy pustą listę
        return []

    try:
        content = TASKS_FILE.read_text(encoding="utf-8").strip()

        if not content:
            # Plik istnieje, ale jest pusty
            return []

        tasks = json.loads(content)
        # Sprawdzamy, czy na pewno mamy listę (tablicę JSON)
        if not isinstance(tasks, list):
            raise HTTPException(
                status_code=500,
                detail="Internal data error: tasks file does not contain a list"
            )
        return tasks
    except json.JSONDecodeError:
        # Plik jest, ale zawiera błędny JSON
        raise HTTPException(
            status_code=500,
            detail="Internal data error: tasks file is not valid JSON"
        )


def write_tasks_to_file(tasks: List[dict]) -> None:
    """
    Zapisuje listę zadań do pliku JSON.
    Jeśli coś pójdzie nie tak, rzuca błąd 500.
    """
    try:
        TASKS_FILE.write_text(
            json.dumps(tasks, indent=2, ensure_ascii=False),
            encoding="utf-8"
        )
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not save tasks file"
        )


def validate_title_and_description(title: str, description: str):
    """
    Sprawdza czy title i description nie są puste
    i czy nie przekraczają maksymalnej długości.
    W razie błędu rzuca HTTPException(400).
    """
    if not title or not title.strip():
        raise HTTPException(
            status_code=400,
            detail="Field 'title' must not be empty"
        )
    if len(title) > MAX_TITLE_LEN:
        raise HTTPException(
            status_code=400,
            detail=f"Field 'title' is too long (max {MAX_TITLE_LEN} characters)"
        )

    if not description or not description.strip():
        raise HTTPException(
            status_code=400,
            detail="Field 'description' must not be empty"
        )
    if len(description) > MAX_DESC_LEN:
        raise HTTPException(
            status_code=400,
            detail=f"Field 'description' is too long (max {MAX_DESC_LEN} characters)"
        )


# MODELE DANYCH WEJŚCIOWYCH (BODY)


class TaskCreate(BaseModel):
    """
    Model dla POST /tasks
    To są pola, które przychodzą w body requestu:
    {
      "title": "...",
      "description": "..."
    }
    """
    title: str
    description: str


class TaskUpdate(BaseModel):
    """
    Model dla PUT /tasks/{id}
    Oczekujemy:
    {
      "title": "...",
      "description": "...",
      "completed": true/false
    }
    """
    title: str
    description: str
    completed: bool


# ENDPOINTY


@app.get("/health")
def get_health():
    """
    GET /health
    Zwraca status API.
    Przykładowa odpowiedź:
    {
      "status": "OK",
      "timestamp": "2024-11-15T10:30:00Z"
    }
    """
    return {
        "status": "OK",
        "timestamp": current_timestamp()
    }


@app.get("/tasks")
def get_tasks():
    """
    GET /tasks
    Zwraca wszystkie zadania z pliku tasks.json.
    Jeśli plik nie istnieje lub jest pusty - zwraca [].
    """
    tasks = read_tasks_from_file()
    return tasks


@app.post("/tasks", status_code=201)
def create_task(task: TaskCreate):
    """
    POST /tasks
    Tworzy nowe zadanie.
    Body (request):
    {
      "title": "Nowe zadanie",
      "description": "Opis zadania"
    }

    Zasady:
    - id - automatycznie nadawane (kolejny numer)
    - completed - domyślnie false
    - createdAt - aktualny timestamp

    Zapisuje do tasks.json i zwraca utworzone zadanie.
    """
    # Walidacja długości i pustych stringów
    validate_title_and_description(task.title, task.description)

    tasks = read_tasks_from_file()

    # Wyznaczenie nowego id
    if tasks:
        max_id = max(t["id"] for t in tasks)
        new_id = max_id + 1
    else:
        new_id = 1

    timestamp = current_timestamp()

    new_task = {
        "id": new_id,
        "title": task.title,
        "description": task.description,
        "completed": False,
        "createdAt": timestamp
    }

    tasks.append(new_task)
    write_tasks_to_file(tasks)

    return new_task


@app.put("/tasks/{task_id}")
def update_task(task_id: int, updated_task: TaskUpdate):
    """
    PUT /tasks/{id}
    Aktualizuje istniejące zadanie.

    Body (request) przykład:
    {
      "title": "Zaktualizowany tytuł",
      "description": "Nowy opis",
      "completed": true
    }

    Jeśli znajdzie zadanie:
    - nadpisuje title, description, completed
    - dodaje/aktualizuje pole updatedAt

    Jeśli nie znajdzie zadania:
    - zwraca 404 z:
      {
        "error": "Task not found",
        "id": 999
      }
    """
    # Walidacja danych wejściowych
    validate_title_and_description(updated_task.title, updated_task.description)

    tasks = read_tasks_from_file()

    for task in tasks:
        if task["id"] == task_id:
            # Aktualizujemy pola
            task["title"] = updated_task.title
            task["description"] = updated_task.description
            task["completed"] = updated_task.completed

            # createdAt zostaje takie, jakie było
            task["updatedAt"] = current_timestamp()

            write_tasks_to_file(tasks)
            return task

    # Jeśli pętla się skończyła, a my nie zwróciliśmy - nie ma takiego zadania
    # Zwracamy dokładnie taki kształt, jak w zadaniu
    return JSONResponse(
        status_code=404,
        content={
            "error": "Task not found",
            "id": task_id
        }
    )
