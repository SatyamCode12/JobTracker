import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, FileText, Pencil, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import { Button, Input, Select, Badge, EmptyState, FileChip } from '../components/ui';
import { ResumeUploadModal } from '../components/modals/ResumeUploadModal';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import { useToast } from '../hooks/useToast';

export function ResumesPage({ refreshKey, onDataChanged }) {
  const { toast } = useToast();
  const [resumes, setResumes] = useState([]);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await api.listResumes({ search: search || undefined, sort });
      setResumes(list || []);
    } catch (err) {
      setError(err.message || 'Could not load resumes.');
    } finally {
      setLoading(false);
    }
  }, [search, sort]);

  useEffect(() => {
    const t = setTimeout(load, 150);
    return () => clearTimeout(t);
  }, [load, refreshKey]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteResume(deleteTarget.id);
      toast({
        variant: 'success',
        title: 'Moved to Trash',
        description: `${deleteTarget.name} (${deleteTarget.versionLabel})`,
      });
      setDeleteTarget(null);
      load();
      onDataChanged?.();
    } catch (err) {
      toast({ variant: 'error', title: 'Delete failed', description: err.message });
    }
  };

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Resume Library</h1>
          <p className="page-subtitle">
            Flat list of PDF resume versions. Older versions are always preserved and never overwritten.
          </p>
        </div>
        <div className="page-header-actions">
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setEditTarget(null);
              setModalOpen(true);
            }}
          >
            <Plus size={14} /> Add Resume
          </Button>
        </div>
      </div>

      <div className="toolbar">
        <div className="toolbar-row">
          <div className="input-with-icon toolbar-search">
            <Search size={15} />
            <Input
              placeholder="Search resume name, version, target role, notes, filename..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select className="select-sm" style={{ width: 170 }} value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Sort: Newest upload</option>
            <option value="oldest">Oldest upload</option>
            <option value="name">Name (A–Z)</option>
            <option value="version">Version</option>
          </Select>
        </div>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      {!loading && resumes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No resumes uploaded"
          description="Upload PDF resumes and link them manually to applications and multiple job roles."
          action={
            <Button variant="primary" size="sm" onClick={() => { setEditTarget(null); setModalOpen(true); }}>
              <Plus size={14} /> Add Resume
            </Button>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Resume Name</th>
                <th>Version</th>
                <th>Target Roles</th>
                <th>Upload Date</th>
                <th>Used In</th>
                <th>PDF File</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {resumes.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="font-semibold">{r.name}</div>
                    {r.notes ? (
                      <div className="text-xs muted truncate" style={{ maxWidth: 220 }} title={r.notes}>
                        {r.notes}
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <Badge variant="neutral">{r.versionLabel}</Badge>
                  </td>
                  <td>
                    {r.roles?.length > 0 ? (
                      <div className="role-chip-list">
                        {r.roles.map((role) => (
                          <Badge key={role} variant="info">{role}</Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDate(r.uploadDate)}</td>
                  <td>
                    <Badge variant="neutral">
                      {r.applicationCount} app{r.applicationCount === 1 ? '' : 's'}
                    </Badge>
                  </td>
                  <td>
                    <FileChip file={r.file} />
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div className="table-actions">
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Edit metadata"
                        onClick={() => {
                          setEditTarget(r);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Move to Trash"
                        style={{ color: 'var(--danger)' }}
                        onClick={() => setDeleteTarget(r)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ResumeUploadModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        initialData={editTarget}
        onSaved={() => {
          load();
          onDataChanged?.();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Move resume to Trash?"
        description={
          deleteTarget
            ? `"${deleteTarget.name} (${deleteTarget.versionLabel})" will be moved to Trash. Its PDF file and any application links remain preserved.`
            : ''
        }
        confirmLabel="Move to Trash"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}
