import { existsSync } from "node:fs";
import { createServer, type Server as HttpServer } from "node:http";
import { resolve } from "node:path";
import express, { type Express } from "express";
import { Server, type Socket } from "socket.io";
import type {
  ClientToServerEvents,
  DateCard,
  ServerToClientEvents,
} from "../shared/types";
import { GameError } from "../shared/errors";
import { DATE_CARDS } from "./dateCards";
import { DRAW_PROMPTS } from "./drawPrompts";
import { FREKANS_QUESTIONS } from "./frekansQuestions";
import { resolveClientIp } from "./ip";
import { KIM_DAHA_QUESTIONS } from "./kimDahaQuestions";
import { QUESTIONS } from "./questions";
import { createRateLimiter } from "./rateLimit";
import { RoomEngine } from "./roomEngine";
import {
  normalizeAnswerText,
  normalizeAvatar,
  normalizeBidAmount,
  normalizeChatText,
  normalizeCode,
  normalizeDrawing,
  normalizeGameId,
  normalizeMode,
  normalizeName,
  normalizeOptionIndex,
  normalizeScore,
  normalizeStoryStages,
  normalizeStoryText,
  normalizeStoryWords,
  normalizeToken,
  normalizeVerdict,
} from "./validate";

type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents>;
type SocketData = { code?: string; playerId?: string };

export type GameServer = {
  app: Express;
  httpServer: HttpServer;
  io: Server<ClientToServerEvents, ServerToClientEvents>;
  engine: RoomEngine;
  close: () => Promise<void>;
};

export type GameServerOptions = {
  revealDelayMs?: number;
  frekansRoundMs?: number;
  drawRoundMs?: number;
  drawRevealMs?: number;
  dateCards?: readonly DateCard[];
  dateBudget?: number;
  dateRevealMs?: number;
  storyRoundMs?: number;
  rateLimitMax?: number;
  rateLimitMaxKeys?: number;
  trustedProxyHops?: number;
  staticDir?: string;
};

