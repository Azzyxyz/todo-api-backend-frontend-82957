import requests
import json

BASE_URL = "http://localhost:3000"


def print_step(title: str):
    print("\n" + "=" * 40)
    print(title)
    print("=" * 40)


def main():
    # 1. Test GET /health
    print_step("Test 1: GET /health")
    r = requests.get(f"{BASE_URL}/health")
    print("Status code:", r.status_code)
    try:
        body = r.json()
    except json.JSONDecodeError:
        body = r.text
    print("Body:", body)

    assert r.status_code == 200, "GET /health powinien zwrócić 200"
    assert body.get("status") == "OK", "Pole 'status' powinno być 'OK'"

    # 2. Test GET /tasks (początkowo)
    print_step("Test 2: GET /tasks (początkowo)")
    r = requests.get(f"{BASE_URL}/tasks")
    print("Status code:", r.status_code)
    tasks = r.json()
    print("Body:", tasks)

    assert r.status_code == 200, "GET /tasks powinien zwrócić 200"
    assert isinstance(tasks, list), "GET /tasks powinien zwrócić listę"

    initial_count = len(tasks)
    print("Początkowa liczba zadań:", initial_count)

    # 3. Test POST /tasks (poprawne dane)
    print_step("Test 3: POST /tasks (poprawne dane)")
    new_task_data = {
        "title": "Testowe zadanie",
        "description": "Opis testowego zadania"
    }
    r = requests.post(f"{BASE_URL}/tasks", json=new_task_data)
    print("Status code:", r.status_code)
    created = r.json()
    print("Body:", created)

    assert r.status_code == 201, "POST /tasks powinien zwrócić 201"
    assert created["title"] == new_task_data["title"]
    assert created["description"] == new_task_data["description"]
    assert created["completed"] is False

    new_task_id = created["id"]
    print("Utworzone zadanie ma id:", new_task_id)

    # 4. Test POST /tasks (złe dane - za długi title)
    print_step("Test 4: POST /tasks (złe dane - za długi title)")
    long_title = "x" * 101  # 101 znaków, limit to 100
    bad_task_data = {
        "title": long_title,
        "description": "Opis"
    }
    r = requests.post(f"{BASE_URL}/tasks", json=bad_task_data)
    print("Status code:", r.status_code)
    try:
        body = r.json()
    except json.JSONDecodeError:
        body = r.text
    print("Body:", body)

    # Tu dopuszczamy 400 lub 422 (422 to błąd walidacji FastAPI)
    assert r.status_code in (400, 422), "Dla złych danych powinien być błąd 400 lub 422"

    # 5. Test PUT /tasks/{id} (istniejące zadanie)
    print_step("Test 5: PUT /tasks/{id} (istniejące zadanie)")
    update_data = {
        "title": "Zaktualizowany tytuł",
        "description": "Nowy opis po aktualizacji",
        "completed": True
    }
    r = requests.put(f"{BASE_URL}/tasks/{new_task_id}", json=update_data)
    print("Status code:", r.status_code)
    updated = r.json()
    print("Body:", updated)

    assert r.status_code == 200, "PUT /tasks/{id} dla istniejącego id powinien zwrócić 200"
    assert updated["id"] == new_task_id
    assert updated["title"] == update_data["title"]
    assert updated["description"] == update_data["description"]
    assert updated["completed"] is True
    assert "updatedAt" in updated, "Zadanie po update powinno mieć pole updatedAt"

    # 6. Test PUT /tasks/{id} (nieistniejące zadanie)
    print_step("Test 6: PUT /tasks/{id} (nieistniejące zadanie)")
    non_existing_id = 999999
    r = requests.put(f"{BASE_URL}/tasks/{non_existing_id}", json=update_data)
    print("Status code:", r.status_code)
    try:
        body = r.json()
    except json.JSONDecodeError:
        body = r.text
    print("Body:", body)

    assert r.status_code == 404, "PUT /tasks/{id} dla nieistniejącego id powinien zwrócić 404"

    # 7. Test GET /tasks (po dodaniu jednego zadania)
    print_step("Test 7: GET /tasks (po dodaniu zadania)")
    r = requests.get(f"{BASE_URL}/tasks")
    print("Status code:", r.status_code)
    final_tasks = r.json()
    print("Body:", final_tasks)

    assert r.status_code == 200
    assert len(final_tasks) >= initial_count + 1, "Powinno być co najmniej o jedno zadanie więcej niż na początku"

    print_step("Wszystkie testy zakończone sukcesem!")


if __name__ == "__main__":
    main()
