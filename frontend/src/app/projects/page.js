'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { FolderKanban, PlusCircle, FileArchive, Trash2, Edit2, Search, CheckCircle2 } from 'lucide-react';
import { api } from '@/utils/api';
import { formatDuration } from '@/utils/format';
import { useToast } from '@/context/ToastContext';
import ConfirmModal from '@/components/ConfirmModal';

export default function ProjectsPage() {
  const { toast } = useToast();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    api
      .getProjects()
      .then((res) => setProjects(res?.projects || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleRename = async (id) => {
    if (!editName.trim()) return;
    try {
      await api.renameProject(id, editName.trim());
      setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, project_name: editName.trim() } : p)));
      setEditingId(null);
      toast.success('Project renamed.');
    } catch (err) {
      toast.error(err.message || 'Rename failed.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteProject(deleteTarget.id);
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      toast.success('Project deleted.');
    } catch (err) {
      toast.error(err.message || 'Delete failed.');
    } finally {
      setDeleteTarget(null);
    }
  };

  const filtered = projects.filter((p) =>
    p.project_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.source_url && p.source_url.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div style={{ maxWidth: '1120px', margin: '0 auto', width: '100%', display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>Projects</h2>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
            Manage your video projects in this private session.
          </p>
        </div>

        <Link href="/" className="btn btn-sm" style={{ background: '#7c3aed', color: '#fff', fontWeight: 700 }}>
          <PlusCircle size={14} /> New Video
        </Link>
      </div>

      <div style={{ position: 'relative', maxWidth: '400px' }}>
        <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '11px' }} />
        <input
          type="text"
          placeholder="Search projects..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ width: '100%', paddingLeft: '36px' }}
        />
      </div>

      <div className="card">
        <div className="card-body" style={{ padding: 0, overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '36px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading projects...</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: '44px 20px', textAlign: 'center' }}>
              <FolderKanban size={36} color="var(--text-muted)" style={{ marginBottom: '10px' }} />
              <p style={{ fontWeight: 700, marginBottom: '8px' }}>No projects found</p>
              <Link href="/" className="btn btn-sm" style={{ background: '#7c3aed', color: '#fff', fontWeight: 700 }}>
                Create First Project
              </Link>
            </div>
          ) : (
            <table className="queue-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Source</th>
                  <th>Duration</th>
                  <th>Outputs</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {editingId === p.id ? (
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} autoFocus />
                          <button type="button" onClick={() => handleRename(p.id)} className="btn btn-primary btn-sm">Save</button>
                          <button type="button" onClick={() => setEditingId(null)} className="btn btn-secondary btn-sm">Cancel</button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <strong style={{ maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {p.project_name}
                          </strong>
                          <button type="button" onClick={() => { setEditingId(p.id); setEditName(p.project_name); }} style={{ color: 'var(--text-muted)' }}>
                            <Edit2 size={13} />
                          </button>
                        </div>
                      )}
                    </td>
                    <td><span className="badge purple">{p.source_type.toUpperCase()}</span></td>
                    <td style={{ fontFamily: 'Inter, sans-serif' }}>{formatDuration(p.video_duration)}</td>
                    <td><strong>{p.clip_count}</strong></td>
                    <td>
                      {p.status === 'completed' ? (
                        <span className="badge green"><CheckCircle2 size={12} /> Completed</span>
                      ) : (
                        <span className="badge amber">{p.job_status || p.status}</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <Link href={`/?project=${p.id}`} className="btn btn-secondary btn-sm">Open</Link>
                        {p.status === 'completed' && p.clip_count > 0 && (
                          <a href={api.getProjectZipUrl(p.id)} download className="btn btn-sm" style={{ background: '#7c3aed', color: '#fff' }}>
                            <FileArchive size={13} /> ZIP
                          </a>
                        )}
                        <button type="button" onClick={() => setDeleteTarget({ id: p.id, name: p.project_name })} className="btn btn-danger btn-sm">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Project?"
        description={deleteTarget ? `Delete "${deleteTarget.name}" and all its clips?` : ''}
        confirmText="Delete"
        variant="danger"
      />
    </div>
  );
}
