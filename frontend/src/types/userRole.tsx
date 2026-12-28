export const USER_ROLES = ["user", "staff", "admin", "manager", "superadmin"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const isUserRole = (role: unknown): role is UserRole =>
    USER_ROLES.includes(role as UserRole);
