import { useEffect, useState } from 'react';
import { Search, Users, MessageSquarePlus, X, Check } from 'lucide-react';
import { api } from '../lib/api';
import type { Room, UserProfile } from '../types/chat';

interface NewChatModalProps {
  open: boolean;
  onClose: () => void;
  onRoomReady: (room: Room) => void;
}

export function NewChatModal({ open, onClose, onRoomReady }: NewChatModalProps) {
  const [tab, setTab] = useState<'dm' | 'group'>('dm');
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [groupName, setGroupName] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .searchUsers(query)
      .then((res) => {
        if (active) setUsers(res.users);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, query]);

  if (!open) return null;

  function toggleMember(uid: string) {
    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  }

  async function handleStartDm(targetUid: string) {
    setSubmitting(true);
    setError('');
    try {
      const { room } = await api.createOrGetDm(targetUid);
      onRoomReady(room);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start DM');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!groupName.trim()) {
      setError('Enter a group name');
      return;
    }
    if (selectedIds.length === 0) {
      setError('Select at least one member');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const { room } = await api.createGroup(groupName.trim(), selectedIds);
      setGroupName('');
      setSelectedIds([]);
      onRoomReady(room);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create group');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h2 className="text-base font-semibold text-white">Start a Conversation</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex border-b border-slate-800 px-5 pt-3">
          <button
            type="button"
            onClick={() => {
              setTab('dm');
              setError('');
            }}
            className={`flex items-center gap-2 border-b-2 px-3 pb-2.5 text-sm font-medium transition ${
              tab === 'dm'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <MessageSquarePlus className="h-4 w-4" />
            Direct Message
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('group');
              setError('');
            }}
            className={`flex items-center gap-2 border-b-2 px-3 pb-2.5 text-sm font-medium transition ${
              tab === 'group'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="h-4 w-4" />
            New Group
          </button>
        </div>

        <form onSubmit={handleCreateGroup} className="space-y-4 p-5">
          {tab === 'group' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">
                Group Name
              </label>
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g. Engineering, Weekend Trip"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search people by name or email..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pr-3.5 pl-9 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</p>
          )}

          <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
            {loading ? (
              <p className="py-6 text-center text-sm text-slate-500">Loading users...</p>
            ) : users.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No other users found</p>
            ) : (
              users.map((u) => {
                const isSelected = selectedIds.includes(u.uid);
                return (
                  <button
                    key={u.uid}
                    type="button"
                    disabled={submitting}
                    onClick={() => (tab === 'dm' ? handleStartDm(u.uid) : toggleMember(u.uid))}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition ${
                      isSelected
                        ? 'bg-indigo-600/20 ring-1 ring-indigo-500/50'
                        : 'hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-indigo-500/20 text-sm font-semibold text-indigo-300">
                        {u.displayName.charAt(0).toUpperCase()}
                        <span
                          className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full ring-2 ring-slate-900 ${
                            u.online ? 'bg-emerald-400' : 'bg-slate-600'
                          }`}
                        />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-slate-100">{u.displayName}</div>
                        <div className="text-xs text-slate-400">{u.email}</div>
                      </div>
                    </div>
                    {tab === 'group' && (
                      <div
                        className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                          isSelected
                            ? 'border-indigo-500 bg-indigo-500 text-white'
                            : 'border-slate-600'
                        }`}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {tab === 'group' && (
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {submitting ? 'Creating...' : `Create Group (${selectedIds.length} selected)`}
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
