# Madad Desk (مدد ڈیسک)

> **Technology that understands people — ٹیکنالوجی جو انسانوں کو سمجھے**

**Madad Desk** is a full-stack, bilingual (**Urdu / English**), offline-first public service and relief platform engineered for low-literacy accessibility, asymmetric cost-sensitive eligibility routing, anti-scam protection, cryptographic case verification, and transparent human-in-the-loop governance.

Designed as an **Installable Progressive Web App (PWA)** backed by **Express**, **PostgreSQL (Drizzle ORM)**, and server-side **Google Gemini AI**, Madad Desk bridges the gap between vulnerable households, community facilitators, department case officers, administrators, and independent auditors.

> **Prototype & Ethics Disclosure**: This repository uses **synthetic Pakistani citizen records** and **explicitly labeled mock adapters** for identity lookup (NADRA-style registry), payment disbursement (Raast-style), and sandbox webhook receivers. It is a demonstration platform and is **not** an official government portal.

---
**DEMO**
https://madad-desk.ai.studioMadad Desk (مدد ڈیسک) 🏆 5th Position in 1st Hackathon!
"Technology that understands people — ٹیکنالوجی جو انسانوں کو سمجھے"
Madad Desk is an enterprise-grade, full-stack, bilingual (Urdu / English), offline-first public service and relief platform engineered for low-literacy accessibility, asymmetric cost-sensitive eligibility routing, anti-scam protection, cryptographic case verification, and transparent human-in-the-loop governance.
Built with React 19, TypeScript, Node.js, Express, PostgreSQL (Drizzle ORM), Firebase, and server-side Google Gemini AI, Madad Desk bridges the gap between vulnerable households, community facilitators, department case officers, administrators, and independent auditors.
🏆 Hackathon Achievement
Proudly built for our very first hackathon, Madad Desk secured 5th Position among top innovations! We set out not just to build a prototype, but to solve a genuine, painful societal problem with production-grade engineering and real AI integration.
Core Design Principles
No Automatic Rejections: Because wrongly approving an ineligible claim costs 10x more than delaying a valid claim (costWrong / (costWrong + costSlow) ≈ 90.9%), uncertain cases never auto-reject—they transparently route to Proof Upload or Officer Human Review.
Voice-First Bilingual Accessibility (Urdu + English): Built-in Urdu/English Speech-to-Text, Gemini Neural TTS audio playback, and Voice-to-Form Auto-Fill enable citizens with low literacy to complete relief applications naturally by speaking.
Consent Before Everything: Four granular consent scopes (helper_access, department_review, document_access, payment_disbursement) are enforced server-side on every read, submission, upload, and payout—withdrawal triggers immediate HTTP 403 enforcement and an immutable audit entry.
Offline-First Resilience: Weak-connectivity submissions queue safely in IndexedDB with client-generated idempotency keys and automatically replay when connectivity returns.
Key Features & Google Gemini AI Highlights
Capability	How It Works
Voice-to-Form Auto-Fill	Citizens speak in Urdu or English; Gemini transcribes (gemini-3.5-transcribe / gemini-3.1-flash-lite) and extracts structured applicant fields (name, CNIC, age, income, district, household details) directly into the relief form with confidence flags (POST /api/ai/voice/fill-form).
Autonomous Multi-Tool Triage Agent	An agentic Gemini tool-calling loop (POST /api/ai/agent/triage/:id) invokes 4 live backend tools: lookup_mock_identity, check_household_duplicates, query_policy_manual, and evaluate_eligibility_rule, recording full step-by-step tool traces in agent_runs.
Policy Handbook RAG with Citations	Bilingual Urdu/English policy manuals stored in policy_documents with gemini-embedding-2 vector embeddings + lexical fallback so citizens and officers can ask policy questions and receive cited clause references (POL-8171-*).
Multimodal Document OCR Auditing	Inspects uploaded CNIC cards or salary slips using gemini-4-hydrogen vision, extracting structured details while securely masking sensitive CNIC numbers to XXXXX-*******-X and flagging tamper signals.
Anti-Scam Classifier & Regional Map	Hybrid deterministic signal scanner + Gemini multimodal inspection analyzes suspicious SMS messages and payment screenshots (High / Medium / Low / Uncertain) and plots district-level scam hotspots.
Cryptographic QR Case Slips & Scanner	Issued case slips embed an HMAC-SHA256 signed MADAD-QR:v1:... token verifiable via camera/image upload (jsqr) or pasted payload (POST /api/applications/verify-qr) to prevent counterfeit relief slips.
System Architecture
Text
+-----------------------------------------------------------------------+
|                React 19 + Tailwind CSS v4 + Vite PWA                  |
|  - Bilingual RTL/LTR UI (Urdu / English) & Voice Assistant            |
|  - 5 Role Portals: Citizen | Helper | Officer | Admin | Auditor       |
|  - IndexedDB Offline Outbox + Idempotency Keys + QR Camera/File Scan  |
+-----------------------------------+-----------------------------------+
                                    | HTTPS / Bearer Token / API Key
                                    v
