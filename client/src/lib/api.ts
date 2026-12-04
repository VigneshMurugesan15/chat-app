import { auth } from './firebase';
import type { ChatMessage, Room, UserProfile } from '../types/chat';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

async function authHeaders(): Promise<Record<string, string>> {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error('Not authenticated');
  }
  const token = await currentUser.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      ...headers,
      ...(init?.headers ?? {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  syncUser(displayName?: string) {
    return request<{ user: UserProfile }>('/api/users/sync', {
      method: 'POST',
      body: JSON.stringify({ displayName }),
    });
  },
  searchUsers(query = '') {
    const params = query ? `?q=${encodeURIComponent(query)}` : '';
    return request<{ users: UserProfile[] }>(`/api/users${params}`);
  },
  listRooms() {
    return request<{ rooms: Room[] }>('/api/rooms');
  },
  createOrGetDm(targetUid: string) {
    return request<{ room: Room }>('/api/rooms/dm', {
      method: 'POST',
      body: JSON.stringify({ targetUid }),
    });
  },
  createGroup(name: string, memberIds: string[]) {
    return request<{ room: Room }>('/api/rooms/group', {
      method: 'POST',
      body: JSON.stringify({ name, memberIds }),
    });
  },
  getMessages(roomId: string, limit = 50, before?: number) {
    const beforeParam = before ? `&before=${before}` : '';
    return request<{ messages: ChatMessage[]; hasMore: boolean }>(
      `/api/rooms/${encodeURIComponent(roomId)}/messages?limit=${limit}${beforeParam}`
    );
  },
};
