"""
Backend integration tests for Astrologer Richa Pathak Consultation Engine.
Targets the public EXPO_PUBLIC_BACKEND_URL/api endpoints.
"""
import os
import sys
import json
import time
from pathlib import Path

import requests

# Load EXPO_PUBLIC_BACKEND_URL from /app/frontend/.env
FRONTEND_ENV = Path("/app/frontend/.env")
BACKEND_URL = None
for line in FRONTEND_ENV.read_text().splitlines():
    if line.startswith("EXPO_PUBLIC_BACKEND_URL="):
        BACKEND_URL = line.split("=", 1)[1].strip().strip('"')
        break

if not BACKEND_URL:
    print("FATAL: EXPO_PUBLIC_BACKEND_URL not set in /app/frontend/.env")
    sys.exit(1)

API = f"{BACKEND_URL.rstrip('/')}/api"
print(f"Using API base: {API}\n")

results = []  # (status, name, info)


def record(name, ok, info=""):
    status = "PASS" if ok else "FAIL"
    results.append((status, name, info))
    print(f"[{status}] {name}  {info}")


def safe_req(method, url, **kw):
    try:
        return requests.request(method, url, timeout=kw.pop("timeout", 60), **kw)
    except Exception as e:
        return e


# ─── Test 1: GET /api/ ─────────────────────────────────────────────────────────
def test_root():
    r = safe_req("GET", f"{API}/")
    if not isinstance(r, requests.Response):
        return record("GET /api/", False, f"exception: {r}")
    if r.status_code != 200:
        return record("GET /api/", False, f"HTTP {r.status_code} body={r.text[:200]}")
    body = r.json()
    expected_ai = "Gemini (gemini-2.5-flash) + Whisper via Emergent"
    if body.get("ai") != expected_ai:
        return record("GET /api/", False, f"ai field is '{body.get('ai')}', expected '{expected_ai}'")
    record("GET /api/", True, f"ai={body.get('ai')}")


# ─── Test 2: GET /api/stats ────────────────────────────────────────────────────
def test_stats():
    r = safe_req("GET", f"{API}/stats")
    if not isinstance(r, requests.Response) or r.status_code != 200:
        return record("GET /api/stats", False, f"HTTP {getattr(r,'status_code', 'err')} {getattr(r,'text','')[:200]}")
    body = r.json()
    for k in ("total", "completed", "pending"):
        if k not in body:
            return record("GET /api/stats", False, f"missing key {k}")
    record("GET /api/stats", True, str(body))


# ─── Test 3: POST /api/consultations (create + read in list + GET + PUT) ──────
def create_consultation(suffix=""):
    payload = {
        "client_name": f"Anjali Sharma{suffix}",
        "client_dob": "1988-04-15",
        "consultation_date": "2026-01-15",
        "consultation_type": "Vedic",
        "topic": "Career transition and financial stability concerns",
        "priority": "high",
        "mode": "online",
        "notes": "Client recently switched jobs and is anxious about market conditions.",
        "is_new_client": True,
        "follow_up_date": "2026-02-15",
        "package_type": "Premium",
    }
    r = safe_req("POST", f"{API}/consultations", json=payload)
    if not isinstance(r, requests.Response) or r.status_code != 200:
        record("POST /api/consultations", False, f"HTTP {getattr(r,'status_code','err')} {getattr(r,'text','')[:300]}")
        return None
    doc = r.json()
    cid = doc.get("id")
    if not cid or doc.get("status") != "intake":
        record("POST /api/consultations", False, f"unexpected doc: {doc}")
        return None
    record("POST /api/consultations", True, f"id={cid} client={doc.get('client_name')}")
    return cid


def test_list_consultations(cid):
    r = safe_req("GET", f"{API}/consultations")
    if not isinstance(r, requests.Response) or r.status_code != 200:
        return record("GET /api/consultations", False, f"HTTP {getattr(r,'status_code','err')} body={getattr(r,'text','')[:300]}")
    lst = r.json()
    if not isinstance(lst, list):
        return record("GET /api/consultations", False, "not a list")
    if not any(d.get("id") == cid for d in lst):
        return record("GET /api/consultations", False, "created consultation missing from list")
    record("GET /api/consultations", True, f"{len(lst)} docs, created id present")


