def test_setup_renders_full_shell(client, fake_store):
    response = client.get("/setup")

    assert response.status_code == 200
    assert "<!doctype html>" in response.text.lower()
    assert 'id="page-content"' in response.text
    assert "What does your loop look like?" in response.text


def test_htmx_request_returns_page_block_only(client, fake_store):
    response = client.get("/setup", headers={"HX-Request": "true"})

    assert response.status_code == 200
    assert "<html" not in response.text
    assert 'id="page-content"' not in response.text
    assert "What does your loop look like?" in response.text


def test_health(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_security_headers(client, fake_store):
    response = client.get("/setup")

    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
