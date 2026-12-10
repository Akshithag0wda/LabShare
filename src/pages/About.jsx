import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function About() {
  const objectives = [
    'Centralize laboratory equipment discovery across all college departments.',
    'Display real-time equipment availability, quantities, and lab room locations.',
    'Prevent double bookings and over-allocation through database-level validation.',
    'Track booking statuses, return dates, and overdue reminders in one portal.',
    'Provide lab administrators with secure inventory and approval controls.',
  ];

  const features = [
    'Student registration, login, and password recovery with Supabase Authentication.',
    'Cross-department equipment catalogue with search, category, and department filters.',
    'Quantity-validated booking requests with overlap protection.',
    'Student dashboard showing active, pending, approved, and returned bookings.',
    'In-app notifications for approvals, rejections, collection, and return reminders.',
    'Role-protected Admin Dashboard to manage equipment, bookings, students, and reports.',
  ];

  return (
    <div>
      <Navbar />

      <section
        style={{
          background: 'linear-gradient(135deg, var(--navy-dark), var(--navy))',
          color: '#FFFFFF',
          padding: '56px 0',
        }}
      >
        <div className="container" style={{ maxWidth: '860px', textAlign: 'center' }}>
          <h1 style={{ color: '#FFFFFF', fontSize: 'clamp(1.9rem, 3.6vw, 2.6rem)', marginBottom: '14px' }}>
            About LabShare
          </h1>
          <p style={{ color: '#CBD5E1', fontSize: '1.05rem', lineHeight: 1.7 }}>
            LabShare is a Smart Lab Equipment Sharing System that enables college students to
            discover, request, and borrow laboratory equipment across academic departments through
            availability tracking, conflict-free booking, and return reminders.
          </p>
        </div>
      </section>

      <section className="page-section">
        <div className="container" style={{ maxWidth: '1040px' }}>
          {/* Problem Statement */}
          <div className="card" style={{ marginBottom: '24px' }}>
            <h2 style={{ fontSize: '1.35rem', marginBottom: '10px' }}>Problem Statement</h2>
            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>
              In many colleges, specialized laboratory instruments remain isolated within individual
              departments and tracked through manual paper registers. Students working on academic
              projects and coursework often cannot check which equipment is available, where it is
              located, or whether it is already reserved—resulting in delays, underutilized tools,
              and scheduling conflicts. LabShare resolves this by connecting campus laboratories on
              one shared digital platform.
            </p>
          </div>

          {/* Objectives & Main Features */}
          <div className="dashboard-grid-2" style={{ alignItems: 'stretch' }}>
            <div className="card">
              <h2 style={{ fontSize: '1.35rem', marginBottom: '14px' }}>Project Objectives</h2>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {objectives.map((item) => (
                  <li
                    key={item}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '10px',
                      color: 'var(--text-secondary)',
                      fontSize: '0.94rem',
                    }}
                  >
                    <CheckCircle2
                      size={18}
                      color="var(--royal)"
                      style={{ flexShrink: 0, marginTop: '3px' }}
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card">
              <h2 style={{ fontSize: '1.35rem', marginBottom: '14px' }}>Main Features</h2>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {features.map((item) => (
                  <li
                    key={item}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '10px',
                      color: 'var(--text-secondary)',
                      fontSize: '0.94rem',
                    }}
                  >
                    <CheckCircle2
                      size={18}
                      color="var(--success)"
                      style={{ flexShrink: 0, marginTop: '3px' }}
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div style={{ marginTop: '28px', display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/equipment" className="btn btn-primary">
              Browse Equipment
            </Link>
            <Link to="/register" className="btn btn-secondary">
              Register as Student
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
