import { useEffect, useState } from "react";
import { AVATARS } from "../../shared/avatars";
import { TOTAL_ROUNDS, type RoomSnapshot } from "../../shared/types";
import { CopyButton } from "../components/CopyButton";
import { Logo } from "../components/Logo";
import { PlayerSeat } from "../components/PlayerSeat";
import { ANSWER_PENDING_TIMEOUT_MS, canPickAnswer } from "../lib/answerLock";
import { buildInviteLink } from "../lib/invite";

type Props = {
  state: RoomSnapshot;
  playerId: string;
  onLeave: () => void;
  onStart: () => void;
  onAnswer: (optionIndex: number) => void;
  onAgain: () => void;
  online: boolean;
};

function resultTier(percent: number) {
  if (percent === 100) {
    return {
      title: "Ruh ikizi modu: açık.",
      line: "Altı sorunun altısı da kalpten. Bu iş tamam. 💞",
    };
  }
  if (percent >= 67) {
    return {
      title: "Birbirinizi iyi tanıyorsunuz.",
      line: "Kalpler yerinde; birkaç tatlı detay daha eklenebilir. 💗",
    };
  }
  if (percent >= 34) {
    return {
      title: "Tatlı bir başlangıç.",
      line: "Birkaç uzun sohbet ve bol kahve; bu iş olur. 💌",
    };
  }
  return {
    title: "Bu akşam uzun bir sohbet lazım.",
    line: "Ama sevgi puanınız tam. Gerisini birlikte çözersiniz. ☕",
  };
}

