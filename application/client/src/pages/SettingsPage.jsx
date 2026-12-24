import React, { useEffect, useState, useCallback } from 'react';
import {
  Archive,
  Download,
  FileJson,
  FileSpreadsheet,
  FolderArchive,
  Plus,
  Pencil,
  Trash2,
  ShieldCheck,
  Check,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatBytes, formatDateTime } from '../lib/format';
import { PIPELINE_STAGES } from '../lib/constants';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Field,
  Input,
  Select,
  Switch,
  Badge,
} from '../components/ui';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import { useToast } from '../hooks/useToast';

export function SettingsPage({ theme, onThemeChange, onDataChanged }) {
  const { toast } = useToast();
  const [settings, setSettings] = useState(null);
  const [system, setSystem] = useState(null);
  const [jobTypes, setJobTypes] = useState([]);
  const [backups, setBackups] = useState([]);
  const [integrity, setIntegrity] = useState(null);

  const [newCategory, setNewCategory] = useState('');
  const [editingCatId, setEditingCatId] = useState(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [removeCatTarget, setRemoveCatTarget] = useState(null);

  const [savingSettings, setSavingSettings] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [sRes, jtList, bList] = await Promise.all([
        api.getSettings(),
        api.listJobTypes(),
        api.listBackups(),
      ]);
      setSettings(sRes.settings);
      setSystem(sRes.system);
      setJobTypes(jtList || []);
      setBackups(bList || []);
    } catch (err) {
      toast({ variant: 'error', title: 'Could not load settings', description: err.message });
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    try {
      const res = await api.updateSettings({
        theme: settings.theme,
        default_follow_up_interval_days: Number(settings.default_follow_up_interval_days),
        notifications_enabled: Boolean(settings.notifications_enabled),
        daily_notification_time: settings.daily_notification_time,
        follow_up_advance_days: Number(settings.follow_up_advance_days),
        deadline_advance_days: Number(settings.deadline_advance_days),
        offer_deadline_advance_days: Number(settings.offer_deadline_advance_days),
      });
      setSettings(res.settings);
      if (res.settings.theme !== theme) {
        await onThemeChange(res.settings.theme);
      }
      toast({ variant: 'success', title: 'Settings saved' });
    } catch (err) {
      toast({ variant: 'error', title: 'Save failed', description: err.message });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    try {
      await api.createJobType(newCategory.trim());
      setNewCategory('');
      toast({ variant: 'success', title: 'Category added' });
      loadAll();
    } catch (err) {
      toast({ variant: 'error', title: 'Could not add category', description: err.message });
    }
  };

  const handleSaveCategoryRename = async (id) => {
    if (!editingCatName.trim()) return;
    try {
      await api.renameJobType(id, editingCatName.trim());
      setEditingCatId(null);
      setEditingCatName('');
      toast({ variant: 'success', title: 'Category renamed' });
      loadAll();
      onDataChanged?.();
    } catch (err) {
      toast({ variant: 'error', title: 'Rename failed', description: err.message });
    }
  };

  const handleRemoveCategory = async () => {
    if (!removeCatTarget) return;
    try {
      const res = await api.deleteJobType(removeCatTarget.id);
      toast({
        variant: 'success',
        title: 'Category removed',
        description:
          res.preservedApplications > 0
            ? `Historical labels preserved for ${res.preservedApplications} application(s).`
            : 'Category removed from active list.',
      });
      setRemoveCatTarget(null);
      loadAll();
      onDataChanged?.();
    } catch (err) {
      toast({ variant: 'error', title: 'Remove failed', description: err.message });
    }
  };

  const handleCreateBackup = async () => {
    setBackingUp(true);
    try {
      const created = await api.createBackup();
      toast({
        variant: 'success',
        title: 'Complete backup created',
        description: `${created.filename} (${formatBytes(created.sizeBytes)}, ${created.fileCount} uploaded files)`,
      });
      loadAll();
    } catch (err) {
      toast({ variant: 'error', title: 'Backup failed', description: err.message });
    } finally {
      setBackingUp(false);
    }
  };

  const handleIntegrityCheck = async () => {
    try {
      const res = await api.checkIntegrity();
      setIntegrity(res);
      toast({
        variant: res.ok ? 'success' : 'error',
        title: res.ok ? 'Database integrity verified' : 'Integrity issue detected',
        description: `PRAGMA integrity_check: ${res.integrity}`,
      });
    } catch (err) {
      toast({ variant: 'error', title: 'Check failed', description: err.message });
    }
  };

  const csvCollections = [
    { key: 'applications', label: 'Applications CSV' },
    { key: 'wishlist', label: 'Wishlist CSV' },
    { key: 'follow_ups', label: 'Follow-ups CSV' },
    { key: 'offers', label: 'Offers CSV' },
    { key: 'rejections', label: 'Rejections CSV' },
    { key: 'resumes', label: 'Resumes CSV' },
  ];

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Configure theme, follow-up defaults, reminders, job categories, backups, and exports.
          </p>
        </div>
      </div>

      {/* Appearance & Notification / Follow-up Preferences */}
      {settings ? (
        <form onSubmit={handleSaveSettings}>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Preferences & Reminders</CardTitle>
                <CardDescription>All reminders are in-app only and use your local system time.</CardDescription>
              </div>
              <Button variant="primary" size="sm" type="submit" disabled={savingSettings}>
                {savingSettings ? 'Saving...' : 'Save Preferences'}
              </Button>
            </CardHeader>
            <CardContent>
              <div className="form-grid">
                <Field label="Theme">
                  <Select
                    value={settings.theme}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSettings((p) => ({ ...p, theme: val }));
                      onThemeChange?.(val);
                    }}
                  >
                    <option value="system">System preference</option>
                    <option value="light">Light mode</option>
                    <option value="dark">Dark mode</option>
                  </Select>
                </Field>

                <Field
                  label="Default follow-up interval (days)"
                  hint="Used to auto-suggest dates when scheduling follow-ups"
                >
                  <Input
                    type="number"
                    min="1"
                    max="365"
                    value={settings.default_follow_up_interval_days}
                    onChange={(e) =>
                      setSettings((p) => ({ ...p, default_follow_up_interval_days: e.target.value }))
                    }
                  />
                </Field>

                <Field label="Enable in-app notifications">
                  <div className="row-flex" style={{ height: 36 }}>
                    <Switch
                      checked={settings.notifications_enabled}
                      onCheckedChange={(checked) =>
                        setSettings((p) => ({ ...p, notifications_enabled: checked }))
                      }
                    />
                    <span className="text-sm secondary">
                      {settings.notifications_enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                </Field>

                <Field label="Daily summary time (local)" hint="Default: 10:00">
                  <Input
                    type="time"
                    value={settings.daily_notification_time}
                    onChange={(e) =>
                      setSettings((p) => ({ ...p, daily_notification_time: e.target.value }))
                    }
                  />
                </Field>

                <Field label="Follow-up advance notice (days)" hint="Default: 2 days before">
                  <Input
                    type="number"
                    min="0"
                    max="60"
                    value={settings.follow_up_advance_days}
                    onChange={(e) =>
                      setSettings((p) => ({ ...p, follow_up_advance_days: e.target.value }))
                    }
                  />
                </Field>

                <Field label="Application deadline notice (days)" hint="Default: 3 days before">
                  <Input
                    type="number"
                    min="0"
                    max="60"
                    value={settings.deadline_advance_days}
                    onChange={(e) =>
                      setSettings((p) => ({ ...p, deadline_advance_days: e.target.value }))
                    }
                  />
                </Field>

                <Field label="Offer acceptance deadline notice (days)">
                  <Input
                    type="number"
                    min="0"
                    max="60"
                    value={settings.offer_deadline_advance_days}
                    onChange={(e) =>
                      setSettings((p) => ({ ...p, offer_deadline_advance_days: e.target.value }))
                    }
                  />
                </Field>
              </div>
            </CardContent>
          </Card>
        </form>
      ) : null}

      {/* Backup & Export */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Backup & Export</CardTitle>
            <CardDescription>
              Manual self-contained ZIP backups include your consistent SQLite database snapshot, JSON export, and all uploaded PDF/image/TXT files.
            </CardDescription>
          </div>
          <Button variant="primary" size="sm" onClick={handleCreateBackup} disabled={backingUp}>
            <Archive size={14} /> {backingUp ? 'Creating Backup...' : 'Create Complete Backup (ZIP)'}
          </Button>
        </CardHeader>
        <CardContent className="stack-md">
          <div>
            <div className="detail-field-label" style={{ marginBottom: 8 }}>Data Exports</div>
            <div className="row-flex">
              <a href={api.jsonExportUrl()} className="btn btn-outline btn-sm">
                <FileJson size={14} /> Export JSON
              </a>
              <a href={api.filesExportUrl()} className="btn btn-outline btn-sm">
                <FolderArchive size={14} /> Export Original Files (ZIP)
              </a>
              {csvCollections.map((c) => (
                <a key={c.key} href={api.csvExportUrl(c.key)} className="btn btn-outline btn-sm">
                  <FileSpreadsheet size={14} /> {c.label}
                </a>
              ))}
            </div>
          </div>

          <div>
            <div className="detail-field-label" style={{ marginBottom: 8 }}>
              Saved Backups ({backups.length})
            </div>
            {backups.length === 0 ? (
              <div className="muted text-sm">No backups created yet. Click “Create Complete Backup (ZIP)” to make your first backup.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Archive Filename</th>
                      <th>Size</th>
                      <th>Created</th>
                      <th style={{ textAlign: 'right' }}>Download</th>
                    </tr>
                  </thead>
                  <tbody>
                    {backups.map((b) => (
                      <tr key={b.filename}>
                        <td className="font-medium">{b.filename}</td>
                        <td>{formatBytes(b.sizeBytes)}</td>
                        <td>{formatDateTime(b.createdAt)}</td>
                        <td style={{ textAlign: 'right' }}>
                          <a href={api.backupDownloadUrl(b.filename)} className="btn btn-outline btn-sm">
                            <Download size={13} /> Download
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Job & Internship Category Management */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Job & Internship Categories</CardTitle>
            <CardDescription>
              Add, rename, or remove categories. Removing a category preserves historical labels on existing applications.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="stack-md">
          <form onSubmit={handleAddCategory} className="row-flex">
            <Input
              placeholder="New category name (e.g. Summer Fellowship)"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              style={{ maxWidth: 320 }}
            />
            <Button variant="secondary" size="sm" type="submit" disabled={!newCategory.trim()}>
              <Plus size={14} /> Add Category
            </Button>
          </form>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Category Name</th>
                  <th>Applications</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobTypes.map((jt) => (
                  <tr key={jt.id}>
                    <td>
                      {editingCatId === jt.id ? (
                        <div className="row-flex">
                          <Input
                            className="input-sm"
                            style={{ maxWidth: 240 }}
                            value={editingCatName}
                            onChange={(e) => setEditingCatName(e.target.value)}
                          />
                          <Button size="icon" variant="primary" onClick={() => handleSaveCategoryRename(jt.id)} aria-label="Save rename">
                            <Check size={14} />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => setEditingCatId(null)} aria-label="Cancel rename">
                            <X size={14} />
                          </Button>
                        </div>
                      ) : (
                        <span className="font-medium">{jt.name}</span>
                      )}
                    </td>
                    <td>{jt.applicationCount}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="table-actions">
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Rename category"
                          onClick={() => {
                            setEditingCatId(jt.id);
                            setEditingCatName(jt.name);
                          }}
                        >
                          <Pencil size={14} />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Remove category"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => setRemoveCatTarget(jt)}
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
        </CardContent>
      </Card>

      {/* Data Directory & System Info */}
      {system ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Data Location & Application Info</CardTitle>
              <CardDescription>Personal data is stored strictly outside the application source directory.</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={handleIntegrityCheck}>
              <ShieldCheck size={14} /> Check DB Integrity
            </Button>
          </CardHeader>
          <CardContent className="stack-md">
            {integrity ? (
              <div className={`alert ${integrity.ok ? 'alert-success' : 'alert-danger'}`}>
                Integrity check: <strong>{integrity.integrity}</strong> • Foreign-key violations:{' '}
                <strong>{integrity.foreignKeyViolations?.length || 0}</strong>
              </div>
            ) : null}

            <div className="detail-grid">
              <div>
                <div className="detail-field-label">Data Directory</div>
                <div className="detail-field-value"><code>{system.dataDir}</code></div>
              </div>
              <div>
                <div className="detail-field-label">SQLite Database</div>
                <div className="detail-field-value"><code>{system.databaseFile}</code></div>
              </div>
              <div>
                <div className="detail-field-label">Uploads Directory</div>
                <div className="detail-field-value"><code>{system.uploadsDir}</code></div>
              </div>
              <div>
                <div className="detail-field-label">Backups Directory</div>
                <div className="detail-field-value"><code>{system.backupsDir}</code></div>
              </div>
              <div>
                <div className="detail-field-label">Runtime & Server</div>
                <div className="detail-field-value">
                  Node.js {system.nodeVersion} • {system.host}:{system.port} • Schema v{system.schemaVersion}
                </div>
              </div>
              <div>
                <div className="detail-field-label">Storage Usage</div>
                <div className="detail-field-value">
                  {system.stats?.activeApplications} active applications • {system.stats?.storedFiles} stored files ({formatBytes(system.stats?.storedFileBytes)})
                </div>
              </div>
              <div className="full-span" style={{ gridColumn: '1 / -1' }}>
                <div className="detail-field-label">Fixed Decisions (Read-only)</div>
                <div className="row-flex" style={{ marginTop: 6 }}>
                  <Badge>Currency: INR (₹)</Badge>
                  <Badge>Single-user local app</Badge>
                  <Badge>No authentication</Badge>
                  <Badge>{PIPELINE_STAGES.length} fixed pipeline stages</Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <ConfirmDialog
        open={Boolean(removeCatTarget)}
        onOpenChange={(open) => !open && setRemoveCatTarget(null)}
        title="Remove job category?"
        description={
          removeCatTarget
            ? `Removing "${removeCatTarget.name}" hides it from future dropdowns without modifying or deleting existing application history.`
            : ''
        }
        confirmLabel="Remove Category"
        destructive
        onConfirm={handleRemoveCategory}
      />
    </div>
  );
}
