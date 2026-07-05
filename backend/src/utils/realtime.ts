import { EventEmitter } from "events";
import { Response } from "express";

type RealtimePayload = {
  type: string;
  data: Record<string, unknown>;
  timestamp: string;
};

const realtimeBus = new EventEmitter();
realtimeBus.setMaxListeners(200);

export const emitRealtimeEvent = (type: string, data: Record<string, unknown>) => {
  const payload: RealtimePayload = {
    type,
    data,
    timestamp: new Date().toISOString(),
  };

  realtimeBus.emit("event", payload);
};

export const attachRealtimeStream = (res: Response) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  const send = (payload: RealtimePayload) => {
    res.write(`event: ${payload.type}\n`);
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const heartbeat = setInterval(() => {
    res.write(": heartbeat\n\n");
  }, 15000);

  realtimeBus.on("event", send);
  send({ type: "connected", data: { message: "FreshSupply realtime stream connected." }, timestamp: new Date().toISOString() });

  return () => {
    clearInterval(heartbeat);
    realtimeBus.off("event", send);
  };
};
