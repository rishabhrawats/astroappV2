# Astrologer Richa Pathak – Consultation Intelligence Engine
## PRD & Architecture Document

**App Name:** Consultation Intelligence Engine  
**Tagline:** AI-powered system that converts astrology consultation calls into structured, premium client reports  
**Owner:** Astrologer Richa Pathak  
**Version:** 1.1.0  
**Last Updated:** 2026-04-07

---

## Problem Statement
Convert every consultation into clean structured notes, clear issue diagnosis, key astrological interpretation summary, practical remedies and action steps, priority timeline, follow-up plan, premium client-facing report language, and downloadable print-ready PDF.

---

## Tech Stack
- **Frontend:** React Native + Expo SDK 54 (expo-router v6)
- **Backend:** FastAPI (Python) + MongoDB
- **AI:** GPT-4o (report generation) + Whisper-1 (audio transcription)
- **Recording:** expo-av (Audio.Recording)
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
- `PUT /api/consultations/{id}` – Update consultation details
- `POST /api/consultations/{id}/transcribe` – Upload audio → Whisper transcription
- `POST /api/consultations/{id}/save-transcript` – Save pasted transcript
- `POST /api/consultations/{id}/generate-report` – Generate AI report via GPT-4o
- `DELETE /api/consultations/{id}` – Delete consultation
- `GET /api/clients` – List unique clients with stats (MongoDB aggregation)
- `GET /api/clients/{name}/consultations` – All consultations for a client

### Frontend Screens (v1.1)
- **Dashboard** (`/dashboard`) – Stats, recent consultations, New Consultation CTA
- **Clients** (`/clients`) – NEW: Per-client CRM view with session/report counts
- **History** (`/history`) – Full list with search
- **Settings** (`/settings`) – Profile, AI model info, brand details
- **New Consultation** (`/new-consultation`) – Client intake form
- **Transcript Input** (`/transcript-input?id=`) – 3 tabs: Live Record | Upload Audio | Paste Text
- **Processing** (`/processing?id=`) – AI generation loading screen with animation
- **Report** (`/report?id=`) – Two-tab: Client Report + Internal Canvas; WhatsApp/Email/Share/Edit/PDF actions
- **Client Profile** (`/client-profile?name=`) – NEW: Timeline of all consultations for a client
- **Edit Consultation** (`/edit-consultation?id=`) – NEW: Pre-filled edit form with Save/Regenerate

### Consultation Status Flow
`intake` → `transcribed` → `generating` → `completed`

---

## What's Been Implemented

### v1.0 Core (2026-04-07)
- [x] Full consultation lifecycle management (create, read, delete)
- [x] Client intake form (name, DOB, type, topic, priority, mode, package, notes)
- [x] Audio file upload → Whisper-1 transcription
- [x] Text transcript paste input
- [x] GPT-4o AI report generation with master system prompt
- [x] Internal Consultation Intelligence Canvas (15 structured sections)
- [x] Premium client-facing report (9 structured sections)
- [x] In-app PDF generation + sharing
- [x] Consultation history with search
- [x] Dashboard stats + tab navigation

### v1.1 Features (2026-04-07)
- [x] **Live in-app audio recording** (mic → Record tab → stop → Whisper transcription)
- [x] **Microphone permissions** (iOS NSMicrophoneUsageDescription + Android RECORD_AUDIO)
- [x] **Per-client history** (Clients tab, client profile with timeline view)
- [x] **WhatsApp direct share** (deeplink with formatted report)
- [x] **Email share** (mailto: deeplink with subject + body)
- [x] **Edit consultation** (edit-consultation.tsx with PUT endpoint)
- [x] **Save & Regenerate** (edit + regenerate report in one tap)

---

## Design
- **Theme:** Dark app shell (Deep Maroon/Black) + Light document mode (Ivory) for client report
- **Colors:** Gold #D4AF37, Maroon #800020, Dark BG #12080A
- **Typography:** Georgia/Serif for headings, system sans for body
- **Bottom Tabs (4):** Dashboard | Clients | History | Settings

---

## P0 Features (Done)
- [x] All core + v1.1 features above

## P1 Features (Backlog)
- [ ] Hindi language report option
- [ ] Calendar integration for follow-up reminders
- [ ] Recurring client profiles (merge consultations under one profile)
- [ ] Push notifications for follow-up reminders

## P2 Features (Future)
- [ ] Analytics dashboard (consultation trends, client retention)
- [ ] Custom prompt templates per consultation type
- [ ] Batch PDF export for multiple consultations
