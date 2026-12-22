import krugMini from "./assets/krug_mini.png";
import Messages from "./Messages";
import { LogOut } from "lucide-react";
import { ChevronDown } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import type { Session } from "@supabase/supabase-js";
import Profile from "./Profile";
import ProfileSettings from "./ProfileSettings";


import {
  Search,
  Bell,
  Home,
  MessageCircle,
  Users,
  BookOpen,
  Wrench,
  Settings,
  UserRound,
  Heart,
  Share2,
  Paperclip,
  Send,
  MoreHorizontal,
  Code2,
  Pencil,
  Trash2,
  X,
} from "lucide-react";

import Auth from "./Auth";
import { supabase } from "./lib/supabase";
import "./App.css";

const navigation = [
  { label: "Главная", icon: Home },
  { label: "Сообщения", icon: MessageCircle },
  { label: "Сообщества", icon: Users },
  { label: "Авторы и блоги", icon: BookOpen },
  { label: "Мастерская", icon: Wrench },
];

// Тип вложения публикации
type PostMedia = {
  id: string;
  post_id: string;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  url: string;
};

// Тип публикации
type Post = {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  updated_at: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string | null;
  authorLevel: string;
  likes: number;
  comments: number;
  media: PostMedia[];
};

type PostRow = {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  updated_at: string;
};

// Тип профиля пользователя
type UserProfile = {
  display_name: string;
  username: string;
  avatar_url: string | null;
  cover_url: string | null;
  bio: string | null;
  location: string | null;
  skills: string[];
  professional_level: string;
  created_at: string | null;
  followers_count: number;
  following_count: number;
};

