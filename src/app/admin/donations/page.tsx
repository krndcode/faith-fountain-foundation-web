"use client";

import React, { useEffect, useMemo, useState } from "react";
import { subscribeToDonations } from "@/lib/admin-data";
import { DonationRecord } from "@/types";
import { formatCurrency, formatDate } from "@/lib/utils";
import { LoadingState, ErrorState } from "@/components/common/States";
import {
  Heart,
  ShieldCheck,
  Download,
  Search,
  Loader2,
  AlertCircle,
  Clock,
} from "lucide-react";

export default function AdminDonationsPage() {
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: () => void = () => {};

    setLoading(true);
    setError(null);

    try {
      unsubscribe = subscribeToDonations(
        (data) => {
          if (cancelled) return;
          setDonations(data);
          setLoading(false);
        },
        (err) => {
          if (cancelled) return;
          setError(err.message || "Could not load donation records.");
          setLoading(false);
        }
      );
    } catch (err: any) {
      setError(err?.message || "Could not load donation records.");
      setLoading(false);
    }

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const filtered = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return donations.filter(
      (donation) =>
        !term ||
        (donation.paystackReference || "").toLowerCase().includes(term) ||
        (donation.paystackTransactionId || "").toLowerCase().includes(term) ||
        (donation.paypalOrderId || "").toLowerCase().includes(term) ||
        (donation.paypalCaptureId || "").toLowerCase().includes(term) ||
        (donation.donorEmail || "").toLowerCase().includes(term) ||
        (donation.donorName || "").toLowerCase().includes(term)
    );
  }, [donations, searchTerm]);

  const completed = donations.filter(
    (donation) => donation.status === "COMPLETED"
  );
  const pendingOrFailed = donations.filter(
    (donation) => donation.status !== "COMPLETED"
  );

  const totalsByCurrency = completed.reduce<Record<string, number>>(
    (totals, donation) => {
      totals[donation.currency] =
        (totals[donation.currency] || 0) + donation.amount;
      return totals;
    },
    {}
  );

  const totalsLabel =
    Object.keys(totalsByCurrency).length > 0
      ? Object.entries(totalsByCurrency)
          .map(([currency, amount]) => formatCurrency(amount, currency))
          .join(" · ")
      : "No completed gifts";

  const handleExport = () => {
    const headers = [
      "Date",
      "Amount",
      "Currency",
      "Status",
      "Processor",
      "Payment Reference",
      "Paystack Transaction ID",
      "Donor Name",
      "Donor Email",
      "Donor Phone",
      "Message",
    ];

    const rows = filtered.map((donation) => [
      donation.createdAt,
      donation.amount.toFixed(2),
      donation.currency,
      donation.status,
      donation.provider === "paystack" ? "Paystack" : "PayPal (legacy)",
      donation.paystackReference || donation.paypalCaptureId || "",
      donation.paystackTransactionId || "",
      donation.donorName || "",
      donation.donorEmail || "",
      donation.donorPhone || "",
      donation.donorMessage || "",
    ]);

    const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => escape(String(cell))).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `faith-fountain-donations-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-brand-forest">
            Paystack Donation Records
          </h1>
          <p className="text-xs text-brand-charcoal-muted mt-1">
            Verified server-side transactions from online donations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-semibold flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Verified Payments Only
          </span>
          <button
            type="button"
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-brand-border bg-white text-brand-forest text-xs font-semibold hover:bg-brand-ivory disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 bg-white rounded-xl border border-brand-border shadow-soft">
          <p className="text-xs font-semibold text-brand-charcoal-muted uppercase tracking-wider">
            Completed Gifts
          </p>
          <p className="text-2xl font-bold font-serif text-brand-forest mt-1">
            {completed.length}
          </p>
          <p className="text-[11px] text-brand-charcoal-muted mt-1">
            {pendingOrFailed.length} pending or failed
          </p>
        </div>
        <div className="p-5 bg-white rounded-xl border border-brand-border shadow-soft">
          <p className="text-xs font-semibold text-brand-charcoal-muted uppercase tracking-wider">
            Total Received
          </p>
          <p className="text-base font-bold font-serif text-brand-forest mt-1 break-words">
            {totalsLabel}
          </p>
          <p className="text-[11px] text-brand-charcoal-muted mt-1">
            Grouped by settlement currency
          </p>
        </div>
        <div className="p-5 bg-white rounded-xl border border-brand-border shadow-soft">
          <p className="text-xs font-semibold text-brand-charcoal-muted uppercase tracking-wider">
            Records Stored
          </p>
          <p className="text-2xl font-bold font-serif text-brand-forest mt-1">
            {donations.length}
          </p>
          <p className="text-[11px] text-brand-charcoal-muted mt-1">
            Captured through Paystack Checkout
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-brand-charcoal-muted">
          <Search className="w-4 h-4" />
        </span>
        <input
          type="text"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Search by reference, transaction ID, donor name, or email..."
          className="w-full pl-9 pr-4 py-2 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
        />
      </div>

      {loading ? (
        <LoadingState message="Loading donation records..." />
      ) : error ? (
        <ErrorState
          title="Could not load donations"
          message={error}
          onRetry={() => window.location.reload()}
        />
      ) : donations.length === 0 ? (
        <div className="bg-white rounded-2xl border border-brand-border shadow-soft p-10 text-center space-y-3">
          <div className="w-14 h-14 rounded-full bg-brand-ivory text-brand-growth flex items-center justify-center mx-auto">
            <Heart className="w-7 h-7" />
          </div>
          <h2 className="font-serif text-xl font-bold text-brand-forest">
            No donations recorded yet
          </h2>
          <p className="text-sm text-brand-charcoal-muted max-w-md mx-auto">
            Completed Paystack donations are recorded automatically by the
            secure server-side verification endpoint and webhook.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-brand-border shadow-soft p-10 text-center">
          <p className="text-sm font-medium text-brand-charcoal-muted">
            No donation records match “{searchTerm}”.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-brand-border shadow-soft overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-brand-charcoal">
              <thead className="bg-brand-ivory text-brand-forest text-xs uppercase font-bold border-b border-brand-border">
                <tr>
                  <th className="py-3.5 px-4 sm:px-6">Amount &amp; Currency</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Payment Reference</th>
                  <th className="py-3.5 px-4">Donor (Optional)</th>
                  <th className="py-3.5 px-4 sm:px-6">Date Recorded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/60">
                {filtered.map((donation) => (
                  <tr
                    key={donation.id}
                    className="hover:bg-brand-ivory/30 transition-colors"
                  >
                    <td className="py-4 px-4 sm:px-6 whitespace-nowrap">
                      <span className="font-serif font-bold text-base text-brand-forest">
                        {formatCurrency(donation.amount, donation.currency)}
                      </span>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 w-fit ${
                          donation.status === "COMPLETED"
                            ? "bg-emerald-100 text-emerald-800"
                            : donation.status === "PENDING"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {donation.status === "COMPLETED" ? (
                          <ShieldCheck className="w-3.5 h-3.5" />
                        ) : donation.status === "PENDING" ? (
                          <Clock className="w-3.5 h-3.5" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5" />
                        )}
                        {donation.status}
                      </span>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap font-mono text-xs text-brand-charcoal">
                      {donation.paystackReference ||
                        donation.paypalCaptureId ||
                        "—"}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap text-xs text-brand-charcoal-muted">
                      {donation.donorName ||
                        donation.donorEmail ||
                        "Anonymous Donor"}
                    </td>
                    <td className="py-4 px-4 sm:px-6 whitespace-nowrap text-xs text-brand-charcoal-muted">
                      {formatDate(donation.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && !error && donations.length > 0 && (
        <p className="text-[11px] text-brand-charcoal-muted">
          Showing {filtered.length} of {donations.length} records
        </p>
      )}
    </div>
  );
}
