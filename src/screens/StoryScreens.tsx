import { useEffect, useRef, useState } from "react";
import { AVATARS } from "../../shared/avatars";
import {
  STORY_ROUND_MS,
  type RoomSnapshot,
  type StoryItem,
} from "../../shared/types";
import { RoomTop } from "../components/RoomTop";

type GameProps = {
  state: RoomSnapshot;
  playerId: string;
  online: boolean;
  onLeave: () => void;
  onSubmitStory: (text: string) => void;
  onOpenChat: () => void;
  unreadChat: number;
};

type ResultsProps = Omit<GameProps, "onSubmitStory"> & {
  onAgain: () => void;
  onLobby: () => void;
  onSetStages: (stages: number) => void;
  onSetWords: (words: number) => void;
};

function playerName(
  state: RoomSnapshot,
  playerId: string | null | undefined,
  fallback = "Aşkın",
): string {
  if (!playerId) return fallback;
  return state.players.find((player) => player.id === playerId)?.name ?? fallback;
}

export function StorySettings({
  stages,
  words,
  isHost,
  online,
  onSetStages,
  onSetWords,
}: {
  stages: number;
  words: number;
  isHost: boolean;
  online: boolean;
  onSetStages: (stages: number) => void;
  onSetWords: (words: number) => void;
}) {
  return (
    <section className="story-settings" aria-labelledby="story-settings-title">
      <div className="story-settings__head">
        <p className="eyebrow">hikâye ayarları</p>
        <h2 id="story-settings-title">Kaç aşama, kaç kelime?</h2>
        <p>Oda sahibi seçer; seçim iki cihazda da görünür.</p>
      </div>

      <div className="story-settings__row" role="group" aria-label="Aşama sayısı">
        <span>Aşama sayısı</span>
        {[2, 3, 4, 5, 6].map((value) => (
          <button
            key={value}
            type="button"
            className={`story-setting ${stages === value ? "is-selected" : ""}`}
            aria-pressed={stages === value}
            onClick={() => onSetStages(value)}
            disabled={!isHost || !online}
          >
            {value}
          </button>
        ))}
      </div>

      <div
        className="story-settings__row"
        role="group"
        aria-label="İpucu kelime sayısı"
      >
        <span>İpucu</span>
        {[2, 3].map((value) => (
          <button
            key={value}
            type="button"
            className={`story-setting story-setting--wide ${
              words === value ? "is-selected" : ""
            }`}
            aria-pressed={words === value}
            onClick={() => onSetWords(value)}
            disabled={!isHost || !online}
          >
            son {value} kelime
          </button>
        ))}
      </div>
    </section>
  );
}

function StoryCard({ item, state }: { item: StoryItem; state: RoomSnapshot }) {
  const owner = playerName(state, item.ownerId, "Aşkın");
  return (
    <article className="story-card">
      <header className="story-card__head">
        <h2>{owner} başlattı</h2>
        <small>{item.sentences.length} cümle</small>
      </header>
      <ol className="story-sentences">
        {item.sentences.map((sentence, index) => {
          const author = state.players.find(
            (player) => player.id === sentence.authorId,
          );
          const missing = sentence.text === "…";
          return (
            <li className="story-sentence" key={`${sentence.authorId}-${index}`}>
              <span className="story-sentence__avatar" aria-hidden="true">
                {author ? AVATARS[author.avatar].emoji : "💗"}
              </span>
              <div>
                <p className={missing ? "is-missing" : ""}>
                  {missing ? "(bu turda cümle gelmedi)" : sentence.text}
                </p>
                <small>{author?.name ?? "Aşkın"}</small>
              </div>
            </li>
          );
        })}
      </ol>
    </article>
  );
}

