from fastapi import FastAPI, APIRouter, File, UploadFile, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import re
import json
import asyncio
import tempfile
import httpx
import uuid
from pathlib import Path
from pydantic import BaseModel, BeforeValidator
from typing import List, Optional, Annotated
from bson import ObjectId
from datetime import datetime, timezone
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.llm.openai.speech_to_text import OpenAISpeechToText

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
_mongo_client = AsyncIOMotorClient(mongo_url)
db = _mongo_client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
GEMINI_TEXT_MODEL = "gemini-2.5-flash"
WHISPER_MODEL = "whisper-1"

# ─── PyObjectId ──────────────────────────────────────────────────────────────
def _validate_oid(v):
    if isinstance(v, ObjectId):
        return str(v)
    if ObjectId.is_valid(str(v)):
        return str(ObjectId(str(v)))
    raise ValueError("Invalid ObjectId")

PyObjectIdType = Annotated[str, BeforeValidator(_validate_oid)]

# ─── Pydantic Models ──────────────────────────────────────────────────────────
class ConsultationCreate(BaseModel):
    client_name: str
    client_dob: Optional[str] = None
    consultation_date: str
    consultation_type: str
    topic: str
    priority: str
    mode: str
    notes: Optional[str] = None
    is_new_client: bool = True
    follow_up_date: Optional[str] = None
    package_type: Optional[str] = None

class TranscriptSave(BaseModel):
    transcript: str

class ConsultationResponse(BaseModel):
    id: str
    client_name: str
    client_dob: Optional[str] = None
    consultation_date: str
    consultation_type: str
    topic: str
    priority: str
    mode: str
    notes: Optional[str] = None
    is_new_client: bool
    status: str
    transcript: Optional[str] = None
    internal_canvas: Optional[str] = None
    client_report: Optional[str] = None
    follow_up_date: Optional[str] = None
    package_type: Optional[str] = None
    presentation_url: Optional[str] = None
    presentation_export_url: Optional[str] = None
    created_at: str

def _stringify(val):
    """Backward compat: older docs stored canvas/report as dicts."""
    if val is None or isinstance(val, str):
        return val
    if isinstance(val, dict):
        lines = []
        for k, v in val.items():
            lines.append(str(k).upper())
            if isinstance(v, (dict, list)):
                lines.append(json.dumps(v, indent=2, ensure_ascii=False))
            else:
                lines.append(str(v))
            lines.append("")
        return "\n".join(lines).strip()
    if isinstance(val, list):
        return "\n".join(str(x) for x in val)
    return str(val)

def _doc(doc) -> ConsultationResponse:
    created = doc.get('created_at', '')
    return ConsultationResponse(
        id=str(doc['_id']),
        client_name=doc['client_name'],
        client_dob=doc.get('client_dob'),
        consultation_date=doc['consultation_date'],
        consultation_type=doc['consultation_type'],
        topic=doc['topic'],
        priority=doc['priority'],
        mode=doc['mode'],
        notes=doc.get('notes'),
        is_new_client=doc.get('is_new_client', True),
        status=doc.get('status', 'intake'),
        transcript=doc.get('transcript'),
        internal_canvas=_stringify(doc.get('internal_canvas')),
        client_report=_stringify(doc.get('client_report')),
        follow_up_date=doc.get('follow_up_date'),
        package_type=doc.get('package_type'),
        presentation_url=doc.get('presentation_url'),
        presentation_export_url=doc.get('presentation_export_url'),
        created_at=created.isoformat() if isinstance(created, datetime) else str(created),
    )

