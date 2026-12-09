import { CopyButton } from "../components/CopyButton";
import { Logo } from "../components/Logo";
import { PlayerSeat } from "../components/PlayerSeat";
import { buildInviteLink } from "../lib/invite";
import type { RoomSnapshot } from "../../shared/types";

type Props = {
  state: RoomSnapshot;
  playerId: string;
  onLeave: () => void;
  onStart: () => void;
};

function RoomTop({ code, onLeave }: { code: string; onLeave: () => void }) {
  return (
    <header className="room-top">
      <Logo />
      <div className="room-top__actions">
        <span className="room-code-chip">
          oda <strong>{code}</strong>
        </span>
        <button type="button" className="btn btn--ghost btn--small" onClick={onLeave}>
          Odadan ayrıl
        </button>
      </div>
    </header>
  );
}

export function RoomScreen({ state, playerId, onLeave, onStart }: Props) {
  const you = state.players.find((p) => p.id === playerId);
  const partner = state.players.find((p) => p.id !== playerId);
  const bothHere =
    state.players.length === 2 && state.players.every((p) => p.connected);

  if (state.phase !== "lobby") {
    return (
      <div className="room-page">
        <RoomTop code={state.code} onLeave={onLeave} />
        <main className="room">
          <section className="room-panel room-panel--placeholder">
            <span className="room-panel__emoji" aria-hidden="true">
              💌
            </span>
            <h1>Oyun başladı…</h1>
            <p>Ekranlar hazırlanıyor, bir saniye.</p>
            <button type="button" className="btn btn--ghost" onClick={onLeave}>
              Odadan ayrıl
            </button>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="room-page">
      <RoomTop code={state.code} onLeave={onLeave} />
      <main className="room">
        <div className="room-heading">
          <p className="eyebrow">
            <span aria-hidden="true">💞</span> özel odanız
          </p>
          <h1>{bothHere ? "İkiniz de buradasınız." : "Aşkın yolda…"}</h1>
          <p>
            {bothHere
              ? "Kalpler hazır, sorular hazır. Başlamaya ne dersin?"
              : "Davet linkini gönder; aşkın katılınca oyun açılacak."}
          </p>
        </div>

        <div className="lobby-grid">
          <section className="ticket-card" aria-label="Davet bilgileri">
            <span className="ticket-card__stamp" aria-hidden="true">
              💌
            </span>
            <p className="ticket-card__label">davet kodun</p>
            <p className="ticket-card__code">{state.code}</p>
            <div className="ticket-card__actions">
              <CopyButton text={state.code} label="Kodu kopyala" small />
              <CopyButton text={buildInviteLink(state.code)} label="Linki kopyala" small />
            </div>
            <p className="ticket-card__hint">
              Aşkın linke tıklayınca kod otomatik dolar.
            </p>
          </section>

          <section className="seats-card" aria-label="Odadaki oyuncular">
            <h2>Odadakiler</h2>
            <div className="seats">
              <PlayerSeat player={you} isYou />
              <PlayerSeat player={partner} />
            </div>
            {!partner && (
              <p className="seats-card__note">
                <span className="pulse-dot" aria-hidden="true" />
                Oda seni bekliyor, aşkını da bekliyor.
              </p>
            )}
            {partner && !partner.connected && (
              <p className="seats-card__note seats-card__note--wait">
                <span className="pulse-dot" aria-hidden="true" />
                Aşkının bağlantısı geri geliyor…
              </p>
            )}
          </section>
        </div>

        <section className={`game-cta ${bothHere ? "game-cta--ready" : ""}`}>
          <div className="game-cta__copy">
            <span className="game-cta__badge">oyun 01</span>
            <h2>Beni Ne Kadar Tanıyorsun?</h2>
            <p>
              Altı soru, sırayla birbirinizi tanıma. Doğru tahmin bir puan,
              yanlış tahmin tatlı bir kahkaha.
            </p>
          </div>
          <div className="game-cta__action">
            {bothHere ? (
              <button type="button" className="btn btn--primary" onClick={onStart}>
                Başla 💌
              </button>
            ) : (
              <span className="game-cta__wait">Aşkın gelince başlayabilirsiniz</span>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
