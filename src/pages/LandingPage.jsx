import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, CheckCircle2, Search } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import EquipmentCard from '../components/EquipmentCard';
import { getEquipmentList } from '../services/equipmentService';
import { subscribeToTable } from '../lib/realtime';

export default function LandingPage() {
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadFeatured() {
      try {
        const { data } = await getEquipmentList({ sortBy: 'newest' });
        if (active) {
          setFeatured(data.slice(0, 4));
          setDbError('');
        }
      } catch (err) {
        if (active) setDbError(err.message || 'Unable to load equipment from Supabase.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadFeatured();

    const unsubscribe = subscribeToTable({
      channelName: 'landing-equipment-realtime',
      table: 'equipment',
      onChange: () => {
        loadFeatured();
      },
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const steps = [
    {
      step: '01',
      title: 'Browse Equipment',
      desc: 'Search available laboratory equipment by name, department, category, and live quantity.',
      icon: Search,
    },
    {
      step: '02',
      title: 'Request a Booking',
      desc: 'Select the required quantity, borrowing date, return date, and purpose to submit a request.',
      icon: CalendarCheck,
    },
    {
      step: '03',
      title: 'Collect and Return',
      desc: 'Collect approved equipment from the designated lab and return it on time using reminder alerts.',
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="landing-page">
      <Navbar />

      {/* Hero Section */}
      <section className="hero-section">
        <div className="container" style={{ maxWidth: '820px', textAlign: 'center' }}>
          <h1 className="hero-title">
            Share Resources. <span>Discover Possibilities.</span>
          </h1>
          <p className="hero-desc" style={{ margin: '0 auto 28px' }}>
            Discover and borrow laboratory equipment across college departments.
          </p>
          <div className="hero-cta" style={{ justifyContent: 'center', marginBottom: 0 }}>
            <Link to="/equipment" className="btn btn-cyan btn-lg">
              Explore Equipment
              <ArrowRight size={18} />
            </Link>
            <Link to="/register" className="btn btn-secondary btn-lg">
              Get Started
            </Link>
          </div>
        </div>
      </section>

      {/* Featured Equipment */}
      <section className="page-section">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">Featured Equipment</h2>
            <p className="section-subtitle">
              Available laboratory instruments ready for student booking across departments.
            </p>
          </div>

          {loading ? (
            <div className="loading-state">
              <div className="spinner" />
              <p>Loading featured equipment...</p>
            </div>
          ) : dbError ? (
            <div className="alert alert-warning" style={{ maxWidth: '720px', margin: '0 auto' }}>
              <span>{dbError}</span>
            </div>
          ) : featured.length === 0 ? (
            <div className="empty-state">
              <p>No equipment records found.</p>
            </div>
          ) : (
            <div className="equipment-grid equipment-grid-4">
              {featured.map((item) => (
                <EquipmentCard key={item.id} equipment={item} />
              ))}
            </div>
          )}

          <div style={{ textAlign: 'center', marginTop: '32px' }}>
            <Link to="/equipment" className="btn btn-primary">
              Explore All Equipment
              <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        className="page-section"
        style={{
          background: '#FFFFFF',
          borderTop: '1px solid var(--border)',
        }}
      >
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">How It Works</h2>
            <p className="section-subtitle">
              Three simple steps to borrow and return college laboratory equipment.
            </p>
          </div>

          <div className="steps-grid steps-grid-3">
            {steps.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="feature-card">
                  <div className="feature-icon-box">
                    <Icon size={22} />
                  </div>
                  <div className="step-number">Step {item.step}</div>
                  <h3 style={{ fontSize: '1.12rem', marginBottom: '8px' }}>{item.title}</h3>
                  <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
