"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase, supaMessage } from "@/lib/supabase";
import { fetchPostsByIds, mapProfile, PROFILE_COLUMNS, type ProfileRow } from "@/lib/data";
import type { AppNotification, Conversation, ListItem, Post, Profile, ReplyPermission, Trend } from "@/lib/types";
import { AppContext } from "./app-context";
import { GlobalOverlays } from "./GlobalOverlays";

export type AuthMode = "signin" | "signup";
export type ComposeTool = "gif" | "poll" | "emoji" | "schedule" | "location" | "warning";
export type ComposeOptions = { replyTo?: string | null; tool?: ComposeTool | null; text?: string };
export type ToastItem = { id: number; message: string; tone: "default" | "error" | "success" };

export type NewPostInput = {
  text: string;
  replyTo?: string | null;
  gif?: string;
  poll?: string[] | null;
  pollDuration?: string;
  warning?: string;
  location?: string;
  schedule?: string;
  permission?: ReplyPermission;
};

function rows<T>(r: { data: unknown } | null | undefined): T[] {
  return ((r?.data ?? []) as T[]) || [];
}

const FALLBACK_USER: Profile = {
  id: "",
  name: "Lime2",
  handle: "lime2",
  bio: "",
  location: "",
  website: "",
  createdAt: "",
  followers: 0,
  following: 0,
  verified: false,
  avatarUrl: "",
  coverUrl: "",
};

