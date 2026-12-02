import { useState } from 'react';
import { LogOut, MessageSquarePlus, Search, Users } from 'lucide-react';
import type { Room } from '../types/chat';

interface SidebarProps {
  currentUserName: string;
  rooms: Room[];
  activeRoomId: string | null;
  onSelectRoom: (roomId: string) => void;
  onOpenNewChat: () => void;
  onLogout: () => void;
}

function formatTime(timestamp?: number): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function Sidebar({
  currentUserName,
  rooms,
  activeRoomId,
  onSelectRoom,
  onOpenNewChat,
  onLogout,
}: SidebarProps) {
  const [filter, setFilter] = useState('');

  const filteredRooms = rooms.filter((room) => {
    const title = room.type === 'dm' ? room.peer?.displayName || 'Direct Message' : room.name;
    return title.toLowerCase().includes(filter.trim().toLowerCase());
  });

  return (
    <aside className="flex h-full w-full flex-col border-r border-slate-800 bg-slate-900/70 md:w-80">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
            {currentUserName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="text-sm font-semibold text-white">{currentUserName}</div>
            <div className="text-xs text-emerald-400">Online</div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenNewChat}
            title="New Chat or Group"
            className="rounded-lg p-2 text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <MessageSquarePlus className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-red-400"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search conversations..."
            className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pr-3 pl-9 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto px-2 pb-3">
        {filteredRooms.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm text-slate-400">No conversations yet.</p>
            <button
              type="button"
              onClick={onOpenNewChat}
              className="mt-3 rounded-lg bg-indigo-600/20 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-600/30"
            >
              Start a chat
            </button>
          </div>
        ) : (
          filteredRooms.map((room) => {
            const isActive = room.id === activeRoomId;
            const title =
              room.type === 'dm' ? room.peer?.displayName || 'Direct Message' : room.name;
            const isOnline = room.type === 'dm' && Boolean(room.peer?.online);
            const unreadCount = room.unreadCount ?? 0;

            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onSelectRoom(room.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                  isActive ? 'bg-indigo-600/20 ring-1 ring-indigo-500/40' : 'hover:bg-slate-800/60'
                }`}
              >
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-800 text-sm font-semibold text-indigo-300">
                  {room.type === 'group' ? (
                    <Users className="h-5 w-5" />
                  ) : (
                    title.charAt(0).toUpperCase()
                  )}
                  {room.type === 'dm' && (
                    <span
                      className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full ring-2 ring-slate-900 ${
                        isOnline ? 'bg-emerald-400' : 'bg-slate-600'
                      }`}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-slate-100">{title}</span>
                    <span className="shrink-0 text-[11px] text-slate-500">
                      {formatTime(room.lastMessage?.createdAt ?? room.updatedAt)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p
                      className={`truncate text-xs ${
                        unreadCount > 0 ? 'font-medium text-slate-200' : 'text-slate-400'
                      }`}
                    >
                      {room.lastMessage
                        ? `${room.lastMessage.senderName}: ${room.lastMessage.text}`
                        : 'No messages yet'}
                    </p>
                    {unreadCount > 0 && (
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500 px-1.5 text-[11px] font-semibold text-white">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
