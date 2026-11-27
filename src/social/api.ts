// Friends and the leaderboard. Only a few numbers are ever shared; never the routine itself.
import { api, type Session } from '@/sync/client';
import { tr } from '@/i18n';

export type FriendStats = {
  day: string;
  pct: number;
  streak: number;
  level: number;
  weekXp: number;
  rituals: number;
  ritualsTotal: number;
};

export type SocialProfile = { code: string; name: string; avatar: string; sharing: boolean };
export type Friend = { code: string; name: string; avatar: string; stats: FriendStats | null; statsAt: number | null };
export type Pending = { code: string; name: string; avatar: string; at: number };
export type FriendsList = { friends: Friend[]; incoming: Pending[]; outgoing: Pending[] };

const json = (method: string, body?: unknown): RequestInit => ({ method, ...(body ? { body: JSON.stringify(body) } : {}) });

export const getMe = (s: Session) => api<{ profile: SocialProfile | null }>('/social/me', s);
export const saveProfile = (s: Session, p: Omit<SocialProfile, 'code'>) =>
  api<{ profile: SocialProfile }>('/social/profile', s, json('PUT', p));
export const postStats = (s: Session, st: FriendStats) => api<{ ok: true }>('/social/stats', s, json('POST', st));
export const getFriends = (s: Session) => api<FriendsList>('/social/friends', s);
export const requestFriend = (s: Session, code: string) =>
  api<{ status: 'sent' | 'accepted' | 'already_friends' }>('/social/request', s, json('POST', { code }));
export const acceptFriend = (s: Session, code: string) => api<{ ok: true }>('/social/accept', s, json('POST', { code }));
export const declineFriend = (s: Session, code: string) => api<{ ok: true }>('/social/decline', s, json('POST', { code }));
export const removeFriend = (s: Session, code: string) =>
  api<{ ok: true }>(`/social/friend/${encodeURIComponent(code)}`, s, json('DELETE'));
export const blockFriend = (s: Session, code: string) => api<{ ok: true }>('/social/block', s, json('POST', { code }));
export const reportFriend = (s: Session, code: string, reason: string) =>
  api<{ ok: true }>('/social/report', s, json('POST', { code, reason }));

/** A friendly sentence for a failed request. */
export function socialError(e: unknown) {
  switch ((e as Error)?.message) {
    case 'not_found':
      return tr('No one has that code. Check it and try again.');
    case 'self':
      return tr('That’s your own code.');
    case 'name_not_allowed':
      return tr('Please pick a different name.');
    case 'too_many_friends':
      return tr('You’ve reached 100 friends.');
    case 'rate_limited':
      return tr('Too many tries. Wait a minute and try again.');
    default:
      return tr('Couldn’t reach the server. Check your connection.');
  }
}
