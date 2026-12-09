const HEARTS = ["💗", "💞", "✨", "💛", "💌", "🩷", "💫", "🤍"];

export function FloatingHearts() {
  return (
    <div className="ambient" aria-hidden="true">
      {HEARTS.map((heart, index) => (
        <span key={heart + index} className={`ambient__heart ambient__heart--${index + 1}`}>
          {heart}
        </span>
      ))}
    </div>
  );
}