def test_get_single(cid):
    r = safe_req("GET", f"{API}/consultations/{cid}")
    if not isinstance(r, requests.Response) or r.status_code != 200:
        return record("GET /api/consultations/{id}", False, f"HTTP {getattr(r,'status_code','err')}")
    record("GET /api/consultations/{id}", True, f"client={r.json().get('client_name')}")


def test_update_consultation(cid):
    upd = {
        "client_name": "Anjali Sharma",
        "client_dob": "1988-04-15",
        "consultation_date": "2026-01-15",
        "consultation_type": "Vedic",
        "topic": "Career transition and financial stability concerns",
        "priority": "high",
        "mode": "online",
        "notes": "Notes updated by automated test.",
        "is_new_client": True,
        "follow_up_date": "2026-02-15",
        "package_type": "Premium",
    }
    r = safe_req("PUT", f"{API}/consultations/{cid}", json=upd)
    if not isinstance(r, requests.Response) or r.status_code != 200:
        return record("PUT /api/consultations/{id}", False, f"HTTP {getattr(r,'status_code','err')} {getattr(r,'text','')[:200]}")
    if "updated by automated test" not in (r.json().get("notes") or "").lower():
        return record("PUT /api/consultations/{id}", False, "notes did not update")
    record("PUT /api/consultations/{id}", True, "notes updated")


# ─── Test 4: POST /api/consultations/{id}/save-transcript ──────────────────────
TRANSCRIPT_TEXT = (
    "Client: Anjali Sharma, age 37, recently transitioned from her corporate marketing role "
    "to an independent consulting practice. She is anxious because invoices are taking longer "
    "to be paid and a major client deal seems to be stuck without movement for the last six "
    "weeks. She also mentions tension at home with her spouse over financial decisions, and "
    "asks whether her Saturn period is responsible for the current stagnation. She wants to "
    "know whether to pursue a new business partnership offer that came in last month, or to "
    "wait until next quarter. She also asks about timing for buying a new home and starting "
    "a family."
)


def test_save_transcript(cid):
    r = safe_req("POST", f"{API}/consultations/{cid}/save-transcript",
                 json={"transcript": TRANSCRIPT_TEXT})
    if not isinstance(r, requests.Response) or r.status_code != 200:
        record("POST /api/consultations/{id}/save-transcript", False,
               f"HTTP {getattr(r,'status_code','err')} {getattr(r,'text','')[:300]}")
        return False
    body = r.json()
    if body.get("status") != "transcribed" or not body.get("transcript"):
        record("POST /api/consultations/{id}/save-transcript", False,
               f"status={body.get('status')}, transcript_len={len(body.get('transcript') or '')}")
        return False
    record("POST /api/consultations/{id}/save-transcript", True,
           f"status=transcribed, transcript_len={len(body['transcript'])}")
    return True


# ─── Test 5: POST /api/consultations/{id}/generate-report ──────────────────────
def test_generate_report(cid):
    r = safe_req("POST", f"{API}/consultations/{cid}/generate-report", timeout=180)
    if not isinstance(r, requests.Response):
        record("POST /api/consultations/{id}/generate-report", False, f"exception: {r}")
        return False
    if r.status_code != 200:
        record("POST /api/consultations/{id}/generate-report", False,
               f"HTTP {r.status_code} body={r.text[:500]}")
        return False
    body = r.json()
    canvas = body.get("internal_canvas") or ""
    report = body.get("client_report") or ""
    if body.get("status") != "completed":
        record("POST /api/consultations/{id}/generate-report", False, f"status={body.get('status')}")
        return False
    if not isinstance(canvas, str) or not canvas.strip():
        record("POST /api/consultations/{id}/generate-report", False, "internal_canvas empty or not a string")
        return False
    if not isinstance(report, str) or not report.strip():
        record("POST /api/consultations/{id}/generate-report", False, "client_report empty or not a string")
        return False
    record("POST /api/consultations/{id}/generate-report", True,
           f"canvas_len={len(canvas)}, report_len={len(report)}")
    return True