export function StoryGame({
  state,
  playerId,
  online,
  onLeave,
  onSubmitStory,
  onOpenChat,
  unreadChat,
}: GameProps) {
  const story = state.story;
  const [text, setText] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const textRef = useRef(text);
  const submitRef = useRef(onSubmitStory);

  useEffect(() => {
    textRef.current = text;
  }, [text]);

  useEffect(() => {
    submitRef.current = onSubmitStory;
  }, [onSubmitStory]);

  useEffect(() => {
    setText("");
  }, [story?.stage]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  const submitted = story?.submittedPlayerIds.includes(playerId) ?? false;
  const endsAt = story?.endsAt ?? null;

  useEffect(() => {
    if (!endsAt || submitted || !online) return;
    const delay = Math.max(0, endsAt - Date.now() - 1200);
    const timer = setTimeout(() => {
      const value = textRef.current.trim();
      if (value && !submitted) submitRef.current(value);
    }, delay);
    return () => clearTimeout(timer);
  }, [endsAt, submitted, online]);

  if (!story) {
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
              📖
            </span>
            <h1>Hikâye hazırlanıyor…</h1>
            <p>Sayfalar açılıyor.</p>
          </section>
        </main>
      </div>
    );
  }

  const playerIndex = state.players.findIndex((player) => player.id === playerId);
  const assignedIndex = (story.stage + Math.max(0, playerIndex)) % 2;
  const preview = story.previews[assignedIndex];
  const owner = state.players.find((player) => player.id === preview?.ownerId);
  const isOwn = owner?.id === playerId;
  const partner = state.players.find((player) => player.id !== playerId);
  const partnerSubmitted = partner
    ? story.submittedPlayerIds.includes(partner.id)
    : false;
  const remaining = endsAt ? Math.max(0, endsAt - now) : 0;
  const seconds = Math.ceil(remaining / 1000);
  const percent = endsAt
    ? Math.max(0, Math.min(100, (remaining / STORY_ROUND_MS) * 100))
    : 0;
  const trimmed = text.trim();

  return (
    <div className="room-page game-page story-page">
      <RoomTop
        code={state.code}
        onLeave={onLeave}
        onOpenChat={onOpenChat}
        unreadChat={unreadChat}
      />
      <main className="game story-game" aria-labelledby="story-title">
        <p className="sr-only" aria-live="polite">
          Aşama {story.stage + 1} / {story.total}.{" "}
          {submitted
            ? "Cümlen gönderildi, aşkının cümlesi bekleniyor."
            : preview?.snippet
              ? `Hikâyenin son kelimeleri: ${preview.snippet}`
              : "İlk cümleyi sen yaz."}
        </p>

        <div className="story-heading">
          <p className="eyebrow">
            <span aria-hidden="true">📖</span> hikâye zinciri
          </p>
          <h1 id="story-title">
            Aşama {story.stage + 1} / {story.total}
          </h1>
          <div className="story-meta">
            <span className={isOwn ? "is-own" : ""}>
              {isOwn ? "Kendi hikâyen" : "Aşkının hikâyesi"}
            </span>
            <span>{seconds} sn</span>
          </div>
        </div>

        <div
          className={`frekans-timer story-timer ${
            seconds <= 10 ? "is-urgent" : ""
          }`}
          role="timer"
          aria-label={`${seconds} saniye kaldı`}
        >
          <div className="frekans-timer__bar" aria-hidden="true">
            <span style={{ width: `${percent}%` }} />
          </div>
          <span className="frekans-timer__label">{seconds} sn</span>
        </div>

        <section className="story-hint" aria-labelledby="story-hint-title">
          <p className="story-hint__label">Hikâyenin kaldığı yer</p>
          {preview?.snippet ? (
            <p id="story-hint-title" className="story-hint__quote">
              “…{preview.snippet}”
            </p>
          ) : (
            <p id="story-hint-title" className="story-hint__empty">
              İlk cümleyi sen yaz.
            </p>
          )}
          <p className="story-hint__note">
            Hikâye el değiştirirken yalnızca son {state.storyWords} kelime
            görünür; tam hikâye sonuçta açılır.
          </p>
        </section>

        {submitted ? (
          <p className="story-waiting">
            {partnerSubmitted
              ? "Aşkın da yazdı; sıradaki aşama hazırlanıyor…"
              : "Cümlen gönderildi; aşkının cümlesi bekleniyor…"}
          </p>
        ) : (
          <section className="story-write" aria-labelledby="story-write-title">
            <label id="story-write-title" htmlFor="story-sentence">
              Cümlen
            </label>
            <textarea
              id="story-sentence"
              value={text}
              maxLength={240}
              onChange={(event) => setText(event.target.value)}
              placeholder="Hikâyeyi bir cümleyle devam ettir…"
              disabled={!online}
              rows={4}
            />
            <div className="story-write__foot">
              <span className="story-char-count">{text.length}/240</span>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  if (trimmed) onSubmitStory(trimmed);
                }}
                disabled={!online || trimmed.length === 0}
              >
                Cümleyi gönder
              </button>
            </div>
            {partnerSubmitted && (
              <p className="story-partner-note">Aşkın yazdı; sıra sende.</p>
            )}
          </section>
        )}

        <p className="game-footnote">
          Süre dolunca boş cümle “…” olarak eklenir. Acele etme; hikâye
          birbirine karışsın.
        </p>
      </main>
    </div>
  );
}

export function StoryResults({
  state,
  playerId,
  online,
  onLeave,
  onAgain,
  onLobby,
  onSetStages,
  onSetWords,
  onOpenChat,
  unreadChat,
}: ResultsProps) {
  const story = state.story;
  const you = state.players.find((player) => player.id === playerId);
  const isHost = you?.isHost ?? false;
  const bothConnected =
    state.players.length === 2 &&
    state.players.every((player) => player.connected);

  if (!story?.results) {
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
              📖
            </span>
            <h1>Hikâyeler tamamlanıyor…</h1>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="room-page">
      <RoomTop
        code={state.code}
        onLeave={onLeave}
        onOpenChat={onOpenChat}
        unreadChat={unreadChat}
      />
      <main className="results story-results" aria-labelledby="story-results-title">
        <section className="results-hero">
          <p className="eyebrow">hikâye bitti · {story.total} aşama</p>
          <h1 id="story-results-title">İki hikâye, bir sürü kahkaha.</h1>
          <p className="results-hero__line">
            İki hikâye de tamamlandı. Cümleleri ve yazarlarını okuyun; sonra
            bir tur daha yazın.
          </p>

          <div className="story-results__grid">
            {story.results.map((item) => (
              <StoryCard key={item.ownerId} item={item} state={state} />
            ))}
          </div>

          <StorySettings
            stages={state.storyStages}
            words={state.storyWords}
            isHost={isHost}
            online={online}
            onSetStages={onSetStages}
            onSetWords={onSetWords}
          />

          <p className="results__summary">
            {!online
              ? "Bağlantı geri gelince yeni tur başlatabilirsin."
              : bothConnected
                ? "Yeni turda yeni hikâyeler ve seçtiğiniz ayarlar sizi bekliyor."
                : "Aşkının bağlantısı geri gelince yeni tur başlatabilirsin."}
          </p>

          <div className="results__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={onAgain}
              disabled={!online || !bothConnected}
            >
              Bir tur daha 📖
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
