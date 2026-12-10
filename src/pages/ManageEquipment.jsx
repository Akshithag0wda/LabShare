import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import ConfirmModal from '../components/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import {
  createEquipment,
  deleteEquipment,
  getDepartments,
  getEquipmentList,
  updateEquipment,
  uploadEquipmentImage,
} from '../services/equipmentService';
import { subscribeToTable } from '../lib/realtime';
import { DEPARTMENTS, EQUIPMENT_CATEGORIES } from '../lib/constants';

const EMPTY_FORM = {
  equipment_code: '',
  name: '',
  category: EQUIPMENT_CATEGORIES[0],
  department: DEPARTMENTS[0],
  description: '',
  borrowing_instructions:
    'Inspect instrument before checkout. Return clean with all probes, cables, and accessories in the original case.',
  location: '',
  image_url: '/images/components-kit.svg',
  total_quantity: 1,
  available_quantity: 1,
  status: 'available',
};

export default function ManageEquipment() {
  const { user } = useAuth();
  const [departments, setDepartments] = useState(DEPARTMENTS);
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    getDepartments()
      .then((depts) => {
        if (depts.length > 0) setDepartments(depts.map((d) => d.name));
      })
      .catch(() => {});
  }, []);

  const loadEquipment = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getEquipmentList({ search });
      setItems(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load equipment list.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadEquipment();
  }, [loadEquipment]);

  useEffect(() => {
    return subscribeToTable({
      channelName: 'admin-manage-equipment',
      table: 'equipment',
      onChange: loadEquipment,
    });
  }, [loadEquipment]);

  const openAddModal = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, department: departments[0] || DEPARTMENTS[0] });
    setModalOpen(true);
    setError('');
  };

  const openEditModal = (eq) => {
    setEditingId(eq.id);
    setForm({
      equipment_code: eq.equipment_code,
      name: eq.name,
      category: eq.category,
      department: eq.department,
      description: eq.description,
      borrowing_instructions:
        eq.borrowing_instructions || EMPTY_FORM.borrowing_instructions,
      location: eq.location,
      image_url: eq.image_url,
      total_quantity: eq.total_quantity,
      available_quantity: eq.available_quantity,
      status: eq.status,
    });
    setModalOpen(true);
    setError('');
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const publicUrl = await uploadEquipmentImage(file);
      setForm((prev) => ({ ...prev, image_url: publicUrl }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (Number(form.available_quantity) > Number(form.total_quantity)) {
      setError('Available quantity cannot exceed total quantity.');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateEquipment(editingId, form, user?.id);
        setSuccess(`Updated "${form.name}" successfully.`);
      } else {
        await createEquipment(form, user?.id);
        setSuccess(`Added "${form.name}" to the catalogue.`);
      }
      setModalOpen(false);
      await loadEquipment();
    } catch (err) {
      setError(err.message || 'Failed to save equipment.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setError('');
    setSuccess('');
    setDeleting(true);
    try {
      await deleteEquipment(deleteTarget.id);
      setSuccess(`Deleted "${deleteTarget.name}" successfully.`);
      setDeleteTarget(null);
      await loadEquipment();
    } catch (err) {
      setError(err.message || 'Failed to delete equipment.');
    } finally {
      setDeleting(false);
    }
  };

  const handleQuickToggleStatus = async (eq) => {
    setError('');
    setSuccess('');
    const nextStatus = eq.status === 'available' ? 'unavailable' : 'available';
    try {
      await updateEquipment(eq.id, { ...eq, status: nextStatus }, user?.id);
      setSuccess(`Marked "${eq.name}" as ${nextStatus}.`);
      await loadEquipment();
    } catch (err) {
      setError(err.message || 'Failed to update equipment status.');
    }
  };

  return (
    <DashboardLayout
      title="Manage Equipment"
      subtitle="Add, edit, upload images, and update availability across campus labs"
      variant="admin"
      actions={
        <button type="button" className="btn btn-primary btn-sm" onClick={openAddModal}>
          <Plus size={16} /> Add Equipment
        </button>
      }
    >
      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} />
          <span>{success}</span>
        </div>
      )}

      <div className="filter-bar">
        <div className="search-input-wrap">
          <Search size={18} className="search-input-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search equipment by name, ID, department, or lab room..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading laboratory inventory...</p>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Equipment</th>
                <th>ID</th>
                <th>Department</th>
                <th>Units</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((eq) => (
                <tr key={eq.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <img
                        src={eq.image_url}
                        alt={eq.name}
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '10px',
                          objectFit: 'cover',
                          background: '#F1F5F9',
                        }}
                      />
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--navy)' }}>{eq.name}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {eq.location}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ fontWeight: 600 }}>{eq.equipment_code}</td>
                  <td>{eq.department}</td>
                  <td>
                    <strong>{eq.available_quantity}</strong> / {eq.total_quantity}
                  </td>
                  <td>
                    <StatusBadge status={eq.status} />
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openEditModal(eq)}
                      >
                        <Edit3 size={14} /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleQuickToggleStatus(eq)}
                      >
                        {eq.status === 'available' ? 'Set Unavailable' : 'Set Available'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setDeleteTarget(eq)}
                        aria-label={`Delete ${eq.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>{editingId ? 'Edit Equipment' : 'Add New Equipment'}</h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Equipment ID</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. LAB-ECE-011"
                    value={form.equipment_code}
                    onChange={(e) => setForm({ ...form, equipment_code: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Equipment Name</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Logic Analyzer"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Department</label>
                  <select
                    className="form-control"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                  >
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select
                    className="form-control"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    {EQUIPMENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Lab Location</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Block B, Room 108 - Signal Lab"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-control"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Borrowing Instructions</label>
                <textarea
                  className="form-control"
                  value={form.borrowing_instructions}
                  onChange={(e) => setForm({ ...form, borrowing_instructions: e.target.value })}
                />
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Total Units</label>
                  <input
                    type="number"
                    min="1"
                    className="form-control"
                    value={form.total_quantity}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        total_quantity: Number(e.target.value),
                        available_quantity: editingId
                          ? form.available_quantity
                          : Number(e.target.value),
                      })
                    }
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Available Units</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control"
                    value={form.available_quantity}
                    onChange={(e) =>
                      setForm({ ...form, available_quantity: Number(e.target.value) })
                    }
                    required
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select
                    className="form-control"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="available">Available</option>
                    <option value="unavailable">Unavailable</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Image URL</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Or Upload Equipment Image</label>
                <label className="btn btn-secondary btn-sm" style={{ width: 'fit-content' }}>
                  <Upload size={15} />
                  {uploading ? 'Uploading...' : 'Choose Image File'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    style={{ display: 'none' }}
                    disabled={uploading}
                  />
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
                  {saving ? 'Saving...' : editingId ? 'Update Equipment' : 'Create Equipment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Equipment"
        message={`Are you sure you want to permanently delete "${deleteTarget?.name}" (${deleteTarget?.equipment_code})? Associated booking history will also be removed.`}
        confirmLabel="Yes, Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </DashboardLayout>
  );
}
