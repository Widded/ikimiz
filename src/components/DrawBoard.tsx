import { useEffect, useRef, useState, type PointerEvent } from "react";

type Props = {
  endsAt: number | null;
  submitted: boolean;
  online: boolean;
  onSubmit: (image: string) => void;
};

const COLORS = ["#4a3540", "#e96586", "#ffc94d", "#4fb68f", "#7b9cff"] as const;
const SIZES = [6, 14, 26] as const;

export function DrawBoard({ endsAt, submitted, online, onSubmit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const submittedRef = useRef(submitted);
  const submitRef = useRef(onSubmit);
  const [color, setColor] = useState<string>(COLORS[0]);
  const [size, setSize] = useState<number>(SIZES[1]);
  const [preview, setPreview] = useState<string | null>(null);

  const disabled = submitted || !online;

  useEffect(() => {
    submittedRef.current = submitted;
  }, [submitted]);

  useEffect(() => {
    submitRef.current = onSubmit;
  }, [onSubmit]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#fffdfb";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  function pointFromEvent(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function drawStart(event: PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const point = pointFromEvent(event);
    lastPoint.current = point;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, size / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const last = lastPoint.current;
    if (!canvas || !ctx || !last) return;
    const point = pointFromEvent(event);
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    lastPoint.current = point;
  }

  function drawEnd() {
    drawingRef.current = false;
    lastPoint.current = null;
  }

  function clearCanvas() {
    if (disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.fillStyle = "#fffdfb";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function submitDrawing() {
    if (disabled || submittedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const image = canvas.toDataURL("image/jpeg", 0.72);
    submittedRef.current = true;
    setPreview(image);
    submitRef.current(image);
  }

  useEffect(() => {
    if (submitted || endsAt === null || !online) return;
    const delay = Math.max(0, endsAt - Date.now() - 1200);
    const timer = setTimeout(() => {
      if (!submittedRef.current) submitDrawing();
    }, delay);
    return () => clearTimeout(timer);
  }, [endsAt, submitted, online, disabled]);

  return (
    <div className="draw-board">
      {preview ? (
        <div className="draw-preview">
          <img src={preview} alt="Senin çizimin" />
          <p>Çizimin gönderildi. Aşkının çizimi bekleniyor…</p>
        </div>
      ) : submitted ? (
        <div className="draw-preview draw-preview--wait">
          <span aria-hidden="true">🎨</span>
          <p>Çizimin gönderildi. Aşkının çizimi bekleniyor…</p>
        </div>
      ) : (
        <>
          <canvas
            ref={canvasRef}
            className="draw-canvas"
            width={600}
            height={400}
            onPointerDown={drawStart}
            onPointerMove={drawMove}
            onPointerUp={drawEnd}
            onPointerCancel={drawEnd}
            aria-label="Çizim alanı"
          >
            Tarayıcın canvas desteklemiyor.
          </canvas>
          <div className="draw-toolbar">
            <div className="draw-toolbar__group" role="group" aria-label="Renk">
              {COLORS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`draw-color ${color === item ? "is-active" : ""}`}
                  style={{ background: item }}
                  aria-label={`Renk ${item}`}
                  aria-pressed={color === item}
                  onClick={() => setColor(item)}
                />
              ))}
              <button
                type="button"
                className={`draw-color draw-color--eraser ${
                  color === "#fffdfb" ? "is-active" : ""
                }`}
                aria-label="Silgi"
                aria-pressed={color === "#fffdfb"}
                onClick={() => setColor("#fffdfb")}
              >
                ⌫
              </button>
            </div>
            <div className="draw-toolbar__group" role="group" aria-label="Fırça boyutu">
              {SIZES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`draw-size ${size === item ? "is-active" : ""}`}
                  aria-label={`Fırça ${item}`}
                  aria-pressed={size === item}
                  onClick={() => setSize(item)}
                >
                  <span style={{ width: item / 2 + 4, height: item / 2 + 4 }} />
                </button>
              ))}
            </div>
            <button type="button" className="btn btn--ghost btn--small" onClick={clearCanvas}>
              Temizle
            </button>
            <button
              type="button"
              className="btn btn--primary draw-submit"
              onClick={submitDrawing}
              disabled={!online}
            >
              Çizimi gönder 🎨
            </button>
          </div>
        </>
      )}
    </div>
  );
}
