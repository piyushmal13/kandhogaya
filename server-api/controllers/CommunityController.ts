import type { Request, Response } from "express";

function communityUnavailable(res: Response, error: string): void {
  res.set("Cache-Control", "no-store");
  res.status(503).json({
    success: false,
    data: null,
    error,
    meta: { code: "community_maintenance" },
  });
}

// Keep both API runtimes in maintenance until a moderated store and its
// public-read and authenticated-write boundaries are verified in staging.
export class CommunityController {
  static getThreads(_req: Request, res: Response): void {
    communityUnavailable(res, "Community discussions are temporarily unavailable.");
  }

  static createThread = CommunityController.getThreads;
  static upvoteThread = CommunityController.getThreads;

  static getMessages(_req: Request, res: Response): void {
    communityUnavailable(res, "Community chat is temporarily unavailable.");
  }

  static postMessage = CommunityController.getMessages;
}
