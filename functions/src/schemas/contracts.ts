export type SubmitRunRequest = {
  runId: string;
  mode: "endless";
  score: number;
  durationSec: number;
  moves: number;
};

export type SubmitRunResponse = {
  accepted: boolean;
  reason?: string;
  bestScoreUpdated: boolean;
};

export type GetLeaderboardRequest = {
  mode?: "endless";
  limit?: number;
  cursor?: string | null;
};

export type GetLeaderboardResponse = {
  entries: LeaderboardEntry[];
  nextCursor: string | null;
};

export type LeaderboardEntry = {
  uid: string;
  displayName?: string;
  score: number;
  rank: number;
};
