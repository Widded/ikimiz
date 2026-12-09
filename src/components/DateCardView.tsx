import type { DateCard, DateCategory } from "../../shared/types";

export const DATE_CATEGORY_LABELS: Record<DateCategory, string> = {
  mekan: "Mekân",
  aktivite: "Aktivite",
  "yeme-icme": "Yeme & İçme",
  romantik: "Romantik Dokunuş",
  final: "Günün Finali",
};

export const DATE_CATEGORY_ORDER: DateCategory[] = [
  "mekan",
  "aktivite",
  "yeme-icme",
  "romantik",
  "final",
];

export function DateCardView({
  card,
  variant = "auction",
}: {
  card: DateCard;
  variant?: "auction" | "plan";
}) {
  return (
    <article
      className={`date-card date-card--${variant} date-card--${card.category}`}
    >
      {variant === "auction" && (
        <span className="date-card__category">
          {DATE_CATEGORY_LABELS[card.category]}
        </span>
      )}
      <span className="date-card__emoji" aria-hidden="true">
        {card.emoji}
      </span>
      <h3>{card.title}</h3>
      <p>{card.description}</p>
    </article>
  );
}
