import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, CheckCheck, Send, Users } from 'lucide-react';
import type { ChatMessage, Room } from '../types/chat';

interface ChatWindowProps {
  room: Room | null;
  currentUid: string;
  messages: ChatMessage[];
  typingUsers: string[];
  loadingMessages: boolean;
  hasMoreMessages: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  onSendMessage: (text: string) => void;
  onTypingChange: (isTyping: boolean) => void;
  onBackMobile?: () => void;
}

function formatMessageTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ChatWindow({
  room,
  currentUid,
  messages,
  typingUsers,
  loadingMessages,
  hasMoreMessages,
  loadingOlder,
  onLoadOlder,
  onSendMessage,
  onTypingChange,
  onBackMobile,
}: ChatWindowProps) {
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const prevLastMsgIdRef = useRef<string | null>(null);
  const prevRoomIdRef = useRef<string | null>(null);

  useEffect(() => {
    const lastMsgId = messages[messages.length - 1]?.id ?? null;
    const roomChanged = room?.id !== prevRoomIdRef.current;
    const hasNewBottomMessage = lastMsgId !== prevLastMsgIdRef.current;

    if (roomChanged || hasNewBottomMessage || typingUsers.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: roomChanged ? 'auto' : 'smooth' });
    }

    prevRoomIdRef.current = room?.id ?? null;
    prevLastMsgIdRef.current = lastMsgId;
  }, [room?.id, messages, typingUsers]);

  useEffect(() => {
    setDraft('');
  }, [room?.id]);

  if (!room) {
    return (
      <div className="hidden flex-1 flex-col items-center justify-center bg-slate-950 p-8 text-center md:flex">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 px-8 py-10">
          <h2 className="text-lg font-semibold text-white">Welcome to PulseChat</h2>
          <p className="mt-2 max-w-sm text-sm text-slate-400">
            Select a conversation from the sidebar or start a new direct message or group room.
          </p>
        </div>
      </div>
    );
  }

  const title = room.type === 'dm' ? room.peer?.displayName || 'Direct Message' : room.name;
  const subtitle =
    room.type === 'dm'
      ? room.peer?.online
        ? 'Online'
        : 'Offline'
      : `${room.members.length} members`;

  function handleInputChange(value: string) {
    setDraft(value);
    onTypingChange(true);
    if (typingTimeoutRef.current) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = window.setTimeout(() => {
      onTypingChange(false);
    }, 1500);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (typingTimeoutRef.current) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    onTypingChange(false);
    onSendMessage(trimmed);
    setDraft('');
  }

  return (
    <section className="flex h-full flex-1 flex-col bg-slate-950">
      <header className="flex items-center gap-3 border-b border-slate-800 bg-slate-900/50 px-4 py-3.5">
        {onBackMobile && (
          <button
            type="button"
            onClick={onBackMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white md:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600/20 text-sm font-semibold text-indigo-300">
          {room.type === 'group' ? <Users className="h-5 w-5" /> : title.charAt(0).toUpperCase()}
        </div>
        <div>
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          <p className="text-xs text-slate-400">{subtitle}</p>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {!loadingMessages && hasMoreMessages && (
          <div className="flex justify-center pb-2">
            <button
              type="button"
              disabled={loadingOlder}
              onClick={onLoadOlder}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
            >
              {loadingOlder ? 'Loading older...' : 'Load older messages'}
            </button>
          </div>
        )}
        {loadingMessages ? (
          <p className="py-10 text-center text-sm text-slate-500">Loading messages...</p>
        ) : messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No messages yet. Say hello!
          </p>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === currentUid;
            const isReadByOthers =
              isMine && msg.readBy?.some((readerId) => readerId !== currentUid);

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                {!isMine && room.type === 'group' && (
                  <span className="mb-1 px-1 text-[11px] font-medium text-slate-400">
                    {msg.senderName}
                  </span>
                )}
                <div
                  className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                    isMine
                      ? 'rounded-br-sm bg-indigo-600 text-white'
                      : 'rounded-bl-sm bg-slate-800 text-slate-100'
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  <div
                    className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                      isMine ? 'text-indigo-200' : 'text-slate-400'
                    }`}
                  >
                    <span>{formatMessageTime(msg.createdAt)}</span>
                    {isMine &&
                      (isReadByOthers ? (
                        <CheckCheck className="h-3.5 w-3.5 text-sky-300" />
                      ) : (
                        <Check className="h-3.5 w-3.5 opacity-75" />
                      ))}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {typingUsers.length > 0 && (
          <div className="px-1 text-xs italic text-slate-400">
            {typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-slate-800 bg-slate-900/40 p-3"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-500 disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}
