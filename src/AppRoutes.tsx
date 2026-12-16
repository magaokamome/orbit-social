"use client";

import { Route, Routes } from "react-router-dom";
import HomePage from "@/views/home";
import ExplorePage from "@/views/explore/page";
import PostDetailPage from "@/views/post/[id]/page";
import ProfilePage from "@/views/u/[handle]/page";
import ConnectionsPage from "@/views/u/[handle]/[kind]/page";
import NotificationsPage from "@/views/notifications/page";
import MessagesPage from "@/views/messages/page";
import BookmarksPage from "@/views/bookmarks/page";
import ListsPage from "@/views/lists/page";
import ListDetailPage from "@/views/lists/[id]/page";
import SettingsPage from "@/views/settings/page";
import CodePage from "@/views/code/page";
import LegalPage from "@/views/[slug]/page";
import NotFoundPage from "@/views/not-found";

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/explore" element={<ExplorePage />} />
      <Route path="/post/:id" element={<PostDetailPage />} />
      <Route path="/u/:handle/:kind" element={<ConnectionsPage />} />
      <Route path="/u/:handle" element={<ProfilePage />} />
      <Route path="/notifications" element={<NotificationsPage />} />
      <Route path="/messages" element={<MessagesPage />} />
      <Route path="/bookmarks" element={<BookmarksPage />} />
      <Route path="/lists" element={<ListsPage />} />
      <Route path="/lists/:id" element={<ListDetailPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/code" element={<CodePage />} />
      <Route path="/:slug" element={<LegalPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
