import { useEffect, useState, type FormEvent } from "react";
import { AVATARS } from "../../shared/avatars";
import {
  TOTAL_ROUNDS,
  type GameId,
  type GameMode,
  type RoomSnapshot,
} from "../../shared/types";
import { CopyButton } from "../components/CopyButton";
import { PlayerSeat } from "../components/PlayerSeat";
import { RoomTop } from "../components/RoomTop";
import { ANSWER_PENDING_TIMEOUT_MS, canPickAnswer } from "../lib/answerLock";
import { buildInviteLink } from "../lib/invite";
import { DrawGame, DrawResults } from "./DrawScreens";
import { DateGame, DateResults } from "./DateScreens";
import { FrekansGame, FrekansResults } from "./FrekansScreens";
import { StoryGame, StoryResults, StorySettings } from "./StoryScreens";

type Props = {
  state: RoomSnapshot;
  playerId: string;
  onLeave: () => void;
  onStart: () => void;
  onAnswer: (optionIndex: number) => void;
  onAnswerText: (text: string) => void;
  onJudge: (correct: boolean) => void;
  onSubmitDrawing: (image: string) => void;
  onBid: (amount: number) => void;
  onPass: () => void;
  onRate: (score: number) => void;
  onSubmitStory: (text: string) => void;
  onSetStoryStages: (stages: number) => void;
  onSetStoryWords: (words: number) => void;
  onSetGame: (gameId: GameId) => void;
  onSetMode: (mode: GameMode) => void;
  onAgain: () => void;
  onLobby: () => void;
  online: boolean;
  onOpenChat: () => void;
  unreadChat: number;
};

function modeLabel(mode: GameMode): string {
  return mode === "test" ? "Test" : "Klasik";
}

function ModePicker({
  mode,
  onSetMode,
  disabled,
}: {
  mode: GameMode;
  onSetMode: (mode: GameMode) => void;
  disabled?: boolean;
}) {
  return (
    <div className="mode-picker" role="group" aria-label="Oyun modu">
      <button
        type="button"
        className={`mode-option ${mode === "test" ? "is-active" : ""}`}
        aria-pressed={mode === "test"}
        onClick={() => onSetMode("test")}
        disabled={disabled}
      >
        <span className="mode-option__icon" aria-hidden="true">
          🔤
        </span>
        <span className="mode-option__text">
          <strong>Test</strong>
          <small>4 seçenek, hızlı</small>
        </span>
      </button>
      <button
        type="button"
        className={`mode-option ${mode === "classic" ? "is-active" : ""}`}
        aria-pressed={mode === "classic"}
        onClick={() => onSetMode("classic")}
        disabled={disabled}
      >
        <span className="mode-option__icon" aria-hidden="true">
          ✍️
        </span>
        <span className="mode-option__text">
          <strong>Klasik</strong>
          <small>Cevabı yaz, konu karar verir</small>
        </span>
      </button>
    </div>
  );
}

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
  onLobby,
  onSetMode,
  online,
  onOpenChat,
  unreadChat,
}: Pick<
  Props,
  | "state"
  | "playerId"
  | "onLeave"
  | "onAgain"
  | "onLobby"
  | "onSetMode"
  | "online"
  | "onOpenChat"
  | "unreadChat"
