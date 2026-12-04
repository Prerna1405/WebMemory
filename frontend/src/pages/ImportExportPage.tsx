import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  Upload,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FileJson,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { apiDownload, apiRequest, ApiError } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';

interface ImportResult {
  imported: number;
  duplicates: number;
  failed: number;
  totalProcessed: number;
  warnings: string[];
}

export function ImportExportPage() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [importingType, setImportingType] = useState<'html' | 'csv' | null>(null);
  const [exportingType, setExportingType] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState('');

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>, kind: 'html' | 'csv') => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setError('');
    setImportResult(null);
    setImportingType(kind);

    try {
      const content = await file.text();
      const endpoint = kind === 'html' ? '/api/io/import/bookmarks' : '/api/io/import/csv';
      const body = kind === 'html' ? { html: content } : { csv: content };

      const result = await apiRequest<ImportResult>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setImportResult(result);
      toast.success(`Imported ${result.imported} resources!`);

      queryClient.invalidateQueries({ queryKey: ['resources'] });
      queryClient.invalidateQueries({ queryKey: ['collections'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['graph'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Import failed. Please check the file format.');
    } finally {
      setImportingType(null);
    }
  };

  const handleExport = async (kind: 'csv' | 'markdown' | 'json') => {
    setExportingType(kind);
    try {
      const map = {
        csv: { path: '/api/io/export/csv', filename: 'webmemory-resources.csv' },
        markdown: { path: '/api/io/export/markdown', filename: 'webmemory-notes.md' },
        json: { path: '/api/io/export/json', filename: 'webmemory-backup.json' },
      };
      await apiDownload(map[kind].path, map[kind].filename);
      toast.success(`Downloaded ${map[kind].filename}`);
      queryClient.invalidateQueries({ queryKey: ['activities'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Export failed.');
    } finally {
      setExportingType(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold font-display text-white flex items-center gap-2.5">
          <ArrowLeftRight className="h-7 w-7 text-violet-300" />
          Import & Export
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Bring existing browser bookmarks into WebMemory or export your complete knowledge graph anytime.
        </p>
      </div>

      {/* Import Section */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold font-display text-white flex items-center gap-2">
          <Upload className="h-4 w-4 text-sky-400" />
          Import Data
        </h2>

        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="glass rounded-2xl p-6 flex flex-col justify-between space-y-4">
            <div>
              <div className="h-11 w-11 rounded-xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-violet-300 mb-3">
                <FileCode2 className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-white">Browser Bookmarks (HTML)</h3>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Supports Chrome, Edge, Brave, and Firefox bookmark exports. Folders are mapped automatically into collections and duplicates are skipped safely.
              </p>
            </div>
            <label className="btn-primary cursor-pointer w-full justify-center">
              {importingType === 'html' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Upload Bookmarks HTML
              <input
                type="file"
                accept=".html,.htm"
                className="hidden"
                onChange={(e) => handleFileImport(e, 'html')}
                disabled={Boolean(importingType)}
              />
            </label>
          </div>

          <div className="glass rounded-2xl p-6 flex flex-col justify-between space-y-4">
            <div>
              <div className="h-11 w-11 rounded-xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center text-sky-300 mb-3">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-white">CSV File Import</h3>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Upload a CSV with at least a <code className="text-violet-300">url</code> column. Optional headers: <code className="text-slate-300">title, description, category, type, collection, tags, notes, importance</code>.
              </p>
            </div>
            <label className="btn-secondary cursor-pointer w-full justify-center border-sky-400/30 hover:border-sky-400/60">
              {importingType === 'csv' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Upload CSV File
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => handleFileImport(e, 'csv')}
                disabled={Boolean(importingType)}
              />
            </label>
          </div>
        </div>

        {importResult && (
          <div className="glass rounded-2xl p-5 border border-emerald-500/30 space-y-3">
            <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
              <CheckCircle2 className="h-5 w-5" />
              Import Complete
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-emerald-500/10 p-3">
                <div className="text-2xl font-bold text-emerald-300">{importResult.imported}</div>
                <div className="text-[11px] text-slate-400">Imported</div>
              </div>
              <div className="rounded-xl bg-amber-500/10 p-3">
                <div className="text-2xl font-bold text-amber-300">{importResult.duplicates}</div>
                <div className="text-[11px] text-slate-400">Duplicates Skipped</div>
              </div>
              <div className="rounded-xl bg-rose-500/10 p-3">
                <div className="text-2xl font-bold text-rose-300">{importResult.failed}</div>
                <div className="text-[11px] text-slate-400">Invalid Skipped</div>
              </div>
            </div>
            {importResult.warnings.length > 0 && (
              <div className="max-h-32 overflow-y-auto rounded-xl bg-[#050816] border border-white/[0.06] p-3 space-y-1 text-[11px] font-mono text-amber-200/80">
                {importResult.warnings.map((w, idx) => (
                  <div key={idx}>{w}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Export Section */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold font-display text-white flex items-center gap-2">
          <Download className="h-4 w-4 text-violet-300" />
          Export Your Knowledge
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              key: 'csv' as const,
              icon: FileSpreadsheet,
              color: '#38bdf8',
              title: 'Resources as CSV',
              desc: 'Spreadsheet-ready export of every saved resource, tag, collection, note, and date.',
            },
            {
              key: 'markdown' as const,
              icon: FileText,
              color: '#a78bfa',
              title: 'Notes as Markdown',
              desc: 'Clean portable Markdown document containing all standalone and resource notes.',
            },
            {
              key: 'json' as const,
              icon: FileJson,
              color: '#34d399',
              title: 'Complete JSON Backup',
              desc: 'Full export of collections, tags, resources, notes, graph relationships, and activity.',
            },
          ].map((item) => (
            <div key={item.key} className="glass rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div>
                <div
                  className="h-10 w-10 rounded-xl flex items-center justify-center mb-3"
                  style={{ backgroundColor: `${item.color}20`, color: item.color }}
                >
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => handleExport(item.key)}
                disabled={Boolean(exportingType)}
                className="btn-secondary w-full justify-center text-xs py-2"
              >
                {exportingType === item.key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Download
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
