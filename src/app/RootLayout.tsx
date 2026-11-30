import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";
import { AccountMenu } from "../features/account/components/AccountMenu";
import { OfflineGate } from "./OfflineGate";
import { BackButton } from "./BackButton";
import styles from "./RootLayout.module.css";

export function RootLayout() {
  const { t } = useTranslation();
  return (
    <div className={styles.frame}>
      <header className={styles.header}>
        <BackButton />
        <h1 className={styles.heading}>{t("app.title")}</h1>
        <div className={styles.account}>
          <AccountMenu />
        </div>
      </header>
      <main className={styles.main}>
        <OfflineGate>
          <Outlet />
        </OfflineGate>
      </main>
    </div>
  );
}
