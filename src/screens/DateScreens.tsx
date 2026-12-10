import { useState } from "react";
import { AVATARS } from "../../shared/avatars";
import {
  DATE_BUDGET,
  type DateCard,
  type RoomSnapshot,
} from "../../shared/types";
import { RoomTop } from "../components/RoomTop";
import {
  DATE_CATEGORY_LABELS,
  DATE_CATEGORY_ORDER,
  DateCardView,
} from "../components/DateCardView";

type GameProps = {
  state: RoomSnapshot;
  playerId: string;
  online: boolean;
  onLeave: () => void;
  onBid: (amount: number) => void;
  onPass: () => void;
  onOpenChat: () => void;
  unreadChat: number;
};

type ResultsProps = Omit<GameProps, "onBid" | "onPass"> & {
  onAgain: () => void;
  onLobby: () => void;
  onRate: (score: number) => void;
};

function playerName(
  state: RoomSnapshot,
  playerId: string | null | undefined,
  fallback = "Aşkın",
): string {
  if (!playerId) return fallback;
  return state.players.find((player) => player.id === playerId)?.name ?? fallback;
}

function BudgetChip({
  player,
  budget,
  isTurn,
  isYou,
}: {
  player: RoomSnapshot["players"][number] | undefined;
  budget: number;
  isTurn: boolean;
  isYou?: boolean;
}) {
  if (!player) return null;
  return (
    <div
      className={`date-budget ${isTurn ? "is-turn" : ""} ${
        isYou ? "date-budget--you" : ""
      }`}
    >
      <span className="date-budget__avatar" aria-hidden="true">
        {AVATARS[player.avatar].emoji}
      </span>
      <strong>{player.name}</strong>
      <small>
        {isYou ? "sen" : "aşkın"} · {budget} TL
      </small>
    </div>
  );
}

