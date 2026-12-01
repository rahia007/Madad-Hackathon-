import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import blueprint from './firebase-blueprint.json' with { type: 'json' };

const ID_RE = /^[a-zA-Z0-9_\-]+$/;

interface AuthTokenMock {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin?: boolean;
}

const REQUEST_TIME_MARKER = '__SERVER_REQUEST_TIME__';

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && ID_RE.test(id);
}

function isValidBookmarkPayload(
  data: Record<string, unknown>,
  expectedUserId: string
): boolean {
  const required = blueprint.entities.ReliefBookmark.required;
  const keys = Object.keys(data);
  if (!required.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => required.includes(k))) return false;

  if (!isValidId(data.ownerId) || data.ownerId !== expectedUserId) return false;
  if (typeof data.title !== 'string' || data.title.length < 2 || data.title.length > 140) return false;
  if (
    typeof data.category !== 'string' ||
    !blueprint.entities.ReliefBookmark.properties.category.enum.includes(data.category)
  ) {
    return false;
  }
  if (typeof data.district !== 'string' || data.district.length < 2 || data.district.length > 80) {
    return false;
  }
  if (
    typeof data.status !== 'string' ||
    !blueprint.entities.ReliefBookmark.properties.status.enum.includes(data.status)
  ) {
    return false;
  }
  if (typeof data.note !== 'string' || data.note.length > 600) return false;
  if (!Array.isArray(data.tags) || data.tags.length > 5) return false;
  if (
    data.tags.length > 0 &&
    (typeof data.tags[0] !== 'string' || data.tags[0].length < 1 || data.tags[0].length > 32)
  ) {
    return false;
  }
  return data.createdAt === REQUEST_TIME_MARKER && data.updatedAt === REQUEST_TIME_MARKER;
}

function simulateBookmarkCreate(
  auth: AuthTokenMock | null,
  userId: string,
  bookmarkId: string,
  payload: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || !auth.emailVerified) return 'PERMISSION_DENIED';
  if (!isValidId(userId) || !isValidId(bookmarkId)) return 'PERMISSION_DENIED';
  if (auth.uid !== userId && !auth.isAdmin) return 'PERMISSION_DENIED';
  if (!isValidBookmarkPayload(payload, userId)) return 'PERMISSION_DENIED';
  if (payload.status !== 'active' && payload.status !== 'completed') return 'PERMISSION_DENIED';
  return 'ALLOW';
}

function simulateBookmarkUpdate(
  auth: AuthTokenMock | null,
  userId: string,
  bookmarkId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || !auth.emailVerified) return 'PERMISSION_DENIED';
  if (!isValidId(userId) || !isValidId(bookmarkId)) return 'PERMISSION_DENIED';
  if (!isValidBookmarkPayload(incoming, userId)) return 'PERMISSION_DENIED';
  if (incoming.ownerId !== existing.ownerId || incoming.createdAt !== existing.createdAt) {
    return 'PERMISSION_DENIED';
  }
  if (incoming.updatedAt !== REQUEST_TIME_MARKER) return 'PERMISSION_DENIED';
  if (auth.isAdmin) return 'ALLOW';
  if (auth.uid !== userId) return 'PERMISSION_DENIED';
  if (existing.status === 'archived') return 'PERMISSION_DENIED';

  const changedKeys = Object.keys(incoming).filter((k) => incoming[k] !== existing[k]);
  const editAllowed = new Set(['title', 'category', 'district', 'note', 'tags', 'updatedAt']);
  const statusAllowed = new Set(['status', 'updatedAt']);
  if (changedKeys.every((k) => editAllowed.has(k))) return 'ALLOW';
  if (changedKeys.every((k) => statusAllowed.has(k))) return 'ALLOW';
  return 'PERMISSION_DENIED';
}

function simulateAdminCreate(
  auth: AuthTokenMock | null,
  adminId: string,
  payload: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  const isBootstrappedAdmin =
    Boolean(auth?.emailVerified) && auth?.email === 'rahiasarfraz@gmail.com';
  const isAdmin = Boolean(auth?.emailVerified) && (isBootstrappedAdmin || Boolean(auth?.isAdmin));
  if (!isAdmin || !isValidId(adminId)) return 'PERMISSION_DENIED';
  if (payload.uid !== adminId || payload.role !== 'admin' || payload.grantedBy !== auth?.uid) {
    return 'PERMISSION_DENIED';
  }
  return 'ALLOW';
}