export function createGameServer(options: GameServerOptions = {}): GameServer {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer);
  const engine = new RoomEngine(QUESTIONS, {
    revealDelayMs: options.revealDelayMs,
    frekansQuestions: FREKANS_QUESTIONS,
    kimDahaQuestions: KIM_DAHA_QUESTIONS,
    frekansRoundMs: options.frekansRoundMs,
    drawPrompts: DRAW_PROMPTS,
    drawRoundMs: options.drawRoundMs,
    drawRevealMs: options.drawRevealMs,
    dateCards: options.dateCards ?? DATE_CARDS,
    dateBudget: options.dateBudget,
    dateRevealMs: options.dateRevealMs,
    storyRoundMs: options.storyRoundMs,
    onAutoAdvance: (code) => broadcast(code),
  });
  const activeSockets = new Map<string, string>();
  const allowRoom = createRateLimiter({
    max: options.rateLimitMax ?? 10,
    windowMs: 60 * 60 * 1000,
    maxKeys: options.rateLimitMaxKeys ?? 5_000,
  });
  const allowChat = createRateLimiter({
    max: 30,
    windowMs: 60 * 1000,
    maxKeys: 5_000,
  });
  const envHops = Number(process.env.TRUST_PROXY_HOPS ?? 1);
  const trustedProxyHops = Math.max(
    0,
    Math.floor(options.trustedProxyHops ?? (Number.isFinite(envHops) ? envHops : 1)),
  );

  const socketKey = (code: string, playerId: string) => `${code}:${playerId}`;

  function broadcast(code: string): void {
    const state = engine.getSnapshot(code);
    if (state) {
      io.to(code).emit("room:state", state);
    }
  }

  function readPayload(payload: unknown, field: string): unknown {
    if (typeof payload !== "object" || payload === null) return undefined;
    return (payload as Record<string, unknown>)[field];
  }

  function respond(socket: GameSocket, fn: () => void): void {
    try {
      fn();
    } catch (error) {
      if (error instanceof GameError) {
        socket.emit("room:error", { message: error.message });
        return;
      }
      console.error("[ikimiz]", error);
      socket.emit("room:error", { message: "Bir şeyler ters gitti, tekrar dene." });
    }
  }

  function context(socket: GameSocket): { code: string; playerId: string } {
    const data = socket.data as SocketData;
    if (!data.code || !data.playerId) {
      throw new GameError("Önce bir odaya katıl.");
    }
    return { code: data.code, playerId: data.playerId };
  }

  function bindSocket(socket: GameSocket, code: string, playerId: string): void {
    const data = socket.data as SocketData;
    if (data.code && data.playerId) {
      const oldCode = data.code;
      const oldPlayerId = data.playerId;
      const oldKey = socketKey(oldCode, oldPlayerId);
      if (activeSockets.get(oldKey) === socket.id) {
        activeSockets.delete(oldKey);
      }
      socket.leave(oldCode);

      if (oldCode !== code) {
        try {
          const result = engine.leaveRoom(oldCode, oldPlayerId);
          if (result.state) broadcast(oldCode);
        } catch (error) {
          if (!(error instanceof GameError)) {
            console.error("[ikimiz]", error);
          }
        }
      }
    }

    const key = socketKey(code, playerId);
    const previous = activeSockets.get(key);
    activeSockets.set(key, socket.id);
    data.code = code;
    data.playerId = playerId;
    socket.join(code);

    if (previous && previous !== socket.id) {
      io.sockets.sockets.get(previous)?.disconnect(true);
    }
  }

  function clientIp(socket: GameSocket): string {
    return resolveClientIp(
      socket.handshake.headers["x-forwarded-for"],
      socket.handshake.address,
      trustedProxyHops,
    );
  }

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  const distDir = options.staticDir ?? resolve(process.cwd(), "dist");
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/socket.io")) {
      next();
      return;
    }
    const indexFile = resolve(distDir, "index.html");
    if (existsSync(indexFile)) {
      res.sendFile(indexFile);
      return;
    }
    res.status(404).type("text/plain").send("Bulunamadı");
  });

  io.on("connection", (socket) => {
    socket.on("room:create", (payload) => {
      respond(socket, () => {
        const name = normalizeName(readPayload(payload, "name"));
        const avatar = normalizeAvatar(readPayload(payload, "avatar"));
        if (!allowRoom(clientIp(socket))) {
          throw new GameError("Çok fazla oda açtın, biraz sonra tekrar dene.");
        }
        const session = engine.createRoom(name, avatar);

        bindSocket(socket, session.code, session.playerId);
        socket.emit("room:joined", {
          code: session.code,
          playerId: session.playerId,
          token: session.token,
        });
        broadcast(session.code);
      });
    });

    socket.on("room:join", (payload) => {
      respond(socket, () => {
        const code = normalizeCode(readPayload(payload, "code"));
        const name = normalizeName(readPayload(payload, "name"));
        const avatar = normalizeAvatar(readPayload(payload, "avatar"));
        const session = engine.joinRoom(code, name, avatar);

        bindSocket(socket, session.code, session.playerId);
        socket.emit("room:joined", {
          code: session.code,
          playerId: session.playerId,
          token: session.token,
        });
        broadcast(session.code);
      });
    });

    socket.on("room:rejoin", (payload) => {
      respond(socket, () => {
        const code = normalizeCode(readPayload(payload, "code"));
        const token = normalizeToken(readPayload(payload, "token"));
        const session = engine.rejoinRoom(code, token);

        bindSocket(socket, session.code, session.playerId);
        socket.emit("room:joined", {
          code: session.code,
          playerId: session.playerId,
          token: session.token,
        });
        broadcast(session.code);
      });
    });

    socket.on("draw:submit", (payload) => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        const image = normalizeDrawing(readPayload(payload, "image"));
        engine.submitDrawing(code, playerId, image);
        broadcast(code);
      });
    });

    socket.on("date:bid", (payload) => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        const amount = normalizeBidAmount(readPayload(payload, "amount"));
        engine.submitBid(code, playerId, amount);
        broadcast(code);
      });
    });

    socket.on("date:pass", () => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        engine.passBid(code, playerId);
        broadcast(code);
      });
    });

    socket.on("date:rate", (payload) => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        const score = normalizeScore(readPayload(payload, "score"));
        engine.submitDateRating(code, playerId, score);
        broadcast(code);
      });
    });

    socket.on("story:submit", (payload) => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        const text = normalizeStoryText(readPayload(payload, "text"));
        engine.submitStory(code, playerId, text);
        broadcast(code);
      });
    });

    socket.on("room:set-story-stages", (payload) => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        const stages = normalizeStoryStages(readPayload(payload, "stages"));
        engine.setStoryStages(code, playerId, stages);
        broadcast(code);
      });
    });

    socket.on("room:set-story-words", (payload) => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        const words = normalizeStoryWords(readPayload(payload, "words"));
        engine.setStoryWords(code, playerId, words);
        broadcast(code);
      });
    });

    socket.on("room:chat", (payload) => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        const text = normalizeChatText(readPayload(payload, "text"));
        if (!allowChat(`${code}:${playerId}`)) {
          throw new GameError("Biraz yavaş yaz 💌");
        }
        engine.sendMessage(code, playerId, text);
        broadcast(code);
      });
    });

    socket.on("room:set-game", (payload) => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        const gameId = normalizeGameId(readPayload(payload, "gameId"));
        engine.setGame(code, playerId, gameId);
        broadcast(code);
      });
    });

    socket.on("room:set-mode", (payload) => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        const mode = normalizeMode(readPayload(payload, "mode"));
        engine.setMode(code, playerId, mode);
        broadcast(code);
      });
    });

    socket.on("game:start", () => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        engine.startGame(code, playerId);
        broadcast(code);
      });
    });

    socket.on("game:answer", (payload) => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        const hasText =
          typeof payload === "object" && payload !== null && "text" in payload;
        if (hasText) {
          const text = normalizeAnswerText(readPayload(payload, "text"));
          engine.submitTextAnswer(code, playerId, text);
        } else {
          const optionIndex = normalizeOptionIndex(readPayload(payload, "optionIndex"));
          engine.submitAnswer(code, playerId, optionIndex);
        }
        broadcast(code);
      });
    });

    socket.on("game:judge", (payload) => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        const correct = normalizeVerdict(readPayload(payload, "correct"));
        engine.judgeAnswer(code, playerId, correct);
        broadcast(code);
      });
    });

    socket.on("game:again", () => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        engine.playAgain(code, playerId);
        broadcast(code);
      });
    });

    socket.on("game:lobby", () => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        engine.returnToLobby(code, playerId);
        broadcast(code);
      });
    });

    socket.on("room:leave", () => {
      respond(socket, () => {
        const { code, playerId } = context(socket);
        const result = engine.leaveRoom(code, playerId);
        const key = socketKey(code, playerId);
        if (activeSockets.get(key) === socket.id) {
          activeSockets.delete(key);
        }
        socket.leave(code);
        const data = socket.data as SocketData;
        data.code = undefined;
        data.playerId = undefined;

        if (result.state) {
          broadcast(code);
        }
        if (result.closed) {
          socket.emit("room:closed", { reason: "Oda kapandı." });
        }
      });
    });

    socket.on("disconnect", () => {
      const data = socket.data as SocketData;
      if (!data.code || !data.playerId) return;
      const key = socketKey(data.code, data.playerId);
      if (activeSockets.get(key) !== socket.id) return;

      activeSockets.delete(key);
      const state = engine.markDisconnected(data.code, data.playerId);
      if (state) {
        broadcast(data.code);
      }
    });
  });

  const cleanupTimer = setInterval(() => engine.cleanup(), 60 * 1000);
  cleanupTimer.unref?.();

  return {
    app,
    httpServer,
    io,
    engine,
    close: () =>
      new Promise<void>((resolveClose) => {
        clearInterval(cleanupTimer);
        io.close(() => resolveClose());
      }),
  };
}
