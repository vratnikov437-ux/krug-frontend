import { type FormEvent, type ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  MessageCircle,
  Plus,
  Search,
  Send,
  Users,
  X,
  Check,
  MoreHorizontal,
  Pencil,
  Trash2,
  Settings,
  Camera,
  UserMinus,
  Paperclip
} from "lucide-react";
import { supabase } from "./lib/supabase";
import "./Messages.css";

type Profile = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
};

type ConversationMember = {
  conversation_id: string;
  user_id: string;
  role: string;
};

type Conversation = {
  id: string;
  type: "direct" | "group";
  title: string | null;
  avatar_url: string | null;
  created_by: string;
  created_at: string;
  members: Profile[];
  lastMessage?: string;
};

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  edited_at?: string | null;
};

type MessageMedia = {
  id: string;
  message_id: string;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  url?: string;
};

type MessageWithProfile = Message & {
  sender?: Profile;
  media?: MessageMedia[];
};

type MessagesProps = {
  currentUserId: string;
  onOpenProfile: (userId: string) => void;
};

const getProfileName = (profile?: Profile) =>
  profile?.display_name || profile?.username || "Пользователь";

const getInitial = (name: string) => name.trim().charAt(0).toUpperCase() || "?";

const formatDateSeparator = (value: string) => {
  const date = new Date(value);
  const today = new Date();

  const dateKey = (d: Date) =>
    `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

  const messageDate = dateKey(date);
  const todayDate = dateKey(today);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayDate = dateKey(yesterday);

  if (messageDate === todayDate) return "Сегодня";
  if (messageDate === yesterdayDate) return "Вчера";

  return date.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

export default function Messages({
  currentUserId,
  onOpenProfile,
}: MessagesProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] =
    useState<Conversation | null>(null);
  const [messages, setMessages] = useState<MessageWithProfile[]>([]);
  const [messageText, setMessageText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [modal, setModal] = useState<"direct" | "group" | null>(null);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<Profile[]>([]);
  const [groupTitle, setGroupTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [openMessageMenu, setOpenMessageMenu] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [groupTitleDraft, setGroupTitleDraft] = useState("");
  const [addingUsers, setAddingUsers] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const groupAvatarInputRef = useRef<HTMLInputElement>(null);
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

function removeSelectedFile(index: number) {
  setSelectedFiles((prev) =>
    prev.filter((_, i) => i !== index)
  );
}

  const loadConversations = useCallback(async () => {
    setLoading(true);

    const { data: ownMemberships, error: membershipError } = await supabase
      .from("conversation_members")
      .select("conversation_id")
      .eq("user_id", currentUserId);

    if (membershipError || !ownMemberships?.length) {
      setConversations([]);
      setLoading(false);
      return;
    }

    const conversationIds = ownMemberships.map(
      (item: { conversation_id: string }) => item.conversation_id
    );

    const { data: conversationRows, error: conversationsError } =
      await supabase
        .from("conversations")
        .select("id, type, title, avatar_url, created_by, created_at")
        .in("id", conversationIds)
        .order("created_at", { ascending: false });

    if (conversationsError || !conversationRows) {
      setLoading(false);
      return;
    }

    const { data: memberRows } = await supabase
      .from("conversation_members")
      .select("conversation_id, user_id, role")
      .in("conversation_id", conversationIds);

    const members = (memberRows || []) as ConversationMember[];
    const userIds = [...new Set(members.map((member) => member.user_id))];

    const { data: profileRows } = await supabase
      .from("profiles")
      .select("id, display_name, username, avatar_url")
      .in("id", userIds);

    const profiles = (profileRows || []) as Profile[];

    const result: Conversation[] = conversationRows.map((conversation) => ({
      ...conversation,
      type: conversation.type as "direct" | "group",
      members: members
        .filter((member) => member.conversation_id === conversation.id)
        .map((member) => profiles.find((profile) => profile.id === member.user_id))
        .filter((profile): profile is Profile => Boolean(profile)),
    }));

    setConversations(result);

    setSelectedConversation((current) => {
      if (!current) return null;
      return result.find((item) => item.id === current.id) || null;
    });

    setLoading(false);
  }, [currentUserId]);


const loadMessages = useCallback(async (conversationId: string) => {
  const { data, error } = await supabase
    .from("messages")
    .select("id, conversation_id, sender_id, content, created_at, edited_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error || !data) {
    setMessages([]);
    return;
  }

  const rows = data as Message[];
  const senderIds = [...new Set(rows.map((item) => item.sender_id))];
  const messageIds = rows.map((item) => item.id);

  let profiles: Profile[] = [];

  if (senderIds.length) {
    const { data: profileRows } = await supabase
      .from("profiles")
      .select("id, display_name, username, avatar_url")
      .in("id", senderIds);

    profiles = (profileRows || []) as Profile[];
  }

  let mediaRows: MessageMedia[] = [];

  if (messageIds.length) {
    const { data: mediaData, error: mediaError } = await supabase
      .from("message_media")
      .select("id, message_id, file_name, file_path, file_type, file_size")
      .in("message_id", messageIds);

    if (mediaError) {
      console.error("Ошибка загрузки вложений:", mediaError);
    } else {
      mediaRows = (mediaData || []) as MessageMedia[];
    }
  }

  const messagesWithMedia = await Promise.all(
    rows.map(async (message) => {
      const messageMedia = mediaRows.filter(
        (item) => item.message_id === message.id
      );

      const mediaWithUrls = await Promise.all(
        messageMedia.map(async (file) => {
          const { data: signedData, error: signedError } =
            await supabase.storage
              .from("message-media")
              .createSignedUrl(file.file_path, 3600);

          if (signedError) {
            console.error(
              `Ошибка получения ссылки для ${file.file_name}:`,
              signedError
            );
          }

          return {
            ...file,
            url: signedData?.signedUrl,
          };
        })
      );

      return {
        ...message,
        sender: profiles.find(
          (profile) => profile.id === message.sender_id
        ),
        media: mediaWithUrls,
      };
    })
  );

  setMessages(messagesWithMedia);
}, []);


  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!selectedConversation) {
      setMessages([]);
      return;
    }

    void loadMessages(selectedConversation.id);

    const channel = supabase
      .channel(`messages-${selectedConversation.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${selectedConversation.id}`,
        },
        () => {
          void loadMessages(selectedConversation.id);
          void loadConversations();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [selectedConversation, loadMessages, loadConversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const query = search.trim();

    if (!query) {
      setSearchResults([]);
      return;
    }

    const findUsers = async () => {
      const safeQuery = query.replace(/[,%()_*]/g, " ").trim();

      if (!safeQuery) {
        setSearchResults([]);
        return;
      }

      const { data } = await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .neq("id", currentUserId)
        .or(
          `display_name.ilike.%${safeQuery}%,username.ilike.%${safeQuery}%`
        )
        .limit(10);

      setSearchResults((data || []) as Profile[]);
    };

    void findUsers();
  }, [search, currentUserId]);


const openDirectChat = async (profile: Profile) => {
  const existing = conversations.find(
    (conversation) =>
      conversation.type === "direct" &&
      conversation.members.some((member) => member.id === profile.id) &&
      conversation.members.some((member) => member.id === currentUserId)
  );

  if (existing) {
    setSelectedConversation(existing);
    setModal(null);
    setSearch("");
    return;
  }

  setCreating(true);

  const conversationId = crypto.randomUUID();

  const { error } = await supabase
    .from("conversations")
    .insert({
      id: conversationId,
      type: "direct",
      created_by: currentUserId,
    });

  if (error) {
    console.error("Ошибка создания диалога:", error);
    alert("Не удалось создать диалог. Подробности смотрите в консоли.");
    setCreating(false);
    return;
  }

  const { error: membersError } = await supabase
    .from("conversation_members")
    .insert([
      {
        conversation_id: conversationId,
        user_id: currentUserId,
        role: "member",
      },
      {
        conversation_id: conversationId,
        user_id: profile.id,
        role: "member",
      },
    ]);

  if (membersError) {
    console.error("Ошибка добавления участников:", membersError);
    alert("Не удалось добавить участников диалога.");
    setCreating(false);
    return;
  }

  const newConversation: Conversation = {
    id: conversationId,
    type: "direct",
    title: null,
    avatar_url: null,
    created_by: currentUserId,
    created_at: new Date().toISOString(),
    members: [
      {
        id: currentUserId,
        display_name: "Вы",
        username: null,
        avatar_url: null,
      },
      profile,
    ],
  };

  setConversations((current) => [newConversation, ...current]);
  setSelectedConversation(newConversation);
  setModal(null);
  setSearch("");
  setCreating(false);
};


const createGroup = async () => {
  const title = groupTitle.trim();

  if (!title || selectedUsers.length === 0 || creating) return;

  setCreating(true);

  const conversationId = crypto.randomUUID();

  const { error } = await supabase
    .from("conversations")
    .insert({
      id: conversationId,
      type: "group",
      title,
      created_by: currentUserId,
    });

  if (error) {
    console.error("Ошибка создания группы:", error);
    alert("Не удалось создать группу.");
    setCreating(false);
    return;
  }

  const userIds = [
    currentUserId,
    ...selectedUsers.map((profile) => profile.id),
  ];

  const { error: membersError } = await supabase
    .from("conversation_members")
    .insert(
      userIds.map((userId) => ({
        conversation_id: conversationId,
        user_id: userId,
        role: userId === currentUserId ? "admin" : "member",
      }))
    );

  if (membersError) {
    console.error("Ошибка добавления участников группы:", membersError);
    alert("Не удалось добавить участников группы.");
    setCreating(false);
    return;
  }

  const newConversation: Conversation = {
    id: conversationId,
    type: "group",
    title,
    avatar_url: null,
    created_by: currentUserId,
    created_at: new Date().toISOString(),
    members: [
      {
        id: currentUserId,
        display_name: "Вы",
        username: null,
        avatar_url: null,
      },
      ...selectedUsers,
    ],
  };

  setConversations((current) => [newConversation, ...current]);
  setSelectedConversation(newConversation);
  setModal(null);
  setSearch("");
  setSelectedUsers([]);
  setGroupTitle("");
  setCreating(false);
};

const isGroupCreator =
  selectedConversation?.created_by === currentUserId;

const openGroupSettings = () => {
  if (!selectedConversation || selectedConversation.type !== "group") return;

  setGroupTitleDraft(selectedConversation.title || "");
  setSearch("");
  setSelectedUsers([]);
  setSettingsOpen(true);
};

const saveGroupTitle = async () => {
  if (!selectedConversation || !isGroupCreator) return;

  const title = groupTitleDraft.trim();

  if (!title) {
    alert("Название группы не может быть пустым.");
    return;
  }

  setSavingSettings(true);

  const { error } = await supabase
    .from("conversations")
    .update({ title })
    .eq("id", selectedConversation.id);

  if (error) {
    console.error("Ошибка изменения названия:", error);
    alert("Не удалось изменить название группы.");
    setSavingSettings(false);
    return;
  }

  const updated = { ...selectedConversation, title };

  setSelectedConversation(updated);
  setConversations((current) =>
    current.map((item) => item.id === updated.id ? updated : item)
  );

  setSavingSettings(false);
};

const uploadGroupAvatar = async (
  event: ChangeEvent<HTMLInputElement>
) => {
  const file = event.target.files?.[0];

  if (!file || !selectedConversation || !isGroupCreator) return;

  if (!file.type.startsWith("image/")) {
    alert("Выберите изображение.");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    alert("Размер изображения не должен превышать 5 МБ.");
    return;
  }

  setSavingSettings(true);

const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";

const path = `${currentUserId}/groups/${selectedConversation.id}/avatar-${Date.now()}.${extension}`;

const { error: uploadError } = await supabase.storage
  .from("profile-media")
  .upload(path, file);

  if (uploadError) {
    console.error("Ошибка загрузки аватарки:", uploadError);
    alert("Не удалось загрузить аватарку группы.");
    setSavingSettings(false);
    event.target.value = "";
    return;
  }

  const { data } = supabase.storage
    .from("profile-media")
    .getPublicUrl(path);

  const avatarUrl = `${data.publicUrl}?t=${Date.now()}`;

  const { error } = await supabase
    .from("conversations")
    .update({ avatar_url: avatarUrl })
    .eq("id", selectedConversation.id);

  if (error) {
    console.error("Ошибка сохранения аватарки:", error);
    alert("Файл загружен, но не удалось сохранить аватарку группы.");
    setSavingSettings(false);
    event.target.value = "";
    return;
  }

  const updated = { ...selectedConversation, avatar_url: avatarUrl };

  setSelectedConversation(updated);
  setConversations((current) =>
    current.map((item) => item.id === updated.id ? updated : item)
  );

  setSavingSettings(false);
  event.target.value = "";
};

const deleteGroupAvatar = async () => {
  if (!selectedConversation || !isGroupCreator) return;

  if (!window.confirm("Удалить аватарку группы?")) return;

  setSavingSettings(true);

  const { error } = await supabase
    .from("conversations")
    .update({ avatar_url: null })
    .eq("id", selectedConversation.id);

  if (error) {
    console.error(error);
    alert("Не удалось удалить аватарку.");
    setSavingSettings(false);
    return;
  }

  const updated = { ...selectedConversation, avatar_url: null };

  setSelectedConversation(updated);
  setConversations((current) =>
    current.map((item) => item.id === updated.id ? updated : item)
  );

  setSavingSettings(false);
};

const addGroupMembers = async () => {
  if (!selectedConversation || !isGroupCreator || selectedUsers.length === 0) {
    return;
  }

  setAddingUsers(true);

  const { error } = await supabase
    .from("conversation_members")
    .insert(
      selectedUsers.map((profile) => ({
        conversation_id: selectedConversation.id,
        user_id: profile.id,
        role: "member",
      }))
    );

  if (error) {
    console.error("Ошибка добавления участников:", error);
    alert("Не удалось добавить участников.");
    setAddingUsers(false);
    return;
  }

  const updated = {
    ...selectedConversation,
    members: [...selectedConversation.members, ...selectedUsers],
  };

  setSelectedConversation(updated);
  setConversations((current) =>
    current.map((item) => item.id === updated.id ? updated : item)
  );

  setSelectedUsers([]);
  setSearch("");
  setAddingUsers(false);
};

const removeGroupMember = async (profile: Profile) => {
  if (!selectedConversation || !isGroupCreator) return;

  if (profile.id === currentUserId) {
    alert("Создателя группы нельзя исключить.");
    return;
  }

  if (!window.confirm(`Исключить ${getProfileName(profile)} из группы?`)) {
    return;
  }

  const { error } = await supabase
    .from("conversation_members")
    .delete()
    .eq("conversation_id", selectedConversation.id)
    .eq("user_id", profile.id);

  if (error) {
    console.error("Ошибка исключения участника:", error);
    alert("Не удалось исключить участника.");
    return;
  }

  const updated = {
    ...selectedConversation,
    members: selectedConversation.members.filter(
      (member) => member.id !== profile.id
    ),
  };

  setSelectedConversation(updated);
  setConversations((current) =>
    current.map((item) => item.id === updated.id ? updated : item)
  );
};

const deleteGroup = async () => {
  if (!selectedConversation || !isGroupCreator) return;

  if (!window.confirm("Удалить группу? Это действие нельзя отменить.")) {
    return;
  }

  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", selectedConversation.id);

  if (error) {
    console.error("Ошибка удаления группы:", error);
    alert("Не удалось удалить группу.");
    return;
  }

  setConversations((current) =>
    current.filter((item) => item.id !== selectedConversation.id)
  );

  setSelectedConversation(null);
  setSettingsOpen(false);
  setMessages([]);
};

const saveMessage = async (messageId: string) => {
  const content = editingText.trim();

  if (!content) return;

  const { error } = await supabase
    .from("messages")
    .update({
      content,
      edited_at: new Date().toISOString(),
    })
    .eq("id", messageId)
    .eq("sender_id", currentUserId);

  if (error) {
    console.error("Ошибка редактирования сообщения:", error);
    alert("Не удалось изменить сообщение.");
    return;
  }

  setEditingMessageId(null);
  setEditingText("");
  await loadMessages(selectedConversation!.id);
};

const deleteMessage = async (messageId: string) => {
  if (!window.confirm("Удалить это сообщение?")) return;

  const { error } = await supabase
    .from("messages")
    .delete()
    .eq("id", messageId)
    .eq("sender_id", currentUserId);

  if (error) {
    console.error("Ошибка удаления сообщения:", error);
    alert("Не удалось удалить сообщение.");
    return;
  }

  setOpenMessageMenu(null);
  await loadMessages(selectedConversation!.id);
};


 
const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();

  const content = messageText.trim();

  if (
    (!content && selectedFiles.length === 0) ||
    !selectedConversation ||
    sending
  ) {
    return;
  }

  setSending(true);

  let createdMessageId: string | null = null;
  const uploadedPaths: string[] = [];

  try {
    // 1. Создаём сообщение
    const { data: message, error: messageError } = await supabase
      .from("messages")
      .insert({
        conversation_id: selectedConversation.id,
        sender_id: currentUserId,
        content,
      })
      .select("id")
      .single();

    if (messageError) throw messageError;

    createdMessageId = message.id;

    // 2. Загружаем вложения
    const mediaRows = [];

    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];

      const safeFileName = file.name.replace(
        /[^a-zA-Z0-9._-]/g,
        "_"
      );

      const filePath =
        `${currentUserId}/${message.id}/${Date.now()}-${i}-${safeFileName}`;

      const { error: uploadError } = await supabase.storage
        .from("message-media")
        .upload(filePath, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      uploadedPaths.push(filePath);

      mediaRows.push({
        message_id: message.id,
        user_id: currentUserId,
        file_name: file.name,
        file_path: filePath,
        file_type: file.type,
        file_size: file.size,
      });
    }

    // 3. Сохраняем информацию о вложениях
    if (mediaRows.length > 0) {
      const { error: mediaError } = await supabase
        .from("message_media")
        .insert(mediaRows);

      if (mediaError) throw mediaError;
    }

    // 4. Очищаем поле ввода
    setMessageText("");
    setSelectedFiles([]);

    // 5. Обновляем переписку
    await loadMessages(selectedConversation.id);
    await loadConversations();

  } catch (error) {
    console.error("Ошибка отправки сообщения:", error);

    // Удаляем загруженные файлы при ошибке
    if (uploadedPaths.length > 0) {
      const { error: cleanupError } = await supabase.storage
        .from("message-media")
        .remove(uploadedPaths);

      if (cleanupError) {
        console.error("Ошибка очистки файлов:", cleanupError);
      }
    }

    // Удаляем созданное сообщение
    if (createdMessageId) {
      const { error: deleteError } = await supabase
        .from("messages")
        .delete()
        .eq("id", createdMessageId);

      if (deleteError) {
        console.error("Ошибка удаления сообщения:", deleteError);
      }
    }

    alert(
      error instanceof Error
        ? error.message
        : "Не удалось отправить сообщение."
    );

  } finally {
    setSending(false);
  }
};


  const toggleUser = (profile: Profile) => {
    setSelectedUsers((current) =>
      current.some((item) => item.id === profile.id)
        ? current.filter((item) => item.id !== profile.id)
        : [...current, profile]
    );
  };

  const getConversationTitle = (conversation: Conversation) => {
    if (conversation.type === "group") return conversation.title || "Группа";

    const otherMember = conversation.members.find(
      (member) => member.id !== currentUserId
    );

    return getProfileName(otherMember);
  };

  const getConversationAvatar = (conversation: Conversation) => {
    if (conversation.type === "group") return null;

    return conversation.members.find(
      (member) => member.id !== currentUserId
    )?.avatar_url;
  };

  const formatTime = (date: string) =>
    new Date(date).toLocaleTimeString("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="messages-page">
      <aside
        className={`messages-sidebar ${
          selectedConversation ? "messages-sidebar--hidden-mobile" : ""
        }`}
      >
        <div className="messages-sidebar-header">
          <div>
            <h2>Сообщения</h2>
            <p>Ваши диалоги и группы</p>
          </div>

          <div className="messages-header-actions">
            <button
              className="messages-icon-button"
              title="Новое сообщение"
              onClick={() => setModal("direct")}
            >
              <Plus size={19} />
            </button>
            <button
              className="messages-icon-button"
              title="Создать группу"
              onClick={() => setModal("group")}
            >
              <Users size={18} />
            </button>
          </div>
        </div>

        <div className="messages-conversation-list">
          {loading ? (
            <div className="messages-empty">Загрузка диалогов...</div>
          ) : conversations.length === 0 ? (
            <div className="messages-empty">
              <MessageCircle size={30} />
              <span>Пока нет сообщений</span>
              <small>Начните новый диалог</small>
            </div>
          ) : (
            conversations.map((conversation) => {
              const title = getConversationTitle(conversation);
              const avatar =
  conversation.type === "group"
    ? conversation.avatar_url
    : getConversationAvatar(conversation);

              return (
                <button
                  key={conversation.id}
                  className={`messages-conversation ${
                    selectedConversation?.id === conversation.id
                      ? "active"
                      : ""
                  }`}
                  onClick={() => setSelectedConversation(conversation)}
                >
                  <div className="messages-avatar">
                    {avatar ? (
                      <img src={avatar} alt="" />
                    ) : conversation.type === "group" ? (
                      <Users size={20} />
                    ) : (
                      getInitial(title)
                    )}
                  </div>

                  <div className="messages-conversation-info">
                    <strong>{title}</strong>
                    <span>
                      {conversation.type === "group"
                        ? `${conversation.members.length} участников`
                        : "Личный диалог"}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      <section
        className={`messages-chat ${
          !selectedConversation ? "messages-chat--hidden-mobile" : ""
        }`}
      >
        {selectedConversation ? (
          <>
<header className="messages-chat-header">
  <button
    className="messages-back-button"
    onClick={() => setSelectedConversation(null)}
    title="Назад к диалогам"
  >
    <ArrowLeft size={20} />
  </button>

<div className="messages-chat-heading">
  {selectedConversation.type === "direct" ? (
    (() => {
      const partner = selectedConversation.members.find(
        (member) => member.id !== currentUserId
      );

      return (
        <button
          type="button"
          className="messages-chat-profile"
          onClick={() => partner && onOpenProfile(partner.id)}
        >
          <div className="messages-avatar messages-chat-avatar">
            {partner?.avatar_url ? (
              <img src={partner.avatar_url} alt="" />
            ) : (
              getInitial(getProfileName(partner))
            )}
          </div>

          <div className="messages-chat-profile-info">
            <strong>{getProfileName(partner)}</strong>
            <span>Личный диалог</span>
          </div>
        </button>
      );
    })()
  ) : (
    <>
      <div className="messages-avatar messages-chat-avatar">
        {selectedConversation.avatar_url ? (
          <img src={selectedConversation.avatar_url} alt="" />
        ) : (
          <Users size={20} />
        )}
      </div>
      <strong>{getConversationTitle(selectedConversation)}</strong>
      <span>{selectedConversation.members.length} участников</span>
    </>
  )}
</div>

  {selectedConversation.type === "group" && (
    <button
      type="button"
      className="messages-icon-button"
      title="Настройки группы"
onClick={() => {
  openGroupSettings();
}}
    >
      <Settings size={19} />
    </button>
  )}
</header>

            <div className="messages-list">
              {messages.length === 0 ? (
                <div className="messages-empty-chat">
                  Здесь пока нет сообщений. Напишите первым!
                </div>
              ) : (
messages.map((message, index) => {
  const own = message.sender_id === currentUserId;

  const currentDate = new Date(message.created_at).toDateString();
  const previousDate =
    index > 0
      ? new Date(messages[index - 1].created_at).toDateString()
      : null;

  const showDateSeparator = currentDate !== previousDate;

  return (
    <div className="message-date-group" key={message.id}>
      {showDateSeparator && (
        <div className="message-date-separator">
          {formatDateSeparator(message.created_at)}
        </div>
      )}

      <div className={`message-row ${own ? "message-row--own" : ""}`}>
        {!own && (
          <button
            type="button"
            className="message-author-avatar"
            onClick={() => {
              if (message.sender) onOpenProfile(message.sender.id);
            }}
            title="Открыть профиль"
          >
            {message.sender?.avatar_url ? (
              <img src={message.sender.avatar_url} alt="" />
            ) : (
              getInitial(getProfileName(message.sender))
            )}
          </button>
        )}

        <div className="message-bubble">
          {!own && (
            <button
              type="button"
              className="message-author message-author-link"
              onClick={() => {
                if (message.sender) onOpenProfile(message.sender.id);
              }}
            >
              {getProfileName(message.sender)}
            </button>
          )}

          {own && (
            <div className="message-actions">
              <button
                className="message-menu-trigger"
                onClick={() =>
                  setOpenMessageMenu(
                    openMessageMenu === message.id ? null : message.id
                  )
                }
                title="Действия"
              >
                <MoreHorizontal size={18} />
              </button>

              {openMessageMenu === message.id && (
                <div className="message-context-menu">
                  <button
                    onClick={() => {
                      setEditingMessageId(message.id);
                      setEditingText(message.content);
                      setOpenMessageMenu(null);
                    }}
                  >
                    <Pencil size={15} />
                    Редактировать
                  </button>

                  <button
                    className="message-delete-action"
                    onClick={() => void deleteMessage(message.id)}
                  >
                    <Trash2 size={15} />
                    Удалить
                  </button>
                </div>
              )}
            </div>
          )}

          {editingMessageId === message.id ? (
            <form
              className="message-edit-form"
              onSubmit={(event) => {
                event.preventDefault();
                void saveMessage(message.id);
              }}
            >
              <textarea
                value={editingText}
                onChange={(event) => setEditingText(event.target.value)}
                autoFocus
                maxLength={5000}
              />

              <div className="message-edit-actions">
                <button type="submit" disabled={!editingText.trim()}>
                  <Check size={15} />
                  Сохранить
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditingMessageId(null);
                    setEditingText("");
                  }}
                >
                  <X size={15} />
                  Отмена
                </button>
              </div>
            </form>
          ) : (
            <p>{message.content}</p>
          )}

          
{message.media && message.media.length > 0 && (
  <div className="message-media-list">
    {message.media.map((file) => (
      <div className="message-media-item" key={file.id}>
        {file.file_type.startsWith("image/") && file.url ? (
          <a href={file.url} target="_blank" rel="noreferrer">
            <img
              className="message-media-image"
              src={file.url}
              alt={file.file_name}
            />
          </a>
        ) : file.file_type.startsWith("video/") && file.url ? (
          <video
            className="message-media-video"
            src={file.url}
            controls
          />
        ) : (
          <a
            className="message-media-document"
            href={file.url}
            target="_blank"
            rel="noreferrer"
            download={file.file_name}
          >
            <Paperclip size={18} />
            <span>{file.file_name}</span>
          </a>
        )}
      </div>
    ))}
  </div>
)}


          {message.edited_at && (
            <span className="message-edited-label">Изменено</span>
          )}

          <time>{formatTime(message.created_at)}</time>
        </div>
      </div>
    </div>
  );
})
              )}
              <div ref={messagesEndRef} />
            </div>

            <form className="messages-compose-wrapper" onSubmit={sendMessage}>
  {selectedFiles.length > 0 && (
    <div className="messages-selected-files">
      {selectedFiles.map((file, index) => (
        <div
          className="messages-selected-file"
          key={`${file.name}-${index}`}
        >
          <span>
            {file.name} ({(file.size / (1024 * 1024)).toFixed(2)} МБ)
          </span>

          <button
            type="button"
            onClick={() => removeSelectedFile(index)}
            disabled={sending}
            aria-label={`Удалить ${file.name}`}
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  )}

  <div className="messages-compose">
    <input
      ref={fileInputRef}
      type="file"
      multiple
      hidden
      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,.pdf,.doc,.docx,.txt,.zip"
      onChange={handleFilesSelected}
    />

    <button
      type="button"
      className="messages-attach-button"
      onClick={() => fileInputRef.current?.click()}
      disabled={sending}
      title="Прикрепить файл"
    >
      <Paperclip size={20} />
    </button>

    <input
      value={messageText}
      onChange={(event) => setMessageText(event.target.value)}
      placeholder="Напишите сообщение..."
      maxLength={5000}
    />

    <button
      type="submit"
      disabled={(!messageText.trim() && selectedFiles.length === 0) || sending}
      title="Отправить"
    >
      <Send size={19} />
    </button>
  </div>
</form>
          </>
        ) : (
          <div className="messages-welcome">
            <div className="messages-welcome-icon">
              <MessageCircle size={34} />
            </div>
            <h2>Ваши сообщения</h2>
            <p>Выберите диалог или начните общение с новым пользователем.</p>
            <button onClick={() => setModal("direct")}>
              <Plus size={18} />
              Новое сообщение
            </button>
          </div>
        )}
      </section>


      {modal && (
        <div
          className="messages-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModal(null);
          }}
        >
          <div className="messages-modal">
            <div className="messages-modal-header">
              <h3>
                {modal === "direct" ? "Новое сообщение" : "Создать группу"}
              </h3>
              <button
                className="messages-icon-button"
                onClick={() => setModal(null)}
                title="Закрыть"
              >
                <X size={19} />
              </button>
            </div>

            {modal === "group" && (
              <input
                className="messages-group-title"
                value={groupTitle}
                onChange={(event) => setGroupTitle(event.target.value)}
                placeholder="Название группы"
                maxLength={60}
              />
            )}

            <div className="messages-search">
              <Search size={18} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Поиск по имени или никнейму"
                autoFocus
              />
            </div>

            {modal === "group" && selectedUsers.length > 0 && (
              <div className="messages-selected-users">
                {selectedUsers.map((profile) => (
                  <button
                    key={profile.id}
                    onClick={() => toggleUser(profile)}
                    title="Убрать участника"
                  >
                    {getProfileName(profile)}
                    <X size={13} />
                  </button>
                ))}
              </div>
            )}

            <div className="messages-search-results">
              {search.trim() && searchResults.length === 0 ? (
                <div className="messages-empty">Пользователи не найдены</div>
              ) : (
                searchResults.map((profile) => (
                  <button
                    key={profile.id}
                    className="messages-user-result"
                    onClick={() => {
                      if (modal === "direct") {
                        void openDirectChat(profile);
                      } else {
                        toggleUser(profile);
                      }
                    }}
                  >
                    <div className="messages-avatar">
                      {profile.avatar_url ? (
                        <img src={profile.avatar_url} alt="" />
                      ) : (
                        getInitial(getProfileName(profile))
                      )}
                    </div>
                    <div>
                      <strong>{getProfileName(profile)}</strong>
                      <span>
                        {profile.username ? `@${profile.username}` : ""}
                      </span>
                    </div>
                    {modal === "group" &&
                      (selectedUsers.some((item) => item.id === profile.id)
                        ? "✓"
                        : <Plus size={17} />)}
                  </button>
                ))
              )}
            </div>

            {modal === "group" && (
              <button
                className="messages-create-button"
                disabled={
                  creating || !groupTitle.trim() || selectedUsers.length === 0
                }
                onClick={() => void createGroup()}
              >
                {creating ? "Создание..." : "Создать группу"}
              </button>
            )}

            {modal === "direct" && creating && (
              <div className="messages-empty">Создание диалога...</div>
            )}
          </div>
        </div>
      )}

      {settingsOpen && selectedConversation?.type === "group" && (
        <div
          className="messages-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSettingsOpen(false);
              setSearch("");
              setSelectedUsers([]);
            }
          }}
        >
          <div className="messages-modal group-settings-modal">
            <div className="messages-modal-header">
              <h3>Настройки группы</h3>

              <button
                className="messages-icon-button"
                onClick={() => {
                  setSettingsOpen(false);
                  setSearch("");
                  setSelectedUsers([]);
                }}
                title="Закрыть"
              >
                <X size={19} />
              </button>
            </div>

            <div className="group-settings-avatar">
              {selectedConversation.avatar_url ? (
                <img src={selectedConversation.avatar_url} alt="Аватар группы" />
              ) : (
                <Users size={32} />
              )}
            </div>

            {isGroupCreator && (
              <div className="group-settings-avatar-actions">
                <button
                  onClick={() => groupAvatarInputRef.current?.click()}
                  disabled={savingSettings}
                >
                  <Camera size={16} />
                  Изменить аватарку
                </button>

                {selectedConversation.avatar_url && (
                  <button
                    onClick={() => void deleteGroupAvatar()}
                    disabled={savingSettings}
                  >
                    <Trash2 size={16} />
                    Удалить
                  </button>
                )}

                <input
                  ref={groupAvatarInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(event) => void uploadGroupAvatar(event)}
                />
              </div>
            )}

            <div className="group-settings-field">
              <label>Название группы</label>

              <input
                value={groupTitleDraft}
                onChange={(event) => setGroupTitleDraft(event.target.value)}
                disabled={!isGroupCreator || savingSettings}
                maxLength={60}
              />

              {isGroupCreator && (
                <button
                  className="messages-create-button"
                  onClick={() => void saveGroupTitle()}
                  disabled={
                    savingSettings ||
                    !groupTitleDraft.trim() ||
                    groupTitleDraft.trim() === selectedConversation.title
                  }
                >
                  Сохранить название
                </button>
              )}
            </div>

            <div className="group-settings-members">
              <h4>
                Участники ({selectedConversation.members.length})
              </h4>

{selectedConversation.members.map((profile) => (
  <div className="group-settings-member" key={profile.id}>
    <button
      type="button"
      className="messages-avatar group-member-avatar-button"
      onClick={() => onOpenProfile(profile.id)}
      title="Открыть профиль"
    >
      {profile.avatar_url ? (
        <img src={profile.avatar_url} alt="" />
      ) : (
        getInitial(getProfileName(profile))
      )}
    </button>

    <div className="group-settings-member-info">
      <button
        type="button"
        className="group-member-name-button"
        onClick={() => onOpenProfile(profile.id)}
      >
        {getProfileName(profile)}
      </button>

      <span>
        {profile.id === selectedConversation.created_by
          ? "Создатель"
          : profile.username
            ? `@${profile.username}`
            : "Участник"}
      </span>
    </div>

    {isGroupCreator && profile.id !== currentUserId && (
      <button
        className="group-remove-member"
        title="Исключить участника"
        onClick={() => void removeGroupMember(profile)}
      >
        <UserMinus size={17} />
      </button>
    )}
  </div>
))}
            </div>

            {isGroupCreator && (
              <div className="group-settings-add">
                <h4>Добавить участников</h4>

                <div className="messages-search">
                  <Search size={18} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Поиск пользователей"
                  />
                </div>

                {selectedUsers.length > 0 && (
                  <div className="messages-selected-users">
                    {selectedUsers.map((profile) => (
                      <button
                        key={profile.id}
                        onClick={() => toggleUser(profile)}
                      >
                        {getProfileName(profile)}
                        <X size={13} />
                      </button>
                    ))}
                  </div>
                )}

                {search.trim() && (
                  <div className="messages-search-results">
                    {searchResults
                      .filter(
                        (profile) =>
                          !selectedConversation.members.some(
                            (member) => member.id === profile.id
                          )
                      )
                      .map((profile) => (
                        <button
                          key={profile.id}
                          className="messages-user-result"
                          onClick={() => toggleUser(profile)}
                        >
                          <div className="messages-avatar">
                            {profile.avatar_url ? (
                              <img src={profile.avatar_url} alt="" />
                            ) : (
                              getInitial(getProfileName(profile))
                            )}
                          </div>

                          <div>
                            <strong>{getProfileName(profile)}</strong>
                            <span>
                              {profile.username ? `@${profile.username}` : ""}
                            </span>
                          </div>

                          {selectedUsers.some(
                            (item) => item.id === profile.id
                          ) ? (
                            <Check size={17} />
                          ) : (
                            <Plus size={17} />
                          )}
                        </button>
                      ))}
                  </div>
                )}

                <button
                  className="messages-create-button"
                  onClick={() => void addGroupMembers()}
                  disabled={addingUsers || selectedUsers.length === 0}
                >
                  {addingUsers ? "Добавление..." : "Добавить участников"}
                </button>
              </div>
            )}

            {isGroupCreator && (
              <button
                className="group-settings-delete"
                onClick={() => void deleteGroup()}
              >
                <Trash2 size={17} />
                Удалить группу
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

}
