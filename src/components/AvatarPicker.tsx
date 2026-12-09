import { AVATARS, AVATAR_IDS, type AvatarId } from "../../shared/avatars";

type Props = {
  value: AvatarId;
  onChange: (avatar: AvatarId) => void;
  disabled?: boolean;
};

export function AvatarPicker({ value, onChange, disabled }: Props) {
  return (
    <div className="avatar-picker" role="group" aria-label="Avatar seç">
      {AVATAR_IDS.map((id) => (
        <button
          key={id}
          type="button"
          className={`avatar-picker__item ${value === id ? "is-selected" : ""}`}
          aria-label={AVATARS[id].label}
          aria-pressed={value === id}
          disabled={disabled}
          onClick={() => onChange(id)}
        >
          <span aria-hidden="true">{AVATARS[id].emoji}</span>
        </button>
      ))}
    </div>
  );
}
