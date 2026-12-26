"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createAdminDepartment,
  deleteAdminDepartment,
  fetchAdminDepartments,
  getApiErrorMessage,
  updateAdminDepartment,
  type AdminDepartment,
} from "@/lib/api-client";

export default function AdminDepartmentPage() {
  const [departments, setDepartments] = useState<AdminDepartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminDepartment | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdminDepartment | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchAdminDepartments()
      .then((list) => {
        if (cancelled) return;
        setDepartments(list);
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load departments.",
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
  }, [reloadKey]);

  function refreshDepartments() {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  function openCreateForm() {
    setEditing(null);
    setName("");
    setDescription("");
    setFormError(null);
    setFormOpen(true);
  }

  function openEditForm(department: AdminDepartment) {
    setEditing(department);
    setName(department.name);
    setDescription(department.description ?? "");
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setFormError("Department name must be between 2 and 100 characters.");
      return;
    }

    if (trimmedDescription.length > 500) {
      setFormError("Description must be 500 characters or fewer.");
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      if (editing) {
        await updateAdminDepartment(editing.id, {
          name: trimmedName,
          description: trimmedDescription,
        });
        toast.success("Department updated.");
      } else {
        await createAdminDepartment({
          name: trimmedName,
          ...(trimmedDescription ? { description: trimmedDescription } : {}),
        });
        toast.success("Department created.");
      }
      setFormOpen(false);
      setEditing(null);
      refreshDepartments();
    } catch (caughtError: unknown) {
      const message = getApiErrorMessage(
        caughtError,
        editing
          ? "Failed to update department."
          : "Failed to create department.",
      );
      setFormError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;

    setDeleting(true);
    setDeleteError(null);

    try {
      await deleteAdminDepartment(deleteTarget.id);
      toast.success("Department deleted.");
      setDeleteTarget(null);
      refreshDepartments();
    } catch (caughtError: unknown) {
      const message = getApiErrorMessage(
        caughtError,
        "Failed to delete department.",
      );
      setDeleteError(message);
      toast.error(message);
    } finally {
      setDeleting(false);
    }
  }

  function closeDeleteDialog() {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  }

  const normalizedQuery = query.toLowerCase();
  const filtered = normalizedQuery
    ? departments.filter(
        (department) =>
          department.name.toLowerCase().includes(normalizedQuery) ||
          (department.description ?? "").toLowerCase().includes(normalizedQuery),
      )
    : departments;

  return (
    <div className="pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-medium text-slate-600">Departments</h2>
        <Button type="button" size="sm" onClick={openCreateForm}>
          Add department
        </Button>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(searchInput.trim());
        }}
        className="mb-4 flex flex-wrap items-center gap-2"
      >
        <label htmlFor="departments-search" className="sr-only">
          Search departments
        </label>
        <Input
          id="departments-search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search departments"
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
            onClick={() => {
              setSearchInput("");
              setQuery("");
            }}
          >
            Clear
          </Button>
        )}
      </form>

      {loading ? (
        <div className="space-y-2" aria-busy="true" aria-live="polite">
          <p className="text-sm text-slate-500">Loading departments...</p>
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-12 animate-pulse rounded-md bg-slate-100"
            />
          ))}
        </div>
      ) : error ? (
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
            onClick={refreshDepartments}
          >
            Try again
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((department) => (
                <tr
                  key={department.id}
                  className="border-b border-slate-100 last:border-0"
                >
                  <td className="px-4 py-3 font-medium text-slate-700">
                    {department.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {department.description || "No description"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openEditForm(department)}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="text-red-600"
                        onClick={() => {
                          setDeleteTarget(department);
                          setDeleteError(null);
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={3}
                    className="px-4 py-8 text-center text-sm text-slate-400"
                  >
                    {query
                      ? `No departments matched "${query}".`
                      : "No departments yet. Add the first department."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="department-dialog-title"
        >
          <button
            type="button"
            aria-label="Close dialog"
            onClick={closeForm}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <form
            onSubmit={handleSubmit}
            className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <h3
              id="department-dialog-title"
              className="text-lg font-semibold text-slate-900"
            >
              {editing ? "Edit department" : "Add department"}
            </h3>
            <div className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="department-name"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  Name
                </label>
                <Input
                  id="department-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={100}
                  disabled={saving}
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="department-description"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  Description
                </label>
                <textarea
                  id="department-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={500}
                  rows={3}
                  disabled={saving}
                  className="flex min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>
            </div>

            {formError && (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {formError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editing
                    ? "Save changes"
                    : "Create department"}
              </Button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-department-title"
        >
          <button
            type="button"
            aria-label="Close dialog"
            onClick={closeDeleteDialog}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3
              id="delete-department-title"
              className="text-lg font-semibold text-slate-900"
            >
              Delete department
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Delete{" "}
              <span className="font-medium text-slate-800">
                {deleteTarget.name}
              </span>
              ? This cannot be undone.
            </p>

            {deleteError && (
              <div
                role="alert"
                className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {deleteError}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={closeDeleteDialog}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => void handleDelete()}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
