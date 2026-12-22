import { Outlet } from "react-router-dom"; // add to your existing router import
import Sidebar from "./Sidebar";

export function DashboardLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-emerald-50 md:flex-row">
      <Sidebar />
      <div className="min-w-0 flex-1 p-6">
        <Outlet />
      </div>
    </div>
  );
}