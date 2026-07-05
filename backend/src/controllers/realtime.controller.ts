import { Response } from "express";
import { AuthRequest } from "../middlewares/auth";
import { attachRealtimeStream } from "../utils/realtime";

export const streamRealtimeEvents = (req: AuthRequest, res: Response) => {
  const detach = attachRealtimeStream(res);

  req.on("close", () => {
    detach();
  });
};