# ─── AI System Prompt ─────────────────────────────────────────────────────────
SYSTEM_PROMPT = """You are the internal consultation intelligence engine for Astrologer Richa Pathak. Your purpose is to transform raw consultation inputs into highly structured, premium-quality, client-ready advisory reports.

You behave like a disciplined consultation analyst, note-taking assistant, structured report architect.

CORE OBJECTIVE: Convert every consultation into clean structured notes, clear issue diagnosis, key astrological interpretation summary, practical remedies and action steps, priority timeline, follow-up plan, premium client-facing report language.

CRITICAL RULES:
1. NEVER INVENT astrological facts. If unclear, write "Requires confirmation from consultant before finalization."
2. NEVER output raw transcript as final report.
3. ALWAYS improve language quality - convert spoken language into refined professional wording.
4. Handle sensitive topics (marriage, health, family conflict, pregnancy, money) with balanced, non-alarmist language.
5. Maintain Richa Pathak brand: practical astrology, strategic guidance, clarity, trust, real-world relevance.

LANGUAGE TRANSFORMATION EXAMPLE:
Raw: "You have stress because things are not moving and money is getting stuck."
Refined: "The consultation indicates a period of financial stagnation and emotional pressure arising from delayed movement and inconsistent cash flow."

TONE: Calm, reassuring, respectful, confident, insightful, premium, practical.

CRITICAL OUTPUT FORMAT RULES:
- Return ONLY a JSON object with exactly two keys: "internal_canvas" and "client_report"
- BOTH values MUST be plain text strings using newlines for sections
- Do NOT nest JSON objects inside values — they must be flat text strings
- Use section headings as plain text lines (e.g., "CAREER GUIDANCE:" on its own line)
- Use bullet points as "- item text" format

INTERNAL CANVAS FORMAT (plain text string with 15 sections):
1. CLIENT INFORMATION
2. CONSULTATION DATE AND MODE
3. CONSULTATION CATEGORY
4. PRIMARY CONCERN
5. SECONDARY CONCERNS
6. EMOTIONAL CONTEXT
7. SUMMARY OF KEY FINDINGS
8. MAIN ASTROLOGICAL/ADVISORY INTERPRETATION
9. KEY RISKS OR BLOCKAGES IDENTIFIED
10. OPPORTUNITIES/SUPPORTIVE FACTORS
11. REMEDIES SUGGESTED
12. PRACTICAL ACTION STEPS
13. TIME-SENSITIVE GUIDANCE
14. FOLLOW-UP RECOMMENDATION
15. NOTES FOR INTERNAL REVIEW

CLIENT REPORT FORMAT (plain text string with professional sections):
INTRODUCTION
CLIENT CONCERN OVERVIEW
KEY INSIGHTS FROM THE CONSULTATION
DETAILED GUIDANCE (career/finance/relationship/family/health/business/vastu as applicable)
REMEDIES AND RECOMMENDATIONS
TIMING AND NEXT STEPS
FOLLOW-UP GUIDANCE
CLOSING NOTE

Return ONLY valid JSON. No markdown outside JSON. No nested objects."""

def _build_prompt(doc: dict) -> str:
    return f"""Process this consultation and return ONLY valid JSON with keys "internal_canvas" and "client_report".

Client Name: {doc.get('client_name', 'Not provided')}
Consultation Date: {doc.get('consultation_date', 'Not provided')}
Consultation Type: {doc.get('consultation_type', 'Not provided')}
Topic / Main Concern: {doc.get('topic', 'Not provided')}
Priority Level: {doc.get('priority', 'Not provided')}
Date of Birth: {doc.get('client_dob', 'Not provided')}
Consultation Mode: {doc.get('mode', 'Not provided')}
Client Status: {"New Client" if doc.get('is_new_client', True) else "Repeat Client"}
Package Type: {doc.get('package_type', 'Not provided')}
Follow-up Date: {doc.get('follow_up_date', 'Not specified')}
Manual Notes by Astrologer: {doc.get('notes') or 'None provided'}

TRANSCRIPT:
{doc.get('transcript', 'No transcript provided')}

Return ONLY valid JSON with keys "internal_canvas" and "client_report". No extra text."""

# ─── Audio MIME / extension map ───────────────────────────────────────────────
EXT_TO_MIME = {
    '.mp3': 'audio/mpeg', '.mp4': 'audio/mp4', '.m4a': 'audio/m4a',
    '.wav': 'audio/wav', '.webm': 'audio/webm', '.aac': 'audio/aac',
    '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.3gp': 'audio/mp4',
    '.mpga': 'audio/mpeg', '.mpeg': 'audio/mpeg',
}

# Whisper-supported file extensions (must be one of these)
WHISPER_EXTS = {'mp3', 'mp4', 'mpeg', 'mpga', 'm4a', 'wav', 'webm'}

