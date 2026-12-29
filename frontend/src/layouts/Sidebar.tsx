import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  CircleCheck, ClipboardList, LayoutDashboard, LogOut, Menu, PlusCircle, ShieldCheck, Users, X,  Settings2,
  ScrollText,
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

const SIDEBAR_ITEMS: Record<UserRole, SidebarItem[]> = {
  user: [
    { label: "My tickets", to: "/my-tickets", icon: ClipboardList },
    { label: "New ticket", to: "/new-tickets", icon: PlusCircle },
  ],
  staff: [
    { label: "Assigned to me", to: "/staff/assigned-tickets", icon: ClipboardList },
    { label: "Resolved", to: "/staff/resolved", icon: CircleCheck },
  ],
  admin: [{ label: "Assign tickets", to: "/admin/tickets", icon: ClipboardList }],
  manager: [{ label: "Dashboard", to: "/manager/dashboard", icon: LayoutDashboard }],
  superadmin: [
    { label: "Dashboard", to: "/superadmin/dashboard", icon: LayoutDashboard },
    { label: "Manage accounts", to: "/superadmin/accounts", icon: Users },
    { label: "Roles & access", to: "/superadmin/access", icon: ShieldCheck },{ label: "System Configuration", to: "/superadmin/configuration", icon: Settings2 },
  { label: "Audit Logs", to: "/superadmin/audit-logs", icon: ScrollText },
  ],
};

const ROLE_LABELS: Record<UserRole, string> = {
  user: "Requester",
  staff: "Staff",
  admin: "Admin",
  manager: "Manager",
  superadmin: "Super Admin",
};

const rowClass =
  "flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-lg px-[18px] py-2.5 transition duration-150 motion-safe:active:scale-95 focus-visible:outline-2 focus-visible:outline-blue-400";

export default function Sidebar() {
  const userRole = useAuthStore((state) => state.userRole);
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const [isOpen, setIsOpen] = useState(false);

  const [isCollapsed, setIsCollapsed] = useState(() => localStorage.getItem("sidebar") === "collapsed");
  const toggleCollapsed = () => {
    localStorage.setItem("sidebar", isCollapsed ? "open" : "collapsed");
    setIsCollapsed(!isCollapsed);
  };

  // Closing: text fades out, then the width shrinks. Opening: the reverse.
  // Desktop only, so the mobile menu always shows its labels.
  const text = `whitespace-nowrap md:transition-opacity md:duration-150 motion-reduce:transition-none ${
    isCollapsed ? "md:opacity-0" : "md:opacity-100 md:delay-200"}`;
  const burger = "cursor-pointer rounded-lg px-[18px] py-2.5 transition hover:bg-emerald-900 motion-safe:active:scale-90 focus-visible:outline-2 focus-visible:outline-blue-400";

  if (!userRole || !SIDEBAR_ITEMS[userRole]) return null;

  return (
    <aside className={`flex shrink-0 flex-col overflow-hidden bg-emerald-950 text-emerald-50 md:sticky md:top-0 md:h-screen md:transition-[width] md:duration-200 motion-reduce:transition-none ${
      isCollapsed ? "md:w-20 md:delay-150" : "md:w-64"}`}>
      <div className="flex items-center gap-2 p-3 md:flex-col md:items-start">
        <button type="button" className={`${burger} md:hidden`} onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen} aria-label="Toggle menu">
          {isOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
        <button type="button" className={`${burger} hidden md:block`} onClick={toggleCollapsed}
          aria-expanded={!isCollapsed} aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}>
          <Menu className="size-5" />
        </button>
        <div className="flex items-center gap-3 px-1">
          <img src={dost} alt="FPRDI logo" className="size-12 shrink-0 object-contain p-1" />
          <div className={text}>
            <p className="text-lg font-semibold">DOST FPRDI</p>
            <p className="text-sm text-emerald-200">{ROLE_LABELS[userRole]}</p>
          </div>
        </div>
      </div>

      <div className={`sidebar-menu ${isOpen ? "flex" : "hidden"} flex-1 flex-col justify-between gap-6 p-3 md:flex`}>
        <nav className="grid gap-1">
          {SIDEBAR_ITEMS[userRole].map(({ label, to, icon: Icon }) => (
            <NavLink key={to} to={to} end onClick={() => setIsOpen(false)}
              title={isCollapsed ? label : undefined} aria-label={label}
              className={({ isActive }) =>
                `${rowClass} ${isActive ? "bg-emerald-800 font-semibold text-white" : "text-emerald-100 hover:bg-emerald-900"}`
              }>
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              <span className={text}>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button type="button" onClick={clearAuth} title="Log out" aria-label="Log out"
          className={`${rowClass} mt-auto text-emerald-100 hover:bg-emerald-900`}>
          <LogOut className="size-5 shrink-0" aria-hidden="true" />
          <span className={text}>Log out</span>
        </button>
      </div>
    </aside>
  );
}