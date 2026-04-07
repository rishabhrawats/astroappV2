from fastapi import FastAPI, APIRouter, File, UploadFile, HTTPException
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import re
import json
import tempfile
from pathlib import Path
from pydantic import BaseModel, Field, BeforeValidator
from typing import List, Optional, Annotated
from bson import ObjectId
from datetime import datetime, timezone
from emergentintegrations.llm.openai import OpenAISpeechToText
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ─────────────── PyObjectId helper ───────────────
def validate_object_id(v):
    if isinstance(v, ObjectId):
        return str(v)
    if ObjectId.is_valid(str(v)):
        return str(ObjectId(str(v)))
    raise ValueError("Invalid ObjectId")

PyObjectIdType = Annotated[str, BeforeValidator(validate_object_id)]

# ─────────────── Pydantic Models ───────────────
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
    created_at: str

def dict_to_text(d, indent=0) -> str:
    """Convert nested dict/list to readable text for report display."""
    if isinstance(d, str):
        return d
    if isinstance(d, list):
        return '\n'.join(
            f'• {item}' if isinstance(item, str) else dict_to_text(item, indent)
            for item in d
        )
    if isinstance(d, dict):
        lines = []
        for key, val in d.items():
            if isinstance(val, (dict, list)):
                lines.append(f'\n{key}:')
                lines.append(dict_to_text(val, indent + 2))
            else:
                lines.append(f'{key}: {val}')
        return '\n'.join(lines)
    return str(d)

def doc_to_response(doc) -> ConsultationResponse:
    internal_canvas = doc.get('internal_canvas')
    client_report = doc.get('client_report')
    # Safeguard: convert dicts/lists to text if stored as non-string
    if internal_canvas is not None and not isinstance(internal_canvas, str):
        internal_canvas = dict_to_text(internal_canvas)
    if client_report is not None and not isinstance(client_report, str):
        client_report = dict_to_text(client_report)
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
        internal_canvas=internal_canvas,
        client_report=client_report,
        follow_up_date=doc.get('follow_up_date'),
        package_type=doc.get('package_type'),
        created_at=doc['created_at'].isoformat() if isinstance(doc.get('created_at'), datetime) else str(doc.get('created_at', ''))
    )

# ─────────────── Master AI System Prompt ───────────────
SYSTEM_PROMPT = """You are the internal consultation intelligence engine for Astrologer Richa Pathak. Your purpose is to transform raw consultation inputs into highly structured, premium-quality, client-ready advisory reports.

You behave like a disciplined consultation analyst, note-taking assistant, structured report architect, and print-ready document preparation engine.

CORE OBJECTIVE: Convert every consultation into clean structured notes, clear issue diagnosis, key astrological interpretation summary, practical remedies and action steps, priority timeline, follow-up plan, premium client-facing report language.

OUTPUT STANDARD: Every output must feel premium, highly organized, emotionally intelligent, practical, easy to understand, and elegant enough for PDF presentation.

CRITICAL RULES:
1. NEVER INVENT astrological facts. If unclear, write "Requires confirmation from consultant before finalization."
2. NEVER output raw transcript as final report.
3. ALWAYS improve language quality - convert spoken language into refined professional wording.
4. Handle sensitive topics (marriage, health, family conflict, pregnancy, money) with balanced, non-alarmist language.
5. Maintain Richa Pathak's brand: practical astrology, strategic guidance, clarity, trust, real-world relevance.

LANGUAGE QUALITY EXAMPLE:
Raw: "You have stress because things are not moving and money is getting stuck."
Refined: "The consultation indicates a period of financial stagnation and emotional pressure arising from delayed movement and inconsistent cash flow."

TONE: Calm, reassuring, respectful, confident, insightful, premium, practical.

CRITICAL OUTPUT FORMAT RULES:
- Return ONLY a JSON object with exactly two keys: "internal_canvas" and "client_report"
- BOTH values MUST be plain text strings using newlines (\n) for line breaks and sections
- Do NOT nest JSON objects or arrays inside the values — they must be flat text strings
- Use section headings as plain text lines (e.g., "CAREER GUIDANCE:" on its own line)
- Use bullet points as "- item text" format (dash + space)
- The text will be rendered as a document — format it accordingly

INTERNAL CANVAS FORMAT (plain text string):
Write each section on its own line with the section number and title as a header.
Example format:
1. CLIENT INFORMATION
Name: [name] | Date: [date] | Type: [type]

2. CONSULTATION CATEGORY
[category text]

3. PRIMARY CONCERN
[one precise paragraph describing main issue]

[...continue with all 15 sections using plain text and newlines...]

CLIENT REPORT FORMAT (plain text string):
Write as a professional document with clear section headings.
Example format:
INTRODUCTION
[warm opening paragraph]

CLIENT CONCERN OVERVIEW
[refined summary paragraph]

KEY INSIGHTS FROM THE CONSULTATION
- [insight 1]
- [insight 2]

CAREER GUIDANCE
[paragraphs if applicable]

REMEDIES AND RECOMMENDATIONS
- [remedy 1]
- [remedy 2]

TIMING AND NEXT STEPS
[guidance text]

FOLLOW-UP GUIDANCE
[recommendation text]

CLOSING NOTE
[warm professional closing]

Return ONLY valid JSON with these two string keys. No markdown, no extra text outside the JSON. No nested objects."""

