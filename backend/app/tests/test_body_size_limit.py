"""
Unit tests for BodySizeLimitMiddleware. Uses a minimal Starlette app instead
of the full FastAPI app to avoid any database dependency.
"""
import sys
import os
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from starlette.applications import Starlette
from starlette.responses import JSONResponse
from starlette.routing import Route
from starlette.testclient import TestClient

from backend.app.core.body_size_limit import BodySizeLimitMiddleware

MAX_BYTES = 16


async def echo(request):
    body = await request.body()
    return JSONResponse({"received": len(body)})


def _make_client() -> TestClient:
    app = Starlette(routes=[Route("/echo", echo, methods=["POST"])])
    app.add_middleware(BodySizeLimitMiddleware, max_bytes=MAX_BYTES)
    return TestClient(app)


def test_body_within_limit_is_accepted():
    client = _make_client()
    response = client.post("/echo", content=b"x" * MAX_BYTES)
    assert response.status_code == 200
    assert response.json() == {"received": MAX_BYTES}


def test_body_over_content_length_is_rejected():
    client = _make_client()
    response = client.post("/echo", content=b"x" * (MAX_BYTES + 1))
    assert response.status_code == 413
    assert response.json() == {"detail": "Request body too large"}


def test_chunked_body_without_content_length_is_rejected():
    client = _make_client()

    def body_stream():
        for _ in range(MAX_BYTES + 1):
            yield b"x"

    response = client.post("/echo", content=body_stream())
    assert response.status_code == 413
    assert response.json() == {"detail": "Request body too large"}
