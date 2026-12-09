"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  subscribeToPrograms,
  setProgramActive,
  seedStarterPrograms,
  deleteProgram,
} from "@/lib/admin-data";
import { Program } from "@/types";
import { LoadingState, ErrorState } from "@/components/common/States";
import {
  CheckCircle,
  Eye,
  Edit,
  FolderTree,
  Loader2,
  AlertCircle,
  Database,
  EyeOff,
  PlusCircle,
  Trash2,
} from "lucide-react";

export default function AdminProgramsPage() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: () => void = () => {};

    setLoading(true);
    setError(null);

    try {
      unsubscribe = subscribeToPrograms(
        (data) => {
          if (cancelled) return;
          setPrograms(data);
          setLoading(false);
        },
        (err) => {
          if (cancelled) return;
          setError(err.message || "Could not load programs.");
          setLoading(false);
        }
      );
    } catch (err: any) {
      setError(err?.message || "Could not load programs.");
      setLoading(false);
    }

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const toggleActive = async (program: Program) => {
    setPendingId(program.id);
    setActionError(null);

    try {
      await setProgramActive(program.id, !program.active);
    } catch (err: any) {
      setActionError(err?.message || "Could not update the program visibility.");
    } finally {
      setPendingId(null);
    }
  };

  const handleDelete = async (program: Program) => {
    const confirmed = window.confirm(`Delete "${program.title}"? This cannot be undone.`);
    if (!confirmed) return;
    setPendingId(program.id);
    setActionError(null);
    setSeedMessage(null);
    try {
      await deleteProgram(program.id);
    } catch (err: any) {
      setActionError(err?.message || "Could not delete the program.");
    } finally {
      setPendingId(null);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    setActionError(null);
    setSeedMessage(null);

    try {
      const count = await seedStarterPrograms();
      setSeedMessage(`${count} starter programs imported successfully.`);
    } catch (err: any) {
      setActionError(err?.message || "Could not import starter programs.");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-brand-forest">
            Our Programs
          </h1>
          <p className="text-xs text-brand-charcoal-muted mt-1">
            Review core charitable programs, edit their content, and control public
            visibility.
          </p>
        </div>
        <Link
          href="/admin/programs/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brand-growth hover:bg-brand-growth-hover text-white font-semibold text-sm shadow-soft transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          Add New Program
        </Link>
      </div>

      {(actionError || seedMessage) && (
        <div
          className={`p-3.5 rounded-lg border flex items-start gap-2.5 text-xs ${
            actionError
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {actionError ? (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{actionError || seedMessage}</span>
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading programs from Neon Postgres..." />
      ) : error ? (
        <ErrorState
          title="Could not load programs"
          message={error}
          onRetry={() => window.location.reload()}
        />
      ) : programs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-brand-border shadow-soft p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-brand-ivory text-brand-growth flex items-center justify-center mx-auto">
            <FolderTree className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-bold text-brand-forest">
              No programs in Neon Postgres
            </h2>
            <p className="text-sm text-brand-charcoal-muted max-w-md mx-auto">
              Import the starter programs that currently power the public site,
              then edit them as needed.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSeed}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brand-growth text-white text-sm font-semibold hover:bg-brand-growth-hover transition-colors disabled:opacity-50"
          >
            {seeding ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Database className="w-4 h-4" />
            )}
            {seeding ? "Importing..." : "Import Starter Programs"}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {programs.map((program) => {
              const isPending = pendingId === program.id;

              return (
                <div
                  key={program.id}
                  className="p-6 bg-white rounded-2xl border border-brand-border shadow-soft flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-brand-ivory text-brand-forest border border-brand-border truncate max-w-[60%]">
                        {program.slug}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleActive(program)}
                        disabled={isPending}
                        className={`text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0 disabled:opacity-50 ${
                          program.active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-gray-100 text-gray-700"
                        }`}
                        title={
                          program.active
                            ? "Click to hide from public site"
                            : "Click to show on public site"
                        }
                      >
                        {isPending ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : program.active ? (
                          <CheckCircle className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <EyeOff className="w-3 h-3 text-gray-500" />
                        )}
                        {program.active ? "Active" : "Hidden"}
                      </button>
                    </div>

                    <h3 className="font-serif text-lg font-bold text-brand-forest">
                      {program.title}
                    </h3>
                    <p className="text-xs text-brand-charcoal-muted leading-relaxed line-clamp-3">
                      {program.shortDescription}
                    </p>

                    <div className="pt-2 text-[11px] text-brand-charcoal space-y-1">
                      <p>
                        <span className="font-bold text-brand-forest">
                          Objectives:
                        </span>{" "}
                        {program.objectives.length} documented
                      </p>
                      <p>
                        <span className="font-bold text-brand-forest">
                          Activities:
                        </span>{" "}
                        {program.activities.length} documented
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-brand-border flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-3">
                      <Link
                        href={`/admin/programs/${program.id}/edit`}
                        className="text-brand-forest font-semibold hover:text-brand-growth inline-flex items-center gap-1"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        Edit
                      </Link>
                      {program.active && (
                        <Link
                          href={`/programs/${program.slug}`}
                          target="_blank"
                          className="text-brand-growth font-semibold hover:underline inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Preview
                        </Link>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(program)}
                      disabled={isPending}
                      className="p-1.5 text-brand-charcoal-muted hover:text-red-600 transition-colors disabled:opacity-50"
                      title="Delete program"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-brand-charcoal-muted">
            {programs.length} total{" "}
            {programs.length === 1 ? "program" : "programs"} ·{" "}
            {programs.filter((program) => program.active).length} active on the
            public site
          </p>
        </>
      )}
    </div>
  );
}
