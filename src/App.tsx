import { useCallback, useEffect, useRef, useState } from "react";
import type { AvatarId } from "../shared/avatars";
import type { GameId, GameMode, RoomSnapshot } from "../shared/types";
import { ChatPanel } from "./components/ChatPanel";
import { FloatingHearts } from "./components/FloatingHearts";
import { Toast, type ToastMessage } from "./components/Toast";
import { readRoomCode, updateRoomUrl } from "./lib/invite";
import { isFatalRejoinError } from "./lib/rejoin";
import { clearSession, loadSession, saveSession, type SavedSession } from "./lib/session";
import { socket } from "./lib/socket";
import { HomeScreen } from "./screens/HomeScreen";
import { RoomScreen } from "./screens/RoomScreen";

type Status = "connecting" | "online" | "offline";
type Intent = "idle" | "rejoin" | "create" | "join";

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
  const intent = useRef<Intent>("idle");
  const [chatOpen, setChatOpen] = useState(false);
  const [lastSeenChat, setLastSeenChat] = useState(0);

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
      intent.current = "rejoin";
      rejoinPending.current = true;
      socket.emit("room:rejoin", { code: saved.code, token: saved.token });
    };

    const handleDisconnect = () => {
      setStatus("offline");
      setBusy(false);
    };

    const handleConnectError = () => {
      setStatus("offline");
      setBusy(false);
    };

    const handleJoined = (payload: { code: string; playerId: string; token: string }) => {
      if (intent.current === "idle") return;
      intent.current = "idle";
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
      if (!sessionRef.current) return;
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
        if (!isFatalRejoinError(message)) return;
        rejoinPending.current = false;
        intent.current = "idle";
        persistSession(null);
        updateRoom(null);
        setInitialCode(null);
        updateRoomUrl(null);
        previousPlayerCount.current = 0;
        return;
      }
      if (!roomRef.current) {
        intent.current = "idle";
        persistSession(null);
      }
    };

    const handleClosed = ({ reason }: { reason: string }) => {
      intent.current = "idle";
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
    socket.on("connect_error", handleConnectError);
    socket.on("disconnect", handleDisconnect);
    socket.on("room:joined", handleJoined);
    socket.on("room:state", handleState);
    socket.on("room:error", handleError);
    socket.on("room:closed", handleClosed);
    socket.connect();
    if (socket.connected) handleConnect();

    return () => {
      socket.off("connect", handleConnect);
      socket.off("connect_error", handleConnectError);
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
    intent.current = "create";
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
    intent.current = "join";
    setBusy(true);
    socket.emit("room:join", { code, name, avatar });
  }

  function leaveRoom() {
    if (socket.connected && sessionRef.current) {
      socket.emit("room:leave");
    }
    intent.current = "idle";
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

  useEffect(() => {
    setChatOpen(false);
    setLastSeenChat(0);
  }, [room?.code]);

  useEffect(() => {
    if (chatOpen && room) {
      setLastSeenChat(room.messages.length);
    }
  }, [chatOpen, room?.messages.length]);

  function setGame(gameId: GameId) {
    socket.emit("room:set-game", { gameId });
  }

  function setGameMode(mode: GameMode) {
    socket.emit("room:set-mode", { mode });
  }

  function answerQuestion(optionIndex: number) {
    socket.emit("game:answer", { optionIndex });
  }

  function answerText(text: string) {
    socket.emit("game:answer", { text });
  }

  function judgeAnswer(correct: boolean) {
    socket.emit("game:judge", { correct });
  }

  function sendChat(text: string) {
    socket.emit("room:chat", { text });
  }

  function submitDrawing(image: string) {
    socket.emit("draw:submit", { image });
  }

  function placeBid(amount: number) {
    socket.emit("date:bid", { amount });
  }

  function passBid() {
    socket.emit("date:pass");
  }

  function rateDate(score: number) {
    socket.emit("date:rate", { score });
  }

  function submitStory(text: string) {
    socket.emit("story:submit", { text });
  }

  function setStoryStages(stages: number) {
    socket.emit("room:set-story-stages", { stages });
  }

  function setStoryWords(words: number) {
    socket.emit("room:set-story-words", { words });
  }

  function playAgain() {
    socket.emit("game:again");
  }

  function backToLobby() {
    socket.emit("game:lobby");
  }

  function abandonResume() {
    if (socket.connected && sessionRef.current) {
      socket.emit("room:leave");
    }
    intent.current = "idle";
    rejoinPending.current = false;
    persistSession(null);
    updateRoom(null);
    setInitialCode(null);
    updateRoomUrl(null);
  }

  const shouldResume =
    session !== null && room === null && (!initialCode || initialCode === session.code);
  const unreadChat = room
    ? Math.max(0, room.messages.length - lastSeenChat)
    : 0;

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
        <>
          <RoomScreen
            state={room}
            playerId={session.playerId}
            onLeave={leaveRoom}
            onStart={startGame}
            onAnswer={answerQuestion}
            onAnswerText={answerText}
            onJudge={judgeAnswer}
            onSubmitDrawing={submitDrawing}
            onBid={placeBid}
            onPass={passBid}
            onRate={rateDate}
            onSubmitStory={submitStory}
            onSetStoryStages={setStoryStages}
            onSetStoryWords={setStoryWords}
            onSetGame={setGame}
            onSetMode={setGameMode}
            onAgain={playAgain}
            onLobby={backToLobby}
            online={status === "online"}
            onOpenChat={() => setChatOpen(true)}
            unreadChat={unreadChat}
          />
          {chatOpen && (
            <ChatPanel
              state={room}
              playerId={session.playerId}
              online={status === "online"}
              onClose={() => setChatOpen(false)}
              onSend={sendChat}
            />
          )}
        </>
      ) : shouldResume ? (
        <ResumeScreen onAbandon={abandonResume} />
      ) : (
        <HomeScreen
          key={initialCode ?? "home"}
          initialCode={initialCode}
          busy={busy}
          online={status === "online"}
          offline={status === "offline"}
          onCreate={createRoom}
          onJoin={joinRoom}
        />
      )}
    </>
  );
}
