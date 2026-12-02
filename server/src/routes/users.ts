import { Router, type Response } from 'express';
import { db } from '../config/firebaseAdmin.js';
import { requireAuth } from '../middleware/auth.js';
import type { AuthenticatedRequest, UserProfile } from '../types/index.js';

const router = Router();

router.use(requireAuth);

// Upsert the authenticated user's profile in Firestore
router.post('/sync', async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const requestedName =
    typeof req.body?.displayName === 'string' && req.body.displayName.trim()
      ? req.body.displayName.trim()
      : user.displayName;

  const now = Date.now();
  const userRef = db.collection('users').doc(user.uid);
  const existing = await userRef.get();

  const profile: UserProfile = {
    uid: user.uid,
    email: user.email,
    displayName: requestedName,
    displayNameLower: requestedName.toLowerCase(),
    avatarUrl: user.avatarUrl ?? '',
    online: existing.exists ? Boolean(existing.data()?.online) : true,
    lastSeen: now,
  };

  await userRef.set(profile, { merge: true });
  res.json({ user: profile });
});

// List/search users (excluding the current user)
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  const currentUid = req.user!.uid;
  const queryText = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  const snapshot = await db.collection('users').limit(100).get();
  const users: UserProfile[] = [];

  for (const doc of snapshot.docs) {
    const data = doc.data() as UserProfile;
    if (data.uid === currentUid) continue;
    if (
      queryText &&
      !data.displayNameLower?.includes(queryText) &&
      !data.email?.toLowerCase().includes(queryText)
    ) {
      continue;
    }
    users.push(data);
  }

  users.sort((a, b) => a.displayName.localeCompare(b.displayName));
  res.json({ users: users.slice(0, 30) });
});

export default router;