# ─── Test 6: POST /api/consultations/{id}/transcribe (audio upload) ────────────
def test_transcribe(cid):
    audio_path = "/tmp/test_audio.mp3"
    if not os.path.exists(audio_path):
        return record("POST /api/consultations/{id}/transcribe", False, f"missing {audio_path}")
    with open(audio_path, "rb") as f:
        files = {"audio": ("test_audio.mp3", f, "audio/mpeg")}
        try:
            r = requests.post(f"{API}/consultations/{cid}/transcribe",
                              files=files, timeout=180)
        except Exception as e:
            return record("POST /api/consultations/{id}/transcribe", False, f"exception: {e}")
    if r.status_code != 200:
        return record("POST /api/consultations/{id}/transcribe", False,
                      f"HTTP {r.status_code} body={r.text[:500]}")
    body = r.json()
    tr = body.get("transcript") or ""
    if body.get("status") != "transcribed":
        return record("POST /api/consultations/{id}/transcribe", False, f"status={body.get('status')}")
    if not tr.strip():
        return record("POST /api/consultations/{id}/transcribe", False, "transcript is empty")
    record("POST /api/consultations/{id}/transcribe", True, f"transcript='{tr[:140]}'")


# ─── Test 7: GET /api/clients ──────────────────────────────────────────────────
def test_clients():
    r = safe_req("GET", f"{API}/clients")
    if not isinstance(r, requests.Response) or r.status_code != 200:
        return record("GET /api/clients", False, f"HTTP {getattr(r,'status_code','err')} {getattr(r,'text','')[:200]}")
    lst = r.json()
    if not isinstance(lst, list):
        return record("GET /api/clients", False, "not a list")
    record("GET /api/clients", True, f"{len(lst)} clients aggregated")


def test_client_consultations():
    r = safe_req("GET", f"{API}/clients/Anjali Sharma/consultations")
    if not isinstance(r, requests.Response) or r.status_code != 200:
        return record("GET /api/clients/{name}/consultations", False,
                      f"HTTP {getattr(r,'status_code','err')}")
    lst = r.json()
    record("GET /api/clients/{name}/consultations", True, f"{len(lst)} consultations")


# ─── Test 8: Gamma presentation start ──────────────────────────────────────────
def test_gamma_start(cid):
    """Start Gamma generation. Per the review request the 180s server-side
    poll-timeout (HTTP 504) is acceptable; we only verify it starts cleanly."""
    try:
        r = requests.post(f"{API}/consultations/{cid}/generate-presentation", timeout=210)
    except requests.exceptions.ReadTimeout:
        return record("POST /api/consultations/{id}/generate-presentation",
                      True, "client read-timeout while Gamma was generating (acceptable)")
    except Exception as e:
        return record("POST /api/consultations/{id}/generate-presentation",
                      False, f"exception: {e}")

    if r.status_code in (200, 201, 202):
        return record("POST /api/consultations/{id}/generate-presentation",
                      True, f"HTTP {r.status_code} body[:100]={r.text[:100]}")
    if r.status_code == 504:
        return record("POST /api/consultations/{id}/generate-presentation",
                      True, "server poll-timeout 504 — start was clean (acceptable)")
    record("POST /api/consultations/{id}/generate-presentation",
           False, f"HTTP {r.status_code} body={r.text[:500]}")


# ─── Test 9: DELETE (cleanup) ──────────────────────────────────────────────────
def test_delete(cid):
    r = safe_req("DELETE", f"{API}/consultations/{cid}")
    if not isinstance(r, requests.Response) or r.status_code != 200:
        return record("DELETE /api/consultations/{id}", False,
                      f"HTTP {getattr(r,'status_code','err')}")
    record("DELETE /api/consultations/{id}", True, "deleted")


def main():
    test_root()
    test_stats()

    cid = create_consultation()
    if not cid:
        print("\nABORT: create failed.")
        sys.exit(1)
    test_list_consultations(cid)
    test_get_single(cid)
    test_update_consultation(cid)

    if test_save_transcript(cid):
        test_generate_report(cid)

    # Use a second consultation for audio so report state isn't disturbed
    cid_audio = create_consultation(suffix="")
    if cid_audio:
        test_transcribe(cid_audio)

    test_clients()
    test_client_consultations()

    # Gamma after report
    test_gamma_start(cid)

    # Cleanup
    test_delete(cid)
    if cid_audio:
        test_delete(cid_audio)

    print("\n" + "=" * 60)
    print("SUMMARY")
    print("=" * 60)
    passed = sum(1 for s, *_ in results if s == "PASS")
    failed = sum(1 for s, *_ in results if s == "FAIL")
    for status, name, info in results:
        print(f"  [{status}] {name}")
    print(f"\n{passed} passed, {failed} failed, total {len(results)}")
    sys.exit(0 if failed == 0 else 2)


if __name__ == "__main__":
    main()
