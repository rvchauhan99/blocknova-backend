import {onRequest} from "firebase-functions/v2/https";

/**
 * Health endpoint for deploy/emulator smoke checks.
 * Contract source: ../../.cursor/docs/API_CONTRACT.md
 */
export const health = onRequest({region: "us-central1"}, (req, res) => {
  res.set("Cache-Control", "no-store");
  res.status(200).json({
    ok: true,
    service: "blocknova-backend",
    method: req.method,
    time: new Date().toISOString(),
  });
});
