import { useEffect, useState } from 'react';
import { Database, Play, RefreshCw, Terminal, Upload } from 'lucide-react';
import { api, fmtNumber } from '../api';
import ChartCard from '../components/ChartCard';
import StatusBadge from '../components/StatusBadge';

const SOURCES = ['customers', 'products', 'orders', 'order_items', 'payments', 'web_events', 'reviews', 'returns', 'deliveries'];

export default function DataHubPage() {
  const [status, setStatus] = useState<any>(null);
  const [running, setRunning] = useState(false);
  const [banner, setBanner] = useState('');

  // SQL explorer state
  const [sql, setSql] = useState('');
  const [sqlResult, setSqlResult] = useState<any>(null);
  const [sqlError, setSqlError] = useState('');

  // CSV upload state
  const [uploadSource, setUploadSource] = useState('orders');
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const loadStatus = () => {
    api.getDataStatus().then((d) => {
      setStatus(d);
      if (!sql && d.preset_queries?.[0]) {
        setSql(d.preset_queries[0].sql);
      }
    });
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleRerun = async () => {
    setRunning(true);
    setBanner('');
    try {
      const res = await api.rerunPipeline();
      setBanner(`ETL & ML retrained successfully across ${res.etl_sources} sources (${res.ml_summary.action_items_generated} actions refreshed).`);
      loadStatus();
    } catch (e: any) {
      setBanner(`Error: ${e.message}`);
    } finally {
      setRunning(false);
    }
  };

  const handleUpload = async () => {
    if (!uploadFile) return;
    setRunning(true);
    setBanner('');
    try {
      const res = await api.uploadCsv(uploadSource, uploadFile);
      setBanner(`Uploaded ${res.rows_uploaded} rows to '${res.source}', cleaned via ETL, and retrained all ML/NLP models.`);
      setUploadFile(null);
      loadStatus();
    } catch (e: any) {
      setBanner(`Upload failed: ${e.message}`);
    } finally {
      setRunning(false);
    }
  };

  const runSql = async (q?: string) => {
    const query = q ?? sql;
    setSqlError('');
    try {
      const res = await api.runSql(query);
      setSqlResult(res);
    } catch (e: any) {
      setSqlError(e.message);
      setSqlResult(null);
    }
  };

  if (!status) {
    return <div className="py-20 text-center text-sm text-slate-500">Loading Data Hub &amp; ETL audit logs…</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Data Hub, ETL &amp; SQL Explorer</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Centralized SQLite warehouse integrating all 8 e-commerce sources with automated cleaning &amp; read-only SQL
          </p>
        </div>
        <button
          onClick={handleRerun}
          disabled={running}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold shadow-sm"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
          {running ? 'Running ETL & ML…' : 'Re-run ETL & Retrain Models'}
        </button>
      </div>

      {banner && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {banner}
        </div>
      )}

      {/* Centralized Table Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {Object.entries(status.table_counts).slice(0, 12).map(([tbl, cnt]: any) => (
          <div key={tbl} className="card p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 truncate">
              <Database className="w-3 h-3 text-indigo-500 shrink-0" />
              {tbl}
            </div>
            <div className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">{fmtNumber(cnt)}</div>
          </div>
        ))}
      </div>

      {/* SQL Explorer */}
      <ChartCard
        title="Interactive SQL Explorer (Read-Only)"
        subtitle="Query the centralized SQLite database directly or run presets answering Section 6 Business Questions"
        right={<Terminal className="w-4 h-4 text-slate-500" />}
      >
        <div className="flex flex-wrap gap-1.5 mb-3">
          {status.preset_queries.map((pq: any) => (
            <button
              key={pq.title}
              onClick={() => {
                setSql(pq.sql);
                runSql(pq.sql);
              }}
              className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 transition-colors"
            >
              <span className="text-slate-400 mr-1">{pq.group}:</span>
              {pq.title}
            </button>
          ))}
        </div>
        <textarea
          rows={6}
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-slate-950 text-emerald-300 font-mono text-xs p-3.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
        />
        <div className="mt-2.5 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Only SELECT / WITH statements permitted · limit 250 rows
          </span>
          <button
            onClick={() => runSql()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
          >
            <Play className="w-3.5 h-3.5" />
            Run Query
          </button>
        </div>
        {sqlError && (
          <div className="mt-3 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-700 font-mono">
            {sqlError}
          </div>
        )}
        {sqlResult && (
          <div className="mt-3 border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
              Returned <b>{sqlResult.row_count}</b> row(s){sqlResult.truncated ? ' (truncated)' : ''}
            </div>
            <div className="overflow-x-auto max-h-[280px]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-600">
                  <tr>
                    {sqlResult.columns.map((c: string) => (
                      <th key={c} className="py-2 px-3 font-mono font-semibold whitespace-nowrap">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sqlResult.rows.map((row: any, ri: number) => (
                    <tr key={ri} className="hover:bg-slate-50">
                      {sqlResult.columns.map((c: string) => (
                        <td key={c} className="py-2 px-3 font-mono whitespace-nowrap text-slate-700">
                          {row[c] == null ? 'NULL' : String(row[c])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </ChartCard>

      {/* CSV Upload + ETL Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard title="Upload Custom CSV Source" subtitle="Replaces source CSV, runs ETL cleaning & retrains models">
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Target Business Source</label>
              <select
                value={uploadSource}
                onChange={(e) => setUploadSource(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                {SOURCES.map((s) => (
                  <option key={s} value={s}>{s}.csv</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">CSV File</label>
              <input
                type="file"
                accept=".csv"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold"
              />
            </div>
            <button
              disabled={!uploadFile || running}
              onClick={handleUpload}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white font-semibold"
            >
              <Upload className="w-3.5 h-3.5" />
              Ingest &amp; Retrain Pipeline
            </button>
          </div>
        </ChartCard>

        <ChartCard title="Latest ETL Cleaning Audit Log" subtitle="Duplicates removed, nulls imputed & anomalies fixed" className="lg:col-span-2">
          <div className="overflow-x-auto max-h-[290px]">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 bg-white border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="py-2 px-2">Source</th>
                  <th className="py-2 px-2 text-right">Raw</th>
                  <th className="py-2 px-2 text-right">Clean</th>
                  <th className="py-2 px-2 text-right">Dups</th>
                  <th className="py-2 px-2 text-right">Nulls</th>
                  <th className="py-2 px-2 text-right">Fixed</th>
                  <th className="py-2 px-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {status.etl_logs.slice(0, 9).map((l: any) => (
                  <tr key={l.run_id} className="hover:bg-slate-50">
                    <td className="py-2 px-2 font-mono font-semibold text-slate-800">{l.source_name}</td>
                    <td className="py-2 px-2 text-right tabular-nums">{fmtNumber(l.raw_rows)}</td>
                    <td className="py-2 px-2 text-right tabular-nums font-semibold">{fmtNumber(l.cleaned_rows)}</td>
                    <td className={`py-2 px-2 text-right tabular-nums ${l.duplicates_removed > 0 ? 'text-amber-700 font-bold' : 'text-slate-400'}`}>{l.duplicates_removed}</td>
                    <td className={`py-2 px-2 text-right tabular-nums ${l.nulls_imputed > 0 ? 'text-sky-700 font-bold' : 'text-slate-400'}`}>{l.nulls_imputed}</td>
                    <td className={`py-2 px-2 text-right tabular-nums ${l.anomalies_fixed > 0 ? 'text-rose-600 font-bold' : 'text-slate-400'}`}>{l.anomalies_fixed}</td>
                    <td className="py-2 px-2"><StatusBadge value={l.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      {/* ML Registry */}
      <ChartCard title="ML & NLP Model Registry" subtitle="Live model versions and training timestamps stored in SQLite">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
          {status.models.map((m: any) => (
            <div key={m.model_key} className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
              <div className="font-mono text-[10px] uppercase text-indigo-600 font-bold">{m.model_key}</div>
              <div className="font-semibold text-slate-900 mt-1 leading-snug">{m.model_name}</div>
              <div className="text-[11px] text-slate-500 mt-2">Trained: {m.trained_at}</div>
            </div>
          ))}
        </div>
      </ChartCard>
    </div>
  );
}
