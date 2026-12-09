import { useCallback, useEffect, useRef, useState } from "react";
import type { AvatarId } from "../shared/avatars";
import type { RoomSnapshot } from "../shared/types";
import { FloatingHearts } from "./components/FloatingHearts";
import { Toast, type ToastMessage } from "./components/Toast";
import { readRoomCode, updateRoomUrl } from "./lib/invite";
import { clearSession, loadSession, saveSession, type SavedSession } from "./lib/session";
import { socket } from "./lib/socket";
import { HomeScreen } from "./screens/HomeScreen";
import { RoomScreen } from "./screens/RoomScreen";

type Status = "connecting" | "online" | "offline";

function ResumeScreen({ onAbandon }: { onAbandon: () => void }) {
  return (
    <main className="splash">
      <div className="splash__mark" aria-hidden="true">
        💌
      </div>
      <h1 className="splash__title">Odaya dönülüyor…</h1>
      <p className="splash__text">Aşkının yanına, bir saniye.</p>
      <button type="button" className="btn btn--ghost btn--small" onClick={onAbandon}>
        Ana sayfaya dön
      </button>
    </main>
  );
}

export default function App() {
  const [session, setSession] = useState<SavedSession | null>(() => loadSession());
  const sessionRef = useRef<SavedSession | null>(session);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const roomRef = useRef<RoomSnapshot | null>(null);
  const [status, setStatus] = useState<Status>("connecting");
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastCounter = useRef(0);
  const [busy, setBusy] = useState(false);
  const [initialCode, setInitialCode] = useState<string | null>(() =>
    readRoomCode(window.location.search),
  );
  const previousPlayerCount = useRef(0);
  const rejoinPending = useRef(false);

  const closeToast = useCallback(() => setToast(null), []);

  function showToast(message: string) {
    setToast({ id: (toastCounter.current += 1), message });
  }

  function persistSession(next: SavedSession | null) {
    sessionRef.current = next;
    setSession(next);
    if (next) {
      saveSession(next);
    } else {
      clearSession();
    }
  }

  function updateRoom(state: RoomSnapshot | null) {
    roomRef.current = state;
    setRoom(state);
  }

  useEffect(() => {
    const handleConnect = () => {
      setStatus("online");
      const saved = sessionRef.current;
      if (!saved) return;
      const urlCode = readRoomCode(window.location.search);
      if (urlCode && urlCode !== saved.code) return;
      rejoinPending.current = true;
      socket.emit("room:rejoin", { code: saved.code, token: saved.token });
    };

    const handleDisconnect = () => setStatus("offline");

    const handleJoined = (payload: { code: string; playerId: string; token: string }) => {
      rejoinPending.current = false;
      persistSession({
        code: payload.code,
        playerId: payload.playerId,
        token: payload.token,
      });
      setInitialCode(payload.code);
      updateRoomUrl(payload.code);
      setBusy(false);
    };

    const handleState = (state: RoomSnapshot) => {
      if (
        roomRef.current &&
        previousPlayerCount.current === 2 &&
        state.players.length === 1
      ) {
        showToast("Aşkın odadan ayrıldı 💔");
      }
      previousPlayerCount.current = state.players.length;
      updateRoom(state);
      setBusy(false);
    };

    const handleError = ({ message }: { message: string }) => {
      showToast(message);
      setBusy(false);
      if (rejoinPending.current) {
        rejoinPending.current = false;
        persistSession(null);
        updateRoom(null);
        setInitialCode(null);
        updateRoomUrl(null);
        previousPlayerCount.current = 0;
        return;
      }
      if (!roomRef.current) {
        persistSession(null);
      }
    };

    const handleClosed = ({ reason }: { reason: string }) => {
      rejoinPending.current = false;
      persistSession(null);
      updateRoom(null);
      setInitialCode(null);
      updateRoomUrl(null);
      previousPlayerCount.current = 0;
      setBusy(false);
      showToast(reason);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("room:joined", handleJoined);
    socket.on("room:state", handleState);
    socket.on("room:error", handleError);
    socket.on("room:closed", handleClosed);
    socket.connect();
    if (socket.connected) handleConnect();

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("room:joined", handleJoined);
      socket.off("room:state", handleState);
      socket.off("room:error", handleError);
      socket.off("room:closed", handleClosed);
    };
  }, []);

  function createRoom(name: string, avatar: AvatarId) {
    if (!socket.connected) {
      showToast("Bağlantı kuruluyor, bir saniye.");
      return;
    }
    setBusy(true);
    socket.emit("room:create", { name, avatar });
  }

  function joinRoom(code: string, name: string, avatar: AvatarId) {
    if (!socket.connected) {
      showToast("Bağlantı kuruluyor, bir saniye.");
      return;
    }
    if (sessionRef.current) {
      persistSession(null);
    }
    setBusy(true);
    socket.emit("room:join", { code, name, avatar });
  }

  function leaveRoom() {
    if (socket.connected && sessionRef.current) {
      socket.emit("room:leave");
    }
    rejoinPending.current = false;
    persistSession(null);
    updateRoom(null);
    setInitialCode(null);
    updateRoomUrl(null);
    previousPlayerCount.current = 0;
  }

  function startGame() {
    socket.emit("game:start");
  }

  function answerQuestion(optionIndex: number) {
    socket.emit("game:answer", { optionIndex });
  }

  function playAgain() {
    socket.emit("game:again");
  }

  function abandonResume() {
    if (socket.connected && sessionRef.current) {
      socket.emit("room:leave");
    }
    rejoinPending.current = false;
    persistSession(null);
    updateRoom(null);
    setInitialCode(null);
    updateRoomUrl(null);
  }

  const shouldResume =
    session !== null && room === null && (!initialCode || initialCode === session.code);

  return (
    <>
      <FloatingHearts />
      {status === "offline" && (
        <div className="offline-banner" role="status">
          Bağlantı koptu, tekrar deniyoruz…
        </div>
      )}
      <Toast toast={toast} onClose={closeToast} />

      {room && session ? (
        <RoomScreen
          state={room}
          playerId={session.playerId}
          onLeave={leaveRoom}
          onStart={startGame}
          onAnswer={answerQuestion}
          onAgain={playAgain}
        />
      ) : shouldResume ? (
        <ResumeScreen onAbandon={abandonResume} />
      ) : (
        <HomeScreen
          key={initialCode ?? "home"}
          initialCode={initialCode}
          busy={busy}
          online={status === "online"}
          onCreate={createRoom}
          onJoin={joinRoom}
        />
      )}
    </>
  );
}
