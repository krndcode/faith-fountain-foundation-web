"use client";

import React, { useEffect, useState } from "react";
import { siteConfig } from "@/config/site";
import { defaultSiteSettings } from "@/config/site-settings";
import { getOnlineCurrencyCodes } from "@/config/currencies";
import {
  subscribeToSiteSettings,
  saveSiteSettings,
} from "@/lib/admin-data";
import { fetchAdminStatus, type AdminStatus } from "@/lib/admin-status";
import { LoadingState, ErrorState } from "@/components/common/States";
import { useAdminAuth } from "@/context/AdminAuthContext";
import {
  Save,
  ShieldAlert,
  CheckCircle2,
  Globe,
  DollarSign,
  Loader2,
  AlertCircle,
  Lock,
  Wifi,
  UserPlus,
  Trash2,
  Users,
} from "lucide-react";

export default function AdminSettingsPage() {
  const { isSuperAdmin } = useAdminAuth();
  const [allowOnlineDonations, setAllowOnlineDonations] = useState(
    defaultSiteSettings.allowOnlineDonations
  );
  const [supportedCurrencies, setSupportedCurrencies] = useState<string[]>([
    ...defaultSiteSettings.supportedCurrencies,
  ]);
  const [defaultCurrency, setDefaultCurrency] = useState(
    defaultSiteSettings.defaultCurrency
  );

  const onlineCurrencyCodes = getOnlineCurrencyCodes();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [adminUsers, setAdminUsers] = useState<Array<{ email: string; name: string; createdAt: string; source: "database" | "environment"; isSuperAdmin: boolean }>>([]);
  const [adminsLoading, setAdminsLoading] = useState(true);
  const [adminsError, setAdminsError] = useState<string | null>(null);
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [adminActionPending, setAdminActionPending] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: () => void = () => {};

    try {
      unsubscribe = subscribeToSiteSettings(
        (settings) => {
          if (cancelled) return;
          setAllowOnlineDonations(settings.allowOnlineDonations);
          setSupportedCurrencies(
            settings.supportedCurrencies.length > 0
              ? settings.supportedCurrencies
              : [...defaultSiteSettings.supportedCurrencies]
          );
          setDefaultCurrency(settings.defaultCurrency);
          setLoading(false);
        },
        (err) => {
          if (cancelled) return;
          setLoadError(err.message || "Could not load site settings.");
          setLoading(false);
        }
      );
    } catch (err: any) {
      setLoadError(err?.message || "Could not load site settings.");
      setLoading(false);
    }

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadStatus() {
      try {
        const result = await fetchAdminStatus();
        if (!cancelled) {
          setStatus(result);
          setStatusError(null);
        }
      } catch (err: any) {
        if (!cancelled) {
          setStatusError(err?.message || "Could not load integration status.");
        }
      }
    }

    loadStatus();

    return () => {
      cancelled = true;
    };
  }, []);

  const loadAdmins = async () => {
    setAdminsLoading(true);
    setAdminsError(null);
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not load administrators.");
      setAdminUsers(Array.isArray(data.users) ? data.users : []);
    } catch (err: any) {
      setAdminsError(err?.message || "Could not load administrators.");
    } finally {
      setAdminsLoading(false);
    }
  };

  useEffect(() => {
    void loadAdmins();
  }, []);

  const handleAddAdmin = async (event: React.FormEvent) => {
    event.preventDefault();
    const email = newAdminEmail.trim().toLowerCase();
    if (!email) return;
    setAdminActionPending("add");
    setAdminsError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name: newAdminName.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not add administrator.");
      setNewAdminEmail("");
      setNewAdminName("");
      await loadAdmins();
    } catch (err: any) {
      setAdminsError(err?.message || "Could not add administrator.");
    } finally {
      setAdminActionPending(null);
    }
  };

  const handleRemoveAdmin = async (email: string) => {
    const confirmed = window.confirm(`Remove administrator access for ${email}? They will no longer be able to open the admin dashboard (unless allowlisted by environment variable).`);
    if (!confirmed) return;
    setAdminActionPending(email);
    setAdminsError(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(email)}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not remove administrator.");
      await loadAdmins();
    } catch (err: any) {
      setAdminsError(err?.message || "Could not remove administrator.");
    } finally {
      setAdminActionPending(null);
    }
  };

  const toggleCurrency = (code: string) => {
    setSaved(false);
    setSaveError(null);

    setSupportedCurrencies((current) => {
      if (!onlineCurrencyCodes.includes(code)) return current;

      const next = current.includes(code)
        ? current.filter((item) => item !== code)
        : [...current, code];

      setDefaultCurrency((currentDefault) =>
        next.includes(currentDefault) ? currentDefault : next[0] || ""
      );

      return next;
    });
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();

    if (supportedCurrencies.length === 0) {
      setSaveError("Select at least one supported currency.");
      return;
    }

    const currencyToSave = supportedCurrencies.includes(defaultCurrency)
      ? defaultCurrency
      : supportedCurrencies[0]!;

    setIsSaving(true);
    setSaveError(null);
    setSaved(false);

    try {
      await saveSiteSettings({
        allowOnlineDonations,
        supportedCurrencies,
        defaultCurrency: currencyToSave,
      });

      setSaved(true);
      setTimeout(() => setSaved(false), 4000);
    } catch (err: any) {
      setSaveError(err?.message || "Could not save site settings.");
    } finally {
      setIsSaving(false);
    }
  };

  const paystackMode = status?.paystackMode || "test";

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-brand-forest">
          Foundation Site Settings
        </h1>
        <p className="text-xs text-brand-charcoal-muted mt-1">
          Configure donation availability, supported currencies, and review live
          integration status.
        </p>
      </div>

      {loadError && (
        <div className="p-3.5 rounded-lg border bg-red-50 border-red-200 text-red-800 flex items-start gap-2.5 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{loadError}</span>
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading site settings..." />
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {saveError && (
            <div
              role="alert"
              className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-xs text-red-800"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Donation Settings */}
          <div className="bg-white rounded-2xl border border-brand-border p-6 shadow-soft space-y-4">
            <div className="flex items-center gap-2 border-b border-brand-border pb-3">
              <DollarSign className="w-5 h-5 text-brand-growth" />
              <h2 className="font-serif text-lg font-bold text-brand-forest">
                Online Donation Configuration
              </h2>
            </div>

            <div className="flex items-start gap-3 p-4 rounded-xl border border-brand-border bg-brand-ivory/40">
              <input
                id="allow-donations"
                type="checkbox"
                checked={allowOnlineDonations}
                onChange={(event) => {
                  setAllowOnlineDonations(event.target.checked);
                  setSaved(false);
                  setSaveError(null);
                }}
                className="w-4 h-4 mt-0.5 rounded border-brand-border text-brand-growth focus:ring-brand-growth"
              />
              <div>
                <label
                  htmlFor="allow-donations"
                  className="text-sm font-semibold text-brand-forest cursor-pointer"
                >
                  Accept online donations
                </label>
                <p className="text-[11px] text-brand-charcoal-muted leading-relaxed">
                  When disabled, the public donate page explains how to give by
                  other means and Paystack checkout is hidden.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5">
                  Payment Environment
                </span>
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-brand-border bg-brand-ivory/30">
                  <span className="text-sm font-semibold text-brand-forest uppercase">
                    {paystackMode === "live" ? "Live" : "Test"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      paystackMode === "live"
                        ? "bg-red-100 text-red-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {paystackMode === "live" ? "Real Funds" : "Test Mode"}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-brand-charcoal-muted flex items-start gap-1">
                  <Lock className="w-3 h-3 mt-0.5 shrink-0" />
                  Set by the PAYSTACK_SECRET_KEY environment variable on the
                  server.
                </p>
              </div>

              <div>
                <label
                  htmlFor="default-currency"
                  className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
                >
                  Default Display Currency
                </label>
                <select
                  id="default-currency"
                  value={defaultCurrency}
                  onChange={(event) => {
                    setDefaultCurrency(event.target.value);
                    setSaved(false);
                    setSaveError(null);
                  }}
                  className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:ring-2 focus:ring-brand-growth bg-white"
                >
                  {supportedCurrencies.length === 0 && (
                    <option value="">Select a currency below</option>
                  )}
                  {siteConfig.donationCurrencies
                    .filter((currency) =>
                      supportedCurrencies.includes(currency.code)
                    )
                    .map((currency) => (
                      <option key={currency.code} value={currency.code}>
                        {currency.label}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="pt-2">
              <span className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-2">
                Supported Currencies
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {siteConfig.donationCurrencies.map((currency) => {
                  const checked = supportedCurrencies.includes(currency.code);
                  const available = onlineCurrencyCodes.includes(currency.code);
                  return (
                    <button
                      key={currency.code}
                      type="button"
                      disabled={!available}
                      title={
                        available
                          ? undefined
                          : `${currency.label} is not enabled for this Paystack account. Update NEXT_PUBLIC_PAYSTACK_CURRENCIES after Paystack approves it.`
                      }
                      onClick={() => toggleCurrency(currency.code)}
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-all ${
                        checked
                          ? "bg-brand-forest text-white border-brand-forest"
                          : available
                          ? "bg-white text-brand-charcoal border-brand-border hover:bg-brand-ivory"
                          : "bg-brand-ivory/50 text-brand-charcoal-muted/60 border-brand-border/60 cursor-not-allowed"
                      }`}
                    >
                      {currency.code} ({currency.symbol})
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-brand-charcoal-muted">
                Only selected currencies appear on the public donation form.
              </p>
            </div>

            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 text-xs space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-700" />
                Production Mode Safeguard
              </p>
              <p className="leading-relaxed font-sans">
                Live donations must only be enabled after thorough test-mode
                payment testing with verified Paystack merchant credentials for
                the foundation&apos;s Ghana account.
              </p>
            </div>
          </div>

          {/* Integration Status */}
          <div className="bg-white rounded-2xl border border-brand-border p-6 shadow-soft space-y-4">
            <div className="flex items-center gap-2 border-b border-brand-border pb-3">
              <Wifi className="w-5 h-5 text-brand-growth" />
              <h2 className="font-serif text-lg font-bold text-brand-forest">
                Integration Status
              </h2>
            </div>

            {statusError ? (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                {statusError}
              </p>
            ) : !status ? (
              <div className="flex items-center gap-2 text-xs text-brand-charcoal-muted">
                <Loader2 className="w-4 h-4 animate-spin" />
                Checking integrations...
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-brand-ivory flex items-center justify-between">
                  <span className="font-semibold text-brand-forest">
                    Paystack Credentials
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      status.paystackConfigured
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {status.paystackConfigured ? "Configured" : "Missing"}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-brand-ivory flex items-center justify-between">
                  <span className="font-semibold text-brand-forest">
                    Paystack Mode
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-brand-forest/10 text-brand-forest">
                    {status.paystackMode}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-brand-ivory flex items-center justify-between">
                  <span className="font-semibold text-brand-forest">
                    Neon Postgres
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      status.databaseConfigured
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {status.databaseConfigured ? "Ready" : "Missing"}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-brand-ivory flex items-center justify-between">
                  <span className="font-semibold text-brand-forest">
                    Neon Auth
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      status.neonAuthConfigured
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {status.neonAuthConfigured ? "Ready" : "Missing"}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-brand-ivory flex items-center justify-between">
                  <span className="font-semibold text-brand-forest">
                    Object Storage
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      status.storageConfigured
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {status.storageConfigured ? "Ready" : "Missing"}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-brand-ivory flex items-center justify-between">
                  <span className="font-semibold text-brand-forest">
                    Environment
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-brand-forest/10 text-brand-forest">
                    {status.environment}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-brand-ivory flex items-center justify-between gap-2">
                  <span className="font-semibold text-brand-forest">Site URL</span>
                  <span className="text-[10px] text-brand-charcoal-muted truncate">
                    {status.siteUrl}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Administrator Access */}
          <div className="bg-white rounded-2xl border border-brand-border p-6 shadow-soft space-y-4">
            <div className="flex items-center gap-2 border-b border-brand-border pb-3">
              <Users className="w-5 h-5 text-brand-growth" />
              <h2 className="font-serif text-lg font-bold text-brand-forest">
                Administrator Access
              </h2>
            </div>

            <p className="text-xs text-brand-charcoal-muted leading-relaxed">
              Only allowlisted emails can open the admin dashboard after signing in with Neon Auth.
              The super administrator can add or remove other administrators. The <code className="bg-brand-ivory px-1 py-0.5 rounded border border-brand-border font-mono">SUPER_ADMIN_EMAIL</code> is managed through the server environment.
            </p>

            {!isSuperAdmin && (
              <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">
                You can view the administrator list, but only the super administrator can change it.
              </p>
            )}

            {adminsError && (
              <div className="p-3 rounded-lg border bg-red-50 border-red-200 text-red-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{adminsError}</span>
              </div>
            )}

            {isSuperAdmin && <form onSubmit={handleAddAdmin} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
              <div>
                <label htmlFor="new-admin-email" className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5">Administrator Email</label>
                <input id="new-admin-email" type="email" required value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} placeholder="name@example.com" className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white" />
              </div>
              <div>
                <label htmlFor="new-admin-name" className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5">Name (optional)</label>
                <input id="new-admin-name" type="text" value={newAdminName} onChange={(e) => setNewAdminName(e.target.value)} placeholder="Full name" className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white" />
              </div>
              <button type="submit" disabled={adminActionPending === "add"} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-brand-forest hover:bg-brand-forest-light text-white text-sm font-semibold transition-colors disabled:opacity-50">
                {adminActionPending === "add" ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                Add Admin
              </button>
            </form>}

            <div className="border border-brand-border rounded-xl overflow-hidden">
              <div className="bg-brand-ivory px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-forest border-b border-brand-border">
                Allowlisted Administrators
              </div>
              {adminsLoading ? (
                <div className="p-4 text-xs text-brand-charcoal-muted flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Loading administrators...</div>
              ) : adminUsers.length === 0 ? (
                <div className="p-4 text-xs text-brand-charcoal-muted">No administrators found.</div>
              ) : (
                <ul className="divide-y divide-brand-border/60">
                  {adminUsers.map((u) => (
                    <li key={u.email} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-brand-forest truncate">{u.email}</p>
                        <p className="text-[11px] text-brand-charcoal-muted">
                          {u.name ? `${u.name} · ` : ""}
                          {u.isSuperAdmin ? "Super administrator" : "Administrator"} · {u.source === "environment" ? "Environment allowlist" : "Database allowlist"}
                        </p>
                      </div>
                      {isSuperAdmin && u.source === "database" ? (
                        <button type="button" onClick={() => handleRemoveAdmin(u.email)} disabled={adminActionPending === u.email} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50 shrink-0">
                          {adminActionPending === u.email ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                          Remove
                        </button>
                      ) : u.source === "environment" ? (
                        <span className="text-[11px] text-brand-charcoal-muted shrink-0">Managed via env</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Foundation Official Details (Read Only Reference) */}
          <div className="bg-white rounded-2xl border border-brand-border p-6 shadow-soft space-y-4">
            <div className="flex items-center gap-2 border-b border-brand-border pb-3">
              <Globe className="w-5 h-5 text-brand-growth" />
              <h2 className="font-serif text-lg font-bold text-brand-forest">
                Official Foundation Reference
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-brand-charcoal">
              <div className="p-3 bg-brand-ivory/50 rounded-lg border border-brand-border/60">
                <span className="text-brand-charcoal-muted">Organization:</span>
                <p className="font-bold text-brand-forest mt-0.5">
                  {siteConfig.name}
                </p>
              </div>
              <div className="p-3 bg-brand-ivory/50 rounded-lg border border-brand-border/60">
                <span className="text-brand-charcoal-muted">Established:</span>
                <p className="font-bold text-brand-forest mt-0.5">
                  {siteConfig.establishedYear}
                </p>
              </div>
              <div className="p-3 bg-brand-ivory/50 rounded-lg border border-brand-border/60">
                <span className="text-brand-charcoal-muted">Official Email:</span>
                <p className="font-bold text-brand-forest mt-0.5">
                  {siteConfig.contact.email}
                </p>
              </div>
              <div className="p-3 bg-brand-ivory/50 rounded-lg border border-brand-border/60">
                <span className="text-brand-charcoal-muted">WhatsApp:</span>
                <p className="font-bold text-brand-forest mt-0.5">
                  {siteConfig.contact.whatsappNumber}
                </p>
              </div>
            </div>
          </div>

          {/* Submit */}
          <div className="flex items-center justify-between pt-2">
            {saved ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-growth">
                <CheckCircle2 className="w-4 h-4" />
                Settings updated successfully
              </span>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-lg bg-brand-growth hover:bg-brand-growth-hover text-white text-sm font-bold shadow-soft transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Settings
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