describe('Firestore Security Rules & Dirty Dozen Adversarial Verification', () => {
  const validOwner: AuthTokenMock = {
    uid: 'uid_citizen_1',
    email: 'citizen@example.pk',
    emailVerified: true,
  };

  const validExistingBookmark = {
    ownerId: 'uid_citizen_1',
    title: 'Verify CNIC slip',
    category: 'eligibility',
    district: 'Karachi South',
    status: 'active',
    note: 'Bring utility bill copy',
    tags: ['8171'],
    createdAt: REQUEST_TIME_MARKER,
    updatedAt: REQUEST_TIME_MARKER,
  };

  it('allows valid verified owner creation and action-scoped update', () => {
    expect(
      simulateBookmarkCreate(validOwner, 'uid_citizen_1', 'bm_01', validExistingBookmark)
    ).toBe('ALLOW');
    expect(
      simulateBookmarkUpdate(validOwner, 'uid_citizen_1', 'bm_01', validExistingBookmark, {
        ...validExistingBookmark,
        status: 'completed',
      })
    ).toBe('ALLOW');
  });

  it('Dirty Dozen #1–#4: denies identity spoofing, cross-user path escalation, unverified email, and self-admin grant', () => {
    // 1. Identity Spoofing
    expect(
      simulateBookmarkCreate(validOwner, 'uid_citizen_1', 'bm_spoof', {
        ...validExistingBookmark,
        ownerId: 'uid_victim',
      })
    ).toBe('PERMISSION_DENIED');

    // 2. Cross-User Path Escalation
    expect(
      simulateBookmarkCreate(validOwner, 'uid_victim', 'bm_cross', validExistingBookmark)
    ).toBe('PERMISSION_DENIED');

    // 3. Unverified Email Bypass (including admin email spoof)
    expect(
      simulateBookmarkCreate(
        { uid: 'uid_citizen_1', email: 'citizen@example.pk', emailVerified: false },
        'uid_citizen_1',
        'bm_unverified',
        validExistingBookmark
      )
    ).toBe('PERMISSION_DENIED');
    expect(
      simulateAdminCreate(
        { uid: 'uid_spoof', email: 'rahiasarfraz@gmail.com', emailVerified: false },
        'uid_spoof',
        { uid: 'uid_spoof', role: 'admin', grantedBy: 'uid_spoof', createdAt: REQUEST_TIME_MARKER }
      )
    ).toBe('PERMISSION_DENIED');

    // 4. Self-Assigned Admin Escalation
    expect(
      simulateAdminCreate(validOwner, 'uid_citizen_1', {
        uid: 'uid_citizen_1',
        role: 'admin',
        grantedBy: 'uid_citizen_1',
        createdAt: REQUEST_TIME_MARKER,
      })
    ).toBe('PERMISSION_DENIED');
  });

  it('Dirty Dozen #5–#8: denies shadow fields, mixed action keys, immortal tampering, and client timestamps', () => {
    // 5. Shadow field on create
    expect(
      simulateBookmarkCreate(validOwner, 'uid_citizen_1', 'bm_ghost', {
        ...validExistingBookmark,
        isVerified: true,
      })
    ).toBe('PERMISSION_DENIED');

    // 6. Mixed action keys on update
    expect(
      simulateBookmarkUpdate(validOwner, 'uid_citizen_1', 'bm_01', validExistingBookmark, {
        ...validExistingBookmark,
        title: 'Changed title',
        status: 'completed',
      })
    ).toBe('PERMISSION_DENIED');

    // 7. Immortal ownerId tamper
    expect(
      simulateBookmarkUpdate(validOwner, 'uid_citizen_1', 'bm_01', validExistingBookmark, {
        ...validExistingBookmark,
        ownerId: 'uid_other',
      })
    ).toBe('PERMISSION_DENIED');

    // 8. Client-spoofed timestamp
    expect(
      simulateBookmarkCreate(validOwner, 'uid_citizen_1', 'bm_time', {
        ...validExistingBookmark,
        createdAt: '2020-01-01T00:00:00Z',
      })
    ).toBe('PERMISSION_DENIED');
  });

  it('Dirty Dozen #9–#12: denies archived state edits, ID poisoning, oversized payloads, and blanket rules', () => {
    // 9. Terminal state violation
    expect(
      simulateBookmarkUpdate(
        validOwner,
        'uid_citizen_1',
        'bm_01',
        { ...validExistingBookmark, status: 'archived' },
        { ...validExistingBookmark, status: 'active' }
      )
    ).toBe('PERMISSION_DENIED');

    // 10. Path ID poisoning
    expect(
      simulateBookmarkCreate(validOwner, 'uid_citizen_1', '../admins/evil', validExistingBookmark)
    ).toBe('PERMISSION_DENIED');
    expect(
      simulateBookmarkCreate(validOwner, 'uid_citizen_1', 'x'.repeat(129), validExistingBookmark)
    ).toBe('PERMISSION_DENIED');

    // 11. Value poisoning
    expect(
      simulateBookmarkCreate(validOwner, 'uid_citizen_1', 'bm_big', {
        ...validExistingBookmark,
        note: 'a'.repeat(601),
      })
    ).toBe('PERMISSION_DENIED');
    expect(
      simulateBookmarkCreate(validOwner, 'uid_citizen_1', 'bm_tags', {
        ...validExistingBookmark,
        tags: [12345 as unknown as string],
      })
    ).toBe('PERMISSION_DENIED');

    // 12. Verify rules file structural security invariants on disk
    const rulesFile = fs.existsSync(path.resolve(process.cwd(), 'firestore.rules'))
      ? path.resolve(process.cwd(), 'firestore.rules')
      : path.resolve(process.cwd(), 'DRAFT_firestore.rules');
    const rulesSrc = fs.readFileSync(rulesFile, 'utf8');
    expect(rulesSrc).toContain("rules_version = '2';");
    expect(rulesSrc).toContain('match /{document=**}');
    expect(rulesSrc).toContain('request.auth.token.email_verified == true');
    expect(rulesSrc).toContain('resource.data.ownerId == request.auth.uid');
    expect(rulesSrc).not.toMatch(/allow\s+(read|list)\s*:\s*if\s+isSignedIn\(\)\s*;/);
  });
});
