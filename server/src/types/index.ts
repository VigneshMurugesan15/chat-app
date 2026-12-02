import type { Request } from 'express';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  displayNameLower: string;
  avatarUrl: string;
  online: boolean;
  lastSeen: number;
}

export interface LastMessageSummary {
  text: string;
  senderId: string;
  senderName: string;
  createdAt: number;
}

export interface Room {
  id: string;
  type: 'dm' | 'group';
  name: string;
  members: string[];
  createdBy: string;
  createdAt: number;
  updatedAt: number;
  lastMessage: LastMessageSummary | null;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: number;
  readBy: string[];
}
