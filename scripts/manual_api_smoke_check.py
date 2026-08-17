"""Manual dev script: log in as the demo user and generate a meal plan
via FastAPI's in-process TestClient (no live server needed).

Run from the repo root with the project's venv active:
    python -m scripts.manual_api_smoke_check

Set TEST_USER and TEST_PASSWORD env vars before running:
    export TEST_USER=demo_user@budgetbites.com
    export TEST_PASSWORD=yourpassword
    python -m scripts.manual_api_smoke_check
"""
import json
import os

from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)


def run_check():
    test_user = os.environ.get("TEST_USER", "")
    test_password = os.environ.get("TEST_PASSWORD", "")

    if not test_user or not test_password:
        print("Error: Set TEST_USER and TEST_PASSWORD environment variables before running.")
        return

    print("Logging in...")
    login_resp = client.post(
        "/auth/login",
        data={"username": test_user, "password": test_password},
    )
    if login_resp.status_code != 200:
        print("Login failed:", login_resp.text)
        return

    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    print("Generating meal plan...")
    resp = client.post("/meal-plans/generate", headers=headers)
    print("Generate Status:", resp.status_code)
    try:
        print("Generate Body:", json.dumps(resp.json(), indent=2)[:500])
    except Exception:
        print("Generate Body (raw):", resp.text)


if __name__ == "__main__":
    run_check()

