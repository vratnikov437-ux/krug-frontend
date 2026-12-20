import { useState } from "react";
import { supabase } from "./lib/supabase";
import "./Auth.css";
import krugLogo from "./assets/krug_logo-slogan.png";

export default function Auth() {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (isRegister) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: displayName },
          },
        });

        if (error) throw error;

        setMessage(
          data.session
            ? "Регистрация прошла успешно!"
            : "Проверьте почту и подтвердите регистрацию."
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Произошла ошибка."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider: "google" | "github") {
    setLoading(true);
    setMessage("");

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: window.location.origin,
      },
    });

    if (error) {
      setMessage(error.message);
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-logo">
            <img src={krugLogo} alt="КРУГ — Создавай. Делись. Развивайся." />
            </div>

        <h1>{isRegister ? "Создать аккаунт" : "С возвращением!"}</h1>
        <p className="auth-subtitle">
          {isRegister
            ? "Присоединяйтесь к сообществу разработчиков"
            : "Войдите, чтобы продолжить общение"}
        </p>

        <div className="auth-tabs">
          <button
            className={!isRegister ? "active" : ""}
            onClick={() => {
              setIsRegister(false);
              setMessage("");
            }}
            type="button"
          >
            Вход
          </button>
          <button
            className={isRegister ? "active" : ""}
            onClick={() => {
              setIsRegister(true);
              setMessage("");
            }}
            type="button"
          >
            Регистрация
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <label>
              Имя
              <input
                type="text"
                placeholder="Как вас зовут?"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </label>
          )}

          <label>
            Электронная почта
            <input
              type="email"
              placeholder="example@mail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label>
            Пароль
            <input
              type="password"
              placeholder="Не менее 6 символов"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </label>

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading
              ? "Подождите..."
              : isRegister
                ? "Зарегистрироваться"
                : "Войти"}
          </button>
        </form>

        {message && <p className="auth-message">{message}</p>}

        <div className="auth-divider">
          <span>или продолжить через</span>
        </div>

<div className="auth-socials">
  <button
    type="button"
    onClick={() => handleOAuth("google")}
    disabled={loading}
  >
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.5 13.3l7.8 6.1C12.2 13.7 17.6 9.5 24 9.5Z" transform="translate(0 5)" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.1 5.4-4.5 7.1l7.2 5.6c4.2-3.9 7-9.7 7-17.2Z" />
      <path fill="#34A853" d="M9.8 28.7c-1-2.8-1-5.8 0-8.6L2 14c-2.7 5.4-2.7 11.6 0 17l7.8-2.3Z" />
      <path fill="#FBBC05" d="M24 48c6.1 0 11.3-2 15.1-5.5l-7.2-5.6c-2 1.4-4.6 2.2-7.9 2.2-6.4 0-11.8-4.2-13.7-10l-7.8 6.1C6.5 43.1 14.6 48 24 48Z" />
    </svg>
    Google
  </button>

  <button
    type="button"
    onClick={() => handleOAuth("github")}
    disabled={loading}
  >
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
      <path d="M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.05c-3.34.73-4.04-1.42-4.04-1.42-.55-1.39-1.33-1.76-1.33-1.76-1.09-.75.08-.74.08-.74 1.2.08 1.83 1.23 1.83 1.23 1.07 1.83 2.8 1.3 3.49.99.11-.78.42-1.3.76-1.6-2.67-.3-5.47-1.34-5.47-5.95 0-1.31.47-2.38 1.23-3.22-.12-.3-.53-1.52.12-3.17 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.29-1.23 3.29-1.23.65 1.65.24 2.87.12 3.17.77.84 1.23 1.91 1.23 3.22 0 4.62-2.8 5.64-5.48 5.94.43.37.81 1.1.81 2.22v3.29c0 .32.22.69.83.57A12 12 0 0 0 12 .5Z" />
    </svg>
    GitHub
  </button>
</div>

        <p className="auth-footer">
          Создавай. Делись. Развивайся.
        </p>
      </section>
    </main>
  );
}