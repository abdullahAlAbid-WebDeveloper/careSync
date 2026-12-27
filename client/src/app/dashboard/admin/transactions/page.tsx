"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  fetchAdminTransactions,
  getApiErrorMessage,
  refundAdminTransaction,
  type AdminPagination,
  type AdminTransaction,
  type AdminTransactionStatus,
} from "@/lib/api-client";

const PAGE_SIZE = 10;

const EMPTY_PAGINATION: AdminPagination = {
  total: 0,
  page: 1,
  limit: PAGE_SIZE,
  totalPages: 0,
  skip: 0,
};

function statusClass(status: AdminTransactionStatus): string {
  switch (status) {
    case "completed":
      return "bg-green-100 text-green-800";
    case "pending":
      return "bg-amber-100 text-amber-800";
    case "refunded":
      return "bg-orange-100 text-orange-800";
    default:
      return "bg-red-100 text-red-800";
  }
}

export default function AdminTransactionsPage() {
  const [transactions, setTransactions] = useState<AdminTransaction[]>([]);
  const [pagination, setPagination] =
    useState<AdminPagination>(EMPTY_PAGINATION);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [refundTarget, setRefundTarget] =
    useState<AdminTransaction | null>(null);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refunding, setRefunding] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchAdminTransactions({
      search: query || undefined,
      skip: (page - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
    })
      .then((data) => {
        if (cancelled) return;
        setTransactions(data.transactions);
        setPagination(data.pagination);

        const maxPage = Math.max(1, data.pagination.totalPages);
        if (page > maxPage) {
          setPage(maxPage);
        }
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load transactions.",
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

  function refreshTransactions() {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setQuery(searchInput.trim());
    setPage(1);
  }

  function handleClearSearch() {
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

  function closeRefundDialog() {
    if (refunding) return;
    setRefundTarget(null);
    setRefundError(null);
  }

  async function handleRefund() {
    if (!refundTarget) return;

    setRefunding(true);
    setRefundError(null);

    try {
      await refundAdminTransaction(refundTarget.id);
      toast.success("Transaction refunded.");
      setRefundTarget(null);
      refreshTransactions();
    } catch (caughtError: unknown) {
      const message = getApiErrorMessage(
        caughtError,
        "Failed to refund transaction.",
      );
      setRefundError(message);
      toast.error(message);
    } finally {
      setRefunding(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 pt-6" aria-busy="true" aria-live="polite">
        <h2 className="text-xl font-medium text-slate-600">Transactions</h2>
        <p className="text-sm text-slate-500">Loading transactions...</p>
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
          Transactions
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
            onClick={refreshTransactions}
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
      <h2 className="mb-4 text-xl font-medium text-slate-600">Transactions</h2>

      <form
        onSubmit={handleSearch}
        className="mb-4 flex flex-wrap items-center gap-2"
      >
        <label htmlFor="transactions-search" className="sr-only">
          Search transactions
        </label>
        <Input
          id="transactions-search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search patient or doctor"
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
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Patient</th>
              <th className="px-4 py-3 font-medium">Doctor</th>
              <th className="px-4 py-3 font-medium">Amount (BDT)</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((transaction) => (
              <tr
                key={transaction.id}
                className="border-b border-slate-100 last:border-0"
              >
                <td className="px-4 py-3 font-medium text-slate-700">
                  {transaction.patientName}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {transaction.doctorName}
                </td>
                <td className="px-4 py-3 tabular-nums text-slate-600">
                  {transaction.amount}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {transaction.date}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {transaction.type}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusClass(
                      transaction.status,
                    )}`}
                  >
                    {transaction.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {transaction.status === "completed" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="text-red-600"
                      onClick={() => {
                        setRefundTarget(transaction);
                        setRefundError(null);
                      }}
                    >
                      Refund
                    </Button>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
            {transactions.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center text-sm text-slate-400"
                >
                  {query
                    ? `No transactions matched "${query}".`
                    : "No transactions yet."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
        <span>
          Page {currentPage} of {totalPages} ({pagination.total} transactions)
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

      {refundTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="refund-transaction-title"
        >
          <button
            type="button"
            aria-label="Close dialog"
            onClick={closeRefundDialog}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3
              id="refund-transaction-title"
              className="text-lg font-semibold text-slate-900"
            >
              Refund transaction
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Refund{" "}
              <span className="font-medium text-slate-800">
                {refundTarget.amount} BDT
              </span>{" "}
              to{" "}
              <span className="font-medium text-slate-800">
                {refundTarget.patientName}
              </span>
              ? This also cancels the linked appointment.
            </p>

            {refundError && (
              <div
                role="alert"
                className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {refundError}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={closeRefundDialog}
                disabled={refunding}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => void handleRefund()}
                disabled={refunding}
              >
                {refunding ? "Refunding..." : "Confirm refund"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
