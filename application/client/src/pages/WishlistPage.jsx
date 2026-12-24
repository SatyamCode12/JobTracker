import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Search,
  Bookmark,
  Pencil,
  Trash2,
  ArrowRightCircle,
  ExternalLink,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDate, getExternalUrl } from '../lib/format';
import { Button, Input, Select, PriorityBadge, Badge, EmptyState } from '../components/ui';
import { WishlistFormModal } from '../components/modals/WishlistFormModal';
import { ApplicationFormModal } from '../components/modals/ApplicationFormModal';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import { useToast } from '../hooks/useToast';

export function WishlistPage({ refreshKey, onOpenApplication, onDataChanged }) {
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [sort, setSort] = useState('priority_important');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [convertTarget, setConvertTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await api.listWishlist({
        search: search || undefined,
        priority: priority || undefined,
        sort,
      });
      setItems(list || []);
    } catch (err) {
      setError(err.message || 'Failed to load wishlist.');
    } finally {
      setLoading(false);
    }
  }, [search, priority, sort]);

  useEffect(() => {
    const timer = setTimeout(load, 150);
    return () => clearTimeout(timer);
  }, [load, refreshKey]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteWishlist(deleteTarget.id);
      toast({ variant: 'success', title: 'Moved to Trash', description: deleteTarget.companyName });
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
          <h1 className="page-title">Opportunity Wishlist</h1>
          <p className="page-subtitle">
            Save companies and potential roles to explore later. Converting keeps the original idea intact.
          </p>
        </div>
        <div className="page-header-actions">
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setEditTarget(null);
              setFormOpen(true);
            }}
          >
            <Plus size={14} /> New Job Idea
          </Button>
        </div>
      </div>

      <div className="toolbar">
        <div className="toolbar-row">
          <div className="input-with-icon toolbar-search">
            <Search size={15} />
            <Input
              placeholder="Search wishlist companies, roles, notes, location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Select
            className="select-sm"
            style={{ width: 155 }}
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            <option value="">All priorities</option>
            <option value="Important">Important</option>
            <option value="Normal">Normal</option>
          </Select>

          <Select
            className="select-sm"
            style={{ width: 180 }}
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="priority_important">Sort: Important first</option>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="company">Company (A–Z)</option>
            <option value="deadline">Deadline (soonest)</option>
          </Select>
        </div>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      {!loading && items.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="No wishlist ideas yet"
          description="Save interesting companies and roles before you're ready to apply."
          action={
            <Button variant="primary" size="sm" onClick={() => { setEditTarget(null); setFormOpen(true); }}>
              <Plus size={14} /> New Job Idea
            </Button>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Company</th>
                <th>Potential Role</th>
                <th>Priority</th>
                <th>Location</th>
                <th>Deadline</th>
                <th>Notes / Contact</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const url = getExternalUrl(item.websiteUrl);
                return (
                  <tr key={item.id}>
                    <td>
                      <div className="font-semibold">{item.companyName}</div>
                      {url ? (
                        <a href={url} target="_blank" rel="noopener noreferrer" className="link-btn text-xs row-flex" style={{ gap: 3 }}>
                          Website <ExternalLink size={11} />
                        </a>
                      ) : null}
                    </td>
                    <td>
                      <div>{item.jobRole}</div>
                      {item.linkedApplications && item.linkedApplications.length > 0 ? (
                        <div className="row-flex" style={{ marginTop: 4 }}>
                          {item.linkedApplications.map((app) => (
                            <button
                              key={app.id}
                              type="button"
                              className="badge badge-info"
                              style={{ cursor: 'pointer' }}
                              onClick={() => onOpenApplication?.(app.id)}
                            >
                              Application: {app.stage}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <PriorityBadge priority={item.priority} />
                    </td>
                    <td>{item.location || <span className="muted">—</span>}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(item.deadline)}</td>
                    <td style={{ maxWidth: 260 }}>
                      {item.notes ? <div className="truncate text-sm" title={item.notes}>{item.notes}</div> : null}
                      {item.contactInfo ? <div className="muted text-xs truncate">{item.contactInfo}</div> : null}
                      {!item.notes && !item.contactInfo ? <span className="muted">—</span> : null}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div className="table-actions">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setConvertTarget(item)}
                          title="Convert to application (keeps this wishlist entry)"
                        >
                          <ArrowRightCircle size={14} /> Convert
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Edit"
                          onClick={() => {
                            setEditTarget(item);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil size={14} />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Move to Trash"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => setDeleteTarget(item)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <WishlistFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        initialData={editTarget}
        onSaved={() => {
          load();
          onDataChanged?.();
        }}
      />

      {/* Manual conversion opens prefilled Application form and requires explicit confirmation */}
      <ApplicationFormModal
        open={Boolean(convertTarget)}
        onOpenChange={(open) => !open && setConvertTarget(null)}
        prefillFromWishlist={convertTarget}
        onSaved={() => {
          load();
          onDataChanged?.();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Move wishlist item to Trash?"
        description={
          deleteTarget
            ? `"${deleteTarget.companyName} — ${deleteTarget.jobRole}" will be moved to Trash.`
            : ''
        }
        confirmLabel="Move to Trash"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}
