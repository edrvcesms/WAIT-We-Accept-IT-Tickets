import { useEffect } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AuthRoutes, RoleProtectedRoute } from "./routes/ProtectedRoutes";
import { useAuthStore } from "./store/authStore";
import Sidebar from "./layouts/Sidebar";
import UserDashboard from "./pages/user/UserDashboard";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";

function DashboardLayout() {
    return (
        <div className="flex min-h-screen flex-col bg-emerald-50 md:flex-row">
            <Sidebar />
            <main className="min-w-0 flex-1 p-6">
                <Outlet />
            </main>
        </div>
    );
}

function Page({ title }: { title: string }) {
    return <h1 className="font-serif text-3xl font-semibold text-emerald-950">{title}</h1>;
}

function App() {
    const checkAuth = useAuthStore((state) => state.checkAuth);
    const isCheckingAuth = useAuthStore((state) => state.isCheckingAuth);
    // Restore the session when the app loads
    useEffect(() => {
        checkAuth();
    }, [checkAuth]);

     if (isCheckingAuth) {
        return (
            <div className="grid min-h-screen place-items-center bg-emerald-50">
                <div
                    role="status"
                    aria-label="Loading"
                    className="size-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-900"
                />
            </div>
        );
    }


    return (
        <BrowserRouter>
            <Routes>
                <Route element={<AuthRoutes />}>
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                </Route>

                <Route element={<RoleProtectedRoute allowedRoles={["user"]} />}>
                    <Route element={<DashboardLayout />}>
                        <Route path="/my-dashboard" element={<UserDashboard />} />
                    </Route>
                </Route>

                <Route element={<RoleProtectedRoute allowedRoles={["dispatcher"]} />}>
                    <Route element={<DashboardLayout />}>
                        <Route path="/dispatcher/tickets" element={<Page title="Assign tickets" />} />
                    </Route>
                </Route>

                <Route element={<RoleProtectedRoute allowedRoles={["staff"]} />}>
                    <Route element={<DashboardLayout />}>
                        <Route path="/staff/assigned-tickets" element={<Page title="Assigned to me" />} />
                    </Route>
                </Route>

                <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
        </BrowserRouter>
    );
}

export default App;