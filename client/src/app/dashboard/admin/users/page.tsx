"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  fetchAdminUsers,
  getApiErrorMessage,
  updateAdminUserRole,
  type AdminPagination,
  type AdminUser,
  type AppRole,
} from "@/lib/api-client";

const PAGE_SIZE = 10;
const ROLE_OPTIONS: AppRole[] = ["patient", "doctor", "admin"];

const EMPTY_PAGINATION: AdminPagination = {
  total: 0,
  page: 1,
  limit: PAGE_SIZE,
  totalPages: 0,
  skip: 0,
};

interface RoleChangeTarget {
  user: AdminUser;
  nextRole: AppRole;
}

function formatRole(role: AppRole): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [pagination, setPagination] =
    useState<AdminPagination>(EMPTY_PAGINATION);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [roleDrafts, setRoleDrafts] = useState<Record<string, AppRole>>({});
  const [roleTarget, setRoleTarget] = useState<RoleChangeTarget | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchAdminUsers({
      search: query || undefined,
      skip: (page - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
    })
      .then((data) => {
        if (cancelled) return;
        setUsers(data.users);
        setPagination(data.pagination);

        const drafts: Record<string, AppRole> = {};
        for (const user of data.users) {
          drafts[user.id] = user.role;
        }
        setRoleDrafts(drafts);

        const maxPage = Math.max(1, data.pagination.totalPages);
        if (page > maxPage) {
          setPage(maxPage);
        }
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load users.",
        );
        setError(message);
        toast.error(message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query, page, reloadKey]);

  function refreshUsers() {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextQuery = searchInput.trim();

    if (nextQuery === query && page === 1) {
      return;
    }

    setLoading(true);
    setError(null);
    setQuery(nextQuery);
    setPage(1);
  }

  function handleClearSearch() {
    if (!searchInput && !query && page === 1) return;

    setLoading(true);
    setError(null);
    setSearchInput("");
    setQuery("");
    setPage(1);
  }

  function handlePageChange(nextPage: number) {
    if (nextPage < 1 || nextPage === page) return;

    setLoading(true);
    setError(null);
    setPage(nextPage);
  }

  function handleRequestRoleChange(user: AdminUser) {
    const nextRole = roleDrafts[user.id] ?? user.role;

    if (nextRole === user.role) {
      toast.error("Select a different role before changing.");
      return;
    }

    setDialogError(null);
    setRoleTarget({ user, nextRole });
  }

  async function handleConfirmRoleChange() {
    if (!roleTarget) return;

    setSubmitting(true);
    setDialogError(null);

    try {
      await updateAdminUserRole(roleTarget.user.id, roleTarget.nextRole);
      toast.success(
        `${roleTarget.user.name}'s role was changed to ${formatRole(
          roleTarget.nextRole,
        )}.`,
      );
      setRoleTarget(null);
      refreshUsers();
    } catch (caughtError: unknown) {
      const message = getApiErrorMessage(
        caughtError,
        "Failed to update role.",
      );
      setDialogError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  function closeRoleDialog() {
    if (submitting) return;
    setRoleTarget(null);
    setDialogError(null);
  }

  if (loading) {
    return (
      <div className="space-y-4 pt-6" aria-busy="true" aria-live="polite">
        <h2 className="text-xl font-medium text-slate-600">Users & Roles</h2>
        <p className="text-sm text-slate-500">Loading users...</p>
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-12 animate-pulse rounded-md bg-slate-100"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="pt-6">
        <h2 className="mb-4 text-xl font-medium text-slate-600">
          Users & Roles
        </h2>
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <p>{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={refreshUsers}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const totalPages = Math.max(1, pagination.totalPages);
  const currentPage = pagination.page || page;

  return (
    <div className="pt-6">
      <h2 className="mb-4 text-xl font-medium text-slate-600">
        Users & Roles
      </h2>

      <form
        onSubmit={handleSearch}
        className="mb-4 flex flex-wrap items-center gap-2"
      >
        <label htmlFor="users-search" className="sr-only">
          Search users
        </label>
        <Input
          id="users-search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search by name or email"
          className="max-w-xs"
        />
        <Button type="submit" size="sm">
          Search
        </Button>
        {(searchInput || query) && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleClearSearch}
          >
            Clear
          </Button>
        )}
      </form>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const selectedRole = roleDrafts[user.id] ?? user.role;

              return (
                <tr
                  key={user.id}
                  className="border-b border-slate-100 last:border-0"
                >
                  <td className="px-4 py-3 font-medium text-slate-700">
                    {user.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{user.email}</td>
                  <td className="px-4 py-3">
                    <label htmlFor={`role-${user.id}`} className="sr-only">
                      Role for {user.name}
                    </label>
                    <select
                      id={`role-${user.id}`}
                      value={selectedRole}
                      onChange={(event) =>
                        setRoleDrafts((drafts) => ({
                          ...drafts,
                          [user.id]: event.target.value as AppRole,
                        }))
                      }
                      className="h-9 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {ROLE_OPTIONS.map((role) => (
                        <option key={role} value={role}>
                          {formatRole(role)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        user.status === "active"
                          ? "bg-green-100 text-green-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {user.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleRequestRoleChange(user)}
                    >
                      Change Role
                    </Button>
                  </td>
                </tr>
              );
            })}
            {users.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-sm text-slate-400"
                >
                  {query
                    ? `No users matched "${query}".`
                    : "No users found."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
        <span>
          Page {currentPage} of {totalPages} ({pagination.total} users)
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handlePageChange(page - 1)}
            disabled={page <= 1}
          >
            Previous
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handlePageChange(page + 1)}
            disabled={page >= totalPages}
          >
            Next
          </Button>
        </div>
      </div>

      {roleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="role-dialog-title"
        >
          <button
            type="button"
            aria-label="Close dialog"
            onClick={closeRoleDialog}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3
              id="role-dialog-title"
              className="text-lg font-semibold text-slate-900"
            >
              Change user role
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Change{" "}
              <span className="font-medium text-slate-800">
                {roleTarget.user.name}
              </span>
              &apos;s role from{" "}
              <span className="font-medium text-slate-800">
                {formatRole(roleTarget.user.role)}
              </span>{" "}
              to{" "}
              <span className="font-medium text-slate-800">
                {formatRole(roleTarget.nextRole)}
              </span>
              ?
            </p>

            {dialogError && (
              <div
                role="alert"
                className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {dialogError}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={closeRoleDialog}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleConfirmRoleChange}
                disabled={submitting}
              >
                {submitting ? "Updating..." : "Confirm"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
