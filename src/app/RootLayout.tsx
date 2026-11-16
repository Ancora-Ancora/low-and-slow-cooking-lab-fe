import { Outlet } from "react-router";
import { BackButton } from "./BackButton";
import styles from "./RootLayout.module.css";

export function RootLayout() {
  return (
    <div className={styles.frame}>
      <header className={styles.header}>
        <BackButton />
        <h1 className={styles.heading}>Low &amp; Slow Cooking Lab</h1>
        {/* Slot for the AccountMenu (add-user-accounts, Task 9). */}
        <div className={styles.account} />
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
