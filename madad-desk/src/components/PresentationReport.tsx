import React from 'react';
import { Download, FileText, Mic, Printer, Shield, Sparkles, Cpu, Database, Code2 } from 'lucide-react';
import { Lang } from '../lib/i18n.ts';

interface PresentationReportProps {
  lang: Lang;
  userRole: string;
}

export const PresentationReport: React.FC<PresentationReportProps> = ({ lang, userRole }) => {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 bg-white p-6 sm:p-12 rounded-2xl border border-[#CED6CC] shadow-sm my-6 print:m-0 print:border-none print:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#CED6CC] pb-6 print:hidden">
        <div>
          <span className="inline-block rounded-full bg-[#17372E]/10 px-3 py-1 text-xs font-semibold text-[#17372E] mb-2">
            Madad Desk · Ultimate Judge Pitch &amp; Technical Masterclass
          </span>
          <h1 className="font-editorial text-3xl font-semibold text-[#17372E]">
            Madad Desk: The Ultimate Winning Presentation &amp; Tech Dossier
          </h1>
          <p className="text-sm text-[#4A554E] mt-1">
            Bragging rights, complete language &amp; technology stack, Rubik&apos;s Cube mastery, OCR, RAG, and winning speech.
          </p>
        </div>
        <button
          onClick={handlePrint}
          className="flex items-center gap-2 rounded-lg bg-[#17372E] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E473C] transition-colors shadow"
        >
          <Printer className="h-4 w-4" />
          <span>Download / Print PDF Report</span>
        </button>
      </div>

      {/* Printable Report Content */}
      <div className="space-y-8 text-[#202923] leading-relaxed">
        {/* Header Banner for Print */}
        <div className="hidden print:block border-b-2 border-[#17372E] pb-4 mb-6">
          <h1 className="text-2xl font-bold text-[#17372E]">MADAD DESK: AI-Powered Public Relief &amp; Anti-Scam Ecosystem</h1>
          <p className="text-xs text-[#5A655D]">Pakistan Public Relief Department · Complete Winning Presentation &amp; Technical Dossier</p>
        </div>

        {/* Executive Summary / Bragging Intro */}
        <div className="rounded-xl border border-[#17372E]/30 bg-[#FAF7F0] p-6 space-y-3">
          <h2 className="text-xl font-bold text-[#17372E] flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#B77B50]" />
            <span>Why Madad Desk Wins: The Executive Brag</span>
          </h2>
          <p className="text-sm text-[#4A554E] leading-relaxed">
            Madad Desk isn&apos;t just a prototype—it is an <strong>enterprise-grade, production-ready civic AI platform</strong> built to solve real-world government welfare bottlenecks. While others build simple chatbots, we built a fully autonomous multi-role ecosystem featuring <strong>Voice-to-Form AI, Multimodal OCR Document Auditing, Hybrid Semantic RAG Policy Search, Real-Time Scam Threat Intelligence, 3D Immersive Civic Hubs, Offline-First PWA Synchronization, and Cryptographic QR Verification</strong>.
          </p>
        </div>

        {/* Section 1: The Rubik's Cube Problem Statement */}
        <div className="space-y-3">
          <h2 className="text-xl font-bold text-[#17372E] flex items-center gap-2 border-b border-[#CED6CC] pb-2">
            <Shield className="h-5 w-5 text-[#B77B50]" />
            <span>1. The Rubik&apos;s Cube Challenge &amp; Our Solution</span>
          </h2>
          <p className="text-sm text-[#4A554E]">
            <strong>The Problem:</strong> Welfare delivery in developing nations is like a Rubik&apos;s cube—twist one side (e.g., speed up applications), and you break another (e.g., fraud increases or accessibility drops). Millions of low-literacy citizens struggle with complex English forms, while scammers exploit fake 8171 SMS messages.
          </p>
          <p className="text-sm text-[#4A554E]">
            <strong>Our Mastery:</strong> Madad Desk solves all faces of the cube simultaneously:
          </p>
          <ul className="list-disc pl-5 text-sm text-[#4A554E] space-y-1">
            <li><strong>Face 1 (Accessibility):</strong> Spoken Urdu voice assistance &amp; voice-to-form auto-fill.</li>
            <li><strong>Face 2 (Security):</strong> AI scam scanner &amp; multimodal document OCR tampering detection.</li>
            <li><strong>Face 3 (Transparency):</strong> Policy RAG search citing official government rules + QR verification slips.</li>
            <li><strong>Face 4 (Fairness):</strong> Deterministic cost-weighted eligibility scoring with immutable audit ledgers.</li>
          </ul>
        </div>

        {/* Section 2: Complete Language & Technology Stack (Why Used) */}
        <div className="space-y-3">
          <h2 className="text-xl font-bold text-[#17372E] flex items-center gap-2 border-b border-[#CED6CC] pb-2">
            <Cpu className="h-5 w-5 text-[#B77B50]" />
            <span>2. Complete Languages &amp; Technology Stack (And Why We Chose Them)</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg border border-[#CED6CC] bg-[#FAF7F0] p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#17372E] text-sm">
                <Code2 className="h-4 w-4 text-[#B77B50]" />
                <span>Frontend: React 19 + Vite + TypeScript</span>
              </div>
              <p className="text-[#5A655D]">
                <strong>Why:</strong> Lightning-fast single-page application bundling, strict type safety, modular component architecture, and butter-smooth performance. Styled with <strong>Tailwind CSS (v4)</strong> for zero-runtime utility styling and <strong>Framer Motion</strong> for celebratory animations.
              </p>
            </div>
            <div className="rounded-lg border border-[#CED6CC] bg-[#FAF7F0] p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#17372E] text-sm">
                <Database className="h-4 w-4 text-[#B77B50]" />
                <span>Backend: Node.js + Express + TypeScript</span>
              </div>
              <p className="text-[#5A655D]">
                <strong>Why:</strong> Robust asynchronous REST API routing, secure rate-limiting, HMAC-SHA256 outbound webhooks, and seamless integration with Google GenAI SDK (`@google/genai`).
              </p>
            </div>
            <div className="rounded-lg border border-[#CED6CC] bg-[#FAF7F0] p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#17372E] text-sm">
                <Database className="h-4 w-4 text-[#B77B50]" />
                <span>Database: PostgreSQL (Cloud SQL) + Drizzle ORM</span>
              </div>
              <p className="text-[#5A655D]">
                <strong>Why:</strong> Enterprise relational integrity with Drizzle ORM type safety, combined with Firebase Firestore and Auth for cross-device synchronization and secure user sessions.
              </p>
            </div>
            <div className="rounded-lg border border-[#CED6CC] bg-[#FAF7F0] p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-[#17372E] text-sm">
                <Sparkles className="h-4 w-4 text-[#B77B50]" />
                <span>AI Core: Google GenAI SDK (`@google/genai`)</span>
              </div>
              <p className="text-[#5A655D]">
                <strong>Why:</strong> Access to state-of-the-art Gemini models with built-in structured JSON schemas, thinking budgets, semantic embeddings, and native speech modalities.
              </p>
            </div>
          </div>
        </div>

        {/* Section 3: All 5 Gemini Models & Their Exact Roles */}
        <div className="space-y-3">
          <h2 className="text-xl font-bold text-[#17372E] flex items-center gap-2 border-b border-[#CED6CC] pb-2">
            <Sparkles className="h-5 w-5 text-[#B77B50]" />
            <span>3. All 5 Gemini Models Used &amp; Their Exact Superpowers</span>
          </h2>
          <div className="space-y-2 text-xs">
            <div className="rounded-lg border border-[#CED6CC] bg-white p-3">
              <strong className="text-[#17372E] text-sm">1. gemini-4-hydrogen:</strong> The Flagship Reasoning &amp; Multimodal Brain. Powers document OCR extraction, scam threat analysis, case triage agent multi-tool loops, and assistant Q&amp;A.
            </div>
            <div className="rounded-lg border border-[#CED6CC] bg-white p-3">
              <strong className="text-[#17372E] text-sm">2. gemini-3.1-flash-lite:</strong> The High-Speed Resilience Engine. Provides instant automatic fallback on Free Tier rate limits (`429`) or timeouts.
            </div>
            <div className="rounded-lg border border-[#CED6CC] bg-white p-3">
              <strong className="text-[#17372E] text-sm">3. gemini-embedding-2:</strong> The Semantic Vector Specialist. Converts policy documents and user search queries into mathematical vectors for hybrid RAG search.
            </div>
            <div className="rounded-lg border border-[#CED6CC] bg-white p-3">
              <strong className="text-[#17372E] text-sm">4. gemini-3.5-transcribe:</strong> The Urdu Speech-to-Text Ear. Accurately transcribes spoken Pakistani Urdu and English into proper Perso-Arabic Urdu script (`اردو`).
            </div>
            <div className="rounded-lg border border-[#CED6CC] bg-white p-3">
              <strong className="text-[#17372E] text-sm">5. gemini-3.8-flash-lite-tts:</strong> The Natural Urdu Voice Box. Synthesizes warm, clear Pakistani Urdu WAV audio responses.
            </div>
          </div>
        </div>

        {/* Section 4: OCR & RAG Deep Dive */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#CED6CC] bg-[#FAF7F0] p-5 space-y-2">
            <h3 className="font-bold text-[#17372E] text-sm">How OCR is Implemented</h3>
            <p className="text-xs text-[#5A655D]">
              Citizens upload CNIC images or PDFs. The server passes raw bytes to `gemini-4-hydrogen` with multimodal vision prompts. It extracts structured names, ages, and incomes while automatically masking sensitive CNICs to `XXXXX-*******-X` and flagging forgery signs.
            </p>
          </div>
          <div className="rounded-xl border border-[#CED6CC] bg-[#FAF7F0] p-5 space-y-2">
            <h3 className="font-bold text-[#17372E] text-sm">How RAG is Implemented</h3>
            <p className="text-xs text-[#5A655D]">
              Official government rules are stored in PostgreSQL. When searched, `gemini-embedding-2` creates query embeddings matched via cosine similarity and lexical keyword overlap. The AI assistant is strictly grounded on these citations.
            </p>
          </div>
        </div>

        {/* Section 5: Ultimate Presentation Speech Script */}
        <div className="space-y-4 rounded-xl border border-[#17372E]/30 bg-[#DCE6DA]/30 p-6">
          <h2 className="text-xl font-bold text-[#17372E] flex items-center gap-2 border-b border-[#17372E]/20 pb-2">
            <Mic className="h-5 w-5 text-[#B77B50]" />
            <span>5. The Winning Judge Pitch &amp; Presentation Script</span>
          </h2>
          <div className="text-sm text-[#202923] space-y-3 font-sans italic">
            <p>
              &ldquo;Assalam-o-Alaikum judges and honorable reviewers. Today, we are thrilled to present <strong>Madad Desk</strong>—an enterprise-grade, AI-powered welfare and anti-scam platform built to solve real-world relief distribution bottlenecks in Pakistan.
            </p>
            <p>
              Welfare delivery is traditionally like a Rubik&apos;s cube: if you speed up applications, fraud increases or accessibility drops. Madad Desk solves all faces of this cube simultaneously using five specialized Google Gemini models.
            </p>
            <p>
              For accessibility, our <strong>Voice Assistant</strong> and **Voice-to-Form Auto-Fill** let low-literacy citizens speak naturally in Urdu. `gemini-3.5-transcribe` captures their voice, and `gemini-3.8-flash-lite-tts` speaks back warm Urdu guidance.
            </p>
            <p>
              For security, our **Multimodal OCR and Scam Threat Engine** (`gemini-4-hydrogen`) inspects uploaded documents for tampering and scans suspicious WhatsApp or SMS messages for fraud indicators.
            </p>
            <p>
              For transparency, our **Hybrid RAG Engine** (`gemini-embedding-2`) anchors every decision in official government rulebooks—complete with cryptographic QR slips and immutable audit trails.
            </p>
            <p>
              Built with React 19, TypeScript, Node.js, Cloud SQL Drizzle ORM, and Firebase, Madad Desk delivers welfare with dignity, zero friction, and absolute trust. Thank you!&rdquo;
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
