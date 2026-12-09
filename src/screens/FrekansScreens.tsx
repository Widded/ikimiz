import { useEffect, useState } from "react";
import { AVATARS } from "../../shared/avatars";
import {
  FREKANS_ROUND_MS,
  TOTAL_ROUNDS,
  type FrekansSummary,
  type RoomSnapshot,
} from "../../shared/types";
import { RoomTop } from "../components/RoomTop";

type GameProps = {
  state: RoomSnapshot;
  playerId: string;
  online: boolean;
  onLeave: () => void;
  onAnswer: (optionIndex: number) => void;
  onOpenChat: () => void;
  unreadChat: number;
};

type ResultsProps = Omit<GameProps, "onAnswer"> & {
  onAgain: () => void;
  onLobby: () => void;
};

function PlayerChip({
  player,
  isYou,
}: {
  player: RoomSnapshot["players"][number] | undefined;
  isYou?: boolean;
}) {
  if (!player) return null;
  return (
    <div className={`frekans-player ${isYou ? "frekans-player--you" : ""}`}>
      <span className="frekans-player__avatar" aria-hidden="true">
        {AVATARS[player.avatar].emoji}
      </span>
      <strong>{player.name}</strong>
      <small>{isYou ? "sen" : "aşkın"}</small>
    </div>
  );
}

