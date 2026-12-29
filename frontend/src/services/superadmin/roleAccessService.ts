import { api } from "../../config/axiosInstance";

export interface Role { id: number; name: string; description: string | null; users_count: number; permissions_count: number; created_at: string; permissions?: { id: number; name: string }[] }
export interface Permission { id: number; name: string; description: string | null; roles_count: number; roles?: { id: number; name: string }[] }
export interface RolePage { data: Role[]; current_page?: number; last_page?: number }
export type Kind = "roles" | "permissions";

const BASE = "/api/admin";
export const getRoles = async (params?: { search: string; page: number }) => (await api.get<RolePage>(`${BASE}/roles`, { params })).data;
export const getRole = async (id: number) => (await api.get<Role>(`${BASE}/roles/${id}`)).data;
export const getPermissions = async () => (await api.get<{ data: Permission[] }>(`${BASE}/permissions`)).data.data;
export const getRolePermissions = async (id: number) => (await api.get<{ data: number[] }>(`${BASE}/roles/${id}/permissions`)).data.data;
export const saveItem = (kind: Kind, body: object, id?: number) => (id ? api.put(`${BASE}/${kind}/${id}`, body) : api.post(`${BASE}/${kind}`, body));
export const deleteItem = (kind: Kind, id: number) => api.delete(`${BASE}/${kind}/${id}`);
export const syncRolePermissions = (id: number, permissions: number[]) => api.put(`${BASE}/roles/${id}/permissions`, { permissions });