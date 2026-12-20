import { useEffect, useRef, useState } from "react";
import { supabase } from "./lib/supabase";
import "./ProfileSettings.css";
import { Camera } from "lucide-react";

type ProfileSettingsProps = {
  profile: {
    display_name: string;
    username: string;
    bio: string | null;
    location: string | null;
    professional_level: string;
    skills: string[];
    avatar_url: string | null;
    cover_url: string | null;
  } | null;
  onCancel: () => void;
  onSave: () => void;
};

function ProfileSettings({
  profile,
  onCancel,
  onSave,
}: ProfileSettingsProps) {
    const avatarInputRef = useRef<HTMLInputElement>(null);
    const coverInputRef = useRef<HTMLInputElement>(null);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [professionalLevel, setProfessionalLevel] = useState("Новичок");
  const [skills, setSkills] = useState("");

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [coverPreview, setCoverPreview] = useState("");

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!profile) return;

    setDisplayName(profile.display_name || "");
    setUsername(profile.username || "");
    setBio(profile.bio || "");
    setLocation(profile.location || "");
    setProfessionalLevel(profile.professional_level || "Новичок");
    setSkills(profile.skills?.join(", ") || "");
    setAvatarPreview(profile.avatar_url || "");
    setCoverPreview(profile.cover_url || "");
  }, [profile]);

  function handleImageChange(
    file: File | undefined,
    type: "avatar" | "cover"
  ) {
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setErrorMessage("Разрешены только JPG, PNG и WebP.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage("Размер изображения не должен превышать 10 МБ.");
      return;
    }

    setErrorMessage("");

    const reader = new FileReader();

    reader.onload = () => {
      const preview = String(reader.result);

      if (type === "avatar") {
        setAvatarFile(file);
        setAvatarPreview(preview);
      } else {
        setCoverFile(file);
        setCoverPreview(preview);
      }
    };

    reader.readAsDataURL(file);
  }

  async function uploadImage(file: File, type: string, userId: string) {
    const extensions: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };

    const extension = extensions[file.type];

    const filePath = `${userId}/${type}-${Date.now()}.${extension}`;

    const { error } = await supabase.storage
      .from("profile-media")
      .upload(filePath, file, {
        contentType: file.type,
        cacheControl: "3600",
        upsert: false,
      });

    if (error) throw error;

    const { data } = supabase.storage
      .from("profile-media")
      .getPublicUrl(filePath);

    return data.publicUrl;
  }

  async function handleSave() {
    if (!profile) {
      setErrorMessage("Профиль не загружен.");
      return;
    }

    setSaving(true);
    setErrorMessage("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Не удалось определить пользователя.");
      }

      const updatedData: {
        display_name: string;
        username: string;
        bio: string;
        location: string | null;
        professional_level: string;
        skills: string[];
        avatar_url: string | null;
        cover_url: string | null;
      } = {
        display_name: displayName.trim(),
        username: username.trim().toLowerCase(),
        bio: bio.trim(),
        location: location.trim() || null,
        professional_level: professionalLevel,
        skills: skills
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean),
        avatar_url: profile.avatar_url,
        cover_url: profile.cover_url,
      };

      if (!updatedData.display_name || !updatedData.username) {
        throw new Error("Заполните имя и никнейм.");
      }

      if (avatarFile) {
        updatedData.avatar_url = await uploadImage(
          avatarFile,
          "avatar",
          user.id
        );
      }

      if (coverFile) {
        updatedData.cover_url = await uploadImage(
          coverFile,
          "cover",
          user.id
        );
      }

      const { error } = await supabase
        .from("profiles")
        .update(updatedData)
        .eq("id", user.id);

      if (error) {
        if (error.code === "23505") {
          throw new Error("Этот никнейм уже занят.");
        }

        throw error;
      }

      onSave();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Не удалось сохранить изменения."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="profile-settings">
      <h1>Настройки профиля</h1>
      <p>Измените информацию о себе.</p>

      <div className="settings-section">
        <h2>Основная информация</h2>

        <label>Имя</label>
        <input
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Ваше имя"
        />

        <label>Никнейм</label>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Ваш никнейм"
        />

        <label>Описание</label>
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Расскажите о себе"
        />

        <label>Местоположение</label>
        <input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Ваш город"
        />
      </div>

      
<div className="settings-section">
  <h2>Оформление профиля</h2>

  <div className="image-upload-block">
    <label>Аватар профиля</label>

    <img
      src={avatarPreview || "/avatar-placeholder.png"}
      alt="Предпросмотр аватара"
      className="settings-avatar-preview"
    />

    <input
      ref={avatarInputRef}
      className="hidden-file-input"
      type="file"
      accept="image/jpeg,image/png,image/webp"
      onChange={(e) => {
        handleImageChange(e.target.files?.[0], "avatar");
        e.target.value = "";
      }}
    />

    <button
      type="button"
      className="image-upload-button"
      onClick={() => avatarInputRef.current?.click()}
    >
      <Camera size={18} />
      Изменить аватар
    </button>
  </div>

  <div className="image-upload-block">
    <label>Обложка профиля</label>

    {coverPreview ? (
      <img
        src={coverPreview}
        alt="Предпросмотр обложки"
        className="settings-cover-preview"
      />
    ) : (
      <div className="settings-cover-placeholder">
        Обложка профиля
      </div>
    )}

    <input
      ref={coverInputRef}
      className="hidden-file-input"
      type="file"
      accept="image/jpeg,image/png,image/webp"
      onChange={(e) => {
        handleImageChange(e.target.files?.[0], "cover");
        e.target.value = "";
      }}
    />

    <button
      type="button"
      className="image-upload-button"
      onClick={() => coverInputRef.current?.click()}
    >
      <Camera size={18} />
      Изменить обложку
    </button>
  </div>
</div>


      <div className="settings-section">
        <h2>Профессиональный уровень</h2>

        <select
          value={professionalLevel}
          onChange={(e) => setProfessionalLevel(e.target.value)}
        >
          <option>Новичок</option>
          <option>Начинающий</option>
          <option>Продвинутый</option>
          <option>Специалист</option>
          <option>Эксперт</option>
        </select>
      </div>

      <div className="settings-section">
        <h2>Навыки</h2>

        <input
          value={skills}
          onChange={(e) => setSkills(e.target.value)}
          placeholder="Например: HTML, CSS, JavaScript"
        />

        <small>Разделяйте навыки запятыми.</small>
      </div>

      {errorMessage && (
        <p className="settings-error">{errorMessage}</p>
      )}

      <div className="settings-buttons">
        <button onClick={handleSave} disabled={saving}>
          {saving ? "Сохранение..." : "Сохранить изменения"}
        </button>

        <button onClick={onCancel} disabled={saving}>
          Отмена
        </button>
      </div>
    </main>
  );
}

export default ProfileSettings;

