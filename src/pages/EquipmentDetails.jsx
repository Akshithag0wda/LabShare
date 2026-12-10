import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  Layers,
  MapPin,
  Package,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import DashboardLayout from '../components/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { getEquipmentById } from '../services/equipmentService';
import { subscribeToTable } from '../lib/realtime';

export default function EquipmentDetails() {
  const { id } = useParams();
  const [equipment, setEquipment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const { isAuthenticated, isAdmin } = useAuth();

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await getEquipmentById(id);
        if (active) setEquipment(res.data);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load equipment details.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();

    const unsubscribe = subscribeToTable({
      channelName: `equipment-detail-${id}`,
      table: 'equipment',
      filter: `id=eq.${id}`,
      onChange: () => {
        load();
      },
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [id]);

  const isAvailable =
    equipment && equipment.status === 'available' && equipment.available_quantity > 0;
  const effectiveStatus = !equipment
    ? 'unavailable'
    : equipment.status === 'maintenance'
      ? 'maintenance'
      : isAvailable
        ? 'available'
        : 'unavailable';

  const specsEntries = equipment?.specifications
    ? Object.entries(equipment.specifications)
    : [];

  const body = loading ? (
    <div className="loading-state">
      <div className="spinner" />
      <p>Loading equipment details...</p>
    </div>
  ) : error || !equipment ? (
    <div className="card">
      <div className="alert alert-error" style={{ marginBottom: '16px' }}>
        <AlertCircle size={18} />
        <span>{error || 'Equipment record not found.'}</span>
      </div>
      <Link to="/equipment" className="btn btn-secondary">
        <ArrowLeft size={16} /> Back to Equipment Catalogue
      </Link>
    </div>
  ) : (
    <div className="fade-in">
      <div style={{ marginBottom: '20px' }}>
        <Link to="/equipment" className="btn btn-ghost btn-sm">
          <ArrowLeft size={16} /> Back to Catalogue
        </Link>
      </div>

      <div className="details-grid">
        <div className="details-image-card">
          <img
            src={equipment.image_url || '/images/components-kit.svg'}
            alt={equipment.name}
          />
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: '16px',
              paddingTop: '14px',
              borderTop: '1px solid var(--border)',
            }}
          >
            <div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                EQUIPMENT ID
              </div>
              <div style={{ fontWeight: 700, color: 'var(--navy)' }}>
                {equipment.equipment_code}
              </div>
            </div>
            <StatusBadge status={effectiveStatus} />
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
            <span className="equipment-dept-pill">{equipment.department}</span>
            <span
              style={{
                padding: '3px 10px',
                borderRadius: '999px',
                background: 'var(--surface-muted)',
                border: '1px solid var(--border)',
                fontSize: '0.78rem',
                fontWeight: 600,
                color: 'var(--text-secondary)',
              }}
            >
              {equipment.category}
            </span>
          </div>

          <h1 style={{ fontSize: '1.9rem', marginBottom: '12px' }}>{equipment.name}</h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '22px', lineHeight: 1.7 }}>
            {equipment.description}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '12px',
              marginBottom: '22px',
            }}
          >
            <div className="spec-item">
              <div className="spec-key">Department</div>
              <div className="spec-val" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Building2 size={15} color="var(--royal)" /> {equipment.department}
              </div>
            </div>

            <div className="spec-item">
              <div className="spec-key">Lab Location</div>
              <div className="spec-val" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={15} color="var(--cyan)" /> {equipment.location}
              </div>
            </div>

            <div className="spec-item">
              <div className="spec-key">Available Units</div>
              <div className="spec-val" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Package size={15} color="var(--success)" />
                {equipment.available_quantity} of {equipment.total_quantity} units
              </div>
            </div>

            <div className="spec-item">
              <div className="spec-key">Category</div>
              <div className="spec-val" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Layers size={15} color="var(--navy)" /> {equipment.category}
              </div>
            </div>
          </div>

          <div style={{ marginBottom: '22px' }}>
            <h3 style={{ fontSize: '1rem', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ClipboardCheck size={17} color="var(--royal)" /> Borrowing Instructions
            </h3>
            <div className="alert alert-info" style={{ marginBottom: 0 }}>
              <span>
                {equipment.borrowing_instructions ||
                  'Handle instrument with care. Return on or before the expected return date with all probes, cables, and accessories intact.'}
              </span>
            </div>
          </div>

          {specsEntries.length > 0 && (
            <div style={{ marginBottom: '24px' }}>
              <h3 style={{ fontSize: '1rem', marginBottom: '8px' }}>Technical Specifications</h3>
              <div className="specs-grid">
                {specsEntries.map(([key, val]) => (
                  <div key={key} className="spec-item">
                    <div className="spec-key">{key.replace(/([A-Z])/g, ' $1')}</div>
                    <div className="spec-val">{String(val)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              paddingTop: '18px',
              borderTop: '1px solid var(--border)',
            }}
          >
            {isAvailable ? (
              <Link to={`/book/${equipment.id}`} className="btn btn-primary btn-lg">
                <CalendarPlus size={18} />
                Book This Equipment
              </Link>
            ) : (
              <button type="button" className="btn btn-secondary btn-lg" disabled>
                Currently Unavailable for Booking
              </button>
            )}

            <Link to="/equipment" className="btn btn-secondary btn-lg">
              Browse Other Equipment
            </Link>
          </div>

          <div
            style={{
              marginTop: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.83rem',
              color: 'var(--text-muted)',
            }}
          >
            <CheckCircle2 size={15} color="var(--success)" />
            <span>
              Requires verified student sign-in. Overlapping approved dates are automatically blocked.
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  if (isAuthenticated && !isAdmin) {
    return (
      <DashboardLayout
        title="Equipment Details"
        subtitle={equipment?.name || 'Instrument overview'}
        variant="student"
      >
        {body}
      </DashboardLayout>
    );
  }

  return (
    <>
      <Navbar />
      <div className="container" style={{ padding: '40px 24px 64px' }}>
        {body}
      </div>
      <Footer />
    </>
  );
}
