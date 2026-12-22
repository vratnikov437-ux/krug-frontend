import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { supabase } from "./lib/supabase";
import { Pencil, Share2 } from "lucide-react";
import "./Profile.css";

type Friendship = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted";
};

type FriendProfile = {
  id: string;
  display_name: string;
  username: string;
  avatar_url: string | null;
};

type ProfileProps = {
  displayName: string;
  username: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  bio: string;
  location: string | null;
  skills: string[];
  professionalLevel: string;
  createdAt: string | null;
  children: ReactNode;
  followersCount: number;
  followingCount: number;
  onEdit: () => void;
  currentUserId: string;
  isOwnProfile: boolean;
  profileUserId: string;
  onOpenProfile: (userId: string) => void;
  isOnline: boolean;
  lastSeen: string | null;
};

function Profile({
  displayName,
  username,
  avatarUrl,
  coverUrl,
  bio,
  location,
  skills,
  professionalLevel,
  createdAt,
  children,
  followersCount,
  followingCount,
  currentUserId,
  profileUserId,
  isOwnProfile,
  isOnline,
  lastSeen,
  onOpenProfile,
  onEdit,
}: ProfileProps) {
  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<
    { friendshipId: string; profile: FriendProfile }[]
  >([]);
  const [outgoingRequests, setOutgoingRequests] = useState<
    { friendshipId: string; profile: FriendProfile }[]
  >([]);
  const [friendsLoading, setFriendsLoading] = useState(true);
  const [friendship, setFriendship] = useState<Friendship | null>(null);
  const [friendshipLoading, setFriendshipLoading] = useState(false);

  async function loadFriendships() {
    const { data, error } = await supabase
      .from("friendships")
      .select("id, requester_id, addressee_id, status")
      .or(
        `requester_id.eq.${currentUserId},addressee_id.eq.${currentUserId}`
      );

    if (error) {
      console.error("Ошибка загрузки друзей:", error);
      setFriendsLoading(false);
      return;
    }

    const rows = (data || []) as Friendship[];

    const otherUserIds = [
      ...new Set(
        rows.map((item) =>
          item.requester_id === currentUserId
            ? item.addressee_id
            : item.requester_id
        )
      ),
    ];

    if (otherUserIds.length === 0) {
      setFriends([]);
      setIncomingRequests([]);
      setOutgoingRequests([]);
      setFriendsLoading(false);
      return;
    }

    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("id, display_name, username, avatar_url")
      .in("id", otherUserIds);

    if (profilesError) {
      console.error("Ошибка загрузки профилей друзей:", profilesError);
      setFriendsLoading(false);
      return;
    }

    const profileMap = new Map(
      ((profiles || []) as FriendProfile[]).map((profile) => [
        profile.id,
        profile,
      ])
    );

    setFriends(
      rows
        .filter((item) => item.status === "accepted")
        .map((item) =>
          profileMap.get(
            item.requester_id === currentUserId
              ? item.addressee_id
              : item.requester_id
          )
        )
        .filter((profile): profile is FriendProfile => Boolean(profile))
    );

    setIncomingRequests(
      rows
        .filter(
          (item) =>
            item.status === "pending" &&
            item.addressee_id === currentUserId
        )
        .map((item) => ({
          friendshipId: item.id,
          profile: profileMap.get(item.requester_id),
        }))
        .filter(
          (item): item is {
            friendshipId: string;
            profile: FriendProfile;
          } => Boolean(item.profile)
        )
    );

    setOutgoingRequests(
      rows
        .filter(
          (item) =>
            item.status === "pending" &&
            item.requester_id === currentUserId
        )
        .map((item) => ({
          friendshipId: item.id,
          profile: profileMap.get(item.addressee_id),
        }))
        .filter(
          (item): item is {
            friendshipId: string;
            profile: FriendProfile;
          } => Boolean(item.profile)
        )
    );

    setFriendsLoading(false);
  }

useEffect(() => {
  if (isOwnProfile) {
    loadFriendships();
    setFriendship(null);
  } else {
    setIncomingRequests([]);
    setOutgoingRequests([]);
    loadPublicFriends();
    loadFriendshipStatus();
  }
}, [currentUserId, profileUserId, isOwnProfile]);

  async function acceptRequest(friendshipId: string) {
    const { error } = await supabase
      .from("friendships")
      .update({ status: "accepted" })
      .eq("id", friendshipId)
      .eq("addressee_id", currentUserId)
      .eq("status", "pending");

    if (error) {
      alert("Не удалось принять заявку.");
      console.error(error);
      return;
    }

    await loadFriendships();
  }

async function loadPublicFriends() {
  setFriendsLoading(true);

  const { data, error } = await supabase
    .from("friendships")
    .select("id, requester_id, addressee_id, status")
    .eq("status", "accepted")
    .or(
      `requester_id.eq.${profileUserId},addressee_id.eq.${profileUserId}`
    );

  if (error) {
    console.error("Ошибка загрузки друзей профиля:", error);
    setFriends([]);
    setFriendsLoading(false);
    return;
  }

  const friendIds = (data || []).map((item) =>
    item.requester_id === profileUserId
      ? item.addressee_id
      : item.requester_id
  );

  if (friendIds.length === 0) {
    setFriends([]);
    setFriendsLoading(false);
    return;
  }

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, display_name, username, avatar_url")
    .in("id", friendIds);

  if (profilesError) {
    console.error("Ошибка загрузки профилей друзей:", profilesError);
    setFriendsLoading(false);
    return;
  }

  setFriends((profiles || []) as FriendProfile[]);
  setFriendsLoading(false);
}

async function loadFriendshipStatus() {
  if (isOwnProfile) return;

  setFriendshipLoading(true);

  const { data, error } = await supabase
    .from("friendships")
    .select("id, requester_id, addressee_id, status")
    .or(
      `and(requester_id.eq.${currentUserId},addressee_id.eq.${profileUserId}),and(requester_id.eq.${profileUserId},addressee_id.eq.${currentUserId})`
    )
    .maybeSingle();

  if (error) {
    console.error("Ошибка загрузки дружбы:", error);
  }

  setFriendship(data as Friendship | null);
  setFriendshipLoading(false);
}

async function handleFriendshipAction() {
  if (!friendship) {
    const { error } = await supabase
      .from("friendships")
      .insert({
        requester_id: currentUserId,
        addressee_id: profileUserId,
        status: "pending",
      });

    if (error) {
      console.error(error);
      alert("Не удалось отправить заявку.");
      return;
    }
  } else if (friendship.status === "pending") {
    if (friendship.requester_id === currentUserId) {
      const { error } = await supabase
        .from("friendships")
        .delete()
        .eq("id", friendship.id);

      if (error) {
        alert("Не удалось отменить заявку.");
        return;
      }
    } else {
      const { error } = await supabase
        .from("friendships")
        .update({ status: "accepted" })
        .eq("id", friendship.id);

      if (error) {
        alert("Не удалось принять заявку.");
        return;
      }
    }
  } else {
    if (!window.confirm("Удалить пользователя из друзей?")) return;

    const { error } = await supabase
      .from("friendships")
      .delete()
      .eq("id", friendship.id);

    if (error) {
      alert("Не удалось удалить из друзей.");
      return;
    }
  }

  await loadFriendshipStatus();
  await loadPublicFriends();
}

  async function rejectRequest(friendshipId: string) {
    const { error } = await supabase
      .from("friendships")
      .delete()
      .eq("id", friendshipId)
      .eq("addressee_id", currentUserId)
      .eq("status", "pending");

    if (error) {
      alert("Не удалось отклонить заявку.");
      console.error(error);
      return;
    }

    await loadFriendships();
  }

  async function cancelRequest(friendshipId: string) {
    const { error } = await supabase
      .from("friendships")
      .delete()
      .eq("id", friendshipId)
      .eq("requester_id", currentUserId)
      .eq("status", "pending");

    if (error) {
      alert("Не удалось отменить заявку.");
      console.error(error);
      return;
    }

    await loadFriendships();
  }

  async function removeFriend(friend: FriendProfile) {
    if (!window.confirm(`Удалить ${friend.display_name} из друзей?`)) {
      return;
    }

    const { error } = await supabase
      .from("friendships")
      .delete()
      .eq("status", "accepted")
      .or(
        `and(requester_id.eq.${currentUserId},addressee_id.eq.${friend.id}),and(requester_id.eq.${friend.id},addressee_id.eq.${currentUserId})`
      );

    if (error) {
      alert("Не удалось удалить пользователя из друзей.");
      console.error(error);
      return;
    }

    await loadFriendships();
  }

  const registrationDate = createdAt
    ? new Date(createdAt).toLocaleDateString("ru-RU", {
        month: "long",
        year: "numeric",
      })
    : null;

 function renderFriendAvatar(profile: FriendProfile) {
  const name = profile.display_name?.trim() || profile.username;

  return (
    <div
      className="profile-friend-avatar"
      style={
        profile.avatar_url
          ? { backgroundImage: `url(${profile.avatar_url})` }
          : undefined
      }
    >
      {!profile.avatar_url && name.charAt(0).toUpperCase()}
    </div>
  );
}   

  return (
    <div className="profile-layout">
      <main className="profile-main">
        <div
          className="profile-cover"
          style={
            coverUrl
              ? { backgroundImage: `url(${coverUrl})` }
              : undefined
          }
        >
        </div>

        <section className="profile-card">
          <div className="profile-top">
            <div
  className="profile-avatar"
  style={{
    backgroundImage: avatarUrl
      ? `url("${avatarUrl}")`
      : "none",
    backgroundColor: avatarUrl ? "transparent" : "#e6edff",
    color: "#356ae6",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 600,
    fontSize: "32px",
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
  }}
>
  {!avatarUrl && (
    displayName?.trim().charAt(0).toUpperCase() ||
    username?.trim().charAt(0).toUpperCase() ||
    "П"
  )}

  {isOnline && <span className="profile-online" />}
</div>

            <div className="profile-identity">
              <h2>{displayName}</h2>
              <span>@{username} • {professionalLevel}</span>
            </div>

            <span className="profile-status">
  {isOnline
    ? "online"
    : lastSeen
    ? `был в сети ${new Date(lastSeen).toLocaleString("ru-RU", {
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
      })}`
    : "не в сети"}
</span>
          </div>

          <p className="profile-bio">
            {bio || "Расскажите о себе и своих интересах."}
          </p>

          <div className="profile-location">
            <span>{location || "Местоположение не указано"}</span>
            {registrationDate && (
              <span> • На КРУГ с {registrationDate}</span>
              )}
          </div>

          <div className="profile-stats">
            <strong>{followersCount}</strong> подписчиков •{" "}
            <strong>{followingCount}</strong> подписок
            </div>

<div className="profile-buttons">
  {isOwnProfile ? (
    <button className="profile-edit-button" onClick={onEdit}>
      Редактировать профиль
      <Pencil size={18} />
    </button>
  ) : (
    <button
      className="profile-edit-button"
      onClick={handleFriendshipAction}
      disabled={friendshipLoading}
    >
      {friendshipLoading
        ? "Загрузка..."
        : !friendship
        ? "Добавить в друзья"
        : friendship.status === "accepted"
        ? "Удалить из друзей"
        : friendship.requester_id === currentUserId
        ? "Отменить заявку"
        : "Принять заявку"}
    </button>
  )}

  <button className="profile-share-button">
    Поделиться
    <Share2 size={18} />
  </button>
</div>
        </section>

        <h2 className="profile-posts-title">Публикации</h2>

        <div className="profile-posts">
          {children}
        </div>
      </main>

      <aside className="profile-sidebar">
        <section className="profile-info-card">
          <h2>О себе</h2>
          <p>
            {bio || "Информация о пользователе пока не заполнена."}
          </p>

          <h2 className="profile-skills-title">Навыки</h2>

          <div className="profile-skills">
            {skills.length > 0 ? (
              skills.map((skill) => (
                <span key={skill}>{skill}</span>
              ))
            ) : (
              <p>Навыки пока не добавлены.</p>
            )}
          </div>
        </section>

{isOwnProfile && (
<section className="profile-info-card">
  <h2>Друзья ({friends.length})</h2>

  {friendsLoading ? (
    <p>Загрузка...</p>
  ) : (
    <>
      {isOwnProfile && (
        <>
          {incomingRequests.length > 0 && (
            <>
              <h3>Входящие заявки ({incomingRequests.length})</h3>

              <div className="profile-friends">
                {incomingRequests.map((request) => (
                  <div className="profile-friend" key={request.friendshipId}>
                    <div
                      className="profile-friend-avatar"
                      style={
                        request.profile.avatar_url
                          ? { backgroundImage: `url(${request.profile.avatar_url})` }
                          : undefined
                      }
                    />

                    <strong>{request.profile.display_name}</strong>

                    <button
                      type="button"
                      className="friend-accept-button"
                      onClick={() => acceptRequest(request.friendshipId)}
                    >
                      Принять
                    </button>

                    <button
                      type="button"
                      className="friend-secondary-button"
                      onClick={() => rejectRequest(request.friendshipId)}
                    >
                      Отклонить
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {outgoingRequests.length > 0 && (
            <>
              <h3>Исходящие заявки ({outgoingRequests.length})</h3>

              <div className="profile-friends">
                {outgoingRequests.map((request) => (
                  <div className="profile-friend" key={request.friendshipId}>
                    <div
                      className="profile-friend-avatar"
                      style={
                        request.profile.avatar_url
                          ? { backgroundImage: `url(${request.profile.avatar_url})` }
                          : undefined
                      }
                    />

                    <strong>{request.profile.display_name}</strong>

                    <button
                      type="button"
                      className="friend-secondary-button"
                      onClick={() => cancelRequest(request.friendshipId)}
                    >
                      Отменить
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <div className="profile-friends">
  {friends.map((friend) => (
    <div className="profile-friend" key={friend.id}>
      <button
        type="button"
        className="profile-friend-avatar-button"
        onClick={() => onOpenProfile(friend.id)}
      >
        {renderFriendAvatar(friend)}
      </button>

      <button
        type="button"
        className="profile-friend-name"
        onClick={() => onOpenProfile(friend.id)}
      >
        {friend.display_name}
      </button>

      {isOwnProfile && (
        <button
          type="button"
          className="friend-secondary-button"
          onClick={() => removeFriend(friend)}
        >
          Удалить
        </button>
      )}
    </div>
  ))}
</div>

      {friends.length === 0 &&
        incomingRequests.length === 0 &&
        outgoingRequests.length === 0 && (
          <p>Пока здесь никого нет.</p>
        )}
    </>
  )}
</section>
)}
      </aside>
    </div>
  );
}

export default Profile;

