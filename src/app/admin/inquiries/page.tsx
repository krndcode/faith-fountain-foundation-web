"use client";

import React, { useEffect, useState } from "react";
import {
  subscribeToInquiries,
  updateInquiryStatus,
  deleteInquiry,
} from "@/lib/admin-data";
import { Inquiry } from "@/types";
import { formatDate } from "@/lib/utils";
import { LoadingState, ErrorState } from "@/components/common/States";
import {
  Mail,
  CheckCircle,
  Search,
  Loader2,
  AlertCircle,
  Inbox,
  Trash2,
  Phone,
} from "lucide-react";

const statusOrder: Inquiry["status"][] = ["new", "reviewed", "responded"];

function nextStatus(status: Inquiry["status"]): Inquiry["status"] {
  const index = statusOrder.indexOf(status);
  return statusOrder[(index + 1) % statusOrder.length]!;
}

function statusClasses(status: Inquiry["status"]): string {
  if (status === "new") return "bg-red-100 text-red-800 hover:bg-red-200";
  if (status === "reviewed")
    return "bg-amber-100 text-amber-800 hover:bg-amber-200";
  return "bg-emerald-100 text-emerald-800 hover:bg-emerald-200";
}

export default function AdminInquiriesPage() {
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<
    "all" | "contact" | "get-involved"
  >("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: () => void = () => {};

    setLoading(true);
    setError(null);

    try {
      unsubscribe = subscribeToInquiries(
        (data) => {
          if (cancelled) return;
          setInquiries(data);
          setLoading(false);
        },
        (err) => {
          if (cancelled) return;
          setError(err.message || "Could not load inquiries.");
          setLoading(false);
        }
      );
    } catch (err: any) {
      setError(err?.message || "Could not load inquiries.");
      setLoading(false);
    }

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const handleStatusChange = async (
    inquiry: Inquiry,
    status: Inquiry["status"]
  ) => {
    setPendingId(inquiry.id);
    setActionError(null);

    try {
      await updateInquiryStatus(inquiry.id, status);
    } catch (err: any) {
      setActionError(err?.message || "Could not update the inquiry status.");
    } finally {
      setPendingId(null);
    }
  };

  const handleDelete = async (inquiry: Inquiry) => {
    const confirmed = window.confirm(
      `Delete the inquiry from ${inquiry.name}? This cannot be undone.`
    );
    if (!confirmed) return;

    setPendingId(inquiry.id);
    setActionError(null);

    try {
      await deleteInquiry(inquiry.id);
      if (selectedId === inquiry.id) setSelectedId(null);
    } catch (err: any) {
      setActionError(err?.message || "Could not delete the inquiry.");
    } finally {
      setPendingId(null);
    }
  };

  const filtered = inquiries.filter((inquiry) => {
    const matchesType =
      filterType === "all" ? true : inquiry.type === filterType;
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      !term ||
      inquiry.name.toLowerCase().includes(term) ||
      inquiry.email.toLowerCase().includes(term) ||
      inquiry.message.toLowerCase().includes(term) ||
      (inquiry.subject || "").toLowerCase().includes(term);

    return matchesType && matchesSearch;
  });

  const selectedInquiry =
    inquiries.find((inquiry) => inquiry.id === selectedId) || null;

  const newCount = inquiries.filter(
    (inquiry) => inquiry.status === "new"
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-brand-forest">
            Inquiries Inbox
          </h1>
          <p className="text-xs text-brand-charcoal-muted mt-1">
            Review contact messages and participation requests from supporters.
            {newCount > 0 && (
              <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-semibold">
                {newCount} new
              </span>
            )}
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 bg-white p-1 rounded-lg border border-brand-border">
          <button
            type="button"
            onClick={() => setFilterType("all")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              filterType === "all"
                ? "bg-brand-forest text-white"
                : "text-brand-charcoal hover:bg-brand-ivory"
            }`}
          >
            All ({inquiries.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType("contact")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              filterType === "contact"
                ? "bg-brand-forest text-white"
                : "text-brand-charcoal hover:bg-brand-ivory"
            }`}
          >
            Contact
          </button>
          <button
            type="button"
            onClick={() => setFilterType("get-involved")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              filterType === "get-involved"
                ? "bg-brand-forest text-white"
                : "text-brand-charcoal hover:bg-brand-ivory"
            }`}
          >
            Get Involved
          </button>
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-lg border bg-red-50 border-red-200 text-red-800 flex items-start gap-2.5 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Search */}
      <div className="relative max-w-md">
        <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-brand-charcoal-muted">
          <Search className="w-4 h-4" />
        </span>
        <input
          type="text"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Search by name, email, or message..."
          className="w-full pl-9 pr-4 py-2 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
        />
      </div>

      {loading ? (
        <LoadingState message="Loading inquiries from Neon Postgres..." />
      ) : error ? (
        <ErrorState
          title="Could not load inquiries"
          message={error}
          onRetry={() => window.location.reload()}
        />
      ) : inquiries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-brand-border shadow-soft p-10 text-center space-y-3">
          <div className="w-14 h-14 rounded-full bg-brand-ivory text-brand-growth flex items-center justify-center mx-auto">
            <Inbox className="w-7 h-7" />
          </div>
          <h2 className="font-serif text-xl font-bold text-brand-forest">
            No inquiries yet
          </h2>
          <p className="text-sm text-brand-charcoal-muted max-w-md mx-auto">
            Messages submitted through the public Contact and Get Involved forms
            will appear here.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-brand-border shadow-soft p-10 text-center">
          <p className="text-sm font-medium text-brand-charcoal-muted">
            No inquiries match the current filters.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-brand-border shadow-soft overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-brand-charcoal">
              <thead className="bg-brand-ivory text-brand-forest text-xs uppercase font-bold border-b border-brand-border">
                <tr>
                  <th className="py-3.5 px-4 sm:px-6">Sender Details</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Subject / Area</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/60">
                {filtered.map((inquiry) => {
                  const isPending = pendingId === inquiry.id;

                  return (
                    <tr
                      key={inquiry.id}
                      className="hover:bg-brand-ivory/30 transition-colors cursor-pointer"
                      onClick={() => setSelectedId(inquiry.id)}
                    >
                      <td className="py-4 px-4 sm:px-6">
                        <p className="font-semibold text-brand-forest">
                          {inquiry.name}
                        </p>
                        <p className="text-xs text-brand-charcoal-muted mt-0.5">
                          {inquiry.email}
                        </p>
                        {inquiry.phone && (
                          <p className="text-[11px] text-brand-charcoal-muted">
                            {inquiry.phone}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            inquiry.type === "contact"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {inquiry.type === "contact"
                            ? "Contact"
                            : "Get Involved"}
                        </span>
                      </td>
                      <td className="py-4 px-4 max-w-xs">
                        <p className="text-xs font-medium text-brand-forest truncate">
                          {inquiry.subject ||
                            inquiry.areaOfInterest ||
                            "General Inquiry"}
                        </p>
                        <p className="text-xs text-brand-charcoal-muted line-clamp-1 mt-0.5">
                          {inquiry.message}
                        </p>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap text-xs text-brand-charcoal-muted">
                        {formatDate(inquiry.createdAt)}
                      </td>
                      <td
                        className="py-4 px-4 whitespace-nowrap"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            handleStatusChange(
                              inquiry,
                              nextStatus(inquiry.status)
                            )
                          }
                          disabled={isPending}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 ${statusClasses(
                            inquiry.status
                          )}`}
                          title="Click to advance status"
                        >
                          {isPending && (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          )}
                          {inquiry.status}
                        </button>
                      </td>
                      <td className="py-4 px-4 sm:px-6 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelectedId(inquiry.id);
                            }}
                            className="text-xs font-bold text-brand-growth hover:underline px-2"
                          >
                            Read Full
                          </button>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleDelete(inquiry);
                            }}
                            disabled={isPending}
                            className="p-1.5 text-brand-charcoal-muted hover:text-red-600 transition-colors disabled:opacity-50"
                            title="Delete inquiry"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Selected Inquiry Modal */}
      {selectedInquiry && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-elevated border border-brand-border space-y-4">
            <div className="flex items-center justify-between border-b border-brand-border pb-3">
              <h3 className="font-serif text-lg font-bold text-brand-forest">
                Inquiry from {selectedInquiry.name}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="px-2 py-1 text-xs font-semibold text-brand-charcoal-muted hover:text-brand-forest rounded"
              >
                Close
              </button>
            </div>

            <div className="space-y-3 text-xs text-brand-charcoal">
              <div className="grid grid-cols-2 gap-2 bg-brand-ivory/50 p-3 rounded-lg border border-brand-border/60">
                <div>
                  <span className="text-brand-charcoal-muted">Email:</span>
                  <a
                    href={`mailto:${selectedInquiry.email}`}
                    className="block font-semibold text-brand-growth hover:underline break-all"
                  >
                    {selectedInquiry.email}
                  </a>
                </div>
                <div>
                  <span className="text-brand-charcoal-muted">Phone:</span>
                  <p className="font-semibold flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    {selectedInquiry.phone || "Not provided"}
                  </p>
                </div>
                <div>
                  <span className="text-brand-charcoal-muted">Type:</span>
                  <p className="font-semibold capitalize">
                    {selectedInquiry.type === "contact"
                      ? "Contact"
                      : "Get Involved"}
                  </p>
                </div>
                <div>
                  <span className="text-brand-charcoal-muted">Submitted:</span>
                  <p className="font-semibold">
                    {formatDate(selectedInquiry.createdAt)}
                  </p>
                </div>
                {selectedInquiry.areaOfInterest && (
                  <div className="col-span-2">
                    <span className="text-brand-charcoal-muted">
                      Area of Interest:
                    </span>
                    <p className="font-semibold capitalize">
                      {selectedInquiry.areaOfInterest.replace(/-/g, " ")}
                    </p>
                  </div>
                )}
                {selectedInquiry.subject && (
                  <div className="col-span-2">
                    <span className="text-brand-charcoal-muted">Subject:</span>
                    <p className="font-semibold">{selectedInquiry.subject}</p>
                  </div>
                )}
              </div>

              <div>
                <span className="font-semibold text-brand-forest block mb-1">
                  Message:
                </span>
                <div className="p-4 bg-brand-ivory/30 border border-brand-border rounded-lg text-sm text-brand-charcoal leading-relaxed whitespace-pre-wrap">
                  {selectedInquiry.message}
                </div>
              </div>

              <div>
                <label
                  htmlFor="inquiry-status"
                  className="font-semibold text-brand-forest block mb-1"
                >
                  Status:
                </label>
                <select
                  id="inquiry-status"
                  value={selectedInquiry.status}
                  onChange={(event) =>
                    handleStatusChange(
                      selectedInquiry,
                      event.target.value as Inquiry["status"]
                    )
                  }
                  disabled={pendingId === selectedInquiry.id}
                  className="w-full px-3 py-2 rounded-lg border border-brand-border text-xs font-semibold capitalize bg-white focus:outline-none focus:ring-2 focus:ring-brand-growth"
                >
                  <option value="new">New</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="responded">Responded</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-brand-border flex items-center justify-between">
              <a
                href={`mailto:${selectedInquiry.email}?subject=RE: Faith Fountain Foundation Inquiry`}
                className="px-4 py-2 rounded-lg bg-brand-growth hover:bg-brand-growth-hover text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                Reply via Email
              </a>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDelete(selectedInquiry)}
                  disabled={pendingId === selectedInquiry.id}
                  className="px-3 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="px-4 py-2 rounded-lg border border-brand-border text-xs font-semibold text-brand-forest hover:bg-brand-ivory"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
