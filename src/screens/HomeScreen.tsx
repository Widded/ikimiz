import { useState, type FormEvent } from "react";
import { AVATAR_IDS, type AvatarId } from "../../shared/avatars";
import { AvatarPicker } from "../components/AvatarPicker";
import { Logo } from "../components/Logo";

type Props = {
  initialCode: string | null;
  busy: boolean;
  online: boolean;
  offline: boolean;
  onCreate: (name: string, avatar: AvatarId) => void;
  onJoin: (code: string, name: string, avatar: AvatarId) => void;
};

type Mode = "create" | "join";

const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{5}$/;

const STEPS = [
  {
    number: "01",
    title: "Odayı kur",
    text: "Adını yaz, tatlı bir avatar seç. Beş harfli kodun hazır.",
  },
  {
    number: "02",
    title: "Linki gönder",
    text: "Aşkına kodu ya da davet linkini yolla. Tek tıkla aynı odada olun.",
  },
  {
    number: "03",
    title: "Oynayın",
    text: "Altı soruda birbirinizi tanıyın. Doğru tahmin puan, yanlışlar kahkaha.",
  },
];

export function HomeScreen({
  initialCode,
  busy,
  online,
  offline,
  onCreate,
  onJoin,
}: Props) {
  const [mode, setMode] = useState<Mode>(initialCode ? "join" : "create");
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<AvatarId>(
    () => AVATAR_IDS[Math.floor(Math.random() * AVATAR_IDS.length)],
  );
  const [code, setCode] = useState(initialCode ?? "");
  const [error, setError] = useState<string | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    if (Array.from(cleanName).length < 2) {
      setError("Adın en az 2 karakter olmalı 🙂");
      return;
    }

    if (mode === "join") {
      const cleanCode = code.trim().toUpperCase();
      if (!CODE_PATTERN.test(cleanCode)) {
        setError("Oda kodu 5 karakter olmalı (0, 1, I ve O yok).");
        return;
      }
      setError(null);
      onJoin(cleanCode, cleanName, avatar);
      return;
    }

    setError(null);
    onCreate(cleanName, avatar);
  }

  const disabled = busy || !online;

  return (
    <div className="home">
      <header className="site-header">
        <Logo />
        <p className="site-header__note">
          <span className="pulse-dot" aria-hidden="true" />
          hesapsız · reklamsız
        </p>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__main">
            <p className="eyebrow">
              <span aria-hidden="true">💞</span> iki kişilik mini oyunlar
            </p>
            <h1 id="hero-title" className="hero__title">
              Aşkım,
              <br />
              <span className="hero__highlight">oyun</span> oynayalım mı?
            </h1>
            <p className="hero__lead">
              İki telefon, bir oda, altı soru. Bakalım birbirinizi ne kadar
              tanıyorsunuz?
            </p>
            <div className="hero__pills" aria-hidden="true">
              <span className="pill pill--mint">canlı</span>
              <span className="pill pill--lavender">2 kişi</span>
              <span className="pill pill--peach">6 soru</span>
            </div>

            <section className="entry-card" id="oyna" aria-label="Oyun başlat">
              <span className="entry-card__tape" aria-hidden="true">
                hadi başlayalım
              </span>
              <div className="entry-tabs" role="group" aria-label="Oda seçenekleri">
                <button
                  type="button"
                  aria-pressed={mode === "create"}
                  className={mode === "create" ? "is-active" : ""}
                  onClick={() => switchMode("create")}
                >
                  Oda kur
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "join"}
                  className={mode === "join" ? "is-active" : ""}
                  onClick={() => switchMode("join")}
                >
                  Odaya katıl
                </button>
              </div>

              <form className="entry-form" onSubmit={submit}>
                {mode === "join" && (
                  <label className="field">
                    <span className="field__label">
                      Oda kodu
                      {initialCode && <em className="field__badge">davetten geldi 💌</em>}
                    </span>
                    <input
                      className="input input--code"
                      value={code}
                      onChange={(event) =>
                        setCode(event.target.value.replace(/\s/g, "").toUpperCase())
                      }
                      maxLength={5}
                      placeholder="K7PQA"
                      autoComplete="off"
                      spellCheck={false}
                      inputMode="text"
                    />
                  </label>
                )}

                <label className="field">
                  <span className="field__label">Sana nasıl seslenelim?</span>
                  <input
                    className="input"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={16}
                    placeholder="Adın"
                    autoComplete="nickname"
                  />
                </label>

                <div className="field">
                  <span className="field__label">Avatarın</span>
                  <AvatarPicker value={avatar} onChange={setAvatar} disabled={busy} />
                </div>

                {error && (
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                )}

                <button type="submit" className="btn btn--primary entry-form__submit" disabled={disabled}>
                  {busy
                    ? "Bir saniye… 💗"
                    : mode === "create"
                      ? "Odayı kur 💌"
                      : "Odaya katıl 💞"}
                </button>
                <p className="entry-form__note">
                  {online
                    ? "Hesap yok, reklam yok. Sadece ikiniz."
                    : offline
                      ? "Bağlantı yok, tekrar deniyoruz…"
                      : "Bağlantı kuruluyor…"}
                </p>
              </form>
            </section>
          </div>

          <div className="hero__art" aria-hidden="true">
            <div className="mini-phone mini-phone--left">
              <div className="mini-phone__top">
                <span />
                <span />
                <span />
              </div>
              <div className="mini-phone__avatar">🐰</div>
              <p className="mini-phone__name">sen</p>
              <p className="mini-phone__bubble">En sevdiğin mevsim?</p>
              <div className="mini-phone__options">
                <span className="is-on">Yaz ☀️</span>
                <span>Kış ❄️</span>
              </div>
            </div>

            <div className="mini-phone mini-phone--right">
              <div className="mini-phone__top">
                <span />
                <span />
                <span />
              </div>
              <div className="mini-phone__avatar">🐻</div>
              <p className="mini-phone__name">aşkın</p>
              <p className="mini-phone__bubble mini-phone__bubble--answer">Yaz! Tabii ki 💛</p>
              <p className="mini-phone__score">💘 tam isabet</p>
            </div>

            <span className="heart-bridge">💞</span>
            <span className="art-sticker art-sticker--one">%100 tatlı</span>
            <span className="art-sticker art-sticker--two">6 soru</span>
            <span className="doodle doodle--one">✦</span>
            <span className="doodle doodle--two">♡</span>
          </div>
        </section>

        <section className="section" aria-labelledby="how-title">
          <header className="section__head">
            <p className="eyebrow">çok kolay</p>
            <h2 id="how-title">İki telefon, bir oda, altı soru.</h2>
          </header>
          <ol className="steps">
            {STEPS.map((step) => (
              <li className="step" key={step.number}>
                <span className="step__number">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="section" aria-labelledby="games-title">
          <header className="section__head">
            <p className="eyebrow">oyun rafı</p>
            <h2 id="games-title">Bugün ne oynasak?</h2>
          </header>
          <div className="game-grid">
            <article className="game-card game-card--live">
              <span className="game-card__tag">şimdi oynanabilir</span>
              <div className="game-card__emoji" aria-hidden="true">
                💌
              </div>
              <h3>Beni Ne Kadar Tanıyorsun?</h3>
              <p>Altı soru, iki telefon. Kalbin ne kadar iyi hatırlıyor?</p>
              <a className="game-card__link" href="#oyna">
                Odayı kur →
              </a>
            </article>
            <article className="game-card game-card--live">
              <span className="game-card__tag">şimdi oynanabilir</span>
              <div className="game-card__emoji" aria-hidden="true">
                💘
              </div>
              <h3>Kim Daha?</h3>
              <p>İkinizden birini seçin; aynı kişiyi seçince uyum artsın.</p>
              <a className="game-card__link" href="#oyna">
                Odayı kur →
              </a>
            </article>
            <article className="game-card game-card--live">
              <span className="game-card__tag">şimdi oynanabilir</span>
              <div className="game-card__emoji" aria-hidden="true">
                📻
              </div>
              <h3>Frekans</h3>
              <p>Aynı soruya gizli cevap verin; aynı seçim uyum kazandırsın.</p>
              <a className="game-card__link" href="#oyna">
                Odayı kur →
              </a>
            </article>
            <article className="game-card game-card--live">
              <span className="game-card__tag">şimdi oynanabilir</span>
              <div className="game-card__emoji" aria-hidden="true">
                🎨
              </div>
              <h3>Aynı Anda Çiz</h3>
              <p>Aynı kelimeyi 60 saniyede çizin; sonra çizimleri alt alta görün.</p>
              <a className="game-card__link" href="#oyna">
                Odayı kur →
              </a>
            </article>
            <article className="game-card game-card--live">
              <span className="game-card__tag">şimdi oynanabilir</span>
              <div className="game-card__emoji" aria-hidden="true">
                🎟️
              </div>
              <h3>20 TL'ye Randevu</h3>
              <p>
                20 TL bütçeyle randevu kartlarını toplayın; planlarınızı
                puanlayın.
              </p>
              <a className="game-card__link" href="#oyna">
                Odayı kur →
              </a>
            </article>
            <article className="game-card game-card--live">
              <span className="game-card__tag">şimdi oynanabilir</span>
              <div className="game-card__emoji" aria-hidden="true">
                📖
              </div>
              <h3>Hikâye Zinciri</h3>
              <p>
                İki hikâye yazın; her turda son 2–3 kelimeyle devam edin.
              </p>
              <a className="game-card__link" href="#oyna">
                Odayı kur →
              </a>
            </article>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <Logo />
        <p>Sevgiyle yapıldı. Hesap yok, reklam yok, sadece ikiniz.</p>
      </footer>
    </div>
  );
}
