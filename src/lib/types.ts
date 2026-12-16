export type Profile = {
  id: string;
  name: string;
  handle: string;
  bio: string;
  location: string;
  website: string;
  createdAt: string;
  followers: number;
  following: number;
  verified: boolean;
  avatarUrl: string;
  coverUrl: string;
};

export type Poll = {
  options: string[];
  votes: number[];
  voted: number | null;
  duration: string;
  expiresAt: string | null;
};

export type ReplyPermission = "everyone" | "following" | "mentioned";

export type Post = {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
  likes: number;
  reposts: number;
  replies: number;
  views: number;
  liked: boolean;
  reposted: boolean;
  bookmarked: boolean;
  media: string[];
  gif: string;
  poll: Poll | null;
  warning: string;
  location: string;
  replyPermission: ReplyPermission;
  replyTo: string | null;
  scheduledAt: string | null;
};

export type AppNotification = {
  id: string;
  type: string;
  from: string | null;
  text: string;
  at: string;
  postId: string | null;
  read: boolean;
};

export type ChatMessage = { id: string; mine: boolean; text: string; at: string };
export type Conversation = { id: string; userId: string; messages: ChatMessage[] };

export type ListItem = {
  id: string;
  name: string;
  description: string;
  members: string[];
  ownerId: string;
  isPublic: boolean;
};

export type Trend = { category: string; keyword: string; count: number };
