import {getFirestore} from "firebase-admin/firestore";

export function firestore() {
  return getFirestore();
}