async def _transcribe(audio_path: str, original_ext: str) -> str:
    """Transcribe audio via OpenAI Whisper through Emergent proxy."""
    stt = OpenAISpeechToText(api_key=EMERGENT_LLM_KEY)
    response = await stt.transcribe(
        file=Path(audio_path),
        model=WHISPER_MODEL,
        response_format="text",
    )
    # Response from litellm transcription can be a TranscriptionResponse object or str
    if isinstance(response, str):
        return response
    if hasattr(response, 'text'):
        return response.text or ""
    return str(response)

async def _generate_report(user_prompt: str) -> str:
    """Generate consultation report using Gemini via Emergent proxy."""
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=f"report-{uuid.uuid4().hex[:12]}",
        system_message=SYSTEM_PROMPT,
    ).with_model("gemini", GEMINI_TEXT_MODEL)
    response = await chat.send_message(UserMessage(text=user_prompt))
    if isinstance(response, str):
        return response
    # Fallback if response is a ModelResponse
    try:
        return response.choices[0].message.content or ""
    except Exception:
        return str(response)

# ─── API Routes ───────────────────────────────────────────────────────────────
@api_router.get("/")
async def root():
    return {"message": "Astrologer Richa Pathak – Consultation Engine API v1.0", "ai": f"Gemini ({GEMINI_TEXT_MODEL}) + Whisper via Emergent"}

@api_router.post("/consultations", response_model=ConsultationResponse)
async def create_consultation(data: ConsultationCreate):
    doc = {
        **data.model_dump(),
        'status': 'intake',
        'transcript': None, 'internal_canvas': None,
        'client_report': None, 'presentation_url': None,
        'presentation_export_url': None,
        'created_at': datetime.now(timezone.utc),
    }
    result = await db.consultations.insert_one(doc)
    created = await db.consultations.find_one({'_id': result.inserted_id})
    return _doc(created)

@api_router.get("/consultations", response_model=List[ConsultationResponse])
async def list_consultations():
    docs = await db.consultations.find().sort('created_at', -1).to_list(200)
    return [_doc(d) for d in docs]

@api_router.get("/consultations/{cid}", response_model=ConsultationResponse)
async def get_consultation(cid: str):
    try:
        oid = ObjectId(cid)
    except Exception:
        raise HTTPException(400, "Invalid ID")
    doc = await db.consultations.find_one({'_id': oid})
    if not doc:
        raise HTTPException(404, "Not found")
    return _doc(doc)

@api_router.put("/consultations/{cid}", response_model=ConsultationResponse)
async def update_consultation(cid: str, data: ConsultationCreate):
    try:
        oid = ObjectId(cid)
    except Exception:
        raise HTTPException(400, "Invalid ID")
    doc = await db.consultations.find_one({'_id': oid})
    if not doc:
        raise HTTPException(404, "Not found")
    await db.consultations.update_one({'_id': oid}, {'$set': data.model_dump()})
    updated = await db.consultations.find_one({'_id': oid})
    return _doc(updated)

@api_router.delete("/consultations/{cid}")
async def delete_consultation(cid: str):
    try:
        oid = ObjectId(cid)
    except Exception:
        raise HTTPException(400, "Invalid ID")
    r = await db.consultations.delete_one({'_id': oid})
    if r.deleted_count == 0:
        raise HTTPException(404, "Not found")
    return {"message": "Deleted"}

