import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  CircleCheck, ClipboardList, LogOut, Menu, PlusCircle, Users, X,
  type LucideIcon,
} from "lucide-react";
import { useAuthStore } from "../store/authStore";
import type { UserRole } from "../types/userRole";
import dost from "../assets/dost.png";
export interface SidebarItem {
  label: string;
  to: string;
  icon: LucideIcon;
}


// These reuse your existing dispatcher pages and URLs
const MANAGEMENT_ITEMS: SidebarItem[] = [
  { label: "Assign tickets", to: "/dispatcher/tickets", icon: ClipboardList },
  { label: "Staff", to: "/dispatcher/staff", icon: Users },
];

const SIDEBAR_ITEMS: Record<UserRole, SidebarItem[]> = {
  user: [
    { label: "My tickets", to: "/my-tickets", icon: ClipboardList },
    { label: "New ticket", to: "/new-tickets", icon: PlusCircle },
  ],
  staff: [
    { label: "Assigned to me", to: "/staff/assigned-tickets", icon: ClipboardList },
    { label: "Resolved", to: "/staff/resolved", icon: CircleCheck },
  ],
  admin: MANAGEMENT_ITEMS,
  manager: MANAGEMENT_ITEMS,
  superadmin: MANAGEMENT_ITEMS,
};

const ROLE_LABELS: Record<UserRole, string> = {
  user: "Requester",
  staff: "Staff",
  admin: "Admin",
  manager: "Manager",
  superadmin: "Super Admin",
};

const rowClass =
  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-amber-400";

export default function Sidebar() {
  const userRole = useAuthStore((state) => state.userRole);
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const [isOpen, setIsOpen] = useState(false);

  if (!userRole) return null;

  return (
    <aside className="flex shrink-0 flex-col bg-emerald-950 text-emerald-50 md:sticky md:top-0 md:h-screen md:w-64">
      <div className="flex items-center justify-between p-4">
        <div className="flex items-center gap-3">
          <img src={dost} alt="FPRDI logo"
            className="size-12 shrink-0 object-contain p-1" />
          <div>
            <p className=" text-lg font-semibold">DOST FPRDI</p>
            <p className="text-sm text-emerald-200">{ROLE_LABELS[userRole]}</p>
          </div>
        </div>
        <button
          type="button"
          className="rounded-lg p-2 md:hidden"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-label="Toggle menu"
        >
          {isOpen ? <X /> : <Menu />}
        </button>
      </div>

      <div className={`${isOpen ? "flex" : "hidden"} flex-1 flex-col justify-between gap-6 p-3 md:flex`}>
        <nav className="grid gap-1">
          {SIDEBAR_ITEMS[userRole].map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end
              onClick={() => setIsOpen(false)}
              className={({ isActive }) =>
                `${rowClass} ${isActive ? "bg-emerald-800 font-semibold text-white" : "text-emerald-100 hover:bg-emerald-900"}`
              }
            >
              <Icon className="size-5" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <button type="button" onClick={clearAuth} className={`${rowClass} mt-auto cursor-pointer text-emerald-100 hover:bg-emerald-900`}>
          <LogOut className="size-5" aria-hidden="true" />
          Log out
        </button>
      </div>
    </aside>
  );
}