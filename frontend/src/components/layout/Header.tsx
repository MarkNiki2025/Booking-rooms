
import { CalendarDays, LogOut, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logoutUser } from "@/features/auth/api";
import { useAuth } from "@/context/AuthContext";
import { NavLink } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/rooms", label: "Meeting Rooms" },
  { to: "/bookings", label: "Bookings" },
];

function Header() {
  const { user } = useAuth();

  return (
    <header className="w-full border-b bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">

        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-primary p-2 text-primary-foreground">
            <CalendarDays size={20} />
          </div>
          <span className="text-lg font-bold tracking-tight">
            MeetSpace
          </span>
        </div>

        <nav className="hidden items-center gap-6 md:flex">
          {NAV_ITEMS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                isActive
                  ? "font-bold text-primary"
                  : "text-sm text-muted-foreground hover:text-foreground"
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Profile */}
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 sm:flex">
            <div className="flex size-9 items-center justify-center rounded-full bg-muted">
              <User size={18} />
            </div>
            <span className="text-sm font-medium">{user?.name}</span>
          </div>

          <Button variant="outline" size="sm" className="cursor-pointer" onClick={() => logoutUser()}>
            <LogOut size={16} />
            Logout
          </Button>
        </div>

      </div>
    </header>
  );
}

export default Header;
