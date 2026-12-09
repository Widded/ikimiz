import { Logo } from "./Logo";

type Props = {
  code: string;
  onLeave: () => void;
  onOpenChat: () => void;
  unreadChat: number;
};

export function RoomTop({ code, onLeave, onOpenChat, unreadChat }: Props) {
  return (
    <header className="room-top">
      <Logo />
      <div className="room-top__actions">
        <span className="room-code-chip">
          oda <strong>{code}</strong>
        </span>
        <button
          type="button"
          className={`btn btn--ghost btn--small room-chat-button ${
            unreadChat > 0 ? "has-unread" : ""
          }`}
          onClick={onOpenChat}
          aria-label="Oda sohbetini aç"
        >
          <span aria-hidden="true">💬</span>
          <span className="room-chat-button__label">Sohbet</span>
          {unreadChat > 0 && (
            <span className="chat-badge" aria-label={`${unreadChat} yeni mesaj`}>
              {unreadChat > 9 ? "9+" : unreadChat}
            </span>
          )}
        </button>
        <button type="button" className="btn btn--ghost btn--small" onClick={onLeave}>
          Odadan ayrıl
        </button>
      </div>
    </header>
  );
}
