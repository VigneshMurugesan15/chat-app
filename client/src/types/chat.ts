export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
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
  peer?: UserProfile;
  unreadCount?: number;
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

export interface TypingEvent {
  roomId: string;
  uid: string;
  displayName: string;
  isTyping: boolean;
}