+-----------------------------------------------------------------------+
|                     Express REST API (server.ts)                      |
|  - RBAC Middleware + Immediate Consent Gate (403 on withdrawal)       |
|  - Zod Validation + Rate Limiting + Signed Document Tokens            |
|  - SSRF-Safe Outbound HMAC Webhooks & Real/Mock Gateway Adapters      |
+-----------------+---------------------------------+-------------------+
                  |                                 |
                  v                                 v
+-----------------------------------+   +-------------------------------+
|  PostgreSQL + Drizzle ORM (24     |   |   Server-Side @google/genai   |
|  normalized tables)               |   |   - gemini-4-hydrogen (+      |
|  - Citizens, Applications, Rules  |   |     gemini-3.1-flash-lite)    |
|  - Agent Runs, Policy RAG Vectors |   |   - gemini-3.5-transcribe     |
|  - Consents, Audit Logs, Webhooks |   |   - gemini-3.8-flash-lite-tts |
+-----------------------------------+   |   - gemini-embedding-2        |
                                        +-------------------------------+
Tech Stack
Frontend: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts, Motion, qrcode, jsqr, vite-plugin-pwa
Backend: Node.js, Express 4, Zod, Multer, tsx
Database: PostgreSQL (pg) + Drizzle ORM (drizzle-orm, drizzle-kit)
AI & Voice: @google/genai (5 Gemini models) + Web Speech API fallback + Gemini Neural TTS / STT
Testing & Quality: Vitest (tests/core.test.ts), TypeScript (tsc --noEmit)
Quick Start
1. Prerequisites
Node.js 20+ (tested on Node 22)
PostgreSQL 14+ (or Google Cloud SQL PostgreSQL)
Gemini API Key from Google AI Studio (GEMINI_API_KEY)
2. Configure Environment Variables
Copy .env.example to .env and configure your credentials:
Bash
cp .env.example .env
3. Install, Test & Run
Bash
# Install dependencies
npm install

# Run unit & cryptographic verification tests
npm test

# Run TypeScript type checks
npm run lint

# Start development server (Express API + Vite SPA on http://localhost:3000)
npm run dev
4. Production Build & Mobile PWA
Bash
# Build frontend + Service Worker bundle into dist/
npm run build


## Project Structure
- **Backend**: Node.js, Express 4, Zod, Multer, `tsx`
- **Database**: PostgreSQL (`pg`) + Drizzle ORM (`drizzle-orm`, `drizzle-kit`)
- **AI & Voice**: `@google/genai` + Web Speech API fallback + Gemini Neural TTS / STT
- **Testing & Quality**: Vitest (`tests/core.test.ts`), TypeScript (`tsc --noEmit`)
- 
| **Citizen** | `citizen.demo@madaddesk.pk` | Relief intake, Voice Auto-Fill, Scam Check, QR Slip, Consent Center |
| **Community Helper** | `helper.demo@madaddesk.pk` | Multi-family intake gated by live `helper_access` consent |
| **Department Officer** | `officer.demo@madaddesk.pk` | Review queue, Triage Agent, QR Verifier, Decision Console |
| **Administrator** | `admin.demo@madaddesk.pk` | Rule Editor, Digital Twin, AI Evaluation, Webhooks, API Keys |
| **Independent Auditor** | `auditor.demo@madaddesk.pk` | Read-only audit ledger, consent logs, and CSV export |

# Start production Express server
npm start
License
Apache-2.0 — Built for civic accessibility, transparency, and human-centered relief delivery.




