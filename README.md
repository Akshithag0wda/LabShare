# LabShare – Smart Lab Equipment Sharing System

**Project Title:** Smart Lab Equipment Sharing System

## Project Introduction

**LabShare** is a modern, responsive university technology platform that enables college students to discover, reserve, and borrow laboratory equipment across academic departments through real-time availability tracking, quantity-validated booking, and automated return reminders.

---

## Problem Statement

Across many colleges and universities, expensive laboratory instruments remain underutilized inside isolated department labs while students working on academic projects, hackathons, and research struggle to discover available tools, track quantities, or manage manual paper borrowing registers. LabShare solves this by providing a centralized digital platform with cross-department inventory visibility, conflict-free booking, and real-time return tracking.

---

## Objectives

- Eliminate equipment silos across college engineering and science departments.
- Provide students with instant visibility into available laboratory instruments, quantities, and room locations.
- Prevent double-booking and over-allocation via atomic PostgreSQL triggers and row-level locks.
- Automate approval notifications, collection alerts, and return-date reminders inside the platform.
- Equip laboratory administrators with a secure role-protected control center for inventory management, booking approvals, student tracking, and utilization reports.

---

## Key Features

### Authentication & Security
- Student registration with Full Name, USN, College Email, and Department.
- Login, Logout, **Forgot Password**, and **Password Reset** powered by Supabase Auth.
- Protected student and administrator routes with database-side **Row Level Security (RLS)** preventing privilege escalation.

### Student Portal
- **Dashboard:** Live KPIs for Available Equipment, Active Bookings, Pending Requests, Approved/Borrowed Bookings, Returned Equipment, Upcoming Return Dates, and Notifications.
- **Equipment Catalogue & Details:** Real-time inventory, search by name/ID/location, department & category filters, sorting, technical specs, and borrowing instructions.
- **Quantity-Based Booking Flow:** Select requested quantity, borrowing date, expected return date, and purpose with client and PostgreSQL validation.
- **My Bookings & Notifications:** Full booking history including actual return dates, confirmation modals before cancelling eligible pending bookings, and real-time in-app alerts.
- **Profile Management:** View Student ID (USN) and account details, update permitted profile fields, or change password.

### Administrator Portal
- **Admin Dashboard:** Real-time metrics for Total Equipment, Available Equipment, Borrowed Equipment, Pending Requests, Total Students, and Overdue Equipment.
- **Manage Equipment:** Add, edit, delete instruments, configure borrowing instructions, upload images to Supabase Storage, and update unit quantities/availability.
- **Manage Bookings:** Approve or reject requests, mark equipment as borrowed or returned (automatically syncing available quantities), and track overdue loans.
- **Manage Students & Reports:** Search registered students, inspect student borrowing histories, view department utilization reports, and export CSVs.

---

## Technology Stack

- **Frontend:** React.js (v19), Vite, JavaScript (ES6+), HTML5, CSS3, React Router DOM, Lucide React
- **Backend & Database:** Supabase, PostgreSQL, Supabase Authentication, Supabase Row Level Security (RLS), Supabase Realtime

---

## Project Folder Structure

```text
LabShare/
  public/
    images/
  src/
    assets/
    components/
      Navbar.jsx
      Sidebar.jsx
      Footer.jsx
      EquipmentCard.jsx
      BookingCard.jsx
      SearchBar.jsx
      StatusBadge.jsx
      DashboardLayout.jsx
      ProtectedRoute.jsx
      ConfirmModal.jsx
    pages/
      LandingPage.jsx
      Login.jsx
      Register.jsx
      ForgotPassword.jsx
      ResetPassword.jsx
      StudentDashboard.jsx
      EquipmentCatalogue.jsx
      EquipmentDetails.jsx
      BookingPage.jsx
      MyBookings.jsx
      Notifications.jsx
      Profile.jsx
      AdminDashboard.jsx
      ManageEquipment.jsx
      ManageBookings.jsx
      ManageStudents.jsx
      Reports.jsx
      About.jsx
    context/
      AuthContext.jsx
    services/
      equipmentService.js
      bookingService.js
      notificationService.js
      adminService.js
    lib/
      supabase.js
      realtime.js
      constants.js
    styles/
      global.css
      dashboard.css
      components.css
    App.jsx
    main.jsx
  supabase/
    schema.sql
    seed.sql
  .env.example
  .gitignore
  index.html
  package.json
  README.md
```

---

## Installation & Environment Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure `.env`
Copy `.env.example` to `.env` and add your Supabase project URL and public **anon** key from **Supabase Dashboard → Project Settings → API**:
```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-public-key
```
> **Security Note:** Never put your `service_role` key in `.env` or frontend files. Ensure `.env` remains listed in `.gitignore`.

---

## Supabase & Database Schema Setup

1. Open **Supabase Dashboard → SQL Editor → New Query**.
2. Paste and run the full contents of [`supabase/schema.sql`](supabase/schema.sql) to create:
   - Tables: `departments`, `profiles`, `equipment`, `bookings`, `notifications`, `equipment_history`
   - Indexes, check constraints, double-booking & quantity triggers, automatic notifications, RLS policies, and Realtime publication setup.
3. Paste and run [`supabase/seed.sql`](supabase/seed.sql) to insert the 8 departments and 10 sample laboratory equipment items safely (`ON CONFLICT DO NOTHING` prevents duplicates).
4. *(Optional)* In **Authentication → URL Configuration**, add `http://localhost:5173/reset-password` to **Redirect URLs** so password reset links redirect cleanly.
5. **Promote an Admin User:** After registering an account on `/register`, run in Supabase SQL Editor:
   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE email = 'admin@college.edu';
   ```

---

## How to Run the Project

```bash
npm run dev
```
Open **http://localhost:5173** in your browser.

To create a production build:
```bash
npm run build
```

---

## Testing Instructions

1. **Build Check:** Run `npm run build` and verify zero bundle or syntax errors.
2. **Auth Flow:** Register a student account on `/register`, sign in on `/login`, test `/forgot-password`, and verify `/admin` blocks non-admin students.
3. **Catalogue & Search:** On `/equipment`, search by name/code, filter by department/category/availability, and open `/equipment/:id` to inspect specs and borrowing instructions.
4. **Booking & Quantity Validation:** On `/book/:equipmentId`, attempt requesting more units than `available_quantity` or invalid dates (verify validation blocks it), then submit a valid booking and verify it appears in `/my-bookings` and `/notifications`.
5. **Admin Workflow & Realtime:** Sign in as an admin on `/admin`, approve the pending booking on `/admin/bookings`, verify `available_quantity` decrements automatically in `/equipment`, mark it borrowed then returned, and verify `available_quantity` restores in real time.

---

## Future Enhancements

- QR code scanning at lab desks for checkout and return check-in.
- Calendar timeline view per instrument showing upcoming reserved slots.
