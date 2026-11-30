import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";
import { MainMenu } from "../features/account/components/MainMenu";
import { useMe } from "../features/account/hooks/useMe";
import { MainNav } from "./MainNav";
import { OfflineGate } from "./OfflineGate";
import { BackButton } from "./BackButton";
import styles from "./RootLayout.module.css";

export function RootLayout() {
  const { t } = useTranslation();
  const { data: me } = useMe();
  return (
    <div className={styles.frame}>
      <header className={styles.header}>
        <BackButton />
        <h1 className={styles.heading}>{t("app.title")}</h1>
        {me && <MainNav className={styles.headerNav} />}
        <div className={styles.account}>
          <MainMenu nav={<MainNav className={styles.menuNav} />} />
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
