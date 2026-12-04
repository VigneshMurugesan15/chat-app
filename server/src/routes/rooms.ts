import { Router, type Response } from 'express';
import { db } from '../config/firebaseAdmin.js';
import { requireAuth } from '../middleware/auth.js';
import type { AuthenticatedRequest, ChatMessage, Room, UserProfile } from '../types/index.js';

const router = Router();

router.use(requireAuth);

// List all DM and group rooms for the current user
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  const currentUid = req.user!.uid;

  const snapshot = await db
    .collection('rooms')
    .where('members', 'array-contains', currentUid)
    .get();

  const rooms: Array<Room & { peer?: UserProfile; unreadCount: number }> = [];
  const peerIds = new Set<string>();

  for (const doc of snapshot.docs) {
    const room = doc.data() as Room;
    rooms.push({ ...room, unreadCount: 0 });
    if (room.type === 'dm') {
      const otherUid = room.members.find((id) => id !== currentUid);
      if (otherUid) peerIds.add(otherUid);
    }
  }

  const peerMap = new Map<string, UserProfile>();
  if (peerIds.size > 0) {
    const peerRefs = Array.from(peerIds).map((uid) => db.collection('users').doc(uid));
    const peerDocs = await db.getAll(...peerRefs);
    for (const doc of peerDocs) {
      if (doc.exists) {
        peerMap.set(doc.id, doc.data() as UserProfile);
      }
    }
  }

  await Promise.all(
    rooms.map(async (room) => {
      if (room.type === 'dm') {
        const otherUid = room.members.find((id) => id !== currentUid);
        if (otherUid && peerMap.has(otherUid)) {
          room.peer = peerMap.get(otherUid);
        }
      }

      const recentSnap = await db
        .collection('rooms')
        .doc(room.id)
        .collection('messages')
        .orderBy('createdAt', 'desc')
        .limit(50)
        .get();

      let unread = 0;
      for (const msgDoc of recentSnap.docs) {
        const msg = msgDoc.data() as ChatMessage;
        if (msg.senderId !== currentUid && !msg.readBy?.includes(currentUid)) {
          unread += 1;
        }
      }
      room.unreadCount = unread;
    })
  );

  rooms.sort((a, b) => b.updatedAt - a.updatedAt);
  res.json({ rooms });
});

// Create or retrieve a 1-on-1 DM room
router.post('/dm', async (req: AuthenticatedRequest, res: Response) => {
  const currentUid = req.user!.uid;
  const targetUid = typeof req.body?.targetUid === 'string' ? req.body.targetUid.trim() : '';

  if (!targetUid || targetUid === currentUid) {
    res.status(400).json({ error: 'A valid targetUid different from your own is required' });
    return;
  }

  const targetDoc = await db.collection('users').doc(targetUid).get();
  if (!targetDoc.exists) {
    res.status(404).json({ error: 'Target user not found' });
    return;
  }

  const sortedMembers = [currentUid, targetUid].sort();
  const roomId = `dm_${sortedMembers[0]}_${sortedMembers[1]}`;
  const roomRef = db.collection('rooms').doc(roomId);
  const existing = await roomRef.get();

  let room: Room;
  if (existing.exists) {
    room = existing.data() as Room;
  } else {
    const now = Date.now();
    room = {
      id: roomId,
      type: 'dm',
      name: '',
      members: sortedMembers,
      createdBy: currentUid,
      createdAt: now,
      updatedAt: now,
      lastMessage: null,
    };
    await roomRef.set(room);
  }

  res.status(existing.exists ? 200 : 201).json({
    room: {
      ...room,
      peer: targetDoc.data() as UserProfile,
    },
  });
});

// Create a group chat room
router.post('/group', async (req: AuthenticatedRequest, res: Response) => {
  const currentUid = req.user!.uid;
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const rawMembers: unknown[] = Array.isArray(req.body?.memberIds) ? req.body.memberIds : [];

  if (!name) {
    res.status(400).json({ error: 'Group name is required' });
    return;
  }

  const memberSet = new Set<string>([currentUid]);
  for (const id of rawMembers) {
    if (typeof id === 'string' && id.trim()) {
      memberSet.add(id.trim());
    }
  }

  if (memberSet.size < 2) {
    res.status(400).json({ error: 'Select at least one other member for a group room' });
    return;
  }

  const now = Date.now();
  const roomRef = db.collection('rooms').doc();
  const room: Room = {
    id: roomRef.id,
    type: 'group',
    name,
    members: Array.from(memberSet),
    createdBy: currentUid,
    createdAt: now,
    updatedAt: now,
    lastMessage: null,
  };

  await roomRef.set(room);
  res.status(201).json({ room });
});

// Fetch message history for a room (cursor-based pagination with ?before=<timestamp>)
router.get('/:roomId/messages', async (req: AuthenticatedRequest, res: Response) => {
  const currentUid = req.user!.uid;
  const roomId = String(req.params.roomId);
  const limitParam = Number(req.query.limit) || 50;
  const limit = Math.min(Math.max(limitParam, 1), 100);
  const before = req.query.before ? Number(req.query.before) : undefined;

  const roomDoc = await db.collection('rooms').doc(roomId).get();
  if (!roomDoc.exists) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }

  const room = roomDoc.data() as Room;
  if (!room.members.includes(currentUid)) {
    res.status(403).json({ error: 'You are not a member of this room' });
    return;
  }

  let query = db
    .collection('rooms')
    .doc(roomId)
    .collection('messages')
    .orderBy('createdAt', 'desc');

  if (before && Number.isFinite(before)) {
    query = query.startAfter(before);
  }

  const messagesSnap = await query.limit(limit).get();

  const messages: ChatMessage[] = messagesSnap.docs
    .map((doc) => doc.data() as ChatMessage)
    .reverse();

  res.json({
    messages,
    hasMore: messagesSnap.docs.length === limit,
  });
});

export default router;
