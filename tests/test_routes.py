import json
from datetime import date

from app.schedule import Override

BUILDER = json.dumps(
    {
        "types": [
            {"name": "Morning", "start": "06:00", "end": "14:00"},
            {"name": "Mid", "start": "14:00", "end": "22:00"},
            {"name": "Night", "start": "22:00", "end": "06:00"},
        ],
        "cycle": [0, 1, 2, None, None],
    }
)

SETUP = {"anchor": "2026-12-01", "timezone": "UTC", "builder": BUILDER}


def test_home_redirects_to_setup_without_a_schedule(client, fake_store):
    response = client.get("/", follow_redirects=False)

    assert response.status_code == 303
    assert response.headers["location"] == "/setup"


def test_settings_redirects_to_setup_without_a_schedule(client, fake_store):
    response = client.get("/settings", follow_redirects=False)

    assert response.status_code == 303
    assert response.headers["location"] == "/setup"


def test_setup_creates_the_schedule_and_redirects(client, fake_store):
    response = client.post("/setup", data=SETUP, follow_redirects=False)

    assert response.status_code == 303
    assert response.headers["location"] == "/?welcome=1"
    assert fake_store.rotation is not None
    assert fake_store.rotation.anchor.isoformat() == "2026-12-01"
    assert fake_store.rotation.cycle == (0, 1, 2, None, None)


def test_bad_setup_input_shows_an_error_not_a_500(client, fake_store):
    response = client.post(
        "/setup",
        data={**SETUP, "timezone": "Mars/Olympus"},
    )

    assert response.status_code == 200
    assert "Unknown timezone" in response.text
    assert fake_store.rotation is None
    assert "show-toast" in response.headers.get("hx-trigger", "")


def test_setup_rejects_a_loop_without_types(client, fake_store):
    response = client.post(
        "/setup",
        data={
            "anchor": "2026-12-01",
            "timezone": "UTC",
            "builder": json.dumps({"types": [], "cycle": [0]}),
        },
    )

    assert response.status_code == 200
    assert "at least one shift" in response.text


def test_today_renders_the_shift_and_month(client, seeded):
    response = client.get("/")

    assert response.status_code == 200
    assert "December 2026" in response.text
    assert "Next 5 days" in response.text
    assert "19 shifts" in response.text


def test_today_htmx_returns_only_the_page_block(client, seeded):
    response = client.get("/", headers={"HX-Request": "true"})

    assert "<html" not in response.text
    assert 'id="page-content"' not in response.text
    assert "December 2026" in response.text


def test_month_partial_answers_and_rejects_bad_months(client, seeded):
    assert "December 2026" in client.get("/month?m=2026-12").text
    assert "November 2026" in client.get("/month?m=2026-11").text
    # A bad month falls back to the current one instead of failing.
    assert "December 2026" in client.get("/month?m=2026-99").text


def test_day_partial_answers_one_date(client, seeded):
    response = client.get("/day?date=2026-12-12")

    assert response.status_code == 200
    assert "Mid" in response.text
    assert "14:00–22:00" in response.text  # noqa: RUF001


def test_override_changes_the_day_and_the_feed(client, seeded):
    response = client.post(
        "/day/2026-12-12",
        data={"type": "off"},
        headers={"HX-Request": "true"},
    )

    assert response.status_code == 200
    assert "Off." in response.text
    assert "refresh-month" in response.headers["hx-trigger"]
    assert seeded.overrides[date(2026, 12, 12)].kind == "off"

    day = client.get("/day?date=2026-12-12").text
    assert "Off." in day
    assert "Use the loop" in day

    feed = client.get("/calendar.ics?token=test-token").text
    assert "UID:20261212@shifty" not in feed


def test_clear_restores_the_loop(client, seeded):
    seeded.overrides = {date(2026, 12, 12): Override(kind="off")}

    response = client.post("/day/2026-12-12/clear", headers={"HX-Request": "true"})

    assert response.status_code == 200
    assert "Mid" in response.text
    assert date(2026, 12, 12) not in seeded.overrides


def test_override_rejects_an_unknown_shift(client, seeded):
    response = client.post(
        "/day/2026-12-12",
        data={"type": "42"},
        headers={"HX-Request": "true"},
    )

    assert response.status_code == 200
    assert "does not exist" in response.text
    assert not seeded.overrides


def test_override_outside_three_years_is_ignored(client, seeded):
    response = client.post(
        "/day/2035-01-01",
        data={"type": "off"},
        headers={"HX-Request": "true"},
    )

    assert response.status_code == 200
    assert not seeded.overrides


def test_settings_shows_the_calendar_card(client, seeded):
    response = client.get("/settings")

    assert response.status_code == 200
    assert "Calendar" in response.text
    assert "calendar.ics?token=test-token" in response.text


def test_settings_save_keeps_the_feed_token(client, seeded):
    token = seeded.token

    response = client.post("/settings", data=SETUP, follow_redirects=False)

    assert response.status_code == 303
    assert seeded.token == token
    assert seeded.rotation is not None


def test_rotate_token_invalidates_the_old_feed(client, seeded):
    old = seeded.token

    client.post("/settings/token", follow_redirects=False)

    assert seeded.token != old
    assert client.get(f"/calendar.ics?token={old}").status_code == 404
    assert client.get(f"/calendar.ics?token={seeded.token}").status_code == 200


def test_feed_requires_the_right_token(client, seeded):
    assert client.get("/calendar.ics").status_code == 404
    assert client.get("/calendar.ics?token=wrong").status_code == 404

    response = client.get("/calendar.ics?token=test-token")
    assert response.status_code == 200
    assert response.headers["content-type"] == "text/calendar; charset=utf-8"
    assert response.headers["cache-control"] == "private, max-age=900"
    assert "BEGIN:VCALENDAR" in response.text

    download = client.get("/calendar.ics?token=test-token&download=1")
    assert "attachment" in download.headers["content-disposition"]


def test_store_outage_shows_a_friendly_page(client, fake_store, monkeypatch):
    from app.store import StoreError

    def boom():
        raise StoreError("The schedule database is unreachable.")

    monkeypatch.setattr("app.store.load_schedule", boom)

    response = client.get("/")

    assert response.status_code == 503
    assert "The schedule database is unreachable." in response.text
    assert "<html" in response.text


def test_delete_schedule_returns_to_setup(client, seeded):
    response = client.post("/settings/delete", follow_redirects=False)

    assert response.status_code == 303
    assert response.headers["location"] == "/setup?deleted=1"
    assert seeded.rotation is None


def test_overnight_shift_hours_are_reported_once(client, seeded):
    # The night shift on 3 Dec 22:00 ends 4 Dec 06:00 and belongs to the 3rd.
    response = client.get("/day?date=2026-12-03")

    text = " ".join(response.text.split())
    assert "Night" in text
    assert "ends next day" in text
