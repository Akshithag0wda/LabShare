import React from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { DEPARTMENTS, EQUIPMENT_CATEGORIES } from '../lib/constants';

export default function SearchBar({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  department,
  onDepartmentChange,
  availability,
  onAvailabilityChange,
  sortBy,
  onSortChange,
  onReset,
  departments = DEPARTMENTS,
}) {
  const hasFilters =
    Boolean(search) ||
    category !== 'all' ||
    department !== 'all' ||
    availability !== 'all' ||
    sortBy !== 'newest';

  return (
    <div className="filter-bar">
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
        <div className="search-input-wrap">
          <Search size={18} className="search-input-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search by equipment name, ID (e.g. LAB-ECE-002), lab location, or keyword..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search equipment"
          />
        </div>

        {hasFilters && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onReset}>
            <X size={15} />
            Reset Filters
          </button>
        )}
      </div>

      <div className="filter-controls">
        <div>
          <label className="form-label" style={{ fontSize: '0.76rem', display: 'block', marginBottom: '4px' }}>
            Department
          </label>
          <select
            className="form-control"
            value={department}
            onChange={(e) => onDepartmentChange(e.target.value)}
            aria-label="Filter by department"
          >
            <option value="all">All Departments</option>
            {departments.map((dept) => {
              const name = typeof dept === 'string' ? dept : dept.name;
              return (
                <option key={name} value={name}>
                  {name}
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label className="form-label" style={{ fontSize: '0.76rem', display: 'block', marginBottom: '4px' }}>
            Category
          </label>
          <select
            className="form-control"
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="all">All Categories</option>
            {EQUIPMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label" style={{ fontSize: '0.76rem', display: 'block', marginBottom: '4px' }}>
            Availability
          </label>
          <select
            className="form-control"
            value={availability}
            onChange={(e) => onAvailabilityChange(e.target.value)}
            aria-label="Filter by availability"
          >
            <option value="all">All Statuses</option>
            <option value="available">Available Only</option>
            <option value="unavailable">Unavailable / In Use</option>
          </select>
        </div>

        <div>
          <label className="form-label" style={{ fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
            <SlidersHorizontal size={12} /> Sort By
          </label>
          <select
            className="form-control"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            aria-label="Sort equipment"
          >
            <option value="newest">Recently Added</option>
            <option value="name_asc">Name (A → Z)</option>
            <option value="name_desc">Name (Z → A)</option>
            <option value="availability">Highest Availability</option>
          </select>
        </div>
      </div>
    </div>
  );
}
