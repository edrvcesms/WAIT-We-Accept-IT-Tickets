
import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import type { UserRole } from "../types/userRole";

const LOGIN_PATH = "/login";

const ROLE_HOME: Record<UserRole, string> = {
  user: "/my-tickets",
  staff: "/staff/assigned-tickets",
  admin: "/admin/tickets",
  manager: "/manager/dashboard",
  superadmin: "/superadmin/dashboard",
};
interface RouteProps {
  children?: React.ReactNode;
}

const renderContent = (children?: React.ReactNode) =>
  children ? <>{children}</> : <Outlet />;

// Any logged-in role
export const AuthProtectedRoute: React.FC<RouteProps> = ({ children }) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  if (!isAuthenticated) return <Navigate to={LOGIN_PATH} replace />;

  return renderContent(children);
};

// Only the listed roles
export const RoleProtectedRoute: React.FC<RouteProps & { allowedRoles: UserRole[] }> = ({
  allowedRoles,
  children,
}) => {
  const userRole = useAuthStore((state) => state.userRole);

  if (!userRole) return <Navigate to={LOGIN_PATH} replace />;

  if (!allowedRoles.includes(userRole)) {
    return <Navigate to={ROLE_HOME[userRole]} replace />;
  }

  return renderContent(children);
};

// Login/register pages
export const AuthRoutes: React.FC<RouteProps> = ({ children }) => {
  const userRole = useAuthStore((state) => state.userRole);

  if (userRole) return <Navigate to={ROLE_HOME[userRole]} replace />;

  return renderContent(children);
};
