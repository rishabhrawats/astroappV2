"""Backend tests for Astrologer Richa Pathak Consultation Engine"""
import pytest
import requests
import os

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', '').rstrip('/')

@pytest.fixture(scope="module")
def api():
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session

@pytest.fixture(scope="module")
def created_id(api):
    """Create a test consultation and return its id"""
    payload = {
        "client_name": "TEST_Priya Sharma",
        "client_dob": "1990-05-15",
        "consultation_date": "2026-01-15",
        "consultation_type": "Vedic Astrology",
        "topic": "Career and financial growth guidance for the year",
        "priority": "high",
        "mode": "Phone Call",
        "notes": "Client is anxious about job change",
        "is_new_client": True,
        "follow_up_date": "2026-02-15",
        "package_type": "Single Session"
    }
    r = api.post(f"{BASE_URL}/api/consultations", json=payload)
    assert r.status_code == 200, f"Create failed: {r.text}"
    return r.json()["id"]

# Health check
def test_health(api):
    r = api.get(f"{BASE_URL}/api/")
    assert r.status_code == 200
    data = r.json()
    assert "message" in data
    print(f"PASS: Health - {data['message']}")

# Stats endpoint
def test_stats(api):
    r = api.get(f"{BASE_URL}/api/stats")
    assert r.status_code == 200
    data = r.json()
    assert "total" in data and "completed" in data and "pending" in data
    assert isinstance(data["total"], int)
    print(f"PASS: Stats - total={data['total']}, completed={data['completed']}, pending={data['pending']}")

# Create consultation
def test_create_consultation(api):
    payload = {
        "client_name": "TEST_Anita Patel",
        "client_dob": "1985-08-20",
        "consultation_date": "2026-01-15",
        "consultation_type": "Tarot",
        "topic": "Relationship and marriage prospects",
        "priority": "medium",
        "mode": "Video Call",
        "is_new_client": True,
        "package_type": "Single Session"
    }
    r = api.post(f"{BASE_URL}/api/consultations", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert data["client_name"] == "TEST_Anita Patel"
    assert data["status"] == "intake"
    assert "id" in data
    print(f"PASS: Create consultation id={data['id']}")

# Get consultations list
def test_get_consultations(api, created_id):
    r = api.get(f"{BASE_URL}/api/consultations")
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)
    ids = [c["id"] for c in data]
    assert created_id in ids
    print(f"PASS: Get consultations count={len(data)}")

# Get single consultation
def test_get_single_consultation(api, created_id):
    r = api.get(f"{BASE_URL}/api/consultations/{created_id}")
    assert r.status_code == 200
    data = r.json()
    assert data["id"] == created_id
    assert data["client_name"] == "TEST_Priya Sharma"
    print(f"PASS: Get single consultation {created_id}")

# Save transcript
def test_save_transcript(api, created_id):
    transcript = "Client Priya called regarding career change. She is considering moving from IT to consulting. Her current employer has been giving mixed signals about promotion. She has a Jupiter transit happening in the 10th house which suggests career changes. I advised her to wait until March before making any decisions. The Venus transit in her 2nd house suggests financial improvements. Remedies: Wear yellow sapphire on Thursday, chant Vishnu Sahasranama."
    r = api.post(f"{BASE_URL}/api/consultations/{created_id}/save-transcript", json={"transcript": transcript})
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "transcribed"
    assert data["transcript"] == transcript
    print(f"PASS: Save transcript, status={data['status']}")

# Save empty transcript returns 400
def test_save_empty_transcript(api, created_id):
    r = api.post(f"{BASE_URL}/api/consultations/{created_id}/save-transcript", json={"transcript": "   "})
    assert r.status_code == 400
    print("PASS: Empty transcript returns 400")

# Get invalid consultation id
def test_get_invalid_id(api):
    r = api.get(f"{BASE_URL}/api/consultations/invalid_id_here")
    assert r.status_code == 400
    print("PASS: Invalid id returns 400")

# Delete consultation
def test_delete_consultation(api):
    # Create one to delete
    payload = {
        "client_name": "TEST_Delete Me",
        "consultation_date": "2026-01-15",
        "consultation_type": "Other",
        "topic": "Test deletion",
        "priority": "low",
        "mode": "Phone Call",
        "is_new_client": True
    }
    r = api.post(f"{BASE_URL}/api/consultations", json=payload)
    assert r.status_code == 200
    del_id = r.json()["id"]
    
    r = api.delete(f"{BASE_URL}/api/consultations/{del_id}")
    assert r.status_code == 200
    
    r = api.get(f"{BASE_URL}/api/consultations/{del_id}")
    assert r.status_code == 404
    print(f"PASS: Delete consultation and verify 404")
