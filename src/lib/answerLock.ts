export const ANSWER_PENDING_TIMEOUT_MS = 6000;

export function canPickAnswer(input: {
  online: boolean;
  hasAnswered: boolean;
  reveal: boolean;
  selected: number | null;
}): boolean {
  return (
    input.online &&
    !input.hasAnswered &&
    !input.reveal &&
    input.selected === null
  );
}