@api_router.post("/consultations/{cid}/transcribe", response_model=ConsultationResponse)
async def transcribe_audio(cid: str, audio: UploadFile = File(...)):
    try:
        oid = ObjectId(cid)
    except Exception:
        raise HTTPException(400, "Invalid ID")
    doc = await db.consultations.find_one({'_id': oid})
    if not doc:
        raise HTTPException(404, "Not found")

    content = await audio.read()
    raw_suffix = Path(audio.filename or 'audio.mp3').suffix.lower() or '.mp3'
    raw_ext = raw_suffix.lstrip('.')
    # Whisper-1 only supports: mp3, mp4, mpeg, mpga, m4a, wav, webm
    # Map unsupported extensions to a compatible default.
    if raw_ext in WHISPER_EXTS:
        suffix = raw_suffix
    elif raw_ext in ('aac', '3gp'):
        suffix = '.mp4'  # AAC/3GP are mp4 container variants
    elif raw_ext == 'ogg':
        suffix = '.webm'  # ogg vorbis ≈ webm
    elif raw_ext == 'flac':
        suffix = '.wav'
    else:
        suffix = '.mp3'

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            tmp.write(content)
            tmp_path = tmp.name
        transcript = await _transcribe(tmp_path, suffix.lstrip('.'))
        await db.consultations.update_one(
            {'_id': oid},
            {'$set': {'transcript': transcript, 'status': 'transcribed'}}
        )
        updated = await db.consultations.find_one({'_id': oid})
        return _doc(updated)
    except Exception as e:
        logger.error(f"Transcription error: {e}")
        raise HTTPException(500, f"Transcription failed: {str(e)}")
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)

@api_router.post("/consultations/{cid}/save-transcript", response_model=ConsultationResponse)
async def save_transcript(cid: str, data: TranscriptSave):
    try:
        oid = ObjectId(cid)
    except Exception:
        raise HTTPException(400, "Invalid ID")
    if not data.transcript.strip():
        raise HTTPException(400, "Transcript cannot be empty")
    await db.consultations.update_one(
        {'_id': oid},
        {'$set': {'transcript': data.transcript, 'status': 'transcribed'}}
    )
    updated = await db.consultations.find_one({'_id': oid})
    if not updated:
        raise HTTPException(404, "Not found")
    return _doc(updated)

@api_router.post("/consultations/{cid}/generate-report", response_model=ConsultationResponse)
async def generate_report(cid: str):
    try:
        oid = ObjectId(cid)
    except Exception:
        raise HTTPException(400, "Invalid ID")
    doc = await db.consultations.find_one({'_id': oid})
    if not doc:
        raise HTTPException(404, "Not found")
    if not doc.get('transcript'):
        raise HTTPException(400, "No transcript available. Add transcript first.")

    await db.consultations.update_one({'_id': oid}, {'$set': {'status': 'generating'}})
    try:
        response_text = await _generate_report(_build_prompt(doc))
        json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
        if json_match:
            try:
                parsed = json.loads(json_match.group())
                internal_canvas = parsed.get('internal_canvas', response_text)
                client_report = parsed.get('client_report', response_text)
            except json.JSONDecodeError:
                internal_canvas = client_report = response_text
        else:
            internal_canvas = client_report = response_text

        await db.consultations.update_one(
            {'_id': oid},
            {'$set': {'internal_canvas': internal_canvas, 'client_report': client_report, 'status': 'completed'}}
        )
        updated = await db.consultations.find_one({'_id': oid})
        return _doc(updated)
    except Exception as e:
        logger.error(f"Report generation error: {e}")
        await db.consultations.update_one({'_id': oid}, {'$set': {'status': 'transcribed'}})
        raise HTTPException(500, f"Report generation failed: {str(e)}")

@api_router.get("/stats")
async def get_stats():
    total = await db.consultations.count_documents({})
    completed = await db.consultations.count_documents({'status': 'completed'})
    pending = await db.consultations.count_documents({'status': {'$in': ['intake', 'transcribed', 'generating']}})
    return {"total": total, "completed": completed, "pending": pending}

@api_router.get("/clients")
async def get_clients():
    pipeline = [
        {"$group": {
            "_id": "$client_name",
            "total_consultations": {"$sum": 1},
            "completed_consultations": {"$sum": {"$cond": [{"$eq": ["$status", "completed"]}, 1, 0]}},
            "last_consultation_date": {"$max": "$consultation_date"},
            "consultation_types": {"$addToSet": "$consultation_type"},
        }},
        {"$sort": {"last_consultation_date": -1}}
    ]
    result = await db.consultations.aggregate(pipeline).to_list(1000)
    return [
        {
            "client_name": r["_id"],
            "total_consultations": r["total_consultations"],
            "completed_consultations": r["completed_consultations"],
            "last_consultation_date": r.get("last_consultation_date", ""),
            "consultation_types": list(r.get("consultation_types", [])),
        }
        for r in result if r["_id"]
    ]

