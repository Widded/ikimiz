import { useEffect, useRef, useState, type FormEvent } from "react";
import { AVATARS } from "../../shared/avatars";
import type { RoomSnapshot } from "../../shared/types";

type Props = {
  state: RoomSnapshot;
  playerId: string;
  online: boolean;
  onClose: () => void;
  onSend: (text: string) => void;
};

function timeLabel(at: number): string {
  return new Date(at).toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ChatPanel({ state, playerId, online, onClose, onSend }: Props) {
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement | null>(null);
  const messages = state.messages ?? [];
  const partner = state.players.find((player) => player.id !== playerId);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = text.trim();
    if (!online || Array.from(clean).length < 1) return;
    if (Array.from(clean).length > 240) return;
    setText("");
    onSend(clean);
  }

  return (
    <div
      className="chat-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="chat-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-title"
      >
        <header className="chat-head">
          <div>
            <p className="chat-head__eyebrow">oda {state.code}</p>
            <h2 id="chat-title">Sohbet</h2>
            <p>
              {partner
                ? "Bu sohbet sadece ikinize görünür."
                : "Aşkın katılınca mesajlarını görecek."}
            </p>
          </div>
          <button
            type="button"
            className="chat-head__close"
            onClick={onClose}
            aria-label="Sohbeti kapat"
          >
            ×
          </button>
        </header>

        <div
          className="chat-messages"
          ref={listRef}
          aria-live="polite"
          aria-relevant="additions"
        >
          {messages.length === 0 ? (
            <div className="chat-empty">
              <span aria-hidden="true">💌</span>
              <strong>Henüz mesaj yok.</strong>
              <p>İlk tatlı şeyi sen yaz.</p>
            </div>
          ) : (
            messages.map((message) => {
              const sender = state.players.find((p) => p.id === message.playerId);
              const own = message.playerId === playerId;
              return (
                <div
                  key={message.id}
                  className={`chat-message ${own ? "chat-message--own" : ""}`}
                >
                  <span className="chat-message__avatar" aria-hidden="true">
                    {sender ? AVATARS[sender.avatar].emoji : "💗"}
                  </span>
                  <div className="chat-message__body">
                    <div className="chat-message__meta">
                      <strong>{own ? "sen" : sender?.name ?? "Aşkın"}</strong>
                      <time dateTime={new Date(message.at).toISOString()}>
                        {timeLabel(message.at)}
                      </time>
                    </div>
                    <p className="chat-message__bubble">{message.text}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form className="chat-form" onSubmit={submit}>
          <label className="sr-only" htmlFor="chat-input">
            Mesaj
          </label>
          <input
            id="chat-input"
            className="input chat-form__input"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={240}
            placeholder={online ? "Mesaj yaz…" : "Bağlantı bekleniyor…"}
            autoComplete="off"
            disabled={!online}
          />
          <button
            type="submit"
            className="btn btn--primary chat-form__send"
            disabled={!online || text.trim().length === 0}
          >
            Gönder
          </button>
        </form>
      </section>
    </div>
  );
}
