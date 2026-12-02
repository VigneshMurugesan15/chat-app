import type { Server, Socket } from 'socket.io';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../config/firebaseAdmin.js';
import type { AuthUser, ChatMessage, LastMessageSummary, Room } from '../types/index.js';

const onlineSockets = new Map<string, Set<string>>();

async function setPresence(uid: string, online: boolean): Promise<void> {
  await db
    .collection('users')
    .doc(uid)
    .set({ online, lastSeen: Date.now() }, { merge: true });
}

export function registerSocketHandlers(io: Server): void {
  io.on('connection', async (socket: Socket) => {
    const user = socket.data.user as AuthUser;
    const uid = user.uid;

    // Track active sockets per user for accurate online/offline presence
    let userSocketSet = onlineSockets.get(uid);
    const wasOffline = !userSocketSet || userSocketSet.size === 0;
    if (!userSocketSet) {
      userSocketSet = new Set<string>();
      onlineSockets.set(uid, userSocketSet);
    }
    userSocketSet.add(socket.id);

    // Join personal channel for sidebar/room updates
    await socket.join(`user:${uid}`);

    if (wasOffline) {
      await setPresence(uid, true).catch(() => undefined);
      io.emit('user_presence', { uid, online: true });
    }

    socket.on('join_room', async (roomId: string, ack?: (res: { ok: boolean; error?: string }) => void) => {
      if (typeof roomId !== 'string' || !roomId.trim()) {
        ack?.({ ok: false, error: 'Invalid roomId' });
        return;
      }

      const roomDoc = await db.collection('rooms').doc(roomId).get();
      if (!roomDoc.exists) {
        ack?.({ ok: false, error: 'Room not found' });
        return;
      }

      const room = roomDoc.data() as Room;
      if (!room.members.includes(uid)) {
        ack?.({ ok: false, error: 'Not a member of this room' });
        return;
      }

      await socket.join(roomId);
      ack?.({ ok: true });
    });

    socket.on('leave_room', async (roomId: string) => {
      if (typeof roomId === 'string' && roomId.trim()) {
        await socket.leave(roomId);
      }
    });

    socket.on(
      'send_message',
      async (
        payload: { roomId?: string; text?: string },
        ack?: (res: { ok: boolean; message?: ChatMessage; error?: string }) => void
      ) => {
        const roomId = typeof payload?.roomId === 'string' ? payload.roomId.trim() : '';
        const text = typeof payload?.text === 'string' ? payload.text.trim() : '';

        if (!roomId || !text) {
          ack?.({ ok: false, error: 'roomId and non-empty text are required' });
          return;
        }

        const roomRef = db.collection('rooms').doc(roomId);
        const roomDoc = await roomRef.get();
        if (!roomDoc.exists) {
          ack?.({ ok: false, error: 'Room not found' });
          return;
        }

        const room = roomDoc.data() as Room;
        if (!room.members.includes(uid)) {
          ack?.({ ok: false, error: 'Forbidden' });
          return;
        }

        // Look up latest displayName from Firestore profile
        const userDoc = await db.collection('users').doc(uid).get();
        const senderName =
          (userDoc.exists && (userDoc.data()?.displayName as string)) || user.displayName;

        const now = Date.now();
        const msgRef = roomRef.collection('messages').doc();
        const message: ChatMessage = {
          id: msgRef.id,
          roomId,
          senderId: uid,
          senderName,
          text,
          createdAt: now,
          readBy: [uid],
        };

        const lastMessage: LastMessageSummary = {
          text,
          senderId: uid,
          senderName,
          createdAt: now,
        };

        await Promise.all([
          msgRef.set(message),
          roomRef.update({ lastMessage, updatedAt: now }),
        ]);

        io.to(roomId).emit('new_message', message);

        // Notify all room members' personal channels so their room lists reorder & update
        for (const memberId of room.members) {
          io.to(`user:${memberId}`).emit('room_updated', {
            roomId,
            lastMessage,
            updatedAt: now,
          });
        }

        ack?.({ ok: true, message });
      }
    );

    socket.on('typing_start', (roomId: string) => {
      if (typeof roomId === 'string' && roomId.trim()) {
        socket.to(roomId).emit('user_typing', {
          roomId,
          uid,
          displayName: user.displayName,
          isTyping: true,
        });
      }
    });

    socket.on('typing_stop', (roomId: string) => {
      if (typeof roomId === 'string' && roomId.trim()) {
        socket.to(roomId).emit('user_typing', {
          roomId,
          uid,
          displayName: user.displayName,
          isTyping: false,
        });
      }
    });

    socket.on('mark_read', async (payload: { roomId?: string }) => {
      const roomId = typeof payload?.roomId === 'string' ? payload.roomId.trim() : '';
      if (!roomId) return;

      const roomRef = db.collection('rooms').doc(roomId);
      const roomDoc = await roomRef.get();
      if (!roomDoc.exists) return;

      const room = roomDoc.data() as Room;
      if (!room.members.includes(uid)) return;

      const recentSnap = await roomRef
        .collection('messages')
        .orderBy('createdAt', 'desc')
        .limit(50)
        .get();

      const batch = db.batch();
      const readMessageIds: string[] = [];

      for (const msgDoc of recentSnap.docs) {
        const msg = msgDoc.data() as ChatMessage;
        if (!msg.readBy?.includes(uid)) {
          batch.update(msgDoc.ref, { readBy: FieldValue.arrayUnion(uid) });
          readMessageIds.push(msgDoc.id);
        }
      }

      if (readMessageIds.length > 0) {
        await batch.commit();
        io.to(roomId).emit('messages_read', {
          roomId,
          uid,
          messageIds: readMessageIds,
        });
      }
    });

    socket.on('disconnect', async () => {
      const set = onlineSockets.get(uid);
      if (!set) return;
      set.delete(socket.id);
      if (set.size === 0) {
        onlineSockets.delete(uid);
        await setPresence(uid, false).catch(() => undefined);
        io.emit('user_presence', { uid, online: false });
      }
    });
  });
}
