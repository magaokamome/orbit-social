"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchPosts, type Cursor, type FetchPostsResult, type PostQuery } from "@/lib/data";
import { supaMessage } from "@/lib/supabase";
import type { Post } from "@/lib/types";
import { useApp } from "./app-context";

export type FeedLoader = (viewerId: string | null, cursor: Cursor | null) => Promise<FetchPostsResult>;

/** 単純なクエリ修飾関数から FeedLoader を作成 */
export function queryLoader(modify: (q: PostQuery) => PostQuery): FeedLoader {
  return (viewerId, cursor) => fetchPosts(viewerId, modify, { cursor });
}

/**
 * 投稿フィード用フック。key が変わるか、リアルタイム更新(version)が来ると先頭ページを再取得する。
 * 投稿本体は AppProvider の posts ストアに保持され、いいね等の操作が全画面に反映される。
 */
export function useFeed(key: string, loader: FeedLoader | null) {
  const { ingest, version, meId, posts, mutedIds } = useApp();
  const [ids, setIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const cursorRef = useRef<Cursor | null>(null);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const seq = useRef(0);
  const prevKey = useRef<string | null>(null);
  const enabled = loader !== null;

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      setIds([]);
      return;
    }
    const mine = ++seq.current;
    if (prevKey.current !== key) {
      prevKey.current = key;
      setLoading(true);
      setIds([]);
      setHasMore(false);
    }
    (async () => {
      try {
        const run = loaderRef.current;
        if (!run) return;
        const result = await run(meId, null);
        if (mine !== seq.current) return;
        ingest(result.posts);
        setIds(result.posts.map((p) => p.id));
        setHasMore(result.hasMore);
        cursorRef.current = result.cursor;
        setError(null);
      } catch (e) {
        if (mine === seq.current) setError(supaMessage(e));
      } finally {
        if (mine === seq.current) setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version, meId, enabled, nonce]);

  const loadMore = useCallback(async () => {
    const run = loaderRef.current;
    if (!run || !cursorRef.current || loadingMore) return;
    const mine = seq.current;
    setLoadingMore(true);
    try {
      const result = await run(meId, cursorRef.current);
      if (mine !== seq.current) return;
      ingest(result.posts);
      setIds((prev) => {
        const seen = new Set(prev);
        return [...prev, ...result.posts.map((p) => p.id).filter((id) => !seen.has(id))];
      });
      setHasMore(result.hasMore);
      cursorRef.current = result.cursor;
    } catch (e) {
      setError(supaMessage(e));
    } finally {
      setLoadingMore(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meId, loadingMore]);

  const reload = useCallback(() => {
    setLoading(true);
    setNonce((n) => n + 1);
  }, []);

  const items: Post[] = useMemo(
    () => ids.map((id) => posts[id]).filter((p): p is Post => !!p && !mutedIds.includes(p.userId)),
    [ids, posts, mutedIds],
  );

  return { items, loading, loadingMore, hasMore, error, loadMore, reload };
}
