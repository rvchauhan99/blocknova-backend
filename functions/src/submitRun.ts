import {FieldValue} from "firebase-admin/firestore";
import {HttpsError, onCall} from "firebase-functions/v2/https";

import {endlessBoardKey} from "./constants/leaderboardBoardKeys.js";
import {FirestoreCollections} from "./constants/firestoreCollections.js";
import {firestore} from "./firestoreAdmin.js";
import type {SubmitRunRequest, SubmitRunResponse} from "./schemas/contracts.js";

const MAX_SCORE = 50_000_000;
const MAX_SCORE_PER_MOVE = 500_000;
const MAX_SCORE_PER_SEC = 2_000_000;
const MAX_DURATION_SEC = 6 * 60 * 60;
const MIN_MOVES = 1;
const MIN_DURATION_SEC = 0;

/** Accepts JSON numbers that arrive as floats (e.g. 42.0) from some clients. */
function asWholeNumber(raw: unknown, label: string, min: number, max: number): number {
  const n = typeof raw === "number" && Number.isFinite(raw) ? raw : NaN;
  if (!Number.isFinite(n)) {
    throw new HttpsError("invalid-argument", `${label} is invalid.`);
  }
  const rounded = Math.round(n);
  if (Math.abs(n - rounded) > 1e-6) {
    throw new HttpsError("invalid-argument", `${label} must be a whole number.`);
  }
  if (rounded < min || rounded > max) {
    throw new HttpsError("invalid-argument", `${label} is out of range.`);
  }
  return rounded;
}

function validatePayload(data: unknown): SubmitRunRequest {
  if (data === null || typeof data !== "object") {
    throw new HttpsError("invalid-argument", "Request body must be an object.");
  }
  const d = data as Record<string, unknown>;
  const runId = d.runId;
  const mode = d.mode;

  if (typeof runId !== "string" || runId.length < 8 || runId.length > 128) {
    throw new HttpsError("invalid-argument", "runId must be a non-empty string (8-128 chars).");
  }
  if (mode !== "endless") {
    throw new HttpsError("invalid-argument", "mode must be endless.");
  }

  const score = asWholeNumber(d.score, "score", 0, MAX_SCORE);
  const durationSec = asWholeNumber(d.durationSec, "durationSec", MIN_DURATION_SEC, MAX_DURATION_SEC);
  const moves = asWholeNumber(d.moves, "moves", MIN_MOVES, 10_000_000);

  return {
    runId,
    mode: "endless",
    score,
    durationSec,
    moves,
  };
}

function antiAbuseReason(req: SubmitRunRequest): string | null {
  if (req.score / req.moves > MAX_SCORE_PER_MOVE) {
    return "score_per_move_out_of_range";
  }
  const denom = Math.max(1, req.durationSec);
  if (req.score / denom > MAX_SCORE_PER_SEC) {
    return "score_per_second_out_of_range";
  }
  return null;
}

export const submitRun = onCall({region: "us-central1"}, async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError("unauthenticated", "Sign in required.");
  }
  const uid = request.auth.uid;

  const payload = validatePayload(request.data);
  const abuse = antiAbuseReason(payload);
  if (abuse) {
    const response: SubmitRunResponse = {
      accepted: false,
      reason: abuse,
      bestScoreUpdated: false,
    };
    return response;
  }

  const db = firestore();

  const runRef = db.collection(FirestoreCollections.runs).doc(payload.runId);
  const preRun = await runRef.get();
  if (preRun.exists) {
    const response: SubmitRunResponse = {
      accepted: false,
      reason: "duplicate_run_id",
      bestScoreUpdated: false,
    };
    return response;
  }

  const boardKey = endlessBoardKey();
  const entryRef = db
    .collection(FirestoreCollections.leaderboards)
    .doc(boardKey)
    .collection("entries")
    .doc(uid);
  const userRef = db.collection(FirestoreCollections.users).doc(uid);

  const bestScoreUpdated = await db.runTransaction(async (tx) => {
    const runSnap = await tx.get(runRef);
    if (runSnap.exists) {
      return {kind: "duplicate" as const};
    }

    const entrySnap = await tx.get(entryRef);
    const prevScore = entrySnap.exists ? Number(entrySnap.data()?.score ?? 0) : 0;
    const improves = payload.score > prevScore;

    tx.set(runRef, {
      uid,
      mode: payload.mode,
      score: payload.score,
      durationSec: payload.durationSec,
      moves: payload.moves,
      endedAt: FieldValue.serverTimestamp(),
    });

    if (improves) {
      tx.set(
        entryRef,
        {
          score: payload.score,
          updatedAt: FieldValue.serverTimestamp(),
          modeContext: payload.mode,
        },
        {merge: true},
      );
    }

    const userSnap = await tx.get(userRef);
    const baseUser: Record<string, unknown> = {
      lastSeenAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (!userSnap.exists) {
      baseUser.createdAt = FieldValue.serverTimestamp();
      baseUser.displayName = `Player_${uid.slice(0, 6)}`;
    }
    tx.set(userRef, baseUser, {merge: true});

    return {kind: "ok" as const, improves};
  });

  if (bestScoreUpdated.kind === "duplicate") {
    const response: SubmitRunResponse = {
      accepted: false,
      reason: "duplicate_run_id",
      bestScoreUpdated: false,
    };
    return response;
  }

  const response: SubmitRunResponse = {
    accepted: true,
    bestScoreUpdated: bestScoreUpdated.improves,
  };
  return response;
});
