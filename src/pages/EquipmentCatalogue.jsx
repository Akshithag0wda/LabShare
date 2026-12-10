import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Cpu } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import DashboardLayout from '../components/DashboardLayout';
import SearchBar from '../components/SearchBar';
import EquipmentCard from '../components/EquipmentCard';
import { useAuth } from '../context/AuthContext';
import { getDepartments, getEquipmentList } from '../services/equipmentService';
import { subscribeToTable } from '../lib/realtime';
import { DEPARTMENTS } from '../lib/constants';

export default function EquipmentCatalogue() {
  const [searchParams] = useSearchParams();
  const initialDept = searchParams.get('department') || 'all';

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [department, setDepartment] = useState(initialDept);
  const [availability, setAvailability] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  const [departments, setDepartments] = useState(DEPARTMENTS);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const { isAuthenticated, isAdmin } = useAuth();

  useEffect(() => {
    setDepartment(searchParams.get('department') || 'all');
  }, [searchParams]);

  useEffect(() => {
    getDepartments()
      .then((depts) => {
        if (depts.length > 0) setDepartments(depts);
      })
      .catch(() => {});
  }, []);

  const loadEquipment = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getEquipmentList({
        search,
        category,
        department,
        availability,
        sortBy,
      });
      setItems(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load equipment catalogue.');
    } finally {
      setLoading(false);
    }
  }, [search, category, department, availability, sortBy]);

  useEffect(() => {
    loadEquipment();
  }, [loadEquipment]);

  useEffect(() => {
    return subscribeToTable({
      channelName: 'catalogue-equipment-realtime',
      table: 'equipment',
      onChange: () => {
        loadEquipment();
      },
    });
  }, [loadEquipment]);

  const handleReset = () => {
    setSearch('');
    setCategory('all');
    setDepartment('all');
    setAvailability('all');
    setSortBy('newest');
  };

  const content = (
    <>
      <div style={{ marginBottom: '22px' }}>
        <h1 style={{ fontSize: '1.75rem', marginBottom: '6px' }}>Equipment Catalogue</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Discover available laboratory instruments, kits, and workstations across college departments.
        </p>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{error}</span>
        </div>
      )}

      <SearchBar
        search={search}
        onSearchChange={setSearch}
        category={category}
        onCategoryChange={setCategory}
        department={department}
        onDepartmentChange={setDepartment}
        availability={availability}
        onAvailabilityChange={setAvailability}
        sortBy={sortBy}
        onSortChange={setSortBy}
        onReset={handleReset}
        departments={departments}
      />

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px',
          fontSize: '0.88rem',
          color: 'var(--text-muted)',
        }}
      >
        <span>
          Showing <strong style={{ color: 'var(--navy)' }}>{items.length}</strong> equipment item
          {items.length === 1 ? '' : 's'}
        </span>
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Fetching equipment catalogue...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Cpu size={26} />
          </div>
          <h3 style={{ marginBottom: '6px' }}>No matching equipment found</h3>
          <p style={{ marginBottom: '16px' }}>
            Try adjusting your search query, clearing active filters, or verify that seed records are loaded.
          </p>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleReset}>
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="equipment-grid">
          {items.map((item) => (
            <EquipmentCard key={item.id} equipment={item} />
          ))}
        </div>
      )}
    </>
  );

  if (isAuthenticated && !isAdmin) {
    return (
      <DashboardLayout
        title="Browse Equipment"
        subtitle="Cross-department laboratory inventory"
        variant="student"
      >
        {content}
      </DashboardLayout>
    );
  }

  return (
    <>
      <Navbar />
      <div className="container" style={{ padding: '40px 24px 64px' }}>
        {content}
      </div>
      <Footer />
    </>
  );
}
