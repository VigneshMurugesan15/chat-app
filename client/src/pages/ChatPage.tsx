import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';
import { Sidebar } from '../components/Sidebar';
import { ChatWindow } from '../components/ChatWindow';
import { NewChatModal } from '../components/NewChatModal';
import type { ChatMessage, LastMessageSummary, Room, TypingEvent } from '../types/chat';

export function ChatPage() {
  const { user, logout } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [typingByRoom, setTypingByRoom] = useState<Record<string, Record<string, string>>>({});
  const [newChatOpen, setNewChatOpen] = useState(false);

  const loadRooms = useCallback(async () => {
    try {
      const res = await api.listRooms();
      setRooms(res.rooms);
    } catch (err) {
      console.error('Failed to load rooms:', err);
    }
  }, []);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  // Join active room & load history
  useEffect(() => {
    if (!activeRoomId) {
      setMessages([]);
      setHasMoreMessages(false);
      return;
    }

    let cancelled = false;
    const socket = getSocket();

    socket?.emit('join_room', activeRoomId);
    socket?.emit('mark_read', { roomId: activeRoomId });
    setRooms((prev) =>
      prev.map((r) => (r.id === activeRoomId ? { ...r, unreadCount: 0 } : r))
    );
    setLoadingMessages(true);
    setHasMoreMessages(false);

    api
      .getMessages(activeRoomId)
      .then((res) => {
        if (!cancelled) {
          setMessages(res.messages);
          setHasMoreMessages(res.hasMore);
        }
      })
      .catch((err) => {
        console.error('Failed to load messages:', err);
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });

    return () => {
      cancelled = true;
      socket?.emit('leave_room', activeRoomId);
    };
  }, [activeRoomId]);

  // Real-time Socket.io listeners
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    function handleNewMessage(msg: ChatMessage) {
      if (msg.roomId === activeRoomId) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        if (msg.senderId !== user?.uid) {
          socket?.emit('mark_read', { roomId: activeRoomId });
        }
      }
    }

    function handleRoomUpdated(payload: {
      roomId: string;
      lastMessage: LastMessageSummary;
      updatedAt: number;
    }) {
      setRooms((prev) => {
        const exists = prev.some((r) => r.id === payload.roomId);
        if (!exists) {
          void loadRooms();
          return prev;
        }
        const isUnread =
          payload.roomId !== activeRoomId && payload.lastMessage.senderId !== user?.uid;

        return prev
          .map((room) =>
            room.id === payload.roomId
              ? {
                  ...room,
                  lastMessage: payload.lastMessage,
                  updatedAt: payload.updatedAt,
                  unreadCount: isUnread ? (room.unreadCount ?? 0) + 1 : 0,
                }
              : room
          )
          .sort((a, b) => b.updatedAt - a.updatedAt);
      });
    }

    function handleMessagesRead(payload: {
      roomId: string;
      uid: string;
      messageIds: string[];
    }) {
      if (payload.roomId !== activeRoomId) return;
      const readSet = new Set(payload.messageIds);
      setMessages((prev) =>
        prev.map((msg) =>
          readSet.has(msg.id) && !msg.readBy.includes(payload.uid)
            ? { ...msg, readBy: [...msg.readBy, payload.uid] }
            : msg
        )
      );
    }

    function handleUserTyping(evt: TypingEvent) {
      if (evt.uid === user?.uid) return;
      setTypingByRoom((prev) => {
        const roomMap = { ...(prev[evt.roomId] ?? {}) };
        if (evt.isTyping) {
          roomMap[evt.uid] = evt.displayName;
        } else {
          delete roomMap[evt.uid];
        }
        return { ...prev, [evt.roomId]: roomMap };
      });
    }

    function handlePresence(payload: { uid: string; online: boolean }) {
      setRooms((prev) =>
        prev.map((room) =>
          room.type === 'dm' && room.peer?.uid === payload.uid
            ? { ...room, peer: { ...room.peer, online: payload.online } }
            : room
        )
      );
    }

    socket.on('new_message', handleNewMessage);
    socket.on('room_updated', handleRoomUpdated);
    socket.on('messages_read', handleMessagesRead);
    socket.on('user_typing', handleUserTyping);
    socket.on('user_presence', handlePresence);

    return () => {
      socket.off('new_message', handleNewMessage);
      socket.off('room_updated', handleRoomUpdated);
      socket.off('messages_read', handleMessagesRead);
      socket.off('user_typing', handleUserTyping);
      socket.off('user_presence', handlePresence);
    };
  }, [activeRoomId, loadRooms, user?.uid]);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? null,
    [rooms, activeRoomId]
  );

  const typingUsers = useMemo(() => {
    if (!activeRoomId) return [];
    return Object.values(typingByRoom[activeRoomId] ?? {});
  }, [activeRoomId, typingByRoom]);

  async function handleLoadOlder() {
    if (!activeRoomId || loadingOlder || messages.length === 0) return;

    const oldestTimestamp = messages[0].createdAt;
    setLoadingOlder(true);
    try {
      const res = await api.getMessages(activeRoomId, 50, oldestTimestamp);
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const olderUnique = res.messages.filter((m) => !existingIds.has(m.id));
        return [...olderUnique, ...prev];
      });
      setHasMoreMessages(res.hasMore);
    } catch (err) {
      console.error('Failed to load older messages:', err);
    } finally {
      setLoadingOlder(false);
    }
  }

  function handleSendMessage(text: string) {
    if (!activeRoomId) return;
    const socket = getSocket();
    socket?.emit('send_message', { roomId: activeRoomId, text });
  }

  function handleTypingChange(isTyping: boolean) {
    if (!activeRoomId) return;
    const socket = getSocket();
    socket?.emit(isTyping ? 'typing_start' : 'typing_stop', activeRoomId);
  }

  function handleRoomReady(room: Room) {
    setRooms((prev) => {
      const filtered = prev.filter((r) => r.id !== room.id);
      return [room, ...filtered];
    });
    setActiveRoomId(room.id);
  }

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'User';

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      <div className={`${activeRoomId ? 'hidden md:flex' : 'flex'} h-full w-full md:w-auto`}>
        <Sidebar
          currentUserName={displayName}
          rooms={rooms}
          activeRoomId={activeRoomId}
          onSelectRoom={setActiveRoomId}
          onOpenNewChat={() => setNewChatOpen(true)}
          onLogout={logout}
        />
      </div>

      <div className={`${activeRoomId ? 'flex' : 'hidden md:flex'} h-full flex-1`}>
        <ChatWindow
          room={activeRoom}
          currentUid={user?.uid ?? ''}
          messages={messages}
          typingUsers={typingUsers}
          loadingMessages={loadingMessages}
          hasMoreMessages={hasMoreMessages}
          loadingOlder={loadingOlder}
          onLoadOlder={handleLoadOlder}
          onSendMessage={handleSendMessage}
          onTypingChange={handleTypingChange}
          onBackMobile={() => setActiveRoomId(null)}
        />
      </div>

      <NewChatModal
        open={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        onRoomReady={handleRoomReady}
      />
    </div>
  );
}
