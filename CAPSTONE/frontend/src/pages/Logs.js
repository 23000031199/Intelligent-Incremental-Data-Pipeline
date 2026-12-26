import React, { useState, useEffect, useCallback } from "react";
import { fetchPipelineRuns } from "../api/client";
import { StatCard, StatusBadge, LoadingSpinner, EmptyState, Pagination, fmtDate, fmtDuration, fmtNumber } from "../components/shared";

export default function Logs({ refreshKey }) {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modeFilter, setModeFilter] = useState("ALL");
  const [expandedRow, setExpandedRow] = useState(null);
  const [offset, setOffset] = useState(0);
  const pageSize = 20;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { limit: 100 };
      if (statusFilter !== "ALL") params.status = statusFilter;
      const response = await fetchPipelineRuns(params);
      if (!Array.isArray(response.data)) {
        throw new Error("Invalid pipeline runs response from API.");
      }
      setRuns(response.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => { load(); }, [load, refreshKey]);
  useEffect(() => { setOffset(0); }, [statusFilter, modeFilter]);

  const filtered = runs.filter(r => {
    const mode = r.execution_mode || r.mode;
    if (modeFilter !== "ALL" && mode !== modeFilter) return false;
    return true;
  });

  const paged = filtered.slice(offset, offset + pageSize);

  const stats = {
    total: runs.length,
    success: runs.filter(r => r.status === "SUCCESS").length,
    failed: runs.filter(r => r.status === "FAILED").length,
    partial: runs.filter(r => r.status === "PARTIAL_SUCCESS").length,
  };

  const toggleRow = (id) => setExpandedRow(prev => prev === id ? null : id);

  return (
    <div className="page-content">
      {/* KPI Row */}
      <div className="row g-3 mb-4">
        {[
          { label: "Total Runs", value: fmtNumber(stats.total), icon: "bi-list-ul", color: "var(--blue-500)" },
          { label: "Successful", value: fmtNumber(stats.success), icon: "bi-check-circle", color: "var(--green-400)" },
          { label: "Failed", value: fmtNumber(stats.failed), icon: "bi-x-circle", color: "var(--red-400)" },
          { label: "Partial Success", value: fmtNumber(stats.partial), icon: "bi-exclamation-circle", color: "var(--orange-400)" },
        ].map(({ label, value, icon, color }) => (
          <div key={label} className="col-sm-6 col-xl-3">
            <StatCard label={label} value={value} icon={icon} accentColor={color} loading={loading} />
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="ec-card mb-4">
        <div className="d-flex flex-wrap gap-3 align-items-center">
          <div className="d-flex align-items-center gap-2">
            <label style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>Status:</label>
            <select className="ec-select" style={{ width: 160 }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="ALL">All Statuses</option>
              <option value="SUCCESS">Success</option>
              <option value="FAILED">Failed</option>
              <option value="PARTIAL_SUCCESS">Partial Success</option>
              <option value="RUNNING">Running</option>
            </select>
          </div>
          <div className="d-flex align-items-center gap-2">
            <label style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>Mode:</label>
            <select className="ec-select" style={{ width: 160 }} value={modeFilter} onChange={e => setModeFilter(e.target.value)}>
              <option value="ALL">All Modes</option>
              <option value="INCREMENTAL">Incremental</option>
              <option value="FULL">Full Load</option>
            </select>
          </div>
          <div className="ms-auto">
            <button className="btn-outline-custom" onClick={load} disabled={loading} style={{ fontSize: 12 }}>
              <i className="bi bi-arrow-clockwise me-1" />Refresh
            </button>
          </div>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Showing {filtered.length} of {runs.length} runs</span>
        </div>
      </div>

      {error && (
        <div className="ec-card mb-4" style={{ borderColor: "var(--red-400)", color: "var(--red-400)", fontSize: 13 }}>
          <i className="bi bi-exclamation-triangle-fill me-2" />
          {error}
        </div>
      )}

      {/* Logs Table */}
      <div className="ec-card">
        <div className="ec-card-header">
          <div className="d-flex align-items-center gap-2">
            <i className="bi bi-journal-text" style={{ color: "var(--cyan-400)" }} />
            <span className="ec-card-title">Pipeline Execution Log</span>
          </div>
          <span className="status-badge badge-running" style={{ fontSize: 11 }}>{filtered.length} entries</span>
        </div>
        {loading ? (
          <LoadingSpinner text="Loading execution logs..." />
        ) : filtered.length === 0 ? (
          <EmptyState icon="bi-journal-text" message="No execution logs found. Run the pipeline to generate log entries." />
        ) : (
          <>
            <div style={{ overflowX: "auto" }}>
              <table className="ec-table">
                <thead>
                  <tr>
                    <th style={{ width: 32 }}></th>
                    <th>Run ID</th>
                    <th>Mode</th>
                    <th>Status</th>
                    <th>Extracted</th>
                    <th>Loaded</th>
                    <th>Failed</th>
                    <th>Dupes</th>
                    <th>Duration</th>
                    <th>Started</th>
                    <th>Message</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map(run => {
                    const mode = run.execution_mode || run.mode || "—";
                    const wmBefore = run.watermark_before || run.watermark_used;
                    const wmAfter = run.watermark_after || run.new_watermark;
                    return (
                      <React.Fragment key={run.id}>
                        <tr
                          style={{ cursor: "pointer" }}
                          onClick={() => toggleRow(run.id)}
                        >
                          <td>
                            <i className={`bi bi-chevron-${expandedRow === run.id ? "down" : "right"}`} style={{ fontSize: 11, color: "var(--text-muted)" }} />
                          </td>
                          <td>
                            <code style={{ fontSize: 11, color: "var(--cyan-400)" }}>{run.run_id || `#${run.id}`}</code>
                          </td>
                          <td>
                            <span className="status-badge badge-idle" style={{ fontSize: 10 }}>
                              {mode}
                            </span>
                          </td>
                          <td>
                            <StatusBadge status={run.status} />
                          </td>
                          <td>{fmtNumber(run.records_extracted ?? 0)}</td>
                          <td style={{ color: "var(--green-400)", fontWeight: 600 }}>{fmtNumber(run.records_loaded ?? 0)}</td>
                          <td style={{ color: run.records_failed > 0 ? "var(--red-400)" : "inherit", fontWeight: run.records_failed > 0 ? 600 : 400 }}>
                            {fmtNumber(run.records_failed ?? 0)}
                          </td>
                          <td style={{ color: "var(--orange-400)" }}>{fmtNumber(run.duplicates_removed ?? 0)}</td>
                          <td style={{ color: "var(--text-muted)", fontSize: 12 }}>{fmtDuration(run.duration_ms)}</td>
                          <td style={{ color: "var(--text-muted)", fontSize: 11 }}>{fmtDate(run.started_at)}</td>
                          <td style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12, color: "var(--text-muted)" }} title={run.error_message || run.message}>
                            {run.error_message || run.message || "—"}
                          </td>
                        </tr>
                        {expandedRow === run.id && (
                          <tr>
                            <td colSpan={11} style={{ background: "var(--navy-900)", padding: 16 }}>
                              <div className="row g-3">
                                <div className="col-md-6">
                                  <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, marginBottom: 6 }}>RUN DETAILS</div>
                                  <table className="ec-table" style={{ fontSize: 12 }}>
                                    <tbody>
                                      <tr><td style={{ color: "var(--text-muted)" }}>Run ID</td><td>{run.run_id || `#${run.id}`}</td></tr>
                                      <tr><td style={{ color: "var(--text-muted)" }}>Mode</td><td>{mode}</td></tr>
                                      <tr><td style={{ color: "var(--text-muted)" }}>Status</td><td><StatusBadge status={run.status} /></td></tr>
                                      <tr><td style={{ color: "var(--text-muted)" }}>Started</td><td>{fmtDate(run.started_at)}</td></tr>
                                      <tr><td style={{ color: "var(--text-muted)" }}>Completed</td><td>{fmtDate(run.completed_at)}</td></tr>
                                      <tr><td style={{ color: "var(--text-muted)" }}>Duration</td><td>{fmtDuration(run.duration_ms)}</td></tr>
                                      <tr><td style={{ color: "var(--text-muted)" }}>Watermark Before</td><td>{fmtDate(wmBefore)}</td></tr>
                                      <tr><td style={{ color: "var(--text-muted)" }}>Watermark After</td><td>{fmtDate(wmAfter)}</td></tr>
                                    </tbody>
                                  </table>
                                </div>
                                <div className="col-md-6">
                                  <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, marginBottom: 6 }}>RECORD COUNTS</div>
                                  <table className="ec-table" style={{ fontSize: 12 }}>
                                    <tbody>
                                      <tr><td style={{ color: "var(--text-muted)" }}>Extracted</td><td>{fmtNumber(run.records_extracted)}</td></tr>
                                      <tr><td style={{ color: "var(--text-muted)" }}>Loaded</td><td style={{ color: "var(--green-400)" }}>{fmtNumber(run.records_loaded)}</td></tr>
                                      <tr><td style={{ color: "var(--text-muted)" }}>Failed</td><td style={{ color: run.records_failed > 0 ? "var(--red-400)" : "inherit" }}>{fmtNumber(run.records_failed)}</td></tr>
                                      <tr><td style={{ color: "var(--text-muted)" }}>Duplicates Removed</td><td style={{ color: "var(--orange-400)" }}>{fmtNumber(run.duplicates_removed)}</td></tr>
                                    </tbody>
                                  </table>
                                  {run.error_message && (
                                    <div className="mt-2">
                                      <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, marginBottom: 4 }}>ERROR MESSAGE</div>
                                      <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 6, padding: 8, fontSize: 12, color: "var(--red-400)" }}>
                                        {run.error_message}
                                      </div>
                                    </div>
                                  )}
                                </div>
                                {run.details_json && (
                                  <div className="col-12">
                                    <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600, marginBottom: 4 }}>RAW DETAILS (JSON)</div>
                                    <pre className="ec-mono" style={{ maxHeight: 220, overflowY: "auto", margin: 0, fontSize: 11 }}>
                                      {typeof run.details_json === "string"
                                        ? (() => { try { return JSON.stringify(JSON.parse(run.details_json), null, 2); } catch { return run.details_json; } })()
                                        : JSON.stringify(run.details_json, null, 2)}
                                    </pre>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination total={filtered.length} limit={pageSize} offset={offset} onPageChange={setOffset} />
          </>
        )}
      </div>
    </div>
  );
}
