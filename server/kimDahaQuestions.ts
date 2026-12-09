import type { Question } from "../shared/types";

// İki seçenek yer tutucudur; istemci bunları oyuncu adlarıyla gösterir.
const options = ["A", "B"] as const;

export const KIM_DAHA_QUESTIONS: readonly Question[] = [
  { id: "kd1", text: "Kim daha güzel?", options },
  { id: "kd2", text: "Kim daha tatlı?", options },
  { id: "kd3", text: "Kim daha çok mesaj atar?", options },
  { id: "kd4", text: "Kim daha erken uyur?", options },
  { id: "kd5", text: "Kim daha iyi sarılır?", options },
  { id: "kd6", text: "Kim daha unutkan?", options },
  { id: "kd7", text: "Kim daha çok şaka yapar?", options },
  { id: "kd8", text: "Kim daha çok trip atar?", options },
  { id: "kd9", text: "Kim daha çok kahve içer?", options },
  { id: "kd10", text: "Kim daha çok fotoğraf çeker?", options },
  { id: "kd11", text: "Kim daha iyi yemek yapar?", options },
  { id: "kd12", text: "Kim daha çok üşür?", options },
  { id: "kd13", text: "Kim daha çabuk affeder?", options },
  { id: "kd14", text: "Kim daha çok plan yapar?", options },
  { id: "kd15", text: "Kim daha çok dizi izler?", options },
  { id: "kd16", text: "Kim daha çok sürpriz yapar?", options },
];
