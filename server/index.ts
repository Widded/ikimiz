import { createGameServer } from "./app";

const { httpServer } = createGameServer();
const port = Number(process.env.PORT) || 3001;

httpServer.listen(port, () => {
  console.log(`İkimiz ${port} portunda çalışıyor.`);
});
