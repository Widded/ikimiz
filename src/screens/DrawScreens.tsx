import { useEffect, useState } from "react";
import { AVATARS } from "../../shared/avatars";
import {
  DRAW_ROUND_MS,
  type DrawRoundResult,
  type RoomSnapshot,
} from "../../shared/types";
import { DrawBoard } from "../components/DrawBoard";
import { RoomTop } from "../components/RoomTop";

type GameProps = {
  state: RoomSnapshot;
  playerId: string;
  online: boolean;
  onLeave: () => void;
  onSubmitDrawing: (image: string) => void;
  onOpenChat: () => void;
  unreadChat: number;
};

type ResultsProps = Omit<GameProps, "onSubmitDrawing"> & {
  onAgain: () => void;
  onLobby: () => void;
};

function playerName(
  state: RoomSnapshot,
  playerId: string | undefined,
  fallback: string,
): string {
  return state.players.find((player) => player.id === playerId)?.name ?? fallback;
}

function playerEmoji(
  state: RoomSnapshot,
  playerId: string | undefined,
  fallback = "💗",
): string {
  const player = state.players.find((item) => item.id === playerId);
  return player ? AVATARS[player.avatar].emoji : fallback;
}

function DrawingPair({
  entry,
  playerId,
  partnerId,
  state,
  stacked = false,
}: {
  entry: DrawRoundResult;
  playerId: string;
  partnerId: string | undefined;
  state: RoomSnapshot;
  stacked?: boolean;
}) {
  return (
    <div className={`draw-pair${stacked ? " draw-pair--stacked" : ""}`}>
      {[
        { id: playerId, label: "Senin çizimin" },
        { id: partnerId, label: "Aşkının çizimi" },
      ].map(({ id, label }) => {
        const source = id ? entry.drawings[id] : undefined;
        return (
          <figure className="draw-card" key={label}>
            {source ? (
              <img src={source} alt={label} />
            ) : (
              <div className="draw-card__empty">
                <span aria-hidden="true">🖍️</span>
                <span>Çizim gelmedi</span>
              </div>
            )}
            <figcaption>
              <span aria-hidden="true">{playerEmoji(state, id)}</span>
              {label}
              {id && <small>{playerName(state, id, "")}</small>}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}

export function DrawGame({
  state,
  playerId,
  online,
  onLeave,
  onSubmitDrawing,
  onOpenChat,
  unreadChat,
}: GameProps) {
  const [now, setNow] = useState(() => Date.now());
  const draw = state.draw;
  const partner = state.players.find((player) => player.id !== playerId);
  const partnerSubmitted = partner
    ? (draw?.submittedPlayerIds.includes(partner.id) ?? false)
    : false;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  if (!draw) {
    return (
      <div className="room-page">
        <RoomTop
          code={state.code}
          onLeave={onLeave}
          onOpenChat={onOpenChat}
          unreadChat={unreadChat}
        />
        <main className="room">
          <section className="room-panel--placeholder">
            <span className="room-panel__emoji" aria-hidden="true">
              🎨
            </span>
            <h1>Çizim hazırlanıyor…</h1>
            <p>Kalemler hazırlanıyor.</p>
          </section>
        </main>
      </div>
    );
  }

  const endsAt = draw.endsAt ?? 0;
  const remainingMs = draw.endsAt ? Math.max(0, endsAt - now) : 0;
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const timerPercent = draw.endsAt
    ? Math.max(0, Math.min(100, (remainingMs / DRAW_ROUND_MS) * 100))
    : 0;
  const round = (draw.roundIndex ?? 0) + 1;
  const prompt = draw.prompt ?? "";
  const reveal = draw.reveal;

  return (
    <div className="room-page game-page draw-page">
      <RoomTop
        code={state.code}
        onLeave={onLeave}
        onOpenChat={onOpenChat}
        unreadChat={unreadChat}
      />
      <main className="game draw-game" aria-labelledby="draw-title">
        <p className="sr-only" aria-live="polite">
          {reveal
            ? `Çizimler açıldı. ${prompt}`
            : `Aynı Anda Çiz, ${round}. kelime: ${prompt}.`}
        </p>

        <div className="draw-heading">
          <p className="eyebrow">
            <span aria-hidden="true">🎨</span> aynı anda çiz
          </p>
          <h1 id="draw-title">
            {reveal ? "Çizimleriniz" : "Aynı kelimeyi çizin."}
          </h1>
          <p className="draw-prompt">
            <span>kelime</span>
            <strong>{prompt}</strong>
          </p>
        </div>

        {!reveal && (
          <>
            <div className="round-meter" aria-label={`Çizim ${round} / ${draw.total}`}>
              {Array.from({ length: draw.total }, (_, index) => (
                <span
                  key={index}
                  className={`round-meter__dot ${
                    index < (draw.roundIndex ?? 0) ? "is-done" : ""
                  } ${index === draw.roundIndex ? "is-current" : ""}`}
                />
              ))}
            </div>

            <div
              className={`frekans-timer draw-timer ${
                secondsLeft <= 5 ? "is-urgent" : ""
              }`}
              role="timer"
              aria-label={`${secondsLeft} saniye kaldı`}
            >
              <div className="frekans-timer__bar" aria-hidden="true">
                <span style={{ width: `${timerPercent}%` }} />
              </div>
              <span className="frekans-timer__label">{secondsLeft} sn</span>
            </div>

            {partnerSubmitted && (
              <p className="draw-partner-note">
                <span aria-hidden="true">🎨</span>
                {partner?.name ?? "Aşkın"} çizimini gönderdi; seni bekliyor.
              </p>
            )}

            <DrawBoard
              key={draw.roundIndex ?? 0}
              endsAt={draw.endsAt}
              submitted={draw.submittedPlayerIds.includes(playerId)}
              online={online}
              onSubmit={onSubmitDrawing}
            />
            <p className="game-footnote">
              İkiniz de gönderince veya süre dolunca çizimler açılır. Acele etme,
              çizgilerin de sevilsin 💌
            </p>
          </>
        )}

        {reveal && (
          <>
            <DrawingPair
              entry={reveal}
              playerId={playerId}
              partnerId={partner?.id}
              state={state}
              stacked
            />
            <p className="game-footnote">
              Sıradaki kelime geliyor…
            </p>
            <div className="reveal-progress draw-reveal-progress" aria-hidden="true">
              <span />
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export function DrawResults({
  state,
  playerId,
  online,
  onLeave,
  onAgain,
  onLobby,
  onOpenChat,
  unreadChat,
}: ResultsProps) {
  const draw = state.draw;
  const history = draw?.history ?? [];
  const partner = state.players.find((player) => player.id !== playerId);
  const isHost = state.players.find((player) => player.id === playerId)?.isHost ?? false;
  const bothConnected =
    state.players.length === 2 && state.players.every((player) => player.connected);

  return (
    <div className="room-page">
      <RoomTop
        code={state.code}
        onLeave={onLeave}
        onOpenChat={onOpenChat}
        unreadChat={unreadChat}
      />
      <main className="results draw-results" aria-labelledby="draw-results-title">
        <section className="results-hero">
          <p className="eyebrow">çizim bitti · üç kelime</p>
          <h1 id="draw-results-title">Üç kelime, altı çizim, bir sürü kahkaha.</h1>
          <p className="results-hero__line">
            Kazanan yok; bu galeri sizin. Tekrar çizerseniz yeni kelimeler gelir.
          </p>

          <div className="draw-gallery">
            {history.map((entry, index) => (
              <article className="draw-gallery__round" key={`${entry.prompt}-${index}`}>
                <p className="draw-gallery__label">
                  {index + 1}. kelime
                  <strong>{entry.prompt}</strong>
                </p>
                <DrawingPair
                  entry={entry}
                  playerId={playerId}
                  partnerId={partner?.id}
                  state={state}
                />
              </article>
            ))}
          </div>

          <p className="results__summary">
            {!online
              ? "Bağlantı geri gelince yeni tur başlatabilirsin."
              : bothConnected
                ? "Yeni turda yeni üç kelime ve yeni çizimler gelir."
                : "Aşkının bağlantısı geri gelince yeni tur başlatabilirsin."}
          </p>

          <div className="results__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={onAgain}
              disabled={!online || !bothConnected}
            >
              Bir tur daha 🎨
            </button>
            {isHost && (
              <button
                type="button"
                className="btn btn--soft"
                onClick={onLobby}
                disabled={!online}
              >
                Oyun değiştir
              </button>
            )}
            <button type="button" className="btn btn--ghost" onClick={onLeave}>
              Odadan ayrıl
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
