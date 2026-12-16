import { Route, Routes } from "react-router-dom";
import HomePage from "./app/page";
import ExplorePage from "./app/explore/page";
import PostDetailPage from "./app/post/[id]/page";
import ProfilePage from "./app/u/[handle]/page";
import ConnectionsPage from "./app/u/[handle]/[kind]/page";
import NotificationsPage from "./app/notifications/page";
import MessagesPage from "./app/messages/page";
import BookmarksPage from "./app/bookmarks/page";
import ListsPage from "./app/lists/page";
import ListDetailPage from "./app/lists/[id]/page";
import SettingsPage from "./app/settings/page";
import LegalPage from "./app/[slug]/page";
import NotFoundPage from "./app/not-found";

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
      <Route path="/:slug" element={<LegalPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