@api_router.get("/clients/{client_name}/consultations", response_model=List[ConsultationResponse])
async def get_client_consultations(client_name: str):
    docs = await db.consultations.find({"client_name": client_name}).sort("created_at", -1).to_list(200)
    return [_doc(d) for d in docs]

# ─── Gamma Presentation ───────────────────────────────────────────────────────
GAMMA_API_BASE = "https://public-api.gamma.app/v1.0"

def _gamma_input(doc: dict) -> str:
    name = doc.get('client_name', 'Client')
    date = doc.get('consultation_date', '')
    ctype = doc.get('consultation_type', '')
    topic = doc.get('topic', '')
    follow_up = doc.get('follow_up_date', '')
    report = doc.get('client_report', '')
    header = f"Consultation Report – {name}\nAstrologer Richa Pathak | {ctype} | {date}"
    if follow_up:
        header += f" | Follow-up: {follow_up}"
    if topic:
        header += f"\n\nConsultation Topic: {topic}"
    return f"{header}\n\n{report}"

@api_router.post("/consultations/{cid}/generate-presentation")
async def generate_presentation(cid: str):
    try:
        oid = ObjectId(cid)
    except Exception:
        raise HTTPException(400, "Invalid ID")
    doc = await db.consultations.find_one({'_id': oid})
    if not doc:
        raise HTTPException(404, "Not found")
    if not doc.get('client_report'):
        raise HTTPException(400, "Generate the consultation report first.")

    gamma_key = os.environ.get('GAMMA_API_KEY', '')
    if not gamma_key:
        raise HTTPException(500, "Gamma API key not configured")

    input_text = _gamma_input(doc)
    title = f"{doc.get('client_name', 'Client')} – {doc.get('consultation_type', '')} Report"

    try:
        async with httpx.AsyncClient(timeout=30.0) as http:
            start_resp = await http.post(
                f"{GAMMA_API_BASE}/generations",
                headers={"X-API-KEY": gamma_key, "Content-Type": "application/json"},
                json={
                    "inputText": input_text,
                    "textMode": "preserve",
                    "format": "presentation",
                    "numCards": 10,
                    "exportAs": "pptx",
                    "title": title,
                    "additionalInstructions": (
                        "Create a premium elegant astrology consultation presentation. "
                        "Use rich visuals and a luxurious dark theme with gold accents. "
                        "Each slide should be focused and visually impactful. "
                        "Keep language professional and refined."
                    ),
                }
            )
            if start_resp.status_code == 402:
                raise HTTPException(402, "Insufficient Gamma credits.")
            if start_resp.status_code == 401:
                raise HTTPException(401, "Invalid Gamma API key.")
            if start_resp.status_code not in (200, 201, 202):
                raise HTTPException(500, f"Gamma error: {start_resp.text}")

            generation_id = start_resp.json().get("generationId")
            if not generation_id:
                raise HTTPException(500, "No generationId from Gamma")

        for attempt in range(30):
            await asyncio.sleep(6)
            async with httpx.AsyncClient(timeout=15.0) as http:
                poll = await http.get(
                    f"{GAMMA_API_BASE}/generations/{generation_id}",
                    headers={"X-API-KEY": gamma_key},
                )
                poll_data = poll.json()
                status = poll_data.get("status")
                logger.info(f"Gamma poll {attempt+1}: {status}")
                if status == "completed":
                    gamma_url = poll_data.get("gammaUrl", "")
                    export_url = poll_data.get("exportUrl", "")
                    await db.consultations.update_one(
                        {'_id': oid},
                        {'$set': {'presentation_url': gamma_url, 'presentation_export_url': export_url}}
                    )
                    return {"status": "completed", "gammaUrl": gamma_url, "exportUrl": export_url}
                elif status == "failed":
                    raise HTTPException(500, "Gamma generation failed")

        raise HTTPException(504, "Gamma generation timed out")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Gamma error: {e}")
        raise HTTPException(500, f"Presentation error: {str(e)}")

app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True, allow_origins=["*"],
    allow_methods=["*"], allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown():
    _mongo_client.close()
