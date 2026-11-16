import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";
import { BackButton } from "./BackButton";
import styles from "./RootLayout.module.css";

export function RootLayout() {
  const { t } = useTranslation();
  return (
    <div className={styles.frame}>
      <header className={styles.header}>
        <BackButton />
        <h1 className={styles.heading}>{t("app.title")}</h1>
        {/* Slot for the AccountMenu (add-user-accounts, Task 9). */}
        <div className={styles.account} />
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
