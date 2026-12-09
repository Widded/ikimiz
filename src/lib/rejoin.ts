const FATAL_REJOIN_ERRORS = [
  "Oda bulunamadı",
  "Oturum bulunamadı",
  "Oda kodu geçersiz",
  "Oturum bilgisi geçersiz",
];

export function isFatalRejoinError(message: string): boolean {
  return FATAL_REJOIN_ERRORS.some((text) => message.includes(text));
}
