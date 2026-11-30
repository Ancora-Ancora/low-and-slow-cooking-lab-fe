import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";

const MAIN_NAV = [
  { to: "/", label: "frame.nav.cooks" },
  { to: "/animals", label: "frame.nav.browse" },
] as const;

export function MainNav({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <nav className={className} aria-label={t("frame.nav.label")}>
      {MAIN_NAV.map(({ to, label }) => (
        <NavLink key={to} to={to} end={to === "/"}>
          {t(label)}
        </NavLink>
      ))}
    </nav>
  );
}
