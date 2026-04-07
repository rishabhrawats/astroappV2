# Astrologer Richa Pathak – Consultation Intelligence Engine
## PRD & Architecture Document

**App Name:** Consultation Intelligence Engine  
**Tagline:** AI-powered system that converts astrology consultation calls into structured, premium client reports  
**Owner:** Astrologer Richa Pathak  
**Version:** 1.0.0  
**Last Updated:** 2026-04-07

---

## Problem Statement
Convert every consultation into clean structured notes, clear issue diagnosis, key astrological interpretation summary, practical remedies and action steps, priority timeline, follow-up plan, premium client-facing report language, and downloadable print-ready PDF.

---

## Tech Stack
- **Frontend:** React Native + Expo SDK 54 (expo-router v6)
- **Backend:** FastAPI (Python) + MongoDB
- **AI:** GPT-4o (report generation) + Whisper-1 (audio transcription)
- **PDF:** expo-print + expo-sharing
- **Key:** Emergent Universal LLM Key (OpenAI provider)

---

## Architecture

### Backend (FastAPI – port 8001)
**Endpoints:**
- `GET /api/` – Health check
- `GET /api/stats` – Dashboard stats (total/completed/pending)
- `POST /api/consultations` – Create new consultation
- `GET /api/consultations` – List all consultations (sorted by date)
- `GET /api/consultations/{id}` – Get single consultation
- `POST /api/consultations/{id}/transcribe` – Upload audio → Whisper transcription
- `POST /api/consultations/{id}/save-transcript` – Save pasted transcript
- `POST /api/consultations/{id}/generate-report` – Generate AI report via GPT-4o
- `DELETE /api/consultations/{id}` – Delete consultation

### Frontend Screens
- **Dashboard** (`/dashboard`) – Stats, recent consultations, New Consultation CTA
- **History** (`/history`) – Full list with search
- **Settings** (`/settings`) – Profile, AI model info, brand details
- **New Consultation** (`/new-consultation`) – Client intake form
- **Transcript Input** (`/transcript-input?id=`) – Audio upload or text paste
- **Processing** (`/processing?id=`) – AI generation loading screen with animation
- **Report** (`/report?id=`) – Two-tab: Client Report (ivory/premium) + Internal Canvas (dark)

### Consultation Status Flow
`intake` → `transcribed` → `generating` → `completed`

---

## What's Been Implemented (2026-04-07)

### Core Features
- [x] Full consultation lifecycle management (create, read, delete)
- [x] Client intake form (name, DOB, consultation date, type, topic, priority, mode, package, notes)
- [x] Audio file upload → Whisper-1 transcription (MP3/WAV/M4A/MP4/WEBM, max 25MB)
- [x] Text transcript paste input
- [x] GPT-4o AI report generation with master system prompt
- [x] Internal Consultation Intelligence Canvas (15 structured sections)
- [x] Premium client-facing report (9 structured sections)
- [x] In-app PDF generation via expo-print with maroon headers, gold borders, serif fonts
- [x] PDF sharing via expo-sharing
- [x] Text sharing via native Share API
- [x] Consultation history with search (by name, topic, type)
- [x] Delete consultations
- [x] Dashboard stats (total, completed, pending)
- [x] Premium golden/maroon design (Gold #D4AF37, Maroon #800020)
- [x] Bottom tab navigation (Dashboard, History, Settings)
- [x] Processing screen with spinning animation and cycling status messages

---

## Design
- **Theme:** Dark app shell (Deep Maroon/Black) + Light document mode (Ivory) for client report
- **Colors:** Gold #D4AF37, Maroon #800020, Dark BG #12080A
- **Typography:** Georgia/Serif for headings, system sans for body
- **Icons:** lucide-react-native (thin stroke)

---

## P0 Features (Done)
- [x] Consultation creation and management
- [x] Audio transcription (Whisper)
- [x] Text transcript input
- [x] GPT-4o report generation
- [x] Report viewing (internal + client-facing)
- [x] PDF export
- [x] Consultation history

## P1 Features (Backlog)
- [ ] Edit consultation details post-creation
- [ ] Re-generate report for updated consultations
- [ ] Prior consultation history per client
- [ ] Client search/filter by type, priority, date range
- [ ] WhatsApp direct share integration
- [ ] Email report via SendGrid
- [ ] Consultation notes (post-session update)

## P2 Features (Future)
- [ ] Multi-language report output (Hindi)
- [ ] Recurring client profiles
- [ ] Calendar integration (Google Calendar)
- [ ] Analytics dashboard (consultation trends)
- [ ] Custom prompt templates per consultation type

---

## Environment Variables
**Backend (.env):**
- `MONGO_URL` – MongoDB connection string
- `DB_NAME` – astro_consultation_db
- `EMERGENT_LLM_KEY` – Universal LLM key for GPT-4o + Whisper

**Frontend (.env):**
- `EXPO_PUBLIC_BACKEND_URL` – Backend proxy URL
