import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, Eye, MapPin } from 'lucide-react';
import StatusBadge from './StatusBadge';

export default function EquipmentCard({ equipment }) {
  const isAvailable = equipment.status === 'available' && equipment.available_quantity > 0;
  const effectiveStatus =
    equipment.status === 'maintenance'
      ? 'maintenance'
      : isAvailable
        ? 'available'
        : 'unavailable';

  return (
    <article className="equipment-card">
      <div className="equipment-card-media">
        <img
          src={equipment.image_url || '/images/components-kit.svg'}
          alt={equipment.name}
          loading="lazy"
        />
        <span className="equipment-card-code">{equipment.equipment_code}</span>
        <div className="equipment-card-badge">
          <StatusBadge status={effectiveStatus} />
        </div>
      </div>

      <div className="equipment-card-body">
        <div className="equipment-meta-row">
          <span className="equipment-dept-pill">{equipment.department}</span>
          <span className="equipment-cat-text">{equipment.category}</span>
        </div>

        <h3 className="equipment-card-title">{equipment.name}</h3>
        <p className="equipment-card-desc">{equipment.description}</p>

        <div className="equipment-card-location">
          <MapPin size={14} style={{ flexShrink: 0, color: 'var(--royal)' }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {equipment.location}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.82rem',
            color: 'var(--text-muted)',
            marginBottom: '12px',
          }}
        >
          <span>Available Units</span>
          <strong style={{ color: isAvailable ? 'var(--success-text)' : 'var(--danger-text)' }}>
            {equipment.available_quantity} / {equipment.total_quantity}
          </strong>
        </div>

        <div className="equipment-card-actions">
          <Link to={`/equipment/${equipment.id}`} className="btn btn-secondary btn-sm">
            <Eye size={15} />
            View Details
          </Link>

          {isAvailable ? (
            <Link to={`/book/${equipment.id}`} className="btn btn-primary btn-sm">
              <CalendarPlus size={15} />
              Book Now
            </Link>
          ) : (
            <button type="button" className="btn btn-secondary btn-sm" disabled>
              Unavailable
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