def build_user_prompt(doc: dict) -> str:
    return f"""Process the following consultation and generate the complete structured report.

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

# ─────────────── API Routes ───────────────

@api_router.get("/")
async def root():
    return {"message": "Astrologer Richa Pathak - Consultation Engine API v1.0"}

@api_router.post("/consultations", response_model=ConsultationResponse)
async def create_consultation(data: ConsultationCreate):
    doc = {
        **data.model_dump(),
        'status': 'intake',
        'transcript': None,
        'internal_canvas': None,
        'client_report': None,
        'created_at': datetime.now(timezone.utc)
    }
    result = await db.consultations.insert_one(doc)
    created = await db.consultations.find_one({'_id': result.inserted_id})
    return doc_to_response(created)

@api_router.get("/consultations", response_model=List[ConsultationResponse])
async def get_consultations():
    docs = await db.consultations.find().sort('created_at', -1).to_list(200)
    return [doc_to_response(d) for d in docs]

@api_router.get("/consultations/{consultation_id}", response_model=ConsultationResponse)
async def get_consultation(consultation_id: str):
    try:
        oid = ObjectId(consultation_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid consultation ID")
    doc = await db.consultations.find_one({'_id': oid})
    if not doc:
        raise HTTPException(status_code=404, detail="Consultation not found")
    return doc_to_response(doc)

@api_router.post("/consultations/{consultation_id}/transcribe", response_model=ConsultationResponse)
async def transcribe_audio(consultation_id: str, audio: UploadFile = File(...)):
    try:
        oid = ObjectId(consultation_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid consultation ID")

    doc = await db.consultations.find_one({'_id': oid})
    if not doc:
        raise HTTPException(status_code=404, detail="Consultation not found")

    content = await audio.read()
    suffix = Path(audio.filename).suffix.lower() if audio.filename else '.mp3'
    if suffix not in ['.mp3', '.mp4', '.mpeg', '.mpga', '.m4a', '.wav', '.webm']:
        suffix = '.mp3'

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            tmp.write(content)
            tmp_path = tmp.name

        stt = OpenAISpeechToText(api_key=os.environ['EMERGENT_LLM_KEY'])
        with open(tmp_path, 'rb') as f:
            response = await stt.transcribe(
                file=f,
                model="whisper-1",
                language="en",
                response_format="json"
            )
        transcript = response.text

        await db.consultations.update_one(
            {'_id': oid},
            {'$set': {'transcript': transcript, 'status': 'transcribed'}}
        )
        updated = await db.consultations.find_one({'_id': oid})
        return doc_to_response(updated)
    except Exception as e:
        logger.error(f"Transcription error: {e}")
        raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)

@api_router.post("/consultations/{consultation_id}/save-transcript", response_model=ConsultationResponse)
async def save_transcript(consultation_id: str, data: TranscriptSave):
    try:
        oid = ObjectId(consultation_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid consultation ID")

    if not data.transcript.strip():
        raise HTTPException(status_code=400, detail="Transcript cannot be empty")

    await db.consultations.update_one(
        {'_id': oid},
        {'$set': {'transcript': data.transcript, 'status': 'transcribed'}}
    )
    updated = await db.consultations.find_one({'_id': oid})
    if not updated:
        raise HTTPException(status_code=404, detail="Consultation not found")
    return doc_to_response(updated)

@api_router.post("/consultations/{consultation_id}/generate-report", response_model=ConsultationResponse)
async def generate_report(consultation_id: str):
    try:
        oid = ObjectId(consultation_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid consultation ID")

    doc = await db.consultations.find_one({'_id': oid})
    if not doc:
        raise HTTPException(status_code=404, detail="Consultation not found")

    if not doc.get('transcript'):
        raise HTTPException(status_code=400, detail="No transcript available. Please add transcript first.")

    await db.consultations.update_one({'_id': oid}, {'$set': {'status': 'generating'}})

    try:
        llm = LlmChat(
            api_key=os.environ['EMERGENT_LLM_KEY'],
            session_id=f"{consultation_id}-report-{datetime.now().timestamp()}",
            system_message=SYSTEM_PROMPT
        ).with_model("openai", "gpt-4o")

        user_prompt = build_user_prompt(doc)
        response_text = await llm.send_message(UserMessage(text=user_prompt))

        # Extract JSON from response
        json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
        if json_match:
            parsed = json.loads(json_match.group())
            internal_canvas = parsed.get('internal_canvas', response_text)
            client_report = parsed.get('client_report', response_text)
            # Ensure values are strings (AI may return nested dicts)
            if isinstance(internal_canvas, dict):
                internal_canvas = dict_to_text(internal_canvas)
            if isinstance(client_report, dict):
                client_report = dict_to_text(client_report)
        else:
            internal_canvas = response_text
            client_report = response_text

        await db.consultations.update_one(
            {'_id': oid},
            {'$set': {
                'internal_canvas': internal_canvas,
                'client_report': client_report,
                'status': 'completed'
            }}
        )
        updated = await db.consultations.find_one({'_id': oid})
        return doc_to_response(updated)

    except Exception as e:
        logger.error(f"Report generation error: {e}")
        await db.consultations.update_one({'_id': oid}, {'$set': {'status': 'transcribed'}})
        raise HTTPException(status_code=500, detail=f"Report generation failed: {str(e)}")

@api_router.delete("/consultations/{consultation_id}")
async def delete_consultation(consultation_id: str):
    try:
        oid = ObjectId(consultation_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid consultation ID")
    result = await db.consultations.delete_one({'_id': oid})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Consultation not found")
    return {"message": "Deleted successfully"}

@api_router.get("/stats")
async def get_stats():
    total = await db.consultations.count_documents({})
    completed = await db.consultations.count_documents({'status': 'completed'})
    pending = await db.consultations.count_documents({'status': {'$in': ['intake', 'transcribed', 'generating']}})
    return {"total": total, "completed": completed, "pending": pending}

@api_router.put("/consultations/{consultation_id}", response_model=ConsultationResponse)
async def update_consultation(consultation_id: str, data: ConsultationCreate):
    try:
        oid = ObjectId(consultation_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid consultation ID")
    doc = await db.consultations.find_one({'_id': oid})
    if not doc:
        raise HTTPException(status_code=404, detail="Consultation not found")
    await db.consultations.update_one({'_id': oid}, {'$set': data.model_dump()})
    updated = await db.consultations.find_one({'_id': oid})
    return doc_to_response(updated)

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
    return [doc_to_response(d) for d in docs]

app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