>) {
  const totalScore = state.players.reduce((sum, player) => sum + player.score, 0);
  const percent = Math.round((totalScore / TOTAL_ROUNDS) * 100);
  const tier = resultTier(percent);
  const bothConnected =
    state.players.length === 2 && state.players.every((player) => player.connected);
  const isHost = state.players.find((player) => player.id === playerId)?.isHost ?? false;

  return (
    <div className="room-page">
      <RoomTop
        code={state.code}
        onLeave={onLeave}
        onOpenChat={onOpenChat}
        unreadChat={unreadChat}
      />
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

          <section className="next-mode" aria-label="Sıradaki tur modu">
            <p className="next-mode__label">sıradaki tur</p>
            <ModePicker
              mode={state.mode}
              onSetMode={onSetMode}
              disabled={!online || !isHost}
            />
            <p className="next-mode__note">
              {isHost
                ? "Modu değiştirip yeni turu başlatabilirsin."
                : "Modu oda sahibi seçer; seçim yeni turda geçerli."}
            </p>
          </section>

          <p className="results__summary">
            {!online
              ? "Bağlantı geri gelince yeni tur başlatabilirsin."
              : bothConnected
                ? "Skorlar yeni turda sıfırlanır; yepyeni altı soru gelir."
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
          {isSubject ? " · konu" : " · tahmin ediyor"}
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
  onAnswerText,
  onJudge,
  online,
  onOpenChat,
  unreadChat,
}: Pick<
  Props,
  | "state"
  | "playerId"
  | "onLeave"
  | "onAnswer"
  | "onAnswerText"
  | "onJudge"
  | "online"
  | "onOpenChat"
  | "unreadChat"
>) {
  const [selected, setSelected] = useState<number | null>(null);
  const [textAnswer, setTextAnswer] = useState("");
  const [textPending, setTextPending] = useState(false);
  const [judging, setJudging] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);

  const question = state.question;
  const reveal = state.reveal;
  const testReveal = reveal?.mode === "test" ? reveal : null;
  const classicReveal = reveal?.mode === "classic" ? reveal : null;
  const isSubject = state.subjectId === playerId;
  const hasAnswered = state.answeredPlayerIds.includes(playerId);
  const round = (state.roundIndex ?? 0) + 1;
  const you = state.players.find((p) => p.id === playerId);
  const partner = state.players.find((p) => p.id !== playerId);
  const guesser = state.players.find((p) => p.id !== state.subjectId);
  const partnerOffline = partner?.connected === false;
  const pickable = canPickAnswer({
    online,
    hasAnswered,
    reveal: Boolean(reveal),
    selected,
  });

  useEffect(() => {
    setSelected(null);
    setTextAnswer("");
    setTextPending(false);
    setJudging(false);
    setTextError(null);
  }, [state.roundIndex]);

  useEffect(() => {
    if (!online) {
      setSelected(null);
      setTextPending(false);
      setJudging(false);
    }
  }, [online]);

  useEffect(() => {
    if (selected === null || hasAnswered || reveal || !online) return;
    const timer = setTimeout(() => setSelected(null), ANSWER_PENDING_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [selected, hasAnswered, reveal, online]);

  useEffect(() => {
    if (!textPending || hasAnswered || reveal || !online) return;
    const timer = setTimeout(() => setTextPending(false), ANSWER_PENDING_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [textPending, hasAnswered, reveal, online]);

  useEffect(() => {
    if (!judging) return;
    const timer = setTimeout(() => setJudging(false), ANSWER_PENDING_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [judging]);

  if (reveal?.mode === "frekans" || reveal?.mode === "kim-daha") {
    return null;
  }

  const viewerGuessed = reveal?.guesserId === playerId;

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
              💭
            </span>
            <h1>Soru hazırlanıyor…</h1>
            <p>Bir saniye, kalbimizi hazırlayalım.</p>
          </section>
        </main>
      </div>
    );
  }

  const resultText =
    reveal && reveal.correct !== null
      ? reveal.correct
        ? viewerGuessed
          ? "Taa kalbinden bildin! 💘"
          : `${guesser?.name ?? "Aşkın"} taa kalbinden bildi! 💘`
        : viewerGuessed
          ? "Bu sefer bilemedin. Ama kalbin doğru yerde. 💞"
          : `${guesser?.name ?? "Aşkın"} bu sefer bilemedi. Ama kalbi doğru yerde. 💞`
      : "";

  const hint = reveal
    ? reveal.correct === null
      ? isSubject
        ? "Aşkının tahminini değerlendir."
        : "Aşkın tahminini değerlendiriyor…"
      : resultText
    : isSubject
      ? state.mode === "classic"
        ? "Aşkın tahmin ediyor; cevabın sende kalsın."
        : "Doğru cevabı seç; aşkın seni ne kadar tanıyor, görelim."
      : "Aşkının cevabını tahmin et. Kalbine güven.";

  function submitText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = textAnswer.trim();
    if (!online || hasAnswered || reveal || textPending) return;
    if (Array.from(clean).length < 1) {
      setTextError("Önce bir cevap yaz 💌");
      return;
    }
    if (Array.from(clean).length > 80) {
      setTextError("Cevap en fazla 80 karakter olabilir.");
      return;
    }
    setTextError(null);
    setTextPending(true);
    onAnswerText(clean);
  }

  function judge(correct: boolean) {
    if (!online || judging || !classicReveal || classicReveal.correct !== null) return;
    setJudging(true);
    onJudge(correct);
  }

  return (
    <div className="room-page game-page">
      <RoomTop
        code={state.code}
        onLeave={onLeave}
        onOpenChat={onOpenChat}
        unreadChat={unreadChat}
      />
      <main className="game" aria-labelledby="question-title">
        <p className="sr-only" aria-live="polite">
          {reveal
            ? reveal.correct === null
              ? "Cevaplar açıldı. Tahmin değerlendiriliyor."
              : resultText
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

        <p className="game-mode-chip">
          <span aria-hidden="true">{state.mode === "test" ? "🔤" : "✍️"}</span>
          {modeLabel(state.mode)} modu
        </p>

        {partnerOffline && (
          <p className="game-wait-banner">
            <span className="pulse-dot" aria-hidden="true" />
            Aşkının bağlantısı bekleniyor…
          </p>
        )}

        <section
          className={`question-card ${reveal ? "is-reveal" : ""} ${
            state.mode === "classic" ? "question-card--classic" : ""
          }`}
        >
          {reveal?.correct === true && (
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
          <p className="question-card__hint">{hint}</p>

          {state.mode === "test" && (
            <>
              <div className="option-grid">
                {question.options.map((option, index) => {
                  const isTruth = testReveal?.subjectAnswer === index;
                  const isGuess = testReveal?.guesserAnswer === index;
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
                          {isMatch
                            ? "ikiniz de 💘"
                            : isTruth
                              ? "gerçek cevap"
                              : "tahmin"}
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
            </>
          )}

          {state.mode === "classic" && !reveal && isSubject && (
            <div className="classic-subject-wait">
              <span className="classic-subject-wait__heart" aria-hidden="true">
                💭
              </span>
              <strong>Aşkın tahmin ediyor…</strong>
              <p>Cevabın sende kalsın; tahmin gelince sen onaylayacaksın.</p>
            </div>
          )}

          {state.mode === "classic" && !reveal && !isSubject && (
            <form className="classic-form" onSubmit={submitText}>
              <label className="classic-form__label" htmlFor="classic-answer">
                Tahminin
              </label>
              <div className="classic-form__row">
                <input
                  id="classic-answer"
                  className="input classic-form__input"
                  value={textAnswer}
                  onChange={(event) => setTextAnswer(event.target.value)}
                  maxLength={80}
                  placeholder="Aşkının cevabı…"
                  autoComplete="off"
                  disabled={!online || hasAnswered || textPending}
                />
                <button
                  type="submit"
                  className="btn btn--primary classic-form__submit"
                  disabled={
                    !online ||
                    hasAnswered ||
                    textPending ||
                    textAnswer.trim().length === 0
                  }
                >
                  {textPending ? "Gönderiliyor…" : "Gönder 💌"}
                </button>
              </div>
              {textError && (
                <p className="form-error" role="alert">
                  {textError}
                </p>
              )}
              <p className="classic-form__hint">
                Aklına ilk geleni yaz; doğru mu, konu karar verecek.
              </p>
            </form>
          )}

          {classicReveal && (
            <div className="classic-reveal">
              <div className="answer-cards answer-cards--single">
                <article
                  className={`answer-card answer-card--guess ${
                    classicReveal.correct === true ? "is-match" : ""
                  }`}
                >
                  <span>{isSubject ? "aşkının tahmini" : "senin tahminin"}</span>
                  <p>{classicReveal.guesserAnswer}</p>
                </article>
              </div>

              {classicReveal.correct === null ? (
                isSubject ? (
                  <div className="judge-actions">
                    <p className="judge-actions__label">Tahmin doğru mu?</p>
                    <div className="judge-actions__buttons">
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={() => judge(true)}
                        disabled={judging || !online}
                      >
                        Bildi 💘
                      </button>
                      <button
                        type="button"
                        className="btn btn--soft"
                        onClick={() => judge(false)}
                        disabled={judging || !online}
                      >
                        Bilemedi 💔
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="judge-wait">
                    <span className="waiting-note__heart" aria-hidden="true">
                      💌
                    </span>
                    Aşkın tahmini değerlendiriyor
                    <span className="waiting-dots" aria-hidden="true">
                      <span>.</span>
                      <span>.</span>
                      <span>.</span>
                    </span>
                  </p>
                )
              ) : (
                <div className="reveal-progress" aria-hidden="true">
                  <span />
                </div>
              )}
            </div>
          )}
        </section>

        <p className="game-footnote">
          {reveal
            ? reveal.correct === null
              ? "Aşkın karar verince sıradaki soru gelir 💌"
              : "Sıradaki soru geliyor…"
            : state.mode === "classic"
              ? "Klasikte tahmini yalnız tahmin eden yazar; cevabı konu onaylar 💌"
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
  onAnswerText,
  onJudge,
  onSubmitDrawing,
  onBid,
  onPass,
  onRate,
  onSubmitStory,
  onSetStoryStages,
  onSetStoryWords,
  onSetGame,
  onSetMode,
  onAgain,
  onLobby,
  online,
  onOpenChat,
  unreadChat,
}: Props) {
  if (state.phase === "playing" || state.phase === "reveal") {
    if (state.selectedGame === "story") {
      return (
        <StoryGame
          state={state}
          playerId={playerId}
          online={online}
          onLeave={onLeave}
          onSubmitStory={onSubmitStory}
          onOpenChat={onOpenChat}
          unreadChat={unreadChat}
        />
      );
    }
    if (state.selectedGame === "date") {
      return (
        <DateGame
          state={state}
          playerId={playerId}
          online={online}
          onLeave={onLeave}
          onBid={onBid}
          onPass={onPass}
          onOpenChat={onOpenChat}
          unreadChat={unreadChat}
        />
      );
    }
    if (state.selectedGame === "draw") {
      return (
        <DrawGame
          state={state}
          playerId={playerId}
          online={online}
          onLeave={onLeave}
          onSubmitDrawing={onSubmitDrawing}
          onOpenChat={onOpenChat}
          unreadChat={unreadChat}
        />
      );
    }
    if (
      state.selectedGame === "frekans" ||
      state.selectedGame === "kim-daha"
    ) {
      return (
        <FrekansGame
          state={state}
          playerId={playerId}
          online={online}
          onLeave={onLeave}
          onAnswer={onAnswer}
          onOpenChat={onOpenChat}
          unreadChat={unreadChat}
        />
      );
    }
    return (
      <GameView
        state={state}
        playerId={playerId}
        onLeave={onLeave}
        onAnswer={onAnswer}
        onAnswerText={onAnswerText}
        onJudge={onJudge}
        online={online}
        onOpenChat={onOpenChat}
        unreadChat={unreadChat}
      />
    );
  }

  if (state.phase === "results") {
    if (state.selectedGame === "story") {
      return (
        <StoryResults
          state={state}
          playerId={playerId}
          online={online}
          onLeave={onLeave}
          onAgain={onAgain}
          onLobby={onLobby}
          onSetStages={onSetStoryStages}
          onSetWords={onSetStoryWords}
          onOpenChat={onOpenChat}
          unreadChat={unreadChat}
        />
      );
    }
    if (state.selectedGame === "date") {
      return (
        <DateResults
          state={state}
          playerId={playerId}
          online={online}
          onLeave={onLeave}
          onAgain={onAgain}
          onLobby={onLobby}
          onRate={onRate}
          onOpenChat={onOpenChat}
          unreadChat={unreadChat}
        />
      );
    }
    if (state.selectedGame === "draw") {
      return (
        <DrawResults
          state={state}
          playerId={playerId}
          online={online}
          onLeave={onLeave}
          onAgain={onAgain}
          onLobby={onLobby}
          onOpenChat={onOpenChat}
          unreadChat={unreadChat}
        />
      );
    }
    if (
      state.selectedGame === "frekans" ||
      state.selectedGame === "kim-daha"
    ) {
      return (
        <FrekansResults
          state={state}
          playerId={playerId}
          online={online}
          onLeave={onLeave}
          onAgain={onAgain}
          onLobby={onLobby}
          onOpenChat={onOpenChat}
          unreadChat={unreadChat}
        />
      );
    }
    return (
      <ResultsView
        state={state}
        playerId={playerId}
        onLeave={onLeave}
        onAgain={onAgain}
        onLobby={onLobby}
        onSetMode={onSetMode}
        online={online}
        onOpenChat={onOpenChat}
        unreadChat={unreadChat}
      />
    );
  }

  const you = state.players.find((p) => p.id === playerId);
  const partner = state.players.find((p) => p.id !== playerId);
  const bothHere =
    state.players.length === 2 && state.players.every((p) => p.connected);
  const selectedGame = state.selectedGame;
  const isHost = Boolean(you?.isHost);

  return (
    <div className="room-page">
      <RoomTop
        code={state.code}
        onLeave={onLeave}
        onOpenChat={onOpenChat}
        unreadChat={unreadChat}
      />
      <main className="room">
        <div className="room-heading">
          <p className="eyebrow">
            <span aria-hidden="true">💞</span> özel odanız
          </p>
          <h1>{bothHere ? "İkiniz de buradasınız." : "Aşkın yolda…"}</h1>
          <p>
            {bothHere
              ? "Önce oyunu seçin, sonra modu. Gerisi kalplerinize kalmış."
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

        {bothHere && (
          <section className="room-games" aria-labelledby="room-games-title">
            <div className="room-games__head">
              <p className="eyebrow">oyun listesi</p>
              <h2 id="room-games-title">Hangi oyunu oynayalım?</h2>
              <p>Oyunu oda sahibi seçer; seçim iki cihazda da anında görünür.</p>
            </div>

            <div className="room-games__grid">
              <button
                type="button"
                className={`room-game ${
                  selectedGame === "know-me" ? "is-selected" : ""
                }`}
                aria-pressed={selectedGame === "know-me"}
                onClick={() => onSetGame("know-me")}
                disabled={!isHost || !online}
              >
                <span className="room-game__tag">
                  {selectedGame === "know-me"
                    ? "seçildi ✓"
                    : isHost
                      ? "oynanabilir"
                      : "oda sahibi seçecek"}
                </span>
                <span className="room-game__emoji" aria-hidden="true">
                  💌
                </span>
                <strong>Beni Ne Kadar Tanıyorsun?</strong>
                <small>Altı soru · Test veya Klasik</small>
                <span className="room-game__cta">
                  {selectedGame === "know-me"
                    ? "Seçildi"
                    : isHost
                      ? "Bu oyunu seç"
                      : "Oda sahibi seçecek"}
                </span>
              </button>

              <button
                type="button"
                className={`room-game ${
                  selectedGame === "frekans" ? "is-selected" : ""
                }`}
                aria-pressed={selectedGame === "frekans"}
                onClick={() => onSetGame("frekans")}
                disabled={!isHost || !online}
              >
                <span className="room-game__tag">
                  {selectedGame === "frekans"
                    ? "seçildi ✓"
                    : isHost
                      ? "oynanabilir"
                      : "oda sahibi seçecek"}
                </span>
                <span className="room-game__emoji" aria-hidden="true">
                  📻
                </span>
                <strong>Frekans</strong>
                <small>Aynı soruya gizli cevap; aynı seçim uyum</small>
                <span className="room-game__cta">
                  {selectedGame === "frekans"
                    ? "Seçildi"
                    : isHost
                      ? "Bu oyunu seç"
                      : "Oda sahibi seçecek"}
                </span>
              </button>

              <button
                type="button"
                className={`room-game ${
                  selectedGame === "kim-daha" ? "is-selected" : ""
                }`}
                aria-pressed={selectedGame === "kim-daha"}
                onClick={() => onSetGame("kim-daha")}
                disabled={!isHost || !online}
              >
                <span className="room-game__tag">
                  {selectedGame === "kim-daha"
                    ? "seçildi ✓"
                    : isHost
                      ? "oynanabilir"
                      : "oda sahibi seçecek"}
                </span>
                <span className="room-game__emoji" aria-hidden="true">
                  💘
                </span>
                <strong>Kim Daha?</strong>
                <small>İkinizden birini seçin; aynı kişi uyum kazandırır</small>
                <span className="room-game__cta">
                  {selectedGame === "kim-daha"
                    ? "Seçildi"
                    : isHost
                      ? "Bu oyunu seç"
                      : "Oda sahibi seçecek"}
                </span>
              </button>

              <button
                type="button"
                className={`room-game ${
                  selectedGame === "draw" ? "is-selected" : ""
                }`}
                aria-pressed={selectedGame === "draw"}
                onClick={() => onSetGame("draw")}
                disabled={!isHost || !online}
              >
                <span className="room-game__tag">
                  {selectedGame === "draw"
                    ? "seçildi ✓"
                    : isHost
                      ? "oynanabilir"
                      : "oda sahibi seçecek"}
                </span>
                <span className="room-game__emoji" aria-hidden="true">
                  🎨
                </span>
                <strong>Aynı Anda Çiz</strong>
                <small>Aynı kelimeyi çizin, sonra çizimleri karşılaştırın</small>
                <span className="room-game__cta">
                  {selectedGame === "draw"
                    ? "Seçildi"
                    : isHost
                      ? "Bu oyunu seç"
                      : "Oda sahibi seçecek"}
                </span>
              </button>

              <button
                type="button"
                className={`room-game ${
                  selectedGame === "date" ? "is-selected" : ""
                }`}
                aria-pressed={selectedGame === "date"}
                onClick={() => onSetGame("date")}
                disabled={!isHost || !online}
              >
                <span className="room-game__tag">
                  {selectedGame === "date"
                    ? "seçildi ✓"
                    : isHost
                      ? "oynanabilir"
                      : "oda sahibi seçecek"}
                </span>
                <span className="room-game__emoji" aria-hidden="true">
                  🎟️
                </span>
                <strong>20 TL'ye Randevu</strong>
                <small>20 TL bütçeyle randevu kartlarını toplayın</small>
                <span className="room-game__cta">
                  {selectedGame === "date"
                    ? "Seçildi"
                    : isHost
                      ? "Bu oyunu seç"
                      : "Oda sahibi seçecek"}
                </span>
              </button>

              <button
                type="button"
                className={`room-game ${
                  selectedGame === "story" ? "is-selected" : ""
                }`}
                aria-pressed={selectedGame === "story"}
                onClick={() => onSetGame("story")}
                disabled={!isHost || !online}
              >
                <span className="room-game__tag">
                  {selectedGame === "story"
                    ? "seçildi ✓"
                    : isHost
                      ? "oynanabilir"
                      : "oda sahibi seçecek"}
                </span>
                <span className="room-game__emoji" aria-hidden="true">
                  📖
                </span>
                <strong>Hikâye Zinciri</strong>
                <small>İki hikâye; her turda el değiştirir</small>
                <span className="room-game__cta">
                  {selectedGame === "story"
                    ? "Seçildi"
                    : isHost
                      ? "Bu oyunu seç"
                      : "Oda sahibi seçecek"}
                </span>
              </button>
            </div>

            {!selectedGame && (
              <p className="room-games__hint">
                {isHost
                  ? "Başlamak için yukarıdan bir oyun seçin."
                  : "Oyunu oda sahibi seçecek; seçim anında burada görünecek."}
              </p>
            )}
          </section>
        )}

        {!bothHere && (
          <p className="lobby-next-note">
            <span className="pulse-dot" aria-hidden="true" />
            Aşkın bağlanınca oyun listesi burada açılacak.
          </p>
        )}

        {bothHere && selectedGame === "know-me" && (
          <section className="mode-card" aria-labelledby="mode-title">
            <div className="mode-card__head">
              <p className="eyebrow">nasıl oynayalım?</p>
              <h2 id="mode-title">Modu seçin.</h2>
              <p>
                Test hızlı ve net; klasik daha kişisel. Modu oda sahibi seçer.
              </p>
            </div>
            <ModePicker
              mode={state.mode}
              onSetMode={onSetMode}
              disabled={!online || !isHost}
            />
          </section>
        )}

        {bothHere && selectedGame === "story" && (
          <StorySettings
            stages={state.storyStages}
            words={state.storyWords}
            isHost={isHost}
            online={online}
            onSetStages={onSetStoryStages}
            onSetWords={onSetStoryWords}
          />
        )}

        {bothHere && selectedGame && (
          <section className="game-cta game-cta--ready">
            <div className="game-cta__copy">
              <span className="game-cta__badge">
                {selectedGame === "story"
                  ? "oyun 06 · hikâye zinciri"
                  : selectedGame === "date"
                    ? "oyun 05 · 20 tl'ye randevu"
                    : selectedGame === "draw"
                      ? "oyun 04 · aynı anda çiz"
                      : selectedGame === "kim-daha"
                        ? "oyun 03 · kim daha"
                        : selectedGame === "frekans"
                          ? "oyun 02 · frekans"
                          : `oyun 01 · ${modeLabel(state.mode).toLowerCase()}`}
              </span>
              <h2>
                {selectedGame === "story"
                  ? "Hikâye Zinciri"
                  : selectedGame === "date"
                    ? "20 TL'ye Randevu"
                    : selectedGame === "draw"
                      ? "Aynı Anda Çiz"
                      : selectedGame === "kim-daha"
                        ? "Kim Daha?"
                        : selectedGame === "frekans"
                          ? "Frekans"
                          : "Beni Ne Kadar Tanıyorsun?"}
              </h2>
              <p>
                {selectedGame === "story"
                  ? "İki hikâye, seçtiğiniz kadar cümle. Her turda hikâyeler el değiştirir; karşı taraf yalnızca son 2–3 kelimeyi görür."
                  : selectedGame === "date"
                    ? "20 TL bütçeyle 10 randevu kartını açık artırmayla toplayın; sonunda planlarınızı birbirinize puanlayın."
                    : selectedGame === "draw"
                      ? "Üç kelime, 60 saniye, iki çizim. Aynı kelimeyi aynı anda çizin; sonra çizimleri alt alta görün. Kazanan yok, kahkaha var."
                      : selectedGame === "kim-daha"
                        ? "İkinizden birini seçin; aynı kişiyi seçerseniz uyum artar. Sonunda hangi konularda ayrıştığınızı görün."
                        : selectedGame === "frekans"
                          ? "Aynı soruya ikiniz de gizli cevap verin. Aynı cevabı seçerseniz uyum artar; sonunda nerede ayrıştığınızı görün."
                          : state.mode === "test"
                            ? "Altı soru, dört seçenek. Doğru tahmin bir puan, yanlış tahmin tatlı bir kahkaha."
                            : "Altı soru, yazılı cevap. Konu olan kişi tahmini değerlendirir; doğruysa puan."}
              </p>
            </div>
            <div className="game-cta__action">
              <button
                type="button"
                className="btn btn--primary"
                onClick={onStart}
                disabled={!online}
              >
                {selectedGame === "story"
                  ? "Hikâyeyi başlat 📖"
                  : selectedGame === "date"
                    ? "Açık artırmayı başlat 🎟️"
                    : selectedGame === "draw"
                      ? "Çizmeye başla 🎨"
                      : selectedGame === "kim-daha"
                        ? "Kim Daha? ile başla 💘"
                        : selectedGame === "frekans"
                          ? "Frekans ile başla 📻"
                          : `${modeLabel(state.mode)} modunda başla 💌`}
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
