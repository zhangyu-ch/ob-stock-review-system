from __future__ import annotations

from fastapi.testclient import TestClient

from stock_review_service.app import create_app


def test_health():
    client = TestClient(create_app())
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_reserved_stats_endpoints_are_explicit():
    client = TestClient(create_app())
    response = client.get("/v1/stats/analysts")
    assert response.status_code in {200, 501}
