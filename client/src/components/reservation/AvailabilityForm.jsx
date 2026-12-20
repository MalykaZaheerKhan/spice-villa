// client/src/components/reservation/AvailabilityForm.jsx
import { useState } from 'react';

function todayPlus(days = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function AvailabilityForm({ onSubmit, initialValues = {}, loading = false }) {
  const [form, setForm] = useState({
    date: initialValues.date || todayPlus(1),
    time: initialValues.time || '19:00',
    duration: initialValues.duration || '2',
    guests: initialValues.guests || '2',
    area: initialValues.area || 'indoor',
  });
  const [errors, setErrors] = useState({});

  const setField = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const validate = () => {
    const found = {};
    if (!form.date) found.date = 'Choose a date';
    if (!form.time) found.time = 'Choose a start time';
    if (Number(form.duration) < 0.5 || Number(form.duration) > 3) {
      found.duration = 'Duration must be 3 hours or less';
    }
    if (Number(form.guests) < 1 || Number(form.guests) > 12) {
      found.guests = 'Party size must be between 1 and 12';
    }
    if (form.date && form.time) {
      const start = new Date(`${form.date}T${form.time}`);
      const thirtyMinsLater = new Date(Date.now() + 30 * 60 * 1000);
      if (start < thirtyMinsLater) {
        found.time = 'Bookings must be made at least 30 minutes ahead';
      }
    }
    return found;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length === 0 && onSubmit) {
      onSubmit(form);
    }
  };

  return (
    <form className="sv-form-card p-4 shadow" onSubmit={handleSubmit}>
      <h4 className="mb-3">Find a Table</h4>

      <div className="row g-3">
        <div className="col-12 col-sm-6">
          <label className="form-label small fw-medium" htmlFor="avDate">
            Date
          </label>
          <input
            id="avDate"
            type="date"
            min={todayPlus(0)}
            className={`form-control ${errors.date ? 'is-invalid' : ''}`}
            value={form.date}
            onChange={setField('date')}
          />
          {errors.date && <div className="invalid-feedback">{errors.date}</div>}
        </div>

        <div className="col-12 col-sm-6">
          <label className="form-label small fw-medium" htmlFor="avTime">
            Start time
          </label>
          <input
            id="avTime"
            type="time"
            className={`form-control ${errors.time ? 'is-invalid' : ''}`}
            value={form.time}
            onChange={setField('time')}
          />
          {errors.time && <div className="invalid-feedback">{errors.time}</div>}
        </div>

        <div className="col-12 col-sm-4">
          <label className="form-label small fw-medium" htmlFor="avDuration">
            Duration (max 3 hrs)
          </label>
          <select
            id="avDuration"
            className={`form-select ${errors.duration ? 'is-invalid' : ''}`}
            value={form.duration}
            onChange={setField('duration')}
          >
            <option value="1">1 hour</option>
            <option value="1.5">1.5 hours</option>
            <option value="2">2 hours</option>
            <option value="2.5">2.5 hours</option>
            <option value="3">3 hours</option>
          </select>
          {errors.duration && <div className="invalid-feedback">{errors.duration}</div>}
        </div>

        <div className="col-12 col-sm-4">
          <label className="form-label small fw-medium" htmlFor="avGuests">
            Guests
          </label>
          <input
            id="avGuests"
            type="number"
            min="1"
            max="12"
            className={`form-control ${errors.guests ? 'is-invalid' : ''}`}
            value={form.guests}
            onChange={setField('guests')}
          />
          {errors.guests && <div className="invalid-feedback">{errors.guests}</div>}
        </div>

        <div className="col-12 col-sm-4">
          <label className="form-label small fw-medium" htmlFor="avArea">
            Seating area
          </label>
          <select
            id="avArea"
            className="form-select"
            value={form.area}
            onChange={setField('area')}
          >
            <option value="indoor">Indoor</option>
            <option value="outdoor">Outdoor</option>
          </select>
        </div>
      </div>

      <button
        type="submit"
        className="btn sv-btn w-100 rounded-pill py-2 mt-4"
        disabled={loading}
      >
        {loading ? 'Checking tables...' : 'Check Availability'}
      </button>
    </form>
  );
}

export default AvailabilityForm;