import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AuthRoutes, RoleProtectedRoute } from "./routes/ProtectedRoutes";
import { useAuthStore } from "./store/authStore";
import Sidebar from "./layouts/Sidebar";
import Toaster from "./components/Toast";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import MyTickets from "./pages/user/MyTickests";
import NewTicket from "./pages/user/NewTickets";
import ManageAccounts from "./pages/superadmin/ManageUsers";
import RoleAccess from "./pages/superadmin/RoleAccess";
import SystemConfiguration from "./pages/superadmin/SystemConfig";
const queryClient = new QueryClient();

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
                <div role="status" aria-label="Loading"
                    className="size-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-900" />
            </div>
        );
    }

    return (
        <QueryClientProvider client={queryClient}>
            <Toaster/>
            <BrowserRouter>
                <Routes>
                    <Route element={<AuthRoutes />}>
                        <Route path="/login" element={<Login />} />
                        <Route path="/register" element={<Register />} />
                    </Route>

                    <Route element={<RoleProtectedRoute allowedRoles={["user"]} />}>
                        <Route element={<DashboardLayout />}>
                            <Route path="/new-tickets" element={<NewTicket />} />
                            <Route path="/my-tickets" element={<MyTickets />} />
                        </Route>
                    </Route>

<Route element={<RoleProtectedRoute allowedRoles={["staff"]} />}>
    <Route element={<DashboardLayout />}>
        <Route path="/staff/assigned-tickets" element={<Page title="Assigned to me" />} />
        <Route path="/staff/resolved" element={<Page title="Resolved" />} />
    </Route>
</Route>
                    <Route element={<RoleProtectedRoute allowedRoles={["admin"]} />}>
                        <Route element={<DashboardLayout />}>
                            <Route path="/admin/tickets" element={<Page title="Assign tickets" />} />
                        </Route>
                    </Route>

                    <Route element={<RoleProtectedRoute allowedRoles={["manager"]} />}>
                        <Route element={<DashboardLayout />}>
                            <Route path="/manager/dashboard" element={<Page title="Manager dashboard" />} />
                        </Route>
                    </Route>

                    <Route element={<RoleProtectedRoute allowedRoles={["superadmin"]} />}>
                        <Route element={<DashboardLayout />}>
                             <Route path="/superadmin/dashboard" element={<Page title="Super admin dashboard" />} />
        <Route path="/superadmin/accounts" element={<ManageAccounts />} />
        <Route path="/superadmin/configuration" element={<SystemConfiguration />} />
        <Route path="/superadmin/access" element={<RoleAccess />} />
                        </Route>
                    </Route>

                    <Route path="*" element={<Navigate to="/login" replace />} />
                </Routes>
            </BrowserRouter>
        </QueryClientProvider>
    );
}

export default App;