import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";

// eslint-disable-next-line react-refresh/only-export-components -- the route list is part of this module's interface
export const MAIN_NAV = [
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
