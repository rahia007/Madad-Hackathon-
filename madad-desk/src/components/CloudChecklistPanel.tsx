import React, { useEffect, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { BookmarkPlus, CheckCircle2, Cloud, Lock, Trash2 } from 'lucide-react';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import {
  BookmarkCategory,
  createReliefBookmark,
  deleteReliefBookmark,
  saveUserPreferencesToFirestore,
  updateBookmarkStatus,
} from '../lib/firestoreWorkspace.ts';
import { Lang } from '../lib/i18n.ts';
import { triggerCelebration } from './CelebrationFeedback.tsx';
import { useFirebaseWorkspace } from './FirebaseProvider.tsx';

interface CloudChecklistPanelProps {
  lang: Lang;
  defaultDistrict?: string;
}

const CATEGORY_LABELS: Record<BookmarkCategory, { en: string; ur: string }> = {
  eligibility: { en: 'Eligibility Step', ur: 'اہلیت کا مرحلہ' },
  policy_citation: { en: 'Policy Citation', ur: 'پالیسی حوالہ' },
  scam_alert: { en: 'Scam Alert Note', ur: 'دھوکہ دہی انتباہ' },
  kiosk_visit: { en: 'Kiosk Visit', ur: 'مرکز وزٹ' },
};

export const CloudChecklistPanel: React.FC<CloudChecklistPanelProps> = ({
  lang,
  defaultDistrict = 'Karachi South',
}) => {
  const { firebaseUser, isFirestoreLive, preferences, bookmarks, firestoreError } =
    useFirebaseWorkspace();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BookmarkCategory>('eligibility');
  const [district, setDistrict] = useState(defaultDistrict);
  const [note, setNote] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [highContrast, setHighContrast] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (preferences) {
      setDistrict(preferences.preferredDistrict);
      setVoiceEnabled(preferences.voiceGuidanceEnabled);
      setHighContrast(preferences.highContrastMode);
    }
  }, [preferences]);

  const handleLinkGoogle = async () => {
    setBusy(true);
    setStatusMsg('');
    try {
      await signInWithPopup(auth, googleAuthProvider);
      triggerCelebration({
        title: lang === 'ur' ? 'کلاؤڈ سنک فعال ہو گیا' : 'Google Cloud Sync Connected',
        subtitle:
          lang === 'ur'
            ? 'آپ کی ذاتی فہرست اب محفوظ کلاؤڈ اسٹوریج میں محفوظ رہے گی۔'
            : 'Personal relief checklist and preferences now sync in real time.',
      });
    } catch (err: any) {
      setStatusMsg(err.message || 'Google Sign-In cancelled.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePreferences = async () => {
    if (!firebaseUser) return;
    setBusy(true);
    setStatusMsg('');
    try {
      await saveUserPreferencesToFirestore(firebaseUser.uid, {
        preferredLang: lang,
        preferredDistrict: district,
        voiceGuidanceEnabled: voiceEnabled,
        highContrastMode: highContrast,
      });
      setStatusMsg(lang === 'ur' ? 'ترجیحات محفوظ ہو گئیں۔' : 'Cloud preferences saved.');
    } catch (err: any) {
      setStatusMsg(err.message || 'Could not save preferences.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || title.trim().length < 2) return;
    setBusy(true);
    setStatusMsg('');
    try {
      await createReliefBookmark(firebaseUser.uid, {
        title,
        category,
        district,
        note,
        tags: ['madad-desk', category],
      });
      setTitle('');
      setNote('');
      triggerCelebration({
        title: lang === 'ur' ? 'یادداشت محفوظ ہو گئی' : 'Checklist Item Saved',
        subtitle:
          lang === 'ur'
            ? 'آپ کا ریکارڈ محفوظ طریقے سے کلاؤڈ میں شامل ہو گیا۔'
            : 'Synced securely under your verified profile.',
      });
    } catch (err: any) {
      setStatusMsg(err.message || 'Could not create bookmark.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-[#CED6CC] bg-[#FAF7F0] p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#17372E]">
            <Cloud className="h-5 w-5 text-[#B77B50]" />
            <h3 className="font-editorial text-xl font-semibold">
              {lang === 'ur'
                ? 'ذاتی کلاؤڈ چیک لسٹ اور ترجیحات'
                : 'Personal Cloud Checklist & Preferences'}
            </h3>
          </div>
          <p className="text-xs text-[#5A655D] mt-1">
            {lang === 'ur'
              ? 'صرف تصدیق شدہ گوگل صارفین کے لیے مالک تک محدود کلاؤڈ محفوظ کاری۔'
              : 'Owner-isolated Firestore workspace synced with your verified Google account.'}
          </p>
        </div>

        {!isFirestoreLive && (
          <button
            type="button"
            onClick={handleLinkGoogle}
            disabled={busy}
            className="rounded-lg bg-[#17372E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E473C] disabled:opacity-50"
          >
            {lang === 'ur' ? 'گوگل کلاؤڈ سنک جوڑیں' : 'Connect Google Cloud Sync'}
          </button>
        )}
      </div>

      {(firestoreError || statusMsg) && (
        <div className="rounded-lg border border-[#CED6CC] bg-white px-3.5 py-2.5 text-xs text-[#202923]">
          {firestoreError || statusMsg}
        </div>
      )}

      {!isFirestoreLive ? (
        <div className="rounded-lg border border-dashed border-[#CED6CC] bg-white p-4 text-xs text-[#5A655D] leading-relaxed">
          {lang === 'ur'
            ? 'آپ فی الحال ڈیمو سیشن پر ہیں۔ اپنی ذاتی یادداشتیں اور ضلع کی ترجیحات کلاؤڈ میں محفوظ کرنے کے لیے گوگل اکاؤنٹ جوڑیں۔'
            : 'You are currently in a synthetic PostgreSQL demo session. Connect Google Sign-In above to store real-time owner-isolated preferences and relief checklist bookmarks in Firestore.'}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-[#CED6CC] bg-white p-4 items-end">
            <div>
              <label className="block text-xs font-medium text-[#202923] mb-1">
                {lang === 'ur' ? 'پسندیدہ ضلع' : 'Preferred District'}
              </label>
              <input
                type="text"
                maxLength={80}
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-lg border border-[#CED6CC] bg-[#FAF7F0] px-3 py-2 text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#202923] py-2">
              <input
                type="checkbox"
                checked={voiceEnabled}
                onChange={(e) => setVoiceEnabled(e.target.checked)}
                className="rounded border-[#CED6CC]"
              />
              <span>{lang === 'ur' ? 'آواز رہنمائی فعال' : 'Voice guidance enabled'}</span>
            </label>
            <button
              type="button"
              onClick={handleSavePreferences}
              disabled={busy}
              className="rounded-lg border border-[#17372E] bg-[#FAF7F0] px-3.5 py-2 text-xs font-semibold text-[#17372E] hover:bg-[#DCE6DA]/40 disabled:opacity-50"
            >
              {lang === 'ur' ? 'ترجیحات محفوظ کریں' : 'Save Preferences'}
            </button>
          </div>

          <form onSubmit={handleAddBookmark} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="text"
              required
              minLength={2}
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                lang === 'ur'
                  ? 'مثلاً: یونین کونسل سے آمدن تصدیق کروائیں'
                  : 'e.g. Bring utility bill copy to Tehsil kiosk'
              }
              className="sm:col-span-5 rounded-lg border border-[#CED6CC] bg-white px-3 py-2 text-xs"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as BookmarkCategory)}
              className="sm:col-span-3 rounded-lg border border-[#CED6CC] bg-white px-3 py-2 text-xs"
            >
              {(Object.keys(CATEGORY_LABELS) as BookmarkCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat][lang]}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={600}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={lang === 'ur' ? 'مختصر نوٹ (اختیاری)' : 'Short note (optional)'}
              className="sm:col-span-2 rounded-lg border border-[#CED6CC] bg-white px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={busy || title.trim().length < 2}
              className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#17372E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E473C] disabled:opacity-50"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              <span>{lang === 'ur' ? 'شامل کریں' : 'Save Note'}</span>
            </button>
          </form>

          <div className="space-y-2">
            {bookmarks.length === 0 ? (
              <p className="text-xs text-[#5A655D]">
                {lang === 'ur'
                  ? 'ابھی کوئی محفوظ شدہ یادداشت نہیں ہے۔'
                  : 'No cloud checklist items yet. Add a step or reminder above.'}
              </p>
            ) : (
              bookmarks.map((bm) => {
                const isArchived = bm.status === 'archived';
                return (
                  <div
                    key={bm.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#CED6CC] bg-white px-4 py-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-sm font-semibold ${
                            bm.status === 'completed'
                              ? 'line-through text-[#5A655D]'
                              : 'text-[#17372E]'
                          }`}
                        >
                          {bm.title}
                        </span>
                        <span className="rounded bg-[#DCE6DA] px-2 py-0.5 text-[10px] font-medium text-[#17372E]">
                          {CATEGORY_LABELS[bm.category]?.[lang] || bm.category}
                        </span>
                        {isArchived && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#B77B50]/15 px-2 py-0.5 text-[10px] font-medium text-[#B77B50]">
                            <Lock className="h-2.5 w-2.5" />
                            Archived
                          </span>
                        )}
                      </div>
                      {bm.note && <p className="text-xs text-[#5A655D]">{bm.note}</p>}
                    </div>

                    <div className="flex items-center gap-2">
                      {!isArchived && firebaseUser && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              const next = bm.status === 'completed' ? 'active' : 'completed';
                              await updateBookmarkStatus(firebaseUser.uid, bm.id, next);
                              if (next === 'completed') {
                                triggerCelebration({
                                  title:
                                    lang === 'ur' ? 'مرحلہ مکمل ہو گیا!' : 'Step Completed',
                                });
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[#CED6CC] px-2.5 py-1 text-[11px] font-medium text-[#17372E] hover:bg-[#DCE6DA]/50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>
                              {bm.status === 'completed'
                                ? lang === 'ur'
                                  ? 'دوبارہ کھولیں'
                                  : 'Reopen'
                                : lang === 'ur'
                                  ? 'مکمل'
                                  : 'Complete'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => updateBookmarkStatus(firebaseUser.uid, bm.id, 'archived')}
                            className="rounded border border-[#CED6CC] px-2 py-1 text-[11px] text-[#5A655D] hover:bg-[#F4EFE5]"
                          >
                            {lang === 'ur' ? 'محفوظ' : 'Archive'}
                          </button>
                        </>
                      )}
                      {firebaseUser && (
                        <button
                          type="button"
                          onClick={() => deleteReliefBookmark(firebaseUser.uid, bm.id)}
                          aria-label="Delete item"
                          className="rounded p-1.5 text-[#A94F40] hover:bg-[#A94F40]/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
};
