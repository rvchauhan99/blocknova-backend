import {HttpsError, onCall} from "firebase-functions/v2/https";

import {endlessBoardKey} from "./constants/leaderboardBoardKeys.js";
import {FirestoreCollections} from "./constants/firestoreCollections.js";
import {firestore} from "./firestoreAdmin.js";
import type {
  GetLeaderboardRequest,
  GetLeaderboardResponse,
  LeaderboardEntry,
} from "./schemas/contracts.js";

const defaultLimit = 20;
const maxLimit = 50;

function parseRequest(data: unknown): GetLeaderboardRequest {
  if (data === null || typeof data !== "object") {
    throw new HttpsError("invalid-argument", "Request body must be an object.");
  }
  const d = data as Record<string, unknown>;
  const mode = d.mode;
  const limit = d.limit;
  if (mode !== undefined && mode !== null && mode !== "endless") {
    throw new HttpsError("invalid-argument", "mode must be endless.");
  }
  let lim = typeof limit === "number" && Number.isInteger(limit) ? limit : defaultLimit;
  if (lim < 1) {
    lim = defaultLimit;
  }
  lim = Math.min(lim, maxLimit);
  return {
    mode: "endless",
    limit: lim,
    cursor: typeof d.cursor === "string" ? d.cursor : null,
  };
}

export const getLeaderboard = onCall({region: "us-central1"}, async (request) => {
  void request.auth;
  const req = parseRequest(request.data);
  const key = endlessBoardKey();
  const lim = req.limit ?? defaultLimit;

  const entriesCol = firestore()
    .collection(FirestoreCollections.leaderboards)
    .doc(key)
    .collection("entries");

  const snap = await entriesCol.orderBy("score", "desc").limit(lim).get();

  const uids = snap.docs.map((d) => d.id);
  const nameReads = await Promise.all(
    uids.map((uid) => firestore().collection(FirestoreCollections.users).doc(uid).get()),
  );
  const names = new Map<string, string>();
  for (let i = 0; i < uids.length; i++) {
    const doc = nameReads[i];
    const n = doc.data()?.displayName;
    if (typeof n === "string" && n.length > 0) {
      names.set(uids[i], n);
    }
  }

  const entries: LeaderboardEntry[] = snap.docs.map((doc, index) => ({
    uid: doc.id,
    displayName: names.get(doc.id),
    score: Number(doc.data()?.score ?? 0),
    rank: index + 1,
  }));

  const response: GetLeaderboardResponse = {
    entries,
    nextCursor: null,
  };
  return response;
});