function useAppState() {
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [users, setUsers] = useState<Profile[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [mutedIds, setMutedIds] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [lists, setLists] = useState<ListItem[]>([]);
  const [trends, setTrends] = useState<Trend[]>([]);
  const [posts, setPosts] = useState<Record<string, Post>>({});
  const [version, setVersion] = useState(0);
  const [toastItem, setToastItem] = useState<ToastItem | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [compose, setCompose] = useState<ComposeOptions | null>(null);

  const requestRef = useRef(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ users, posts, following, authUser });
  latest.current = { users, posts, following, authUser };

  const meId = authUser?.id ?? null;

  /* ---------------------------------------------------------- core loading */
  const loadCore = useCallback(async () => {
    const request = ++requestRef.current;
    try {
      const sessionRes = await supabase.auth.getSession();
      if (sessionRes.error) throw sessionRes.error;
      const user = sessionRes.data.session?.user ?? null;
      const viewerId = user?.id ?? null;

      const [profilesR, followsR, listsR, trendsR] = await Promise.all([
        supabase.from("profiles").select(PROFILE_COLUMNS).order("created_at").limit(1000),
        viewerId ? supabase.from("follows").select("following_id").eq("follower_id", viewerId).limit(2000) : null,
        supabase.from("lists").select("id,owner_id,name,description,is_public,created_at").order("created_at", { ascending: false }).limit(100),
        supabase.from("trends").select("category,keyword,post_count,rank").eq("is_active", true).order("rank").limit(50),
      ]);
      for (const r of [profilesR, followsR, listsR, trendsR]) if (r?.error) throw r.error;

      const listRows = rows<{ id: string; owner_id: string; name: string; description: string | null; is_public: boolean }>(listsR);
      const [notifR, mutedR, membershipsR, listMembersR] = await Promise.all([
        viewerId
          ? supabase.from("notifications").select("id,actor_id,type,body,created_at,post_id,read_at").order("created_at", { ascending: false }).limit(100)
          : null,
        viewerId ? supabase.from("muted_users").select("muted_user_id").eq("user_id", viewerId).limit(500) : null,
        viewerId ? supabase.from("conversation_members").select("conversation_id").eq("user_id", viewerId).order("joined_at", { ascending: false }).limit(100) : null,
        listRows.length ? supabase.from("list_members").select("list_id,user_id").in("list_id", listRows.map((l) => l.id)).limit(1000) : null,
      ]);
      for (const r of [notifR, mutedR, membershipsR, listMembersR]) if (r?.error) throw r.error;

      const convIds = [...new Set(rows<{ conversation_id: string }>(membershipsR).map((m) => m.conversation_id))];
      let convs: Conversation[] = [];
      if (convIds.length && viewerId) {
        const [membersR, messagesR] = await Promise.all([
          supabase.from("conversation_members").select("conversation_id,user_id").in("conversation_id", convIds).limit(200),
          supabase.from("messages").select("id,conversation_id,sender_id,body,created_at").in("conversation_id", convIds).order("created_at", { ascending: false }).limit(500),
        ]);
        if (membersR.error) throw membersR.error;
        if (messagesR.error) throw messagesR.error;
        const grouped: Record<string, Conversation["messages"]> = {};
        for (const m of [...rows<{ id: string; conversation_id: string; sender_id: string; body: string; created_at: string }>(messagesR)].reverse()) {
          (grouped[m.conversation_id] ??= []).push({ id: m.id, mine: m.sender_id === viewerId, text: m.body, at: m.created_at });
        }
        const memberRows = rows<{ conversation_id: string; user_id: string }>(membersR);
        convs = convIds
          .map((cid) => {
            const other = memberRows.find((x) => x.conversation_id === cid && x.user_id !== viewerId);
            return other ? { id: cid, userId: other.user_id, messages: grouped[cid] || [] } : null;
          })
          .filter((c): c is Conversation => !!c);
      }
      if (request !== requestRef.current) return;

      const memberRows = rows<{ list_id: string; user_id: string }>(listMembersR);
      setAuthUser(user);
      setUsers(rows<ProfileRow>(profilesR).map(mapProfile));
      setFollowing(rows<{ following_id: string }>(followsR).map((f) => f.following_id));
      setLists(
        listRows.map((l) => ({
          id: l.id,
          name: l.name,
          description: l.description || "",
          ownerId: l.owner_id,
          isPublic: l.is_public,
          members: memberRows.filter((m) => m.list_id === l.id).map((m) => m.user_id),
        })),
      );
      setTrends(
        rows<{ category: string; keyword: string; post_count: number }>(trendsR).map((t) => ({
          category: t.category,
          keyword: t.keyword,
          count: Number(t.post_count || 0),
        })),
      );
      setNotifications(
        rows<{ id: string; actor_id: string | null; type: string; body: string | null; created_at: string; post_id: string | null; read_at: string | null }>(notifR).map((n) => ({
          id: n.id,
          type: n.type,
          from: n.actor_id,
          text: n.body || "",
          at: n.created_at,
          postId: n.post_id,
          read: !!n.read_at,
        })),
      );
      setMutedIds(rows<{ muted_user_id: string }>(mutedR).map((m) => m.muted_user_id));
      setConversations(convs);
      setLoadError(null);
    } catch (error) {
      if (request !== requestRef.current) return;
      console.error("Lime2 data loading failed:", error);
      setLoadError(supaMessage(error));
    } finally {
      if (request === requestRef.current) setReady(true);
    }
  }, []);

  const refresh = useCallback(async () => {
    await loadCore();
    setVersion((v) => v + 1);
  }, [loadCore]);

  useEffect(() => {
    void loadCore();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return;
      // タブ復帰時の SIGNED_IN 再通知など、ユーザーが変わらない場合は再読み込みしない
      if (event === "SIGNED_IN" && (session?.user?.id ?? null) === (latest.current.authUser?.id ?? null)) return;
      setTimeout(() => {
        void loadCore().then(() => setVersion((v) => v + 1));
      }, 0);
    });
    const schedule = () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(() => {
        if (document.visibilityState === "visible") void refresh();
      }, 900);
    };
    const channel = supabase
      .channel("lime2-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "follows" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, schedule)
      .subscribe();
    return () => {
      data.subscription.unsubscribe();
      void supabase.removeChannel(channel);
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
    };
  }, [loadCore, refresh]);

  /* ---------------------------------------------------------- helpers */
  const userById = useCallback(
    (id: string | null | undefined): Profile => users.find((u) => u.id === id) ?? { ...FALLBACK_USER, id: id || "" },
    [users],
  );
  const userByHandle = useCallback((handle: string): Profile | undefined => users.find((u) => u.handle.toLowerCase() === handle.toLowerCase()), [users]);
  const me = meId ? users.find((u) => u.id === meId) ?? null : null;

  const toast = useCallback((message: string, tone: ToastItem["tone"] = "default") => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToastItem({ id: Date.now(), message, tone });
    toastTimer.current = setTimeout(() => setToastItem(null), 3800);
  }, []);

  const openAuth = useCallback((mode: AuthMode = "signin") => setAuthMode(mode), []);
  const closeAuth = useCallback(() => setAuthMode(null), []);
  const requireAuth = useCallback((): boolean => {
    if (latest.current.authUser) return true;
    setAuthMode("signin");
    return false;
  }, []);
  const openCompose = useCallback(
    (opts: ComposeOptions = {}) => {
      if (!latest.current.authUser) {
        setAuthMode("signin");
        return;
      }
      setCompose(opts);
    },
    [],
  );
  const closeCompose = useCallback(() => setCompose(null), []);

  const ingest = useCallback((list: Post[]) => {
    if (!list.length) return;
    setPosts((prev) => {
      const next = { ...prev };
      for (const p of list) next[p.id] = p;
      return next;
    });
  }, []);
  const patchPost = useCallback((id: string, patch: (p: Post) => Post) => {
    setPosts((prev) => (prev[id] ? { ...prev, [id]: patch(prev[id]) } : prev));
  }, []);

  /* ---------------------------------------------------------- auth */
  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast(supaMessage(error), "error");
      return;
    }
    setPosts({});
    toast("ログアウトしました");
  }, [toast]);

  /* ---------------------------------------------------------- social actions */
  const follow = useCallback(
    async (id: string) => {
      if (!requireAuth() || !id || id === meId || !meId) return;
      const active = latest.current.following.includes(id);
      setFollowing((f) => (active ? f.filter((x) => x !== id) : [...f, id]));
      setUsers((us) => us.map((u) => (u.id === id ? { ...u, followers: Math.max(0, u.followers + (active ? -1 : 1)) } : u)));
      const res = active
        ? await supabase.from("follows").delete().eq("follower_id", meId).eq("following_id", id)
        : await supabase.from("follows").insert({ follower_id: meId, following_id: id });
      if (res.error) {
        toast(supaMessage(res.error), "error");
        await loadCore();
        return;
      }
      toast(active ? "フォローを解除しました" : "フォローしました", "success");
      void loadCore();
    },
    [meId, requireAuth, toast, loadCore],
  );

  const toggleReaction = useCallback(
    async (id: string, key: "liked" | "reposted" | "bookmarked") => {
      if (!requireAuth() || !meId) return;
      const post = latest.current.posts[id];
      if (!post) return;
      const table = key === "liked" ? "post_likes" : key === "reposted" ? "reposts" : "bookmarks";
      const active = post[key];
      const countKey = key === "liked" ? "likes" : key === "reposted" ? "reposts" : null;
      const apply = (on: boolean) =>
        patchPost(id, (p) => ({
          ...p,
          [key]: on,
          ...(countKey ? { [countKey]: Math.max(0, p[countKey] + (on ? 1 : -1)) } : {}),
        }));
      apply(!active);
      const res = active
        ? await supabase.from(table).delete().eq("user_id", meId).eq("post_id", id)
        : await supabase.from(table).insert({ user_id: meId, post_id: id });
      if (res.error) {
        patchPost(id, () => post);
        toast(supaMessage(res.error), "error");
        return;
      }
      if (key === "bookmarked") toast(active ? "ブックマークから削除しました" : "ブックマークに追加しました", "success");
    },
    [meId, requireAuth, patchPost, toast],
  );

  const vote = useCallback(
    async (id: string, option: number) => {
      if (!requireAuth() || !meId) return;
      const post = latest.current.posts[id];
      if (!post?.poll) return;
      if (!post.poll.expiresAt || Date.parse(post.poll.expiresAt) <= Date.now()) {
        toast("この投票は終了しました。", "error");
        return;
      }
      const res = await supabase.from("poll_votes").insert({ post_id: id, user_id: meId, option_index: option });
      if (res.error) {
        toast(res.error.code === "23505" ? "投票済みです。" : supaMessage(res.error), "error");
        return;
      }
      ingest(await fetchPostsByIds(meId, [id]));
    },
    [meId, requireAuth, toast, ingest],
  );

  /* ---------------------------------------------------------- posts */
  const createPost = useCallback(
    async (input: NewPostInput): Promise<string | null> => {
      if (!requireAuth() || !meId) return null;
      const clean = input.text.trim();
      const poll = input.poll?.length ? input.poll : null;
      if (!clean && !input.gif && !poll) {
        toast("ポスト本文を入力してください", "error");
        return null;
      }
      try {
        if (input.replyTo) {
          const parent = latest.current.posts[input.replyTo];
          if (parent && parent.userId !== meId) {
            if (parent.replyPermission === "following") {
              const r = await supabase.from("follows").select("follower_id").eq("follower_id", parent.userId).eq("following_id", meId).limit(1);
              if (r.error) throw r.error;
              if (!(r.data || []).length) {
                toast("このポストは投稿者がフォローしているアカウントのみ返信できます。", "error");
                return null;
              }
            } else if (parent.replyPermission === "mentioned") {
              const handle = (me?.handle || "").toLowerCase();
              const mentions = (parent.text || "").toLowerCase().match(/(^|[^a-z0-9_])@([a-z0-9_-]+)/g) || [];
              if (!mentions.some((m) => m.slice(m.lastIndexOf("@") + 1) === handle)) {
                toast("このポストはメンションされたアカウントのみ返信できます。", "error");
                return null;
              }
            }
          }
        }
        const payload = {
          author_id: meId,
          body: clean,
          reply_to: input.replyTo || null,
          media_urls: [],
          gif_label: input.gif || null,
          poll_options: poll,
          poll_duration: poll ? input.pollDuration || "1日" : null,
          warning: input.warning || null,
          location: input.location || null,
          reply_permission: input.permission || "everyone",
          scheduled_at: input.schedule ? new Date(input.schedule).toISOString() : null,
        };
        const res = await supabase.from("posts").insert(payload).select("id").single();
        if (res.error) {
          if (input.replyTo && res.error.code === "42501") {
            toast("このポストは返信できるアカウントが制限されています。", "error");
            return null;
          }
          throw res.error;
        }
        const newId = (res.data as { id: string }).id;
        ingest(await fetchPostsByIds(meId, [newId]));
        if (input.replyTo) patchPost(input.replyTo, (p) => ({ ...p, replies: p.replies + 1 }));
        setVersion((v) => v + 1);
        toast(input.schedule ? "ポストを予約しました" : input.replyTo ? "返信しました" : "ポストしました", "success");
        return newId;
      } catch (error) {
        toast(supaMessage(error), "error");
        return null;
      }
    },
    [meId, me, requireAuth, toast, ingest, patchPost],
  );

  const deletePost = useCallback(
    async (id: string): Promise<boolean> => {
      if (!requireAuth() || !meId) return false;
      const res = await supabase.from("posts").delete().eq("id", id).eq("author_id", meId);
      if (res.error) {
        toast(supaMessage(res.error), "error");
        return false;
      }
      setPosts((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setVersion((v) => v + 1);
      toast("ポストを削除しました", "success");
      return true;
    },
    [meId, requireAuth, toast],
  );

  const editPost = useCallback(
    async (id: string, body: string): Promise<boolean> => {
      if (!requireAuth() || !meId) return false;
      const res = await supabase.from("posts").update({ body, updated_at: new Date().toISOString() }).eq("id", id).eq("author_id", meId).select("id").single();
      if (res.error) {
        toast(supaMessage(res.error), "error");
        return false;
      }
      patchPost(id, (p) => ({ ...p, text: body }));
      toast("ポストを更新しました", "success");
      return true;
    },
    [meId, requireAuth, toast, patchPost],
  );

  const reportPost = useCallback(
    async (id: string, reason: string, details: string): Promise<boolean> => {
      if (!requireAuth() || !meId) return false;
      const post = latest.current.posts[id];
      const res = await supabase.from("reports").insert({ reporter_id: meId, post_id: id, reported_user_id: post?.userId || null, reason, details });
      if (res.error) {
        toast(supaMessage(res.error), "error");
        return false;
      }
      toast("報告を送信しました", "success");
      return true;
    },
    [meId, requireAuth, toast],
  );

  const muteUser = useCallback(
    async (id: string) => {
      if (!requireAuth() || !meId) return;
      const res = await supabase.from("muted_users").insert({ user_id: meId, muted_user_id: id });
      if (res.error && res.error.code !== "23505") {
        toast(supaMessage(res.error), "error");
        return;
      }
      setMutedIds((m) => (m.includes(id) ? m : [...m, id]));
      toast("このアカウントをミュートしました", "success");
    },
    [meId, requireAuth, toast],
  );

  const unmuteUser = useCallback(
    async (id: string) => {
      if (!meId) return;
      const res = await supabase.from("muted_users").delete().eq("user_id", meId).eq("muted_user_id", id);
      if (res.error) {
        toast(supaMessage(res.error), "error");
        return;
      }
      setMutedIds((m) => m.filter((x) => x !== id));
      toast("ミュートを解除しました", "success");
    },
    [meId, toast],
  );

  /* ---------------------------------------------------------- notifications */
  const markNotificationsRead = useCallback(
    async (ids: string[]) => {
      if (!ids.length) return;
      setNotifications((ns) => ns.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)));
      const res = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).in("id", ids);
      if (res.error) toast(supaMessage(res.error), "error");
    },
    [toast],
  );

  /* ---------------------------------------------------------- messages */
  const startConversation = useCallback(
    async (userId: string): Promise<string | null> => {
      if (!requireAuth() || !meId || !userId || userId === meId) return null;
      try {
        const recipients = await supabase.rpc("get_dm_recipients");
        if (recipients.error) throw recipients.error;
        if (!((recipients.data || []) as { id: string }[]).some((p) => p.id === userId)) {
          toast("このユーザーはメッセージを受信できません。", "error");
          return null;
        }
        const mine = await supabase.from("conversation_members").select("conversation_id").eq("user_id", meId).order("joined_at", { ascending: false }).limit(100);
        if (mine.error) throw mine.error;
        const ids = rows<{ conversation_id: string }>(mine).map((x) => x.conversation_id);
        let conversationId: string | null = null;
        if (ids.length) {
          const other = await supabase.from("conversation_members").select("conversation_id").eq("user_id", userId).in("conversation_id", ids).limit(100);
          if (other.error) throw other.error;
          conversationId = rows<{ conversation_id: string }>(other)[0]?.conversation_id ?? null;
        }
        if (!conversationId) {
          const made = await supabase.from("conversations").insert({ created_by: meId }).select("id").single();
          if (made.error) throw made.error;
          conversationId = (made.data as { id: string }).id;
          const added = await supabase.from("conversation_members").insert([
            { conversation_id: conversationId, user_id: meId },
            { conversation_id: conversationId, user_id: userId },
          ]);
          if (added.error) throw added.error;
        }
        await loadCore();
        return conversationId;
      } catch (error) {
        toast(supaMessage(error), "error");
        return null;
      }
    },
    [meId, requireAuth, toast, loadCore],
  );

  const sendMessage = useCallback(
    async (conversationId: string, text: string): Promise<boolean> => {
      if (!requireAuth() || !meId) return false;
      const clean = text.trim();
      if (!clean) return false;
      const res = await supabase.from("messages").insert({ conversation_id: conversationId, sender_id: meId, body: clean }).select("id,created_at").single();
      if (res.error) {
        toast(supaMessage(res.error), "error");
        return false;
      }
      const data = res.data as { id: string; created_at: string };
      setConversations((cs) =>
        cs.map((c) => (c.id === conversationId ? { ...c, messages: [...c.messages, { id: data.id, mine: true, text: clean, at: data.created_at }] } : c)),
      );
      return true;
    },
    [meId, requireAuth, toast],
  );

  const leaveConversation = useCallback(
    async (id: string): Promise<boolean> => {
      if (!requireAuth() || !meId) return false;
      const res = await supabase.from("conversation_members").delete().eq("conversation_id", id).eq("user_id", meId);
      if (res.error) {
        toast(supaMessage(res.error), "error");
        return false;
      }
      setConversations((cs) => cs.filter((c) => c.id !== id));
      toast("会話を削除しました", "success");
      return true;
    },
    [meId, requireAuth, toast],
  );

  /* ---------------------------------------------------------- lists */
  const saveList = useCallback(
    async (input: { id?: string; name: string; description: string }): Promise<boolean> => {
      if (!requireAuth() || !meId) return false;
      const name = input.name.trim();
      if (!name) {
        toast("リスト名を入力してください", "error");
        return false;
      }
      const res = input.id
        ? await supabase.from("lists").update({ name, description: input.description, updated_at: new Date().toISOString() }).eq("id", input.id).eq("owner_id", meId).select("id").single()
        : await supabase.from("lists").insert({ owner_id: meId, name, description: input.description, is_public: false });
      if (res.error) {
        toast(supaMessage(res.error), "error");
        return false;
      }
      await loadCore();
      toast(input.id ? "リストを更新しました" : "リストを作成しました", "success");
      return true;
    },
    [meId, requireAuth, toast, loadCore],
  );

  const deleteList = useCallback(
    async (id: string): Promise<boolean> => {
      if (!requireAuth() || !meId) return false;
      const res = await supabase.from("lists").delete().eq("id", id).eq("owner_id", meId);
      if (res.error) {
        toast(supaMessage(res.error), "error");
        return false;
      }
      await loadCore();
      toast("リストを削除しました", "success");
      return true;
    },
    [meId, requireAuth, toast, loadCore],
  );

  const setListMember = useCallback(
    async (listId: string, userId: string, add: boolean): Promise<boolean> => {
      if (!requireAuth()) return false;
      const res = add
        ? await supabase.from("list_members").insert({ list_id: listId, user_id: userId })
        : await supabase.from("list_members").delete().eq("list_id", listId).eq("user_id", userId);
      if (res.error) {
        toast(supaMessage(res.error), "error");
        return false;
      }
      await loadCore();
      toast(add ? "メンバーを追加しました" : "メンバーを削除しました", "success");
      return true;
    },
    [requireAuth, toast, loadCore],
  );

  /* ---------------------------------------------------------- profile */
  const updateProfile = useCallback(
    async (input: { name: string; handle: string; bio: string; location: string; website: string }): Promise<boolean> => {
      if (!requireAuth() || !meId) return false;
      const username = input.handle.trim().replace(/^@/, "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 27);
      if (username.length < 3) {
        toast("ユーザー名は3文字以上の英数字と_で入力してください", "error");
        return false;
      }
      const res = await supabase
        .from("profiles")
        .update({ display_name: input.name.trim() || username, username, bio: input.bio, location: input.location, website: input.website })
        .eq("id", meId);
      if (res.error) {
        toast(supaMessage(res.error), "error");
        return false;
      }
      await loadCore();
      toast("プロフィールを更新しました", "success");
      return true;
    },
    [meId, requireAuth, toast, loadCore],
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  return {
    ready,
    loadError,
    authUser,
    meId,
    me,
    users,
    userById,
    userByHandle,
    following,
    mutedIds,
    notifications,
    unreadCount,
    conversations,
    lists,
    trends,
    posts,
    version,
    toastItem,
    authMode,
    compose,
    ingest,
    refresh,
    toast,
    openAuth,
    closeAuth,
    requireAuth,
    openCompose,
    closeCompose,
    signOut,
    follow,
    toggleReaction,
    vote,
    createPost,
    deletePost,
    editPost,
    reportPost,
    muteUser,
    unmuteUser,
    markNotificationsRead,
    startConversation,
    sendMessage,
    leaveConversation,
    saveList,
    deleteList,
    setListMember,
    updateProfile,
  };
}

export type AppContextValue = ReturnType<typeof useAppState>;

export function AppProvider({ children }: { children: ReactNode }) {
  const value = useAppState();
  return (
    <AppContext.Provider value={value}>
      {children}
      <GlobalOverlays />
    </AppContext.Provider>
  );
}