function ResultsView({
  state,
  playerId,
  onLeave,
  onAgain,
  online,
}: Omit<Props, "onStart" | "onAnswer">) {
  const totalScore = state.players.reduce((sum, player) => sum + player.score, 0);
  const percent = Math.round((totalScore / TOTAL_ROUNDS) * 100);
  const tier = resultTier(percent);
  const bothConnected =
    state.players.length === 2 && state.players.every((player) => player.connected);

  return (
    <div className="room-page">
      <RoomTop code={state.code} onLeave={onLeave} />
      <main className="results" aria-labelledby="results-title">
        <section className="results-hero">
          <p className="eyebrow">oyun bitti · altı soru</p>
          <h1 id="results-title">{tier.title}</h1>
          <p className="results-hero__line">{tier.line}</p>

          <div className="love-meter">
            <p className="love-meter__label">aşk dereceniz</p>
            <p className="love-meter__value">%{percent}</p>
            <div className="love-meter__track" aria-hidden="true">
              <span style={{ width: `${percent}%` }} />
            </div>
            <p className="love-meter__note">
              {totalScore} / {TOTAL_ROUNDS} kalpten bildiniz
            </p>
          </div>

          <div className="results__cards">
            {state.players.map((player) => {
              const isYou = player.id === playerId;
              const playerPercent = Math.round(
                (player.score / (TOTAL_ROUNDS / 2)) * 100,
              );
              return (
                <article
                  key={player.id}
                  className={`result-card ${isYou ? "result-card--you" : ""}`}
                >
                  <div className="result-card__avatar" aria-hidden="true">
                    {AVATARS[player.avatar].emoji}
                  </div>
                  <p className="result-card__who">
                    {isYou ? "sen" : "aşkın"} · {player.name}
                  </p>
                  <p className="result-card__score">%{playerPercent}</p>
                  <p className="result-card__hint">
                    {isYou
                      ? `aşkını ${player.score}/${TOTAL_ROUNDS / 2} tanıyorsun`
                      : `seni ${player.score}/${TOTAL_ROUNDS / 2} tanıyor`}
                  </p>
                  <div className="result-card__track" aria-hidden="true">
                    <span style={{ width: `${playerPercent}%` }} />
                  </div>
                </article>
              );
            })}
          </div>

          <p className="results__summary">
            {!online
              ? "Bağlantı geri gelince yeni tur başlatabilirsin."
              : bothConnected
                ? "Skorlar yeni turda sıfırlanır; yeni turda yepyeni altı soru gelir."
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
            <button type="button" className="btn btn--ghost" onClick={onLeave}>
              Odadan ayrıl
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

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

function ScoreCard({
  player,
  isYou,
  isSubject,
}: {
  player: RoomSnapshot["players"][number] | undefined;
  isYou?: boolean;
  isSubject?: boolean;
}) {
  if (!player) return null;
  return (
    <div className={`score-card ${isSubject ? "score-card--subject" : ""}`}>
      <span className="score-card__avatar" aria-hidden="true">
        {AVATARS[player.avatar].emoji}
      </span>
      <div className="score-card__who">
        <strong>{player.name}</strong>
        <span>
          {isYou ? "sen" : "aşkın"}
          {isSubject ? " · anlatıyor" : " · tahmin ediyor"}
        </span>
      </div>
      <span key={player.score} className="score-card__score">
        {player.score}
      </span>
    </div>
  );
}

function GameView({
  state,
  playerId,
  onLeave,
  onAnswer,
  online,
}: Omit<Props, "onStart" | "onAgain">) {
  const [selected, setSelected] = useState<number | null>(null);
  const question = state.question;
  const reveal = state.reveal;
  const isSubject = state.subjectId === playerId;
  const hasAnswered = state.answeredPlayerIds.includes(playerId);
  const round = (state.roundIndex ?? 0) + 1;
  const you = state.players.find((p) => p.id === playerId);
  const partner = state.players.find((p) => p.id !== playerId);
  const guesser = state.players.find((p) => p.id !== state.subjectId);
  const partnerOffline = partner?.connected === false;
  const viewerGuessed = reveal?.guesserId === playerId;
  const pickable = canPickAnswer({
    online,
    hasAnswered,
    reveal: Boolean(reveal),
    selected,
  });

  useEffect(() => {
    setSelected(null);
  }, [state.roundIndex]);

  useEffect(() => {
    if (!online) setSelected(null);
  }, [online]);

  // Sunucu cevabı kaydederse state kilitler; kaydetmezse 6 sn sonra tekrar denenebilir.
  useEffect(() => {
    if (selected === null || hasAnswered || reveal || !online) return;
    const timer = setTimeout(() => setSelected(null), ANSWER_PENDING_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [selected, hasAnswered, reveal, online]);

  if (!question) {
    return (
      <div className="room-page">
        <RoomTop code={state.code} onLeave={onLeave} />
        <main className="room">
          <section className="room-panel--placeholder">
            <span className="room-panel__emoji" aria-hidden="true">
              💭
            </span>
            <h1>Soru hazırlanıyor…</h1>
            <p>Bir saniye, kalbimizi hazırlayalım.</p>
          </section>
        </main>
      </div>
    );
  }

  const resultText = reveal
    ? reveal.correct
      ? viewerGuessed
        ? "Taa kalbinden bildin! 💘"
        : `${guesser?.name ?? "Aşkın"} taa kalbinden bildi! 💘`
      : viewerGuessed
        ? "Bu sefer bilemedin. Ama kalbin doğru yerde. 💞"
        : `${guesser?.name ?? "Aşkın"} bu sefer bilemedi. Ama kalbi doğru yerde. 💞`
    : "";

  return (
    <div className="room-page game-page">
      <RoomTop code={state.code} onLeave={onLeave} />
      <main className="game" aria-labelledby="question-title">
        <p className="sr-only" aria-live="polite">
          {reveal
            ? resultText
            : `Soru ${round} / ${TOTAL_ROUNDS}. ${
                isSubject ? "Senin hakkında." : "Aşkın hakkında."
              }`}
        </p>

        <section className="scorebar" aria-label="Skorlar">
          <ScoreCard player={you} isYou isSubject={isSubject} />
          <div className="scorebar__heart" aria-hidden="true">
            💞
          </div>
          <ScoreCard player={partner} isSubject={!isSubject && Boolean(partner)} />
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

        <section className={`question-card ${reveal ? "is-reveal" : ""}`}>
          {reveal && reveal.correct && (
            <div className="heart-burst" aria-hidden="true">
              {Array.from({ length: 9 }, (_, index) => (
                <span key={index} className={`heart-burst__piece heart-burst__piece--${index + 1}`}>
                  💗
                </span>
              ))}
            </div>
          )}

          <p className="question-card__turn">
            {reveal
              ? "Cevaplar açıldı"
              : isSubject
                ? "Senin hakkında 💭"
                : "Aşkın hakkında 💭"}
          </p>
          <h1 id="question-title" className="question-card__question">
            {question.text}
          </h1>
          <p className="question-card__hint">
            {reveal
              ? resultText
              : isSubject
                ? "Doğru cevabı seç; aşkın seni ne kadar tanıyor, görelim."
                : "Aşkının cevabını tahmin et. Kalbine güven."}
          </p>

          <div className="option-grid">
            {question.options.map((option, index) => {
              const isTruth = reveal?.subjectAnswer === index;
              const isGuess = reveal?.guesserAnswer === index;
              const isMatch = isTruth && isGuess;
              const classes = [
                "option",
                !reveal && selected === index ? "is-selected" : "",
                !reveal && hasAnswered ? "is-locked" : "",
                isTruth ? "is-truth" : "",
                isGuess && !isTruth ? "is-guess" : "",
                isMatch ? "is-match" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <button
                  key={option}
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
                  <span className="option__label">{option}</span>
                  {reveal && (isTruth || isGuess) && (
                    <span className="option__tag">
                      {isMatch ? "ikiniz de 💘" : isTruth ? "gerçek cevap" : "tahmin"}
                    </span>
                  )}
                  {!reveal && selected === index && (
                    <span className="option__tag">seçtin</span>
                  )}
                </button>
              );
            })}
          </div>

          {!reveal && hasAnswered && (
            <p className="waiting-note">
              <span className="waiting-note__heart" aria-hidden="true">
                💌
              </span>
              Cevabın kaydedildi. Aşkın da seçince açılacak
              <span className="waiting-dots" aria-hidden="true">
                <span>.</span>
                <span>.</span>
                <span>.</span>
              </span>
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
            : "Cevaplar ikiniz de seçene kadar gizli kalır 💌"}
        </p>
      </main>
    </div>
  );
}

export function RoomScreen({
  state,
  playerId,
  onLeave,
  onStart,
  onAnswer,
  onAgain,
  online,
}: Props) {
  if (state.phase === "playing" || state.phase === "reveal") {
    return (
      <GameView
        state={state}
        playerId={playerId}
        onLeave={onLeave}
        onAnswer={onAnswer}
        online={online}
      />
    );
  }

  if (state.phase === "results") {
    return (
      <ResultsView
        state={state}
        playerId={playerId}
        onLeave={onLeave}
        onAgain={onAgain}
        online={online}
      />
    );
  }

  const you = state.players.find((p) => p.id === playerId);
  const partner = state.players.find((p) => p.id !== playerId);
  const bothHere =
    state.players.length === 2 && state.players.every((p) => p.connected);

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
              <button
                type="button"
                className="btn btn--primary"
                onClick={onStart}
                disabled={!online}
              >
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
