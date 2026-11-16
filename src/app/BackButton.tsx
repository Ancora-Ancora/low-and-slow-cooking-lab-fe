import { useLocation, useNavigate } from "react-router";
import styles from "./RootLayout.module.css";

const NO_BACK_PATHS = ["/", "/welcome"];

export function BackButton() {
  const location = useLocation();
  const navigate = useNavigate();

  if (NO_BACK_PATHS.includes(location.pathname)) return null;

  return (
    <button
      type="button"
      className={styles.back}
      aria-label="Back"
      onClick={() => {
        if (location.key !== "default") void navigate(-1);
        else void navigate("/");
      }}
    >
      <span aria-hidden="true">←</span>
    </button>
  );
}
