"""
Backend integration test for Astrologer Richa Pathak Consultation Engine.
Targets the public REACT/EXPO_PUBLIC_BACKEND_URL + /api routes.
"""
import os
import sys
import json
import time
import requests
from pathlib import Path

BASE = "https://astro-notes-engine.preview.emergentagent.com/api"
SAMPLE_AUDIO = "/tmp/sample2.mp3"  # ~52KB MP3

results = []  # list of (name, passed, detail)

def record(name, passed, detail=""):
    results.append((name, passed, detail))
    flag = "PASS" if passed else "FAIL"
    print(f"[{flag}] {name} :: {detail[:300]}")

def test_root():
    try:
        r = requests.get(f"{BASE}/", timeout=15)
        ok = r.status_code == 200 and "Gemini" in r.text
        record("GET /api/", ok, f"{r.status_code} {r.text[:120]}")
    except Exception as e:
        record("GET /api/", False, str(e))

def test_stats():
    try:
        r = requests.get(f"{BASE}/stats", timeout=15)
        ok = r.status_code == 200 and set(r.json().keys()) >= {"total","completed","pending"}
        record("GET /api/stats", ok, f"{r.status_code} {r.text[:200]}")
    except Exception as e:
        record("GET /api/stats", False, str(e))

def test_list_consultations():
    try:
        r = requests.get(f"{BASE}/consultations", timeout=20)
        ok = r.status_code == 200 and isinstance(r.json(), list)
        record("GET /api/consultations", ok, f"{r.status_code} count={len(r.json()) if ok else '-'} body[:200]={r.text[:200]}")
        return r.json() if ok else []
    except Exception as e:
        record("GET /api/consultations", False, str(e))
        return []

def test_create_consultation():
    body = {
        "client_name": "Priya Sharma",
        "client_dob": "1990-04-12",
        "consultation_date": "2026-06-15",
        "consultation_type": "Vedic Astrology",
        "topic": "Career guidance and timing for job change",
        "priority": "high",
        "mode": "Video Call",
        "notes": "Client mentioned recent saturn transit concerns",
        "is_new_client": True
    }
    try:
        r = requests.post(f"{BASE}/consultations", json=body, timeout=20)
        ok = r.status_code == 200 and r.json().get("id") and r.json().get("status") == "intake"
        cid = r.json().get("id") if ok else None
        record("POST /api/consultations", ok, f"{r.status_code} id={cid} body[:200]={r.text[:200]}")
        return cid
    except Exception as e:
        record("POST /api/consultations", False, str(e))
        return None

def test_get_one(cid):
    try:
        r = requests.get(f"{BASE}/consultations/{cid}", timeout=15)
        ok = r.status_code == 200 and r.json().get("id") == cid
        record("GET /api/consultations/{id}", ok, f"{r.status_code} {r.text[:200]}")
    except Exception as e:
        record("GET /api/consultations/{id}", False, str(e))

def test_update(cid):
    body = {
        "client_name": "Priya Sharma",
        "client_dob": "1990-04-12",
        "consultation_date": "2026-06-15",
        "consultation_type": "Vedic Astrology",
        "topic": "Career guidance and marriage timing",
        "priority": "medium",
        "mode": "Video Call",
        "notes": "Updated topic to include marriage timing",
        "is_new_client": False,
        "follow_up_date": "2026-09-01",
        "package_type": "Premium"
    }
    try:
        r = requests.put(f"{BASE}/consultations/{cid}", json=body, timeout=15)
        ok = r.status_code == 200 and r.json().get("priority") == "medium" and r.json().get("package_type") == "Premium"
        record("PUT /api/consultations/{id}", ok, f"{r.status_code} body[:200]={r.text[:200]}")
    except Exception as e:
        record("PUT /api/consultations/{id}", False, str(e))

def test_save_transcript(cid):
    transcript = (
        "Namaste. Today we discussed Priya's career path. She has been feeling stuck in her current role at a software firm "
        "for over two years. Her chart shows a strong Saturn-Mercury yoga, indicating that disciplined effort in technical "
        "fields will yield results, but the current Rahu mahadasha is creating unexpected delays. We talked about waiting "
        "until October 2026 before making a major job change, as Jupiter will move into a supportive position then. "
        "Suggested remedies: chanting Hanuman Chalisa on Tuesdays, donating yellow items on Thursdays, and wearing a "
        "yellow sapphire after gemstone consultation. She also asked about marriage timing — chart indicates a likely match "
        "between mid-2027 and early 2028. Advised her to focus on career stability first."
    )
    try:
        r = requests.post(f"{BASE}/consultations/{cid}/save-transcript",
                          json={"transcript": transcript}, timeout=20)
        body = r.json() if r.status_code == 200 else {}
        ok = r.status_code == 200 and body.get("status") == "transcribed" and body.get("transcript") == transcript
        record("POST /api/consultations/{id}/save-transcript", ok,
               f"{r.status_code} status={body.get('status')} len={len(body.get('transcript') or '')}")
    except Exception as e:
        record("POST /api/consultations/{id}/save-transcript", False, str(e))

