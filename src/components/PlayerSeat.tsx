import { AVATARS } from "../../shared/avatars";
import type { PublicPlayer } from "../../shared/types";

type Props = {
  player?: PublicPlayer;
  isYou?: boolean;
  showScore?: boolean;
};

export function PlayerSeat({ player, isYou, showScore }: Props) {
  if (!player) {
    return (
      <div className="seat seat--empty">
        <div className="seat__avatar seat__avatar--empty" aria-hidden="true">
          💭
        </div>
        <div className="seat__info">
          <strong>Aşkın yolda…</strong>
          <span>Davet linkini gönder, buraya gelsin.</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`seat ${player.connected ? "" : "seat--offline"}`}>
      <div className="seat__avatar" aria-hidden="true">
        {AVATARS[player.avatar].emoji}
      </div>
      <div className="seat__info">
        <strong>{player.name}</strong>
        <span>
          {isYou ? "sen" : "aşkın"}
          {player.isHost ? " · oda sahibi" : ""}
        </span>
      </div>
      <div className="seat__meta">
        {!player.connected && <span className="seat__status">Bağlantı bekleniyor…</span>}
        {showScore && <span className="seat__score">{player.score} puan</span>}
      </div>
    </div>
  );
}
