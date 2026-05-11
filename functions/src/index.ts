import {getApps, initializeApp} from "firebase-admin/app";
import {setGlobalOptions} from "firebase-functions/v2/options";

if (getApps().length === 0) {
  initializeApp();
}

setGlobalOptions({
  region: "us-central1",
  maxInstances: 10,
  memory: "256MiB",
  timeoutSeconds: 60,
});

export {health} from "./health.js";
export {submitRun} from "./submitRun.js";
export {getLeaderboard} from "./getLeaderboard.js";
