import styles from "./SuccessCheck.module.css";

/** Palomita que se dibuja al terminar un envío; quieta con prefers-reduced-motion. Decorativa. */
export function SuccessCheck() {
  return (
    <svg viewBox="0 0 64 64" width={72} height={72} aria-hidden="true" className={styles.check}>
      <circle cx="32" cy="32" r="29" pathLength={1} />
      <path d="M20 33l8.5 8.5L45 24" pathLength={1} />
    </svg>
  );
}
