"""Tests for new features: Clients tab, Client profile, PUT consultation, WhatsApp/Email share"""
import pytest
import requests
import os

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL').rstrip('/')


@pytest.fixture
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture
def test_consultation_id(session):
    """Create a test consultation and return its ID"""
    res = session.post(f"{BASE_URL}/api/consultations", json={
        "client_name": "TEST_FeatureTest Client",
        "consultation_date": "2026-01-15",
        "consultation_type": "Vedic Astrology",
        "topic": "Career and financial planning for 2026 transition",
        "priority": "medium",
        "mode": "Phone Call",
        "is_new_client": True,
        "notes": "Test note"
    })
    assert res.status_code == 200
    data = res.json()
    cid = data["id"]
    yield cid
    # Cleanup
    session.delete(f"{BASE_URL}/api/consultations/{cid}")


# GET /api/clients
class TestClientsEndpoint:
    def test_get_clients_returns_200(self, session):
        res = session.get(f"{BASE_URL}/api/clients")
        assert res.status_code == 200

    def test_get_clients_returns_list(self, session):
        res = session.get(f"{BASE_URL}/api/clients")
        data = res.json()
        assert isinstance(data, list)

    def test_get_clients_has_required_fields(self, session):
        res = session.get(f"{BASE_URL}/api/clients")
        data = res.json()
        if len(data) > 0:
            client = data[0]
            assert "client_name" in client
            assert "total_consultations" in client
            assert "completed_consultations" in client
            assert "last_consultation_date" in client

    def test_get_clients_has_test_data(self, session):
        res = session.get(f"{BASE_URL}/api/clients")
        data = res.json()
        names = [c["client_name"] for c in data]
        # From known test data
        assert any("TEST_" in n or "Priya" in n or "Kavya" in n or "Deepak" in n for n in names), \
            f"Expected test clients, got: {names[:5]}"


# GET /api/clients/{name}/consultations
class TestClientConsultations:
    def test_get_client_consultations_200(self, session):
        # First get a valid client name
        clients_res = session.get(f"{BASE_URL}/api/clients")
        clients = clients_res.json()
        if not clients:
            pytest.skip("No clients available")
        name = clients[0]["client_name"]
        res = session.get(f"{BASE_URL}/api/clients/{requests.utils.quote(name)}/consultations")
        assert res.status_code == 200

    def test_get_client_consultations_returns_list(self, session):
        clients_res = session.get(f"{BASE_URL}/api/clients")
        clients = clients_res.json()
        if not clients:
            pytest.skip("No clients available")
        name = clients[0]["client_name"]
        res = session.get(f"{BASE_URL}/api/clients/{requests.utils.quote(name)}/consultations")
        data = res.json()
        assert isinstance(data, list)

    def test_get_client_consultations_has_fields(self, session):
        clients_res = session.get(f"{BASE_URL}/api/clients")
        clients = clients_res.json()
        if not clients:
            pytest.skip("No clients available")
        name = clients[0]["client_name"]
        res = session.get(f"{BASE_URL}/api/clients/{requests.utils.quote(name)}/consultations")
        data = res.json()
        if data:
            item = data[0]
            assert "id" in item
            assert "client_name" in item
            assert "status" in item

    def test_get_client_consultations_wrong_name_returns_empty(self, session):
        res = session.get(f"{BASE_URL}/api/clients/NonExistentXYZ999/consultations")
        assert res.status_code == 200
        assert res.json() == []


# PUT /api/consultations/{id}
class TestUpdateConsultation:
    def test_update_consultation_200(self, session, test_consultation_id):
        res = session.put(f"{BASE_URL}/api/consultations/{test_consultation_id}", json={
            "client_name": "TEST_FeatureTest Client Updated",
            "consultation_date": "2026-01-16",
            "consultation_type": "Tarot",
            "topic": "Updated topic for career transition testing",
            "priority": "high",
            "mode": "Video Call",
            "is_new_client": False
        })
        assert res.status_code == 200

    def test_update_consultation_persists(self, session, test_consultation_id):
        updated_topic = "Unique updated topic for persistence check 2026"
        session.put(f"{BASE_URL}/api/consultations/{test_consultation_id}", json={
            "client_name": "TEST_FeatureTest Client",
            "consultation_date": "2026-01-15",
            "consultation_type": "Tarot",
            "topic": updated_topic,
            "priority": "medium",
            "mode": "Phone Call",
            "is_new_client": True
        })
        get_res = session.get(f"{BASE_URL}/api/consultations/{test_consultation_id}")
        assert get_res.status_code == 200
        data = get_res.json()
        assert data["topic"] == updated_topic

    def test_update_nonexistent_consultation(self, session):
        res = session.put(f"{BASE_URL}/api/consultations/nonexistentid123", json={
            "client_name": "Test", "consultation_date": "2026-01-01",
            "consultation_type": "Tarot", "topic": "test", "priority": "low",
            "mode": "Phone Call", "is_new_client": True
        })
        assert res.status_code == 404
