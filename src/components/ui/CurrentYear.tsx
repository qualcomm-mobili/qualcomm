"use client";

import { useSyncExternalStore } from "react";

const noSubscription = () => () => {};

/** Año en curso aunque la página estática se haya generado el año anterior. */
export function CurrentYear({ built }: { built: number }) {
  return useSyncExternalStore(
    noSubscription,
    () => new Date().getFullYear(),
    () => built,
  );
}