function UserAvatar({
  avatarUrl,
  name,
  className,
}: {
  avatarUrl: string | null;
  name: string;
  className: string;
}) {
  const initial = name?.trim().charAt(0).toUpperCase() || "?";

  if (avatarUrl) {
    return (
      <div
        className={className}
        style={{
          backgroundImage: `url("${avatarUrl}")`,
          backgroundColor: "#e6edff",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      />
    );
  }

  return (
    <div
      className={className}
      style={{
        background: "#e6edff",
        color: "#356ae6",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 600,
        fontSize: "18px",
      }}
    >
      {initial}
    </div>
  );
}

function Logo() {
  return (
    <div className="logo">
      <div className="logo-rings">
        <span />
        <span />
      </div>

      <span className="logo-name">КРУГ</span>

      <img
  src={krugMini}
  alt="КРУГ"
  className="mobile-logo"
/>
    </div>
  );
}

function Header({
  displayName,
  avatarUrl,
  onSignOut,
  onOpenProfile,
  currentUserId,
  onOpenUserProfile,
}: {
  displayName: string;
  avatarUrl: string | null;
  onSignOut: () => void;
  onOpenProfile: () => void;
  currentUserId: string;
  onOpenUserProfile: (userId: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

async function loadNotifications() {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, actor_id, type, post_id, comment_id, is_read, created_at")
    .eq("recipient_id", currentUserId)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    console.error("Ошибка загрузки уведомлений:", error);
    return;
  }

  if (!data || data.length === 0) {
    setNotifications([]);
    return;
  }

  const actorIds = [...new Set(data.map((item) => item.actor_id))];

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, display_name, username, avatar_url")
    .in("id", actorIds);

  if (profilesError) {
    console.error("Ошибка загрузки авторов уведомлений:", profilesError);
    return;
  }

  const result = data.map((item) => ({
    ...item,
    actor: profiles?.find((profile) => profile.id === item.actor_id) || null,
  }));

  setNotifications(result);
}

useEffect(() => {
  loadNotifications();
}, [currentUserId]);

useEffect(() => {
  const channel = supabase
    .channel(`notifications-${currentUserId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `recipient_id=eq.${currentUserId}`,
      },
      () => {
        loadNotifications();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}, [currentUserId]);

async function handleNotificationClick(notification: any) {
  if (!notification.is_read) {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notification.id)
      .eq("recipient_id", currentUserId);

    if (error) {
      console.error("Ошибка обновления уведомления:", error);
      return;
    }

    setNotifications((prev) =>
      prev.map((item) =>
        item.id === notification.id
          ? { ...item, is_read: true }
          : item
      )
    );
  }

  setNotificationsOpen(false);
  onOpenUserProfile(notification.actor_id);
}

  return (
    <header className="header">
      <div className="header-inner">
        <Logo />

        <div className="search-box">
          <Search size={21} />
          <input placeholder="Поиск по КРУГУ..." />
        </div>

        <div className="header-actions">
  <button className="icon-button mobile-search" aria-label="Поиск">
    <Search />
  </button>

  <div className="notifications-wrapper">
    <button
      className="icon-button notification-button"
      aria-label="Уведомления"
      onClick={() => setNotificationsOpen(!notificationsOpen)}
    >
      <Bell />
      {notifications.filter((n) => !n.is_read).length > 0 && (
        <span className="notification-badge">
          {notifications.filter((n) => !n.is_read).length}
        </span>
      )}
    </button>

    {notificationsOpen && (
      <div className="notifications-menu">
        <div className="notifications-header">
          <strong>Уведомления</strong>
          <span>{notifications.length}</span>
        </div>

        {notifications.length === 0 ? (
          <div className="notifications-empty">
            Пока нет уведомлений
          </div>
        ) : (
          <div className="notifications-list">
            {notifications.map((notification) => (
              <button
                key={notification.id}
                className={`notification-item ${
                  !notification.is_read ? "unread" : ""
                }`}
                onClick={() => handleNotificationClick(notification)}
              >
                <div
  className="notification-avatar"
  style={{
    backgroundImage: notification.actor?.avatar_url
      ? `url("${notification.actor.avatar_url}")`
      : "none",
    backgroundColor: notification.actor?.avatar_url
      ? "transparent"
      : "#e6edff",
    color: "#356ae6",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 600,
    fontSize: "16px",
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
  }}
>
  {!notification.actor?.avatar_url &&
    (
      notification.actor?.display_name?.trim() ||
      notification.actor?.username?.trim() ||
      "П"
    ).charAt(0).toUpperCase()}
</div>

                <div className="notification-content">
                  <strong>
                    {notification.actor?.display_name || "Пользователь"}
                  </strong>

                  <span>
                    {notification.type === "like" && "оценил вашу публикацию"}
                    {notification.type === "comment" && "прокомментировал вашу публикацию"}
                    {notification.type === "friend_request" && "отправил заявку в друзья"}
                  </span>
                </div>

                {!notification.is_read && (
                  <span className="notification-unread-dot" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    )}
  </div>

  {/* Здесь дальше остаются остальные элементы шапки */}

          <div className="header-user">
            <button
              className="header-user-trigger"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-expanded={menuOpen}
              aria-label="Меню профиля"
            >
              <span
                className="avatar header-avatar"
                style={
                  avatarUrl
                    ? { backgroundImage: `url(${avatarUrl})` }
                    : undefined
                }
              />

              <span className="header-user-name">{displayName}</span>

              <ChevronDown
                size={17}
                className={menuOpen ? "chevron-rotated" : ""}
              />
            </button>

            {menuOpen && (
              <>
                <div
                  className="menu-overlay"
                  onClick={() => setMenuOpen(false)}
                />

                <div className="profile-menu">
                  <div className="profile-menu-header">
                    <strong>{displayName}</strong>
                    <span>Аккаунт КРУГ</span>
                  </div>

                  <div className="profile-menu-divider" />

                  <button
                    className="profile-menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenProfile();
                    }}
                  >
                    <UserRound size={18} />
                    Мой профиль
                  </button>

                  <button
                    className="profile-menu-item logout-item"
                    onClick={onSignOut}
                  >
                    <LogOut size={18} />
                    Выйти
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

function Sidebar({
  currentPage,
  onNavigate,
}: {
  currentPage: string;
  onNavigate: (page: string) => void;
}) {
  return (
    <aside className="sidebar">
      <nav className="navigation">
        {navigation.map(({ label, icon: Icon }) => (
          <a
            href="#"
            className={`nav-link ${
              currentPage === "home" && label === "Главная" ||
              currentPage === "messages" && label === "Сообщения"
                ? "active"
                : ""
            }`}
            key={label}
            onClick={(e) => {
              e.preventDefault();

              if (label === "Главная") {
                onNavigate("home");
              }

              if (label === "Сообщения") {
                onNavigate("messages");
              }
            }}
          >
            <Icon size={20} />
            <span>{label}</span>
          </a>
        ))}
      </nav>

      <div className="sidebar-divider" />

      <a
        href="#"
        className={`nav-link ${
          currentPage === "profile" ? "active" : ""
        }`}
        onClick={(e) => {
          e.preventDefault();
          onNavigate("profile");
        }}
      >
        <UserRound size={20} />
        <span>Мой профиль</span>
      </a>

      <a href="#" className="nav-link">
        <Settings size={20} />
        <span>Настройки</span>
      </a>
    </aside>
  );
}

function CreatePost({
  onPostCreated,
}: {
  onPostCreated: () => void;
}) {
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFilesSelected(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(e.target.files || []);
    const validFiles: File[] = [];

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "video/mp4",
      "video/webm",
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
      "application/zip",
      "application/x-zip-compressed",
    ];

    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        alert(`Формат файла "${file.name}" не поддерживается.`);
        continue;
      }

      let maxSize = 10 * 1024 * 1024;

      if (file.type.startsWith("image/")) {
        maxSize = 5 * 1024 * 1024;
      } else if (file.type.startsWith("video/")) {
        maxSize = 15 * 1024 * 1024;
      } else if (
        file.type === "application/zip" ||
        file.type === "application/x-zip-compressed"
      ) {
        maxSize = 15 * 1024 * 1024;
      }

      if (file.size > maxSize) {
        alert(`Файл "${file.name}" превышает допустимый размер.`);
        continue;
      }

      validFiles.push(file);
    }

    setSelectedFiles((prev) => [...prev, ...validFiles]);

    // Позволяет повторно выбрать тот же файл
    e.target.value = "";
  }

  function removeFile(index: number) {
    setSelectedFiles((prev) =>
      prev.filter((_, i) => i !== index)
    );
  }

  async function handlePublish() {
    const text = content.trim();

    if (!text) {
      alert("Добавьте текст публикации.");
      return;
    }

    setLoading(true);

    let createdPostId: string | null = null;
    const uploadedPaths: string[] = [];

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Необходимо войти в аккаунт.");
      }

      // 1. Создаём публикацию
      const { data: post, error: postError } = await supabase
        .from("posts")
        .insert({
          user_id: user.id,
          content: text,
        })
        .select("id")
        .single();

      if (postError) throw postError;

      createdPostId = post.id;

      // 2. Загружаем вложения
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];

        const safeFileName = file.name.replace(
          /[^a-zA-Z0-9._-]/g,
          "_"
        );

        const filePath =
          `${user.id}/${post.id}/${Date.now()}-${i}-${safeFileName}`;

        const { error: uploadError } = await supabase.storage
          .from("post-media")
          .upload(filePath, file, {
            contentType: file.type,
            upsert: false,
          });

        if (uploadError) throw uploadError;

        uploadedPaths.push(filePath);

        // 3. Сохраняем информацию о файле в post_media
        const { error: mediaError } = await supabase
          .from("post_media")
          .insert({
            post_id: post.id,
            user_id: user.id,
            file_name: file.name,
            file_path: filePath,
            file_type: file.type,
            file_size: file.size,
          });

        if (mediaError) throw mediaError;
      }

      // 4. Очистка после успешной публикации
      setContent("");
      setSelectedFiles([]);

      onPostCreated();

    } catch (error) {
      console.error("Ошибка публикации:", error);

      // Удаляем уже загруженные файлы при ошибке
      if (uploadedPaths.length > 0) {
        const { error: cleanupError } = await supabase.storage
          .from("post-media")
          .remove(uploadedPaths);

        if (cleanupError) {
          console.error("Ошибка очистки файлов:", cleanupError);
        }
      }

      // Удаляем созданный пост, если загрузка не завершилась
      if (createdPostId) {
        const { error: deleteError } = await supabase
          .from("posts")
          .delete()
          .eq("id", createdPostId);

        if (deleteError) {
          console.error("Ошибка удаления публикации:", deleteError);
        }
      }

      alert(
        error instanceof Error
          ? error.message
          : "Не удалось опубликовать пост."
      );

    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="create-post">
      <textarea
  placeholder="Создать пост..."
  value={content}
  onChange={(e) => setContent(e.target.value)}
  onKeyDown={(e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handlePublish();
    }
  }}
  rows={3}
  disabled={loading}
/>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        hidden
        accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,.pdf,.doc,.docx,.txt,.zip"
        onChange={handleFilesSelected}
      />

      {selectedFiles.length > 0 && (
        <div className="selected-files">
          {selectedFiles.map((file, index) => (
            <div className="selected-file" key={`${file.name}-${index}`}>
              <span>
                {file.name} ({(file.size / (1024 * 1024)).toFixed(2)} МБ)
              </span>

              <button
                type="button"
                onClick={() => removeFile(index)}
                disabled={loading}
              >
                Удалить
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="create-post-actions">
        <button
          className="attach-button"
          aria-label="Прикрепить файл"
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={loading}
        >
          <Paperclip size={25} />
        </button>

        <button
          className="publish-button"
          type="button"
          onClick={handlePublish}
          disabled={loading || !content.trim()}
        >
          <span>
            {loading ? "Публикация..." : "Опубликовать"}
          </span>
          <Send size={18} />
        </button>
      </div>
    </section>
  );
}


function PostCard({
  post,
  currentUserId,
  onPostUpdated,
  onOpenProfile,
  isUserOnline,
}: {
  post: Post;
  currentUserId: string;
  onPostUpdated: () => Promise<void>;
  onOpenProfile: (userId: string) => void;
  isUserOnline: (userId: string) => boolean;
}) {
  const isOwner = post.user_id === currentUserId;

  const [menuOpen, setMenuOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [removedMediaIds, setRemovedMediaIds] = useState<string[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [likeLoading, setLikeLoading] = useState(false);
  const [commentsList, setCommentsList] = useState<any[]>([]);
  const [commentsCount, setCommentsCount] = useState(0);
  const [commentText, setCommentText] = useState("");
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentLoading, setCommentLoading] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

useEffect(() => {
  async function loadLikes() {
    const { data, error } = await supabase
      .from("post_likes")
      .select("user_id")
      .eq("post_id", post.id);

    if (error) {
      console.error("Ошибка загрузки лайков:", error);
      return;
    }

    setLikesCount(data.length);
    setIsLiked(data.some((like) => like.user_id === currentUserId));
  }

  loadLikes();
}, [post.id, currentUserId]);

async function toggleLike() {
  if (likeLoading) return;

  setLikeLoading(true);

  try {
    if (isLiked) {
      const { error } = await supabase
        .from("post_likes")
        .delete()
        .eq("post_id", post.id)
        .eq("user_id", currentUserId);

      if (error) throw error;

      setIsLiked(false);
      setLikesCount((prev) => Math.max(0, prev - 1));
    } else {
      const { error } = await supabase
        .from("post_likes")
        .insert({
          post_id: post.id,
          user_id: currentUserId,
        });

      if (error) throw error;

      setIsLiked(true);
      setLikesCount((prev) => prev + 1);
    }
  } catch (error) {
    console.error("Ошибка изменения лайка:", error);
    alert("Не удалось изменить лайк.");
  } finally {
    setLikeLoading(false);
  }
}

useEffect(() => {
  async function loadCommentsCount() {
    const { count, error } = await supabase
      .from("post_comments")
      .select("id", { count: "exact", head: true })
      .eq("post_id", post.id);

    if (error) {
      console.error("Ошибка загрузки количества комментариев:", error);
      return;
    }

    setCommentsCount(count ?? 0);
  }

  loadCommentsCount();
}, [post.id]);


  const postDate = new Date(post.created_at).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });

  const isEdited =
  new Date(post.updated_at).getTime() >
  new Date(post.created_at).getTime() + 1000;

const editedDate = isEdited
  ? new Date(post.updated_at).toLocaleString("ru-RU", {
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
    })
  : "";

  function startEditing() {
    setEditContent(post.content);
    setRemovedMediaIds([]);
    setSelectedFiles([]);
    setIsEditing(true);
    setMenuOpen(false);
  }

  function cancelEditing() {
    setIsEditing(false);
    setEditContent(post.content);
    setRemovedMediaIds([]);
    setSelectedFiles([]);
  }

  function handleEditFilesSelected(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(e.target.files || []);
    const validFiles: File[] = [];

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "video/mp4",
      "video/webm",
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
      "application/zip",
      "application/x-zip-compressed",
    ];

    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        alert(`Формат файла "${file.name}" не поддерживается.`);
        continue;
      }

      let maxSize = 10 * 1024 * 1024;

      if (file.type.startsWith("image/")) {
        maxSize = 5 * 1024 * 1024;
      } else if (file.type.startsWith("video/")) {
        maxSize = 15 * 1024 * 1024;
      } else if (
        file.type === "application/zip" ||
        file.type === "application/x-zip-compressed"
      ) {
        maxSize = 15 * 1024 * 1024;
      }

      if (file.size > maxSize) {
        alert(`Файл "${file.name}" превышает допустимый размер.`);
        continue;
      }

      validFiles.push(file);
    }

    setSelectedFiles((prev) => [...prev, ...validFiles]);
    e.target.value = "";
  }

  function removeNewFile(index: number) {
    setSelectedFiles((prev) =>
      prev.filter((_, i) => i !== index)
    );
  }

  function toggleMediaRemoval(mediaId: string) {
    setRemovedMediaIds((prev) =>
      prev.includes(mediaId)
        ? prev.filter((id) => id !== mediaId)
        : [...prev, mediaId]
    );
  }

async function loadComments() {
  const { data, error } = await supabase
    .from("post_comments")
    .select(`
      id,
      user_id,
      content,
      created_at
    `)
    .eq("post_id", post.id)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Ошибка загрузки комментариев:", error);
    return;
  }

  const userIds = [...new Set(
    (data || []).map((comment) => comment.user_id)
  )];

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, display_name, username, avatar_url")
    .in("id", userIds);

  if (profilesError) {
    console.error("Ошибка загрузки профилей комментариев:", profilesError);
  }

  const commentsWithProfiles = (data || []).map((comment) => ({
    ...comment,
    profiles: profiles?.find(
      (profile) => profile.id === comment.user_id
    ) || null,
  }));

  setCommentsList(commentsWithProfiles);
  setCommentsCount(commentsWithProfiles.length);
}

async function addComment() {
  const content = commentText.trim();

  if (!content || commentLoading) return;

  setCommentLoading(true);

  try {
    const { error } = await supabase
      .from("post_comments")
      .insert({
        post_id: post.id,
        user_id: currentUserId,
        content,
      });

    if (error) throw error;

    setCommentText("");
    await loadComments();
  } catch (error) {
    console.error("Ошибка добавления комментария:", error);
    alert("Не удалось отправить комментарий.");
  } finally {
    setCommentLoading(false);
  }
}

async function updateComment(commentId: string) {
  const content = editingCommentText.trim();

  if (!content) {
    alert("Комментарий не может быть пустым.");
    return;
  }

  setCommentLoading(true);

  try {
    const { error } = await supabase
      .from("post_comments")
      .update({ content })
      .eq("id", commentId)
      .eq("user_id", currentUserId);

    if (error) throw error;

    setEditingCommentId(null);
    setEditingCommentText("");
    await loadComments();
  } catch (error) {
    console.error("Ошибка редактирования комментария:", error);
    alert("Не удалось изменить комментарий.");
  } finally {
    setCommentLoading(false);
  }
}

async function deleteComment(commentId: string) {
  const confirmed = window.confirm(
    "Удалить этот комментарий?"
  );

  if (!confirmed) return;

  setCommentLoading(true);

  try {
    const { error } = await supabase
      .from("post_comments")
      .delete()
      .eq("id", commentId)
      .eq("user_id", currentUserId);

    if (error) throw error;

    await loadComments();
  } catch (error) {
    console.error("Ошибка удаления комментария:", error);
    alert("Не удалось удалить комментарий.");
  } finally {
    setCommentLoading(false);
  }
}

  async function handleSaveEdit() {
    const text = editContent.trim();

    if (!text) {
      alert("Текст публикации не может быть пустым.");
      return;
    }

    setSaving(true);

    const uploadedPaths: string[] = [];
    let insertedMediaIds: string[] = [];

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user || user.id !== post.user_id) {
        throw new Error("Нет доступа к редактированию этой публикации.");
      }

      // 1. Загружаем новые файлы
      const newMediaRows = [];

      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];

        const safeFileName = file.name.replace(
          /[^a-zA-Z0-9._-]/g,
          "_"
        );

        const filePath =
          `${user.id}/${post.id}/${Date.now()}-${i}-${safeFileName}`;

        const { error: uploadError } = await supabase.storage
          .from("post-media")
          .upload(filePath, file, {
            contentType: file.type,
            upsert: false,
          });

        if (uploadError) throw uploadError;

        uploadedPaths.push(filePath);

        newMediaRows.push({
          post_id: post.id,
          user_id: user.id,
          file_name: file.name,
          file_path: filePath,
          file_type: file.type,
          file_size: file.size,
        });
      }

      // 2. Сохраняем информацию о новых файлах
      if (newMediaRows.length > 0) {
        const { data, error: insertError } = await supabase
          .from("post_media")
          .insert(newMediaRows)
          .select("id");

        if (insertError) throw insertError;

        insertedMediaIds = (data || []).map((item) => item.id);
      }

      // 3. Обновляем текст публикации
      const { error: updateError } = await supabase
        .from("posts")
        .update({
          content: text,
          updated_at: new Date().toISOString(),
        })
        .eq("id", post.id)
        .eq("user_id", user.id);

      if (updateError) throw updateError;

      // 4. Удаляем файлы, отмеченные пользователем
      const mediaToRemove = post.media.filter((file) =>
        removedMediaIds.includes(file.id)
      );

      if (mediaToRemove.length > 0) {
        const pathsToRemove = mediaToRemove.map(
          (file) => file.file_path
        );

        const { error: storageError } = await supabase.storage
          .from("post-media")
          .remove(pathsToRemove);

        if (storageError) throw storageError;

        const { error: dbError } = await supabase
          .from("post_media")
          .delete()
          .in("id", mediaToRemove.map((file) => file.id));

        if (dbError) throw dbError;
      }

      setIsEditing(false);
      setSelectedFiles([]);
      setRemovedMediaIds([]);

      await onPostUpdated();

    } catch (error) {
      console.error("Ошибка редактирования публикации:", error);

      // Удаляем новые записи и файлы, если сохранение завершилось ошибкой
      if (insertedMediaIds.length > 0) {
        const { error: rollbackDbError } = await supabase
          .from("post_media")
          .delete()
          .in("id", insertedMediaIds);

        if (rollbackDbError) {
          console.error("Ошибка отмены добавления файлов:", rollbackDbError);
        }
      }

      if (uploadedPaths.length > 0) {
        const { error: rollbackStorageError } = await supabase.storage
          .from("post-media")
          .remove(uploadedPaths);

        if (rollbackStorageError) {
          console.error("Ошибка удаления новых файлов:", rollbackStorageError);
        }
      }

      alert(
        error instanceof Error
          ? error.message
          : "Не удалось сохранить изменения."
      );

    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePost() {
    const confirmed = window.confirm(
      "Удалить эту публикацию? Это действие нельзя отменить."
    );

    if (!confirmed) return;

    setSaving(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user || user.id !== post.user_id) {
        throw new Error("Нет доступа к удалению этой публикации.");
      }

      // 1. Удаляем файлы из Storage
      if (post.media.length > 0) {
        const paths = post.media.map((file) => file.file_path);

        const { error: storageError } = await supabase.storage
          .from("post-media")
          .remove(paths);

        if (storageError) throw storageError;
      }

      // 2. Удаляем публикацию.
      // Связанные записи post_media удалятся через ON DELETE CASCADE.
      const { error: deleteError } = await supabase
        .from("posts")
        .delete()
        .eq("id", post.id)
        .eq("user_id", user.id);

      if (deleteError) throw deleteError;

      await onPostUpdated();

    } catch (error) {
      console.error("Ошибка удаления публикации:", error);

      alert(
        error instanceof Error
          ? error.message
          : "Не удалось удалить публикацию."
      );

    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="post-card">
<div className="post-header">
  <button
    type="button"
    className="post-author-profile"
    onClick={() => onOpenProfile(post.user_id)}
  >
    <div className="post-avatar-wrapper">
  <UserAvatar
  avatarUrl={post.authorAvatar}
  name={post.authorName || post.authorUsername}
  className="avatar"
/>

  {isUserOnline(post.user_id) && (
    <span className="post-online-indicator" />
  )}
</div>

    <div className="post-author">
      <strong>{post.authorName}</strong>
      <span>
        @{post.authorUsername} · {post.authorLevel}
      </span>
      <span>
        {postDate}
        {isEdited && (
          <span className="post-edited">
            {" "}· Изменено {editedDate}
          </span>
        )}
      </span>
    </div>
  </button>

        {isOwner && (
          <div className="post-menu-wrapper">
            <button
              className="more-button"
              aria-label="Дополнительно"
              onClick={() => setMenuOpen((prev) => !prev)}
              disabled={saving || isEditing}
            >
              <MoreHorizontal />
            </button>

            {menuOpen && (
              <>
                <div
                  className="post-menu-overlay"
                  onClick={() => setMenuOpen(false)}
                />

                <div className="post-menu">
                  <button
                    type="button"
                    onClick={startEditing}
                  >
                    <Pencil size={17} />
                    Редактировать
                  </button>

                  <button
                    type="button"
                    className="post-delete-option"
                    onClick={() => {
                      setMenuOpen(false);
                      handleDeletePost();
                    }}
                  >
                    <Trash2 size={17} />
                    Удалить
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {isEditing ? (
        <div className="post-edit-form">
          <textarea
            className="post-edit-textarea"
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            placeholder="Текст публикации..."
            disabled={saving}
          />

          <div className="post-edit-media">
            <strong>Вложения публикации</strong>

            {post.media
              .filter((file) => !removedMediaIds.includes(file.id))
              .map((file) => (
                <div className="post-edit-file" key={file.id}>
                  <span>{file.file_name}</span>

                  <button
                    type="button"
                    onClick={() => toggleMediaRemoval(file.id)}
                    disabled={saving}
                    aria-label={`Удалить ${file.file_name}`}
                  >
                    <X size={18} />
                  </button>
                </div>
              ))}

            {removedMediaIds.length > 0 && (
              <div className="post-removed-files">
                {post.media
                  .filter((file) => removedMediaIds.includes(file.id))
                  .map((file) => (
                    <div className="post-edit-file removed" key={file.id}>
                      <span>{file.file_name}</span>

                      <button
                        type="button"
                        onClick={() => toggleMediaRemoval(file.id)}
                        disabled={saving}
                      >
                        Вернуть
                      </button>
                    </div>
                  ))}
              </div>
            )}

            {selectedFiles.map((file, index) => (
              <div
                className="post-edit-file new"
                key={`${file.name}-${index}`}
              >
                <span>
                  {file.name} (
                  {(file.size / (1024 * 1024)).toFixed(2)} МБ)
                </span>

                <button
                  type="button"
                  onClick={() => removeNewFile(index)}
                  disabled={saving}
                  aria-label={`Убрать ${file.name}`}
                >
                  <X size={18} />
                </button>
              </div>
            ))}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,.pdf,.doc,.docx,.txt,.zip"
              onChange={handleEditFilesSelected}
            />

            <button
              type="button"
              className="post-edit-attach"
              onClick={() => fileInputRef.current?.click()}
              disabled={saving}
            >
              <Paperclip size={18} />
              Добавить вложения
            </button>
          </div>

          <div className="post-edit-actions">
            <button
              type="button"
              className="post-edit-cancel"
              onClick={cancelEditing}
              disabled={saving}
            >
              Отмена
            </button>

            <button
              type="button"
              className="post-edit-save"
              onClick={handleSaveEdit}
              disabled={saving || !editContent.trim()}
            >
              {saving ? "Сохранение..." : "Сохранить"}
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="post-text">{post.content}</p>

          {post.media.length > 0 && (
            <div className="post-media">
              {post.media.map((file) => {
                if (!file.url) return null;

                if (file.file_type.startsWith("image/")) {
                  return (
                    <img
                      key={file.id}
                      src={file.url}
                      alt={file.file_name}
                      className="post-media-image"
                      loading="lazy"
                    />
                  );
                }

                if (file.file_type.startsWith("video/")) {
                  return (
                    <video
                      key={file.id}
                      src={file.url}
                      controls
                      preload="metadata"
                      className="post-media-video"
                    />
                  );
                }

                return (
                  <a
                    key={file.id}
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="post-media-file"
                  >
                    <Paperclip size={20} />
                    <span>{file.file_name}</span>
                  </a>
                );
              })}
            </div>
          )}

<div className="post-actions">
          <button
  type="button"
  className={`post-action ${isLiked ? "liked" : ""}`}
  onClick={toggleLike}
  disabled={likeLoading}
>
  <Heart
    size={20}
    fill={isLiked ? "currentColor" : "none"}
  />
  {likesCount}
</button>

            <button
  type="button"
  className="post-action"
  onClick={async () => {
    const next = !commentsOpen;
    setCommentsOpen(next);

    if (next) {
      await loadComments();
    }
  }}
>
  <MessageCircle size={20} />
  {commentsCount}
</button>

            <button className="post-action share-action">
              <Share2 size={20} />
              Поделиться
            </button>
          </div>

{commentsOpen && (
  <div className="post-comments">

    <div className="comments-list">
      {commentsList.map((comment) => (
        <div className="comment-item" key={comment.id}>
          <button
  type="button"
  className="comment-avatar comment-profile-link"
  onClick={() => onOpenProfile(comment.user_id)}
>
  <UserAvatar
  avatarUrl={comment.profiles?.avatar_url || null}
  name={
    comment.profiles?.display_name ||
    comment.profiles?.username ||
    "Пользователь"
  }
  className="avatar small-avatar"
/>
</button>

          <div className="comment-content">
            <button
  type="button"
  className="comment-author-name"
  onClick={() => onOpenProfile(comment.user_id)}
>
  {comment.profiles?.display_name || "Пользователь"}
</button>

<span className="comment-author-username">
  @{comment.profiles?.username || "user"}
</span>

            {editingCommentId === comment.id ? (
              <div className="comment-edit-form">
                <textarea
                  value={editingCommentText}
                  onChange={(e) =>
                    setEditingCommentText(e.target.value)
                  }
                />

                <button
                  type="button"
                  onClick={() => updateComment(comment.id)}
                  disabled={commentLoading}
                >
                  Сохранить
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditingCommentId(null);
                    setEditingCommentText("");
                  }}
                >
                  Отмена
                </button>
              </div>
            ) : (
              <p>{comment.content}</p>
            )}

            <span className="comment-date">
              {new Date(comment.created_at).toLocaleString("ru-RU")}
            </span>

            {comment.user_id === currentUserId &&
              editingCommentId !== comment.id && (
                <div className="comment-actions">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCommentId(comment.id);
                      setEditingCommentText(comment.content);
                    }}
                  >
                    Редактировать
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteComment(comment.id)}
                    disabled={commentLoading}
                  >
                    Удалить
                  </button>
                </div>
              )}
          </div>
        </div>
      ))}
    </div>

    <div className="comment-form">
      <textarea
        value={commentText}
        onChange={(e) => setCommentText(e.target.value)}
        placeholder="Напишите комментарий..."
        disabled={commentLoading}
      />

      <button
        type="button"
        onClick={addComment}
        disabled={commentLoading || !commentText.trim()}
      >
        Отправить
      </button>
    </div>

  </div>
)}

        </>
      )}
    </article>
  );
}

function Feed({
  posts,
  onPostCreated,
  currentUserId,
  onPostUpdated,
  onOpenProfile,
  isUserOnline,
}: {
  posts: Post[];
  onPostCreated: () => void;
  currentUserId: string;
  onPostUpdated: () => Promise<void>;
  onOpenProfile: (userId: string) => void;
  isUserOnline: (userId: string) => boolean;
}) {
  return (
    <main className="feed">
      <CreatePost onPostCreated={onPostCreated} />

      {posts.map((post) => (
        <PostCard
          post={post}
          key={post.id}
          currentUserId={currentUserId}
          onPostUpdated={onPostUpdated}
          onOpenProfile={onOpenProfile}
          isUserOnline={isUserOnline}
        />
      ))}
    </main>
  );
}


type SuggestedUser = {
  id: string;
  display_name: string;
  username: string;
  avatar_url: string | null;
  professional_level: string | null;
};

function RightSidebar({
  currentUserId,
  onOpenProfile,
}: {
  currentUserId: string;
  onOpenProfile: (userId: string) => void;
}) {
  const [suggestions, setSuggestions] = useState<SuggestedUser[]>([]);
  const [sentRequests, setSentRequests] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSuggestions() {
      setLoading(true);

      const { data: allProfiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url, professional_level")
        .neq("id", currentUserId)
        .limit(50);

      if (profilesError) {
        console.error("Ошибка загрузки пользователей:", profilesError);
        setLoading(false);
        return;
      }

      const { data: relations, error: relationsError } = await supabase
        .from("friendships")
        .select("requester_id, addressee_id, status")
        .or(
          `requester_id.eq.${currentUserId},addressee_id.eq.${currentUserId}`
        );

      if (relationsError) {
        console.error("Ошибка загрузки связей:", relationsError);
        setLoading(false);
        return;
      }

      const excludedIds = new Set<string>();

      relations?.forEach((relation) => {
        excludedIds.add(relation.requester_id);
        excludedIds.add(relation.addressee_id);
      });

      setSuggestions(
        (allProfiles || [])
          .filter((user) => !excludedIds.has(user.id))
          .slice(0, 5)
      );

      setLoading(false);
    }

    loadSuggestions();
  }, [currentUserId]);

  async function sendFriendRequest(userId: string) {
    const { error } = await supabase.from("friendships").insert({
      requester_id: currentUserId,
      addressee_id: userId,
      status: "pending",
    });

    if (error) {
      console.error("Ошибка отправки заявки:", error);
      alert("Не удалось отправить заявку.");
      return;
    }

    setSentRequests((prev) => [...prev, userId]);
  }

  return (
    <aside className="right-sidebar">
      <section className="right-card">
        <h3>Кого можно добавить</h3>

        {loading ? (
          <p>Загрузка...</p>
        ) : suggestions.length === 0 ? (
          <p>Пока нет новых рекомендаций.</p>
        ) : (
          suggestions.map((user) => (
            <div className="suggestion" key={user.id}>
              <div
  onClick={() => onOpenProfile(user.id)}
  style={{ cursor: "pointer" }}
>
  <UserAvatar
    avatarUrl={user.avatar_url}
    name={user.display_name || user.username}
    className="avatar small-avatar suggestion-avatar"
  />
</div>

              <div>
                <strong
  onClick={() => onOpenProfile(user.id)}
  style={{ cursor: "pointer" }}
>
  {user.display_name || user.username}
</strong>
                <span>{user.professional_level || "Участник"}</span>

                {sentRequests.includes(user.id) ? (
                  <button disabled>Заявка отправлена</button>
                ) : (
                  <button onClick={() => sendFriendRequest(user.id)}>
                    Добавить в друзья
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </section>

      <section className="right-card">
        <h3>Популярные сообщества</h3>

        <div className="community">
          <Code2 />
          <div>
            <strong>Frontend-разработка</strong>
            <span>IT-сообщество</span>
          </div>
        </div>

        <div className="community">
          <Code2 />
          <div>
            <strong>Python Community</strong>
            <span>Программирование</span>
          </div>
        </div>
      </section>
    </aside>
  );
}

function MobileNavigation({
  currentPage,
  onNavigate,
}: {
  currentPage: string;
  onNavigate: (page: string) => void;
}) {
  return (
    <nav className="mobile-navigation">
      <a
        href="#"
        className={`mobile-nav-link ${
          currentPage === "home" ? "active" : ""
        }`}
        onClick={(e) => {
          e.preventDefault();
          onNavigate("home");
        }}
      >
        <Home />
        <span>Главная</span>
      </a>

      <a href="#" className="mobile-nav-link">
        <Users />
        <span>Сообщества</span>
      </a>

      <a href="#" className="mobile-nav-link create-mobile">
        <span className="plus-circle">+</span>
        <span>Создать</span>
      </a>

      <a
  href="#"
  className={`mobile-nav-link ${
    currentPage === "messages" ? "active" : ""
  }`}
  onClick={(e) => {
    e.preventDefault();
    onNavigate("messages");
  }}
>
  <MessageCircle />
  <span>Сообщения</span>
</a>

      <a
        href="#"
        className={`mobile-nav-link ${
          currentPage === "profile" ? "active" : ""
        }`}
        onClick={(e) => {
          e.preventDefault();
          onNavigate("profile");
        }}
      >
        <UserRound />
        <span>Профиль</span>
      </a>
    </nav>
  );
}

function App() {
  const [currentPage, setCurrentPage] = useState("home");
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [viewedUserId, setViewedUserId] = useState<string | null>(null);
  const [viewedProfile, setViewedProfile] = useState<UserProfile | null>(null);
  const [userPresence, setUserPresence] = useState<
  Record<string, string | null>
>({});

const [presenceNow, setPresenceNow] = useState(Date.now());
  

  // Загружаем публикации вместе с авторами и вложениями
  async function loadPosts() {
    const { data: postRows, error } = await supabase

  .from("posts")
  .select("id, user_id, content, created_at, updated_at")
  .order("created_at", { ascending: false });

    if (error) {
      console.error("Ошибка загрузки публикаций:", error.message);
      return;
    }

    if (!postRows || postRows.length === 0) {
      setPosts([]);
      return;
    }

    const userIds = [...new Set(postRows.map((post) => post.user_id))];
    const postIds = postRows.map((post) => post.id);

    // Загружаем авторов
    const { data: authorsData, error: authorsError } = await supabase
      .from("profiles")
      .select("id, display_name, username, avatar_url, professional_level")
      .in("id", userIds);

    if (authorsError) {
      console.error("Ошибка загрузки авторов:", authorsError.message);
      return;
    }

    // Загружаем сведения о вложениях
    const { data: mediaRows, error: mediaError } = await supabase
      .from("post_media")
      .select("id, post_id, file_name, file_path, file_type, file_size")
      .in("post_id", postIds);

    if (mediaError) {
      console.error("Ошибка загрузки вложений:", mediaError.message);
      return;
    }

    // Создаём временные ссылки для файлов из приватного Storage
    const formattedMedia: PostMedia[] = await Promise.all(
      (mediaRows || []).map(async (file) => {
        const { data, error: urlError } = await supabase.storage
          .from("post-media")
          .createSignedUrl(file.file_path, 3600);

        if (urlError) {
          console.error(
            `Ошибка получения ссылки для ${file.file_name}:`,
            urlError.message
          );
        }

        return {
          ...file,
          file_size: Number(file.file_size),
          url: data?.signedUrl || "",
        };
      })
    );

    // Собираем публикации
    const formattedPosts: Post[] = (postRows as PostRow[]).map((post) => {
      const author = authorsData?.find(
        (item) => item.id === post.user_id
      );

      return {
        ...post,
        updated_at: post.updated_at,
        authorName: author?.display_name || "Пользователь",
        authorUsername: author?.username || "user",
        authorAvatar: author?.avatar_url || null,
        authorLevel: author?.professional_level || "Новичок",
        likes: 0,
        comments: 0,
        media: formattedMedia.filter(
          (file) => file.post_id === post.id
        ),
      };
    });

    setPosts(formattedPosts);
  }

  // Проверяем авторизацию
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setAuthLoading(false);
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error("Ошибка проверки сессии:", error.message);
      }

      setSession(data.session);
      setAuthLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Загружаем публикации после восстановления авторизации
  useEffect(() => {
    if (!session?.user.id) {
      setPosts([]);
      return;
    }

    loadPosts();
  }, [session?.user.id]);

  // Обновляем время последней активности пользователя
useEffect(() => {
  if (!session?.user.id) return;

  const updateLastSeen = async () => {
    const { error } = await supabase
      .from("profiles")
      .update({
        last_seen: new Date().toISOString(),
      })
      .eq("id", session.user.id);

    if (error) {
      console.error("Ошибка обновления активности:", error.message);
    }
  };

  updateLastSeen();

  const interval = setInterval(updateLastSeen, 30000);

  return () => clearInterval(interval);
}, [session?.user.id]);

useEffect(() => {
  const interval = setInterval(() => {
    setPresenceNow(Date.now());
  }, 15000);

  return () => clearInterval(interval);
}, []);

// Загружаем время последней активности пользователей
useEffect(() => {
  if (!session?.user.id) return;

  async function loadPresence() {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, last_seen");

    if (error) {
      console.error("Ошибка загрузки онлайна:", error.message);
      return;
    }

    const presence: Record<string, string | null> = {};

    (data || []).forEach((user) => {
      presence[user.id] = user.last_seen;
    });

    setUserPresence(presence);
  }

  loadPresence();

  const channel = supabase
    .channel("user-presence")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "profiles",
      },
      () => {
        loadPresence();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}, [session?.user.id]);

  // Загружаем профиль пользователя
  useEffect(() => {
    if (!session?.user.id) {
      setProfile(null);
      return;
    }

    let active = true;

    async function loadProfile() {
      const { data, error } = await supabase
        .from("profiles")
        .select(`
          display_name,
          username,
          avatar_url,
          cover_url,
          bio,
          location,
          skills,
          professional_level,
          created_at
        `)
        .eq("id", session!.user.id)
        .single();

      if (!active) return;

      if (error) {
        console.error("Ошибка загрузки профиля:", error.message);
        return;
      }

      const [
        { count: followersCount, error: followersError },
        { count: followingCount, error: followingError },
      ] = await Promise.all([
        supabase
          .from("follows")
          .select("id", { count: "exact", head: true })
          .eq("following_id", session!.user.id),

        supabase
          .from("follows")
          .select("id", { count: "exact", head: true })
          .eq("follower_id", session!.user.id),
      ]);

      if (!active) return;

      if (followersError) {
        console.error(
          "Ошибка загрузки подписчиков:",
          followersError.message
        );
      }

      if (followingError) {
        console.error(
          "Ошибка загрузки подписок:",
          followingError.message
        );
      }

      setProfile({
        ...data,
        followers_count: followersCount ?? 0,
        following_count: followingCount ?? 0,
      });
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, [session?.user.id, currentPage]);

  useEffect(() => {
  if (!session?.user.id || !viewedUserId) {
    setViewedProfile(null);
    return;
  }

  let active = true;

  async function loadViewedProfile() {
    const { data, error } = await supabase
      .from("profiles")
      .select(`
        display_name,
        username,
        avatar_url,
        cover_url,
        bio,
        location,
        skills,
        professional_level,
        created_at
      `)
      .eq("id", viewedUserId)
      .single();

    if (!active) return;

    if (error) {
      console.error("Ошибка загрузки чужого профиля:", error.message);
      setViewedProfile(null);
      return;
    }

    const [
      { count: followersCount },
      { count: followingCount },
    ] = await Promise.all([
      supabase
        .from("follows")
        .select("id", { count: "exact", head: true })
        .eq("following_id", viewedUserId),

      supabase
        .from("follows")
        .select("id", { count: "exact", head: true })
        .eq("follower_id", viewedUserId),
    ]);

    if (!active) return;

    setViewedProfile({
      ...data,
      followers_count: followersCount ?? 0,
      following_count: followingCount ?? 0,
    });
  }

  loadViewedProfile();

  return () => {
    active = false;
  };
}, [session?.user.id, viewedUserId]);

// Открытие профиля пользователя
function openUserProfile(userId: string) {
  if (userId === session?.user.id) {
    setViewedUserId(null);
  } else {
    setViewedUserId(userId);
  }

  setCurrentPage("profile");
}

function isUserOnline(userId: string) {
  const lastSeen = userPresence[userId];

  if (!lastSeen) return false;

  return presenceNow - new Date(lastSeen).getTime() < 60000;
}

  // Выход из аккаунта
  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Ошибка выхода:", error.message);
    }
  }

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#356AE6",
          fontFamily: "Onest, sans-serif",
        }}
      >
        Загрузка...
      </div>
    );
  }

  if (!session) {
    return <Auth />;
  }

  return (
    <>
      <Header
        displayName={profile?.display_name || "Пользователь"}
        avatarUrl={profile?.avatar_url || null}
        onSignOut={handleSignOut}
        onOpenProfile={() => openUserProfile(session.user.id)}
        currentUserId={session.user.id}
        onOpenUserProfile={openUserProfile}
      />

      <div
        className={`page-layout ${
          currentPage === "profile" ? "profile-page-layout" : ""
        }`}
      >
        <Sidebar
          currentPage={currentPage}
          onNavigate={(page) => {
            if (page === "profile") {
              setViewedUserId(null);
            }

  setCurrentPage(page);
}}
        />

        {currentPage === "home" ? (
          <>
            <Feed
  posts={posts}
  onPostCreated={loadPosts}
  currentUserId={session.user.id}
  onPostUpdated={loadPosts}
  onOpenProfile={openUserProfile}
  isUserOnline={isUserOnline}
/>
<RightSidebar
  currentUserId={session.user.id}
  onOpenProfile={openUserProfile}
/>
          </>
        ) : currentPage === "settings" ? (
          <ProfileSettings
            profile={profile}
            onCancel={() => setCurrentPage("profile")}
            onSave={() => setCurrentPage("profile")}
          />
        ) : currentPage === "messages" ? (
          <Messages currentUserId={session.user.id}
          onOpenProfile={openUserProfile}
          />

) : currentPage === "profile" ? (
  viewedUserId ? (
    viewedProfile ? (
      <Profile
        currentUserId={session.user.id}
        profileUserId={viewedUserId}
        isOwnProfile={false}
        displayName={viewedProfile.display_name || "Пользователь"}
        username={viewedProfile.username || "user"}
        avatarUrl={viewedProfile.avatar_url || null}
        coverUrl={viewedProfile.cover_url || null}
        bio={viewedProfile.bio || ""}
        location={viewedProfile.location || null}
        skills={viewedProfile.skills || []}
        professionalLevel={viewedProfile.professional_level || "Новичок"}
        createdAt={viewedProfile.created_at || null}
        followersCount={viewedProfile.followers_count || 0}
        followingCount={viewedProfile.following_count || 0}
        isOnline={isUserOnline(viewedUserId)}
        lastSeen={userPresence[viewedUserId] ?? null}
        onOpenProfile={openUserProfile}
        onEdit={() => {}}
      >
        {posts
          .filter((post) => post.user_id === viewedUserId)
          .map((post) => (
            <PostCard
              post={post}
              key={post.id}
              currentUserId={session.user.id}
              onPostUpdated={loadPosts}
              onOpenProfile={openUserProfile}
              isUserOnline={isUserOnline}
            />
          ))}
      </Profile>
    ) : (
      <p>Загрузка профиля...</p>
    )
  ) : (
    <Profile
      currentUserId={session.user.id}
      profileUserId={session.user.id}
      isOwnProfile={true}
      displayName={profile?.display_name || "Пользователь"}
      username={profile?.username || "user"}
      avatarUrl={profile?.avatar_url || null}
      coverUrl={profile?.cover_url || null}
      bio={profile?.bio || ""}
      location={profile?.location || null}
      skills={profile?.skills || []}
      professionalLevel={profile?.professional_level || "Новичок"}
      createdAt={profile?.created_at || null}
      followersCount={profile?.followers_count || 0}
      followingCount={profile?.following_count || 0}
      isOnline={isUserOnline(session.user.id)}
      lastSeen={userPresence[session.user.id] ?? null}
      onOpenProfile={openUserProfile}
      onEdit={() => setCurrentPage("settings")}
    >
      {posts
        .filter((post) => post.user_id === session.user.id)
        .map((post) => (
          <PostCard
            post={post}
            key={post.id}
            currentUserId={session.user.id}
            onPostUpdated={loadPosts}
            onOpenProfile={openUserProfile}
            isUserOnline={isUserOnline}
          />
        ))}
    </Profile>
  )
) : null}
      </div>

      <MobileNavigation
        currentPage={currentPage}
        onNavigate={(page) => {
  if (page === "profile") {
    setViewedUserId(null);
  }

  setCurrentPage(page);
}}
      />
    </>
  );
}

export default App;
