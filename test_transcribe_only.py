"""Targeted re-test of POST /api/consultations/{id}/transcribe after bug fix."""
import os
import sys
from pathlib import Path
import requests

# Load backend URL
for line in Path("/app/frontend/.env").read_text().splitlines():
    if line.startswith("EXPO_PUBLIC_BACKEND_URL="):
        BACKEND_URL = line.split("=", 1)[1].strip().strip('"')
        break

API = f"{BACKEND_URL.rstrip('/')}/api"
print(f"API base: {API}\n")

# 1. Create consultation
print("Step 1: Create consultation...")
payload = {
    "client_name": "Anjali Sharma",
    "consultation_type": "Career & Marriage",
    "consultation_date": "2026-01-15",
    "topic": "Career growth and marriage timing",
    "priority": "high",
    "mode": "audio",
}
r = requests.post(f"{API}/consultations", json=payload, timeout=30)
print(f"  HTTP {r.status_code}")
if r.status_code != 200:
    print(f"  FAIL: {r.text[:400]}")
    sys.exit(1)
cid = r.json()["id"]
print(f"  Consultation id: {cid}\n")

# 2. Transcribe
audio_path = "/tmp/test_audio.mp3"
print(f"Step 2: POST /api/consultations/{cid}/transcribe (audio={os.path.getsize(audio_path)} bytes)...")
with open(audio_path, "rb") as f:
    files = {"audio": ("test_audio.mp3", f, "audio/mpeg")}
    try:
        r = requests.post(f"{API}/consultations/{cid}/transcribe", files=files, timeout=180)
    except Exception as e:
        print(f"  FAIL exception: {e}")
        sys.exit(1)

print(f"  HTTP {r.status_code}")
if r.status_code != 200:
    print(f"  FAIL body: {r.text[:800]}")
    # cleanup
    requests.delete(f"{API}/consultations/{cid}", timeout=15)
    sys.exit(2)

body = r.json()
transcript = body.get("transcript") or ""
status = body.get("status")
print(f"  status={status}")
print(f"  transcript_len={len(transcript)}")
print(f"  transcript_preview='{transcript[:200]}'")

ok = True
if status != "transcribed":
    print(f"  FAIL: expected status=transcribed, got {status}")
    ok = False
if not transcript.strip():
    print("  FAIL: transcript is empty")
    ok = False

# 3. Cleanup
print("\nStep 3: DELETE consultation...")
d = requests.delete(f"{API}/consultations/{cid}", timeout=15)
print(f"  HTTP {d.status_code}")

print("\nRESULT:", "PASS" if ok else "FAIL")
sys.exit(0 if ok else 3)
