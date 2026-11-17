import { useTranslation } from "react-i18next";
import { useHealth } from "../hooks/useHealth";

export function HealthStatus() {
  const { t } = useTranslation();
  const { data, isPending } = useHealth();
  let text: string;
  if (isPending) text = t("health.checking");
  else if (data!.kind === "up") text = t("health.up");
  else if (data!.kind === "error")
    text = t("health.error", { detail: data!.detail });
  else text = t("health.unreachable");
  return <p role="status">{text}</p>;
}
