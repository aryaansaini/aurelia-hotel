import React, { useState } from 'react';
import { ArrowRight, CalendarDays, Users } from 'lucide-react';
import { trackPixel } from '../lib/metaPixel.js';
import { warmBookingService } from '../lib/bookingApi.js';

export function getStay(search) {
  const query = new URLSearchParams(search);
  const arrival = query.get('arrival') || '';
  const departure = query.get('departure') || '';
  const guests = Number(query.get('guests') ?? 2);
  const nights = (Date.parse(departure) - Date.parse(arrival)) / 86400000;
  return { arrival, departure, guests, nights, valid: Number.isInteger(nights) && nights > 0 && nights <= 30 && [1, 2, 3, 4].includes(guests) };
}

function getNextDate(value) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time + 86400000).toISOString().slice(0, 10) : '';
}

export default function BookingForm({ search = '', room }) {
  const { arrival, departure, guests } = getStay(search);
  const [start, setStart] = useState(arrival);
  const [end, setEnd] = useState(departure);
  const [error, setError] = useState('');
  const dayAfter = start && getNextDate(start);
  return (
    <form className="booking-form" action="/availability" onFocus={warmBookingService} onSubmit={event => {
      if (!getStay(new URLSearchParams(new FormData(event.currentTarget))).valid) {
        event.preventDefault();
        setError('Choose a check-out after check-in for a stay of up to 30 nights.');
      } else {
        trackPixel('Search');
      }
    }}>
      {room && <input type="hidden" name="room" value={room} />}
      <label><span><CalendarDays size={16} /> Check-in</span>
        <input type="date" name="arrival" required value={start} onChange={e => {
          const date = e.target.value;
          setStart(date);
          if (date && end <= date) setEnd('');
          setError('');
        }} />
      </label>
      <label><span><CalendarDays size={16} /> Check-out</span>
        <input type="date" name="departure" required min={dayAfter || undefined} value={end} onChange={e => setEnd(e.target.value)} />
      </label>
      <label><span><Users size={16} /> Guests</span>
        <select name="guests" defaultValue={guests}>{[1, 2, 3, 4].map(n => <option key={n} value={n}>{n} {n === 1 ? 'guest' : 'guests'}</option>)}</select>
      </label>
      <button className="button" type="submit">Check availability <ArrowRight size={17} /></button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