function PlanView({
  title,
  cards,
  tone,
}: {
  title: string;
  cards: DateCard[];
  tone: "you" | "partner";
}) {
  const groups = DATE_CATEGORY_ORDER.map((category) => ({
    category,
    cards: cards.filter((card) => card.category === category),
  })).filter((group) => group.cards.length > 0);

  return (
    <section className={`date-plan date-plan--${tone}`} aria-label={title}>
      <h2>{title}</h2>
      {cards.length === 0 ? (
        <p className="date-plan__empty">Bu planda henüz kart yok.</p>
      ) : (
        <div className="date-plan__groups">
          {groups.map((group) => (
            <div className="date-plan__group" key={group.category}>
              <p className="date-plan__label">
                {DATE_CATEGORY_LABELS[group.category]}
              </p>
              <div className="date-plan__cards">
                {group.cards.map((card) => (
                  <DateCardView key={card.id} card={card} variant="plan" />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function DateGame({
  state,
  playerId,
  online,
  onLeave,
  onBid,
  onPass,
  onOpenChat,
  unreadChat,
}: GameProps) {
  const date = state.date;
  const you = state.players.find((player) => player.id === playerId);
  const partner = state.players.find((player) => player.id !== playerId);
  const myBudget = date?.budgets[playerId] ?? 0;
  const partnerBudget = partner ? (date?.budgets[partner.id] ?? 0) : 0;

  if (!date) {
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
              🎟️
            </span>
            <h1>Açık artırma hazırlanıyor…</h1>
            <p>Kartlar karıştırılıyor.</p>
          </section>
        </main>
      </div>
    );
  }

  const isReveal = state.phase === "reveal" && date.lastResult !== null;
  const result = date.lastResult;
  const card = isReveal ? result?.card ?? null : date.card;
  const currentBid = date.currentBid;
  const myTurn = state.phase === "playing" && date.turnPlayerId === playerId;
  const winnerName = result?.winnerPlayerId
    ? playerName(state, result.winnerPlayerId)
    : null;
  const round = Math.min(date.roundIndex + 1, date.total);

  return (
    <div className="room-page game-page date-page">
      <RoomTop
        code={state.code}
        onLeave={onLeave}
        onOpenChat={onOpenChat}
        unreadChat={unreadChat}
      />
      <main className="game date-game" aria-labelledby="date-title">
        <p className="sr-only" aria-live="polite">
          {isReveal
            ? result?.winnerPlayerId
              ? `${winnerName} kartı ${result.finalPrice} TL'ye aldı.`
              : "Kimse istemedi, kart geçildi."
            : `Kart ${round}. Sıra ${myTurn ? "sende" : "aşkında"}.`}
        </p>

        <div className="date-heading">
          <p className="eyebrow">
            <span aria-hidden="true">🎟️</span> 20 tl'ye randevu
          </p>
          <h1 id="date-title">
            Kart {round} / {date.total}
          </h1>
          <div className="date-meta">
            {isReveal ? (
              <span>Sonuç</span>
            ) : (
              <span className={myTurn ? "is-active" : ""}>
                {myTurn ? "Sıra sende" : "Aşkın düşünüyor…"}
              </span>
            )}
          </div>
        </div>

        {card && <DateCardView card={card} />}

        {isReveal && result ? (
          <section className="date-reveal" aria-labelledby="date-reveal-title">
            <p id="date-reveal-title" className="date-reveal__result">
              {result.winnerPlayerId ? (
                <>
                  <strong>{winnerName}</strong> kartı{" "}
                  <strong>{result.finalPrice} TL</strong>'ye aldı.
                </>
              ) : (
                "Kimse istemedi, kart geçildi."
              )}
            </p>
            <p className="date-reveal__next">Sıradaki kart hazırlanıyor…</p>
          </section>
        ) : (
          <>
            <div className="date-budgets">
              <BudgetChip
                player={you}
                budget={myBudget}
                isTurn={date.turnPlayerId === playerId}
                isYou
              />
              <BudgetChip
                player={partner}
                budget={partnerBudget}
                isTurn={date.turnPlayerId === partner?.id}
              />
            </div>

            <section
              className="date-bid-panel"
              aria-labelledby="date-bid-title"
            >
              <div className="date-bid-panel__head">
                <h2 id="date-bid-title">
                  {currentBid > 0 ? `${currentBid} TL` : "Henüz teklif yok"}
                </h2>
                <p>
                  {currentBid > 0 && date.highestBidderId
                    ? `${playerName(state, date.highestBidderId)} en yüksek teklifi verdi`
                    : myTurn
                      ? "İlk teklifi sen aç"
                      : "Aşkın açılışı yapacak"}
                </p>
              </div>

              {myTurn ? (
                <>
                  <div className="date-bid-actions">
                    {myBudget > 0 &&
                      (currentBid === 0 ? (
                        <button
                          type="button"
                          className="date-bid-button date-bid-button--open"
                          onClick={() => onBid(1)}
                          disabled={!online || myBudget < 1}
                        >
                          <strong>1 TL ile aç</strong>
                          <span>İlk teklif</span>
                        </button>
                      ) : (
                        [1, 2, 3].map((step) => {
                          const amount = currentBid + step;
                          return (
                            <button
                              key={step}
                              type="button"
                              className="date-bid-button"
                              onClick={() => onBid(amount)}
                              disabled={!online || amount > myBudget}
                            >
                              <strong>+{step}</strong>
                              <span>{amount} TL</span>
                            </button>
                          );
                        })
                      ))}
                    <button
                      type="button"
                      className="btn btn--ghost date-pass"
                      onClick={onPass}
                      disabled={!online}
                    >
                      Pas geç
                    </button>
                  </div>
                  {myBudget === 0 && (
                    <p className="date-note">
                      Bütçen bitti; pas geçmen gerekiyor.
                    </p>
                  )}
                </>
              ) : (
                <p className="date-waiting">
                  {partner?.name ?? "Aşkın"}{" "}
                  {currentBid > 0 ? "teklifi düşünüyor…" : "açılışı düşünüyor…"}
                </p>
              )}

              <p className="date-note">
                Pas geçersen kart, son teklifi veren oyuncuya gider; hiç teklif
                yoksa kart yanar.
              </p>
            </section>

            {partner && !partner.connected && (
              <p className="date-offline">Aşkının bağlantısı bekleniyor…</p>
            )}
          </>
        )}

        <p className="game-footnote">TL oyun içidir, gerçek para değildir.</p>
      </main>
    </div>
  );
}

export function DateResults({
  state,
  playerId,
  online,
  onLeave,
  onAgain,
  onLobby,
  onRate,
  onOpenChat,
  unreadChat,
}: ResultsProps) {
  const date = state.date;
  const you = state.players.find((player) => player.id === playerId);
  const partner = state.players.find((player) => player.id !== playerId);
  const [selected, setSelected] = useState<number | null>(null);

  if (!date) {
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
              🎟️
            </span>
            <h1>Planlar hazırlanıyor…</h1>
          </section>
        </main>
      </div>
    );
  }

  const completed = date.stage === "completed";
  const submitted = date.ratingsSubmitted.includes(playerId);
  const yourCards = date.collections[playerId] ?? [];
  const partnerCards = partner ? (date.collections[partner.id] ?? []) : [];
  const yourScore = partner ? (date.ratings?.[partner.id] ?? null) : null;
  const partnerScore = date.ratings?.[playerId] ?? null;
  const winnerId = date.winnerPlayerId;
  const winnerName = winnerId ? playerName(state, winnerId) : null;
  const isHost = you?.isHost ?? false;
  const bothConnected =
    state.players.length === 2 &&
    state.players.every((player) => player.connected);

  if (!completed) {
    return (
      <div className="room-page">
        <RoomTop
          code={state.code}
          onLeave={onLeave}
          onOpenChat={onOpenChat}
          unreadChat={unreadChat}
        />
        <main className="results date-results" aria-labelledby="date-results-title">
          <section className="results-hero">
            <p className="eyebrow">planlar hazır · puanlama</p>
            <h1 id="date-results-title">Aşkının planına kaç puan?</h1>
            <p className="results-hero__line">
              Kartlar açıldı. İkiniz de planları inceleyin; puanlar iki taraf da
              gönderene kadar gizli kalır.
            </p>

            <div className="date-plans">
              <PlanView
                title="Aşkının planı"
                cards={partnerCards}
                tone="partner"
              />
              <PlanView title="Senin planın" cards={yourCards} tone="you" />
            </div>

            {submitted ? (
              <p className="date-rating-wait">
                Puanın kaydedildi; aşkının puanı bekleniyor…
              </p>
            ) : (
              <section
                className="date-rating"
                aria-labelledby="date-rating-title"
              >
                <h2 id="date-rating-title">Aşkının planına puan ver</h2>
                <p className="date-rating__hint">
                  1–10 arasında. Puanlar ikiniz de gönderince açılır.
                </p>
                <div
                  className="date-rating__grid"
                  role="radiogroup"
                  aria-label="Puan"
                >
                  {Array.from({ length: 10 }, (_, index) => index + 1).map(
                    (score) => (
                      <button
                        key={score}
                        type="button"
                        role="radio"
                        aria-checked={selected === score}
                        className={`date-rating__button ${
                          selected === score ? "is-selected" : ""
                        }`}
                        onClick={() => setSelected(score)}
                        disabled={!online}
                      >
                        {score}
                      </button>
                    ),
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={!online || selected === null}
                  onClick={() => {
                    if (selected !== null) onRate(selected);
                  }}
                >
                  Puanı gönder
                </button>
              </section>
            )}

            <p className="results__summary">
              {partner && !partner.connected
                ? "Aşkının bağlantısı bekleniyor. Puanlama bitmeden yeni tur başlamaz."
                : "Puanlama bitmeden yeni tur başlamaz."}
            </p>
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
      <main className="results date-results" aria-labelledby="date-results-title">
        <section className="results-hero">
          <p className="eyebrow">oyun bitti · on kart</p>
          <h1 id="date-results-title">
            {winnerId === playerId
              ? "Senin planın daha çok beğenildi 💘"
              : winnerId
                ? `${winnerName} kazandı 💘`
                : "Berabere 🫶"}
          </h1>
          <p className="results-hero__line">
            Bu puan ilişkinizin kalitesini ölçmez; yalnızca hazırlanan planın ne
            kadar beğenildiğini gösterir.
          </p>

          <div className="date-scores">
            <div className="date-score">
              <strong>{yourScore ?? "—"}/10</strong>
              <small>Senin planına aşkının verdiği puan</small>
            </div>
            <div className="date-score">
              <strong>{partnerScore ?? "—"}/10</strong>
              <small>Aşkının planına verdiğin puan</small>
            </div>
          </div>

          <div className="date-plans">
            <PlanView title="Senin planın" cards={yourCards} tone="you" />
            <PlanView
              title="Aşkının planı"
              cards={partnerCards}
              tone="partner"
            />
          </div>

          <div className="date-budget-summary">
            <p>
              <strong>Senin bütçen:</strong>{" "}
              {DATE_BUDGET - (date.budgets[playerId] ?? 0)} TL harcandı,{" "}
              {date.budgets[playerId] ?? 0} TL kaldı.
            </p>
            {partner && (
              <p>
                <strong>{partner.name}:</strong>{" "}
                {DATE_BUDGET - (date.budgets[partner.id] ?? 0)} TL harcandı,{" "}
                {date.budgets[partner.id] ?? 0} TL kaldı.
              </p>
            )}
          </div>

          <p className="results__summary">
            {!online
              ? "Bağlantı geri gelince yeni tur başlatabilirsin."
              : bothConnected
                ? "Yeni turda yeni kartlar ve yeni bir bütçe sizi bekliyor."
                : "Aşkının bağlantısı geri gelince yeni tur başlatabilirsin."}
          </p>

          <div className="results__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={onAgain}
              disabled={!online || !bothConnected}
            >
              Bir tur daha 🎟️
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