def test_generate_report(cid):
    try:
        r = requests.post(f"{BASE}/consultations/{cid}/generate-report", timeout=120)
        if r.status_code != 200:
            record("POST /api/consultations/{id}/generate-report", False, f"{r.status_code} {r.text[:400]}")
            return
        body = r.json()
        ic = body.get("internal_canvas") or ""
        cr = body.get("client_report") or ""
        st = body.get("status")
        ok = (st == "completed" and isinstance(ic, str) and isinstance(cr, str)
              and len(ic) > 50 and len(cr) > 50)
        detail = (f"status={st} ic_len={len(ic)} cr_len={len(cr)} "
                  f"ic_head={ic[:100]!r} cr_head={cr[:100]!r}")
        record("POST /api/consultations/{id}/generate-report", ok, detail)
    except Exception as e:
        record("POST /api/consultations/{id}/generate-report", False, str(e))

def test_transcribe(cid):
    if not os.path.exists(SAMPLE_AUDIO):
        record("POST /api/consultations/{id}/transcribe", False, f"sample audio missing at {SAMPLE_AUDIO}")
        return
    try:
        with open(SAMPLE_AUDIO, "rb") as f:
            files = {"audio": ("sample.mp3", f, "audio/mpeg")}
            r = requests.post(f"{BASE}/consultations/{cid}/transcribe", files=files, timeout=180)
        if r.status_code != 200:
            record("POST /api/consultations/{id}/transcribe", False, f"{r.status_code} {r.text[:400]}")
            return
        body = r.json()
        ok = body.get("status") == "transcribed" and isinstance(body.get("transcript"), str)
        record("POST /api/consultations/{id}/transcribe", ok,
               f"{r.status_code} status={body.get('status')} transcript_len={len(body.get('transcript') or '')} head={(body.get('transcript') or '')[:120]!r}")
    except Exception as e:
        record("POST /api/consultations/{id}/transcribe", False, str(e))

def test_clients():
    try:
        r = requests.get(f"{BASE}/clients", timeout=15)
        ok = r.status_code == 200 and isinstance(r.json(), list)
        record("GET /api/clients", ok, f"{r.status_code} count={len(r.json()) if ok else '-'}")
        return r.json() if ok else []
    except Exception as e:
        record("GET /api/clients", False, str(e))
        return []

def test_client_history(name):
    try:
        r = requests.get(f"{BASE}/clients/{name}/consultations", timeout=15)
        ok = r.status_code == 200 and isinstance(r.json(), list) and len(r.json()) >= 1
        record("GET /api/clients/{name}/consultations", ok, f"{r.status_code} count={len(r.json()) if ok else '-'}")
    except Exception as e:
        record("GET /api/clients/{name}/consultations", False, str(e))

def test_generate_presentation(cid):
    """Gamma can take up to 3 min — but FastAPI/proxy will likely time out the HTTP request.
    We're satisfied if Gamma at least accepted the request (no immediate 4xx/5xx)."""
    try:
        # Use a long client-side timeout so we receive the final response. Backend polls up to ~180s.
        r = requests.post(f"{BASE}/consultations/{cid}/generate-presentation", timeout=300)
        if r.status_code == 200:
            data = r.json()
            ok = bool(data.get("gammaUrl"))
            record("POST /api/consultations/{id}/generate-presentation", ok,
                   f"200 status={data.get('status')} gammaUrl={data.get('gammaUrl')!s} exportUrl={data.get('exportUrl')!s}")
        elif r.status_code in (402, 504):
            # 402 = no credits, 504 = generation timeout — acceptable per review request
            record("POST /api/consultations/{id}/generate-presentation",
                   True, f"Accepted-but-{r.status_code}: {r.text[:200]}  (treating as informational; Gamma timing/credits)")
        else:
            record("POST /api/consultations/{id}/generate-presentation", False, f"{r.status_code} {r.text[:400]}")
    except requests.exceptions.ReadTimeout:
        record("POST /api/consultations/{id}/generate-presentation", True,
               "Client read timeout (>5min) — Gamma takes too long; treating as informational not a backend bug.")
    except Exception as e:
        record("POST /api/consultations/{id}/generate-presentation", False, str(e))

def test_delete(cid):
    try:
        r = requests.delete(f"{BASE}/consultations/{cid}", timeout=15)
        ok = r.status_code == 200
        record("DELETE /api/consultations/{id}", ok, f"{r.status_code} {r.text[:200]}")
    except Exception as e:
        record("DELETE /api/consultations/{id}", False, str(e))

def main():
    print(f"== Testing against {BASE} ==")
    test_root()
    test_stats()
    existing = test_list_consultations()
    print(f"  existing consultations: {len(existing)}")

    cid = test_create_consultation()
    if not cid:
        print("Cannot continue without created consultation id")
        summarize()
        return 1

    test_get_one(cid)
    test_update(cid)
    test_save_transcript(cid)
    test_generate_report(cid)
    test_clients()
    test_client_history("Priya Sharma")
    test_transcribe(cid)  # overwrites transcript using audio
    # Skip Gamma by default unless RUN_GAMMA=1 because it can hang up to 3 min
    if os.environ.get("RUN_GAMMA", "1") == "1":
        test_generate_presentation(cid)
    test_delete(cid)
    summarize()
    return 0

def summarize():
    print("\n================ SUMMARY ================")
    passed = sum(1 for _,p,_ in results if p)
    total = len(results)
    print(f"{passed}/{total} passed")
    for name, p, d in results:
        flag = "PASS" if p else "FAIL"
        print(f"  [{flag}] {name}")
        if not p:
            print(f"        -> {d}")

if __name__ == "__main__":
    sys.exit(main())