export function FrekansGame({
  state,
  playerId,
  online,
  onLeave,
  onAnswer,
  onOpenChat,
  unreadChat,
}: GameProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const question = state.question;
  const isKimDaha = state.selectedGame === "kim-daha";
  const gameLabel = isKimDaha ? "Kim Daha?" : "Frekans";
  const reveal =
    state.reveal?.mode === "frekans" || state.reveal?.mode === "kim-daha"
      ? state.reveal
      : null;
  const summary = state.frekansSummary;
  const optionLabel = (index: number) =>
    isKimDaha
      ? (state.players[index]?.name ?? "—")
      : (question?.options[index] ?? "—");
  const hasAnswered = state.answeredPlayerIds.includes(playerId);
  const you = state.players.find((player) => player.id === playerId);
  const partner = state.players.find((player) => player.id !== playerId);
  const round = (state.roundIndex ?? 0) + 1;
  const partnerOffline = partner?.connected === false;
  const partnerAnswered = partner
    ? state.answeredPlayerIds.includes(partner.id)
    : false;
  const remainingMs = state.roundEndsAt
    ? Math.max(0, state.roundEndsAt - now)
    : 0;
  const expired = state.roundEndsAt !== null && remainingMs <= 0;
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const timerPercent = state.roundEndsAt
    ? Math.max(0, Math.min(100, (remainingMs / FREKANS_ROUND_MS) * 100))
    : 0;
  const pickable = online && !reveal && !expired;

  useEffect(() => {
    setSelected(null);
  }, [state.roundIndex]);

  useEffect(() => {
    if (!online) setSelected(null);
  }, [online]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  if (!question) {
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
              📻
            </span>
            <h1>Soru hazırlanıyor…</h1>
            <p>Frekansınız ayarlanıyor.</p>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="room-page game-page">
      <RoomTop
        code={state.code}
        onLeave={onLeave}
        onOpenChat={onOpenChat}
        unreadChat={unreadChat}
      />
      <main className="game frekans-game" aria-labelledby="frekans-question">
        <p className="sr-only" aria-live="polite">
          {reveal
            ? reveal.matched
              ? `Aynı ${isKimDaha ? "kişiyi" : "cevabı"} seçtiniz. Uyum bir arttı.`
              : `Farklı ${isKimDaha ? "kişileri" : "cevapları"} seçtiniz.`
            : `${gameLabel}, soru ${round} / ${TOTAL_ROUNDS}.`}
        </p>

        <section className="frekans-scorebar" aria-label="Uyum durumu">
          <PlayerChip player={you} isYou />
          <div className="frekans-heart">
            <span aria-hidden="true">💞</span>
            <strong>{summary?.matched ?? 0}</strong>
            <small>uyum</small>
          </div>
          <PlayerChip player={partner} />
        </section>

        <div className="round-meter" aria-label={`Soru ${round} / ${TOTAL_ROUNDS}`}>
          {Array.from({ length: TOTAL_ROUNDS }, (_, index) => (
            <span
              key={index}
              className={`round-meter__dot ${
                index < (state.roundIndex ?? 0) ? "is-done" : ""
              } ${index === state.roundIndex ? "is-current" : ""}`}
            />
          ))}
        </div>

        {partnerOffline && (
          <p className="game-wait-banner">
            <span className="pulse-dot" aria-hidden="true" />
            Aşkının bağlantısı bekleniyor…
          </p>
        )}

        <section className="question-card frekans-question">
          {reveal?.matched && (
            <div className="heart-burst" aria-hidden="true">
              {Array.from({ length: 9 }, (_, index) => (
                <span key={index} className={`heart-burst__piece heart-burst__piece--${index + 1}`}>
                  💗
                </span>
              ))}
            </div>
          )}

          <p className="question-card__turn">
            {isKimDaha ? "kim daha" : "frekans"} · ikiniz de cevaplayın
          </p>
          <h1 id="frekans-question" className="question-card__question">
            {question.text}
          </h1>
          <p className="question-card__hint">
            {reveal
              ? reveal.matched
                ? isKimDaha
                  ? "Aynı kişiyi seçtiniz! Uyum +1. 💞"
                  : "Aynı frekanstasınız! İkiniz de aynı cevabı seçtiniz. 💞"
                : isKimDaha
                  ? "Bu soruda farklı kişileri seçtiniz. 💔"
                  : "Bu soruda ayrıştınız. Farklı cevaplar da frekansın bir parçası. 💔"
              : isKimDaha
                ? "Süre bitene kadar seçimini değiştirebilirsin. Aynı kişiyi seçerseniz uyum +1."
                : "Süre bitene kadar cevabını değiştirebilirsin. Aynı cevap uyum +1."}
          </p>

          {!reveal && state.roundEndsAt !== null && (
            <div
              className={`frekans-timer ${secondsLeft <= 5 ? "is-urgent" : ""}`}
              role="timer"
              aria-label={`${secondsLeft} saniye kaldı`}
            >
              <div className="frekans-timer__bar" aria-hidden="true">
                <span style={{ width: `${timerPercent}%` }} />
              </div>
              <span className="frekans-timer__label">{secondsLeft} sn</span>
            </div>
          )}

          <div className="option-grid">
            {question.options.map((_option, index) => {
              const yourAnswer = reveal ? reveal.answers[playerId] : selected;
              const partnerAnswer = reveal ? reveal.answers[partner?.id ?? ""] : null;
              const isOwn = yourAnswer === index;
              const isPartner = partnerAnswer === index;
              const isMatch = Boolean(reveal?.matched) && isOwn && isPartner;
              const classes = [
                "option",
                !reveal && isOwn ? "is-selected" : "",
                isPartner && !isOwn ? "is-frekans-partner" : "",
                isMatch ? "is-match" : "",
                !reveal && hasAnswered ? "is-locked" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <button
                  key={`${question.id}-${index}`}
                  type="button"
                  className={classes}
                  disabled={!pickable}
                  onClick={() => {
                    if (!pickable) return;
                    setSelected(index);
                    onAnswer(index);
                  }}
                >
                  <span className="option__key" aria-hidden="true">
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span className="option__label">{optionLabel(index)}</span>
                  {reveal && (isOwn || isPartner) && (
                    <span className="option__tag">
                      {isMatch
                        ? "ikiniz de 💞"
                        : isOwn
                          ? "senin cevabın"
                          : "aşkının cevabı"}
                    </span>
                  )}
                  {!reveal && isOwn && <span className="option__tag">seçtin</span>}
                </button>
              );
            })}
          </div>

          {!reveal && (hasAnswered || expired) && (
            <p className="waiting-note">
              <span className="waiting-note__heart" aria-hidden="true">
                📻
              </span>
              {expired
                ? "Süre doldu, cevaplar açılıyor…"
                : partnerAnswered
                  ? "İkiniz de cevapladınız. Süre bitince açılacak."
                  : "Cevabın kaydedildi. İstersen değiştir; aşkının cevabı bekleniyor"}
              {!expired && !partnerAnswered && (
                <span className="waiting-dots" aria-hidden="true">
                  <span>.</span>
                  <span>.</span>
                  <span>.</span>
                </span>
              )}
            </p>
          )}

          {reveal && (
            <div className="reveal-progress" aria-hidden="true">
              <span />
            </div>
          )}
        </section>

        <p className="game-footnote">
          {reveal
            ? "Sıradaki soru geliyor…"
            : `Aynı ${isKimDaha ? "kişi" : "cevap"} = +1 uyum. Cevaplar ikiniz de seçene kadar gizli 💞`}
        </p>
      </main>
    </div>
  );
}

function resultTier(percent: number, isKimDaha: boolean) {
  if (isKimDaha) {
    if (percent === 100) {
      return {
        title: "Her konuda aynı kişiyi seçtiniz.",
        line: "Altı sorunun altısı da aynı. Zevkleriniz el ele. 💞",
      };
    }
    if (percent >= 67) {
      return {
        title: "Çoğunlukla aynı kişiyi seçtiniz.",
        line: "Ufak tefek farklar var; ama bakışınız çok yakın. 💗",
      };
    }
    if (percent >= 34) {
      return {
        title: "Arada tatlı farklar var.",
        line: "Bazı konularda ayrıştınız; bu da ilişkinin rengi. 💌",
      };
    }
    return {
      title: "İki farklı bakış, tek ilişki.",
      line: "Neredeyse her konuda ayrıştınız; birbirinizi şaşırtmaya devam. ☕",
    };
  }

  if (percent === 100) {
    return {
      title: "Aynı frekansta titreşiyorsunuz.",
      line: "Altı sorunun altısı da aynı. Kanalınız hiç şaşmıyor. 💞",
    };
  }
  if (percent >= 67) {
    return {
      title: "Frekanslarınız çok yakın.",
      line: "Ufak tefek farklar var; ama sinyal güçlü. 💗",
    };
  }
  if (percent >= 34) {
    return {
      title: "Arada güzel farklar var.",
      line: "Aynı şarkıda farklı notalar; ikiniz de aynı melodidesiniz. 💌",
    };
  }
  return {
    title: "İki ayrı radyo, aynı evde.",
    line: "Biraz daha frekans ayarı yapabilirsiniz. ☕",
  };
}

export function FrekansResults({
  state,
  playerId,
  online,
  onLeave,
  onAgain,
  onLobby,
  onOpenChat,
  unreadChat,
}: ResultsProps) {
  const summary: FrekansSummary | null = state.frekansSummary;
  const matched = summary?.matched ?? 0;
  const total = summary?.total ?? TOTAL_ROUNDS;
  const percent = Math.round((matched / total) * 100);
  const isKimDaha = state.selectedGame === "kim-daha";
  const gameLabel = isKimDaha ? "Kim Daha?" : "Frekans";
  const tier = resultTier(percent, isKimDaha);
  const partner = state.players.find((player) => player.id !== playerId);
  const isHost = state.players.find((player) => player.id === playerId)?.isHost ?? false;
  const bothConnected =
    state.players.length === 2 && state.players.every((player) => player.connected);
  const divergences = (summary?.history ?? []).filter((entry) => !entry.matched);
  const answerText = (
    question: NonNullable<FrekansSummary["history"]>[number]["question"],
    index: number | undefined,
  ) => {
    if (index === undefined) return "—";
    return isKimDaha
      ? (state.players[index]?.name ?? "—")
      : (question.options[index] ?? "—");
  };

  return (
    <div className="room-page">
      <RoomTop
        code={state.code}
        onLeave={onLeave}
        onOpenChat={onOpenChat}
        unreadChat={unreadChat}
      />
      <main className="results frekans-results" aria-labelledby="frekans-results-title">
        <section className="results-hero">
          <p className="eyebrow">{gameLabel} bitti · altı soru</p>
          <h1 id="frekans-results-title">{tier.title}</h1>
          <p className="results-hero__line">{tier.line}</p>

          <div className="love-meter">
            <p className="love-meter__label">uyum yüzdeniz</p>
            <p className="love-meter__value">%{percent}</p>
            <div className="love-meter__track" aria-hidden="true">
              <span style={{ width: `${percent}%` }} />
            </div>
            <p className="love-meter__note">
              {matched} / {total} soruda aynı {isKimDaha ? "kişiyi" : "cevabı"} seçtiniz
            </p>
          </div>

          <section className="diverge-card" aria-labelledby="diverge-title">
            <p className="next-mode__label">
              {isKimDaha ? "kim daha" : "frekans"} farkları
            </p>
            <h2 id="diverge-title">Ayrıştığınız konular</h2>
            {divergences.length === 0 ? (
              <p className="diverge-empty">
                {isKimDaha
                  ? "Hiç ayrışmadınız. Her konuda aynı kişiyi seçtiniz. 💞"
                  : "Hiç ayrışmadınız. Aynı frekansta, aynı şarkıdasınız. 💞"}
              </p>
            ) : (
              <div className="diverge-list">
                {divergences.map((entry) => {
                  const yourIndex = entry.answers[playerId];
                  const partnerIndex = partner ? entry.answers[partner.id] : undefined;
                  return (
                    <article key={entry.question.id} className="diverge-item">
                      <p className="diverge-item__question">{entry.question.text}</p>
                      <div className="diverge-item__answers">
                        <span>
                          <strong>sen</strong>
                          {answerText(entry.question, yourIndex)}
                        </span>
                        <span>
                          <strong>aşkın</strong>
                          {partner ? answerText(entry.question, partnerIndex) : "—"}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <p className="results__summary">
            {!online
              ? "Bağlantı geri gelince yeni tur başlatabilirsin."
              : bothConnected
                ? "Yeni turda skorlar ve uyum sıfırlanır; yeni altı soru gelir."
                : "Aşkının bağlantısı geri gelince yeni tur başlatabilirsin."}
          </p>

          <div className="results__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={onAgain}
              disabled={!online || !bothConnected}
            >
              Bir tur daha 💞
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
