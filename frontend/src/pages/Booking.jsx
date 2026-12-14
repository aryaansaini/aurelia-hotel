import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import BookingForm, { getStay } from '../components/BookingForm.jsx';
import { Notice, SectionTitle, TextLink } from '../components/UI.jsx';
import { money, photos, rooms } from '../data/hotel.js';
import { BookingError, bookingApi, readConfirmation, saveConfirmation } from '../lib/bookingApi.js';
import useBookingQuery from '../lib/useBookingQuery.js';
import { RoomCard } from './Guest.jsx';

function stayFromSearch(search) {
  const stay = getStay(search);
  if (!stay.valid) return null;
  return { check_in: stay.arrival, check_out: stay.departure, guest_count: stay.guests };
}

function searchUrl(path, stay, room) {
  const params = new URLSearchParams({
    arrival: stay.check_in, departure: stay.check_out, guests: stay.guest_count,
  });
  if (room) params.set('room', room);
  return path + '?' + params;
}

function Waiting({ title }) {
  return <Notice title={title}>The booking service may take about a minute to start after inactivity.</Notice>;
}

function FailedQuery({ error, retry, alternative }) {
  return <Notice title={error.code === 'unavailable' ? 'Room unavailable' : 'Unable to continue'} kind="error">
    <p>{error.message}</p>
    {error.retryable && <button className="button" type="button" onClick={retry}>Try again</button>}
    {alternative}
  </Notice>;
}

export function Availability({ search }) {
  const stay = useMemo(() => stayFromSearch(search), [search]);
  const preferred = new URLSearchParams(search).get('room');
  const { data, loading, error, retry } = useBookingQuery(stay, bookingApi.availability);
  const available = data?.rooms.filter(room => !preferred || room.slug === preferred);
  const soldOut = data?.sold_out?.filter(room => !preferred || room.slug === preferred) || [];
  return <main className="wrap section">
    <SectionTitle title="Room availability" copy="Compare available rooms and the total for your dates." />
    <BookingForm search={search} room={preferred} />
    <div className="flow-content">
      {!stay && <Notice title="Choose your stay">Enter your dates and guest count to check availability.</Notice>}
      {loading && <Waiting title="Checking live availability…" />}
      {error && <FailedQuery error={error} retry={retry} />}
      {available?.length === 0 && <Notice title={soldOut.length ? 'Sold out for these dates' : 'No rooms match your search'}>
        {preferred ? <TextLink to={searchUrl('/availability', stay)}>Search all rooms</TextLink> : 'Try different dates or fewer guests.'}
      </Notice>}
      {available?.length > 0 && <div className="room-grid">{available.map(room => {
        const published = rooms.find(item => item.slug === room.slug);
        const card = { photo: 'hero', alt: photos.hero, ...published, ...room };
        return <RoomCard key={room.slug} room={card} stay={stay} detailHref={published ? searchUrl('/rooms/' + room.slug, stay) : searchUrl('/rooms', stay, room.slug)}
          href={searchUrl('/checkout', stay, room.slug)} />;
      })}</div>}
      {soldOut.length > 0 && <div className="sold-out-list"><strong>Sold out</strong><span>{soldOut.map(room => room.name).join(', ')}</span></div>}
    </div>
  </main>;
}

function BookingTotal({ data }) {
  return <dl>
    {data.nightly_prices.map(night =>
      <div key={night.date}><dt>{night.date}</dt><dd>{money(night.amount)}</dd></div>)}
    <div className="total"><dt>Total</dt><dd>{money(data.total)}</dd></div>
  </dl>;
}

function BookingReceipt({ booking, showToken = false }) {
  return <section className="panel summary" aria-label="Reservation details">
    <h2>{({ cancelled: 'Booking cancelled', confirmed: 'Booking confirmed', checked_in: 'Checked in', checked_out: 'Checked out' })[booking.status] || 'Reservation'}</h2>
    <dl>
      <div><dt>Reference</dt><dd className="booking-identifier">{booking.reference}</dd></div>
      <div><dt>Stay</dt><dd>{booking.check_in} to {booking.check_out}</dd></div>
      <div><dt>Guests</dt><dd>{booking.guest_count}</dd></div>
      <div><dt>Payment</dt><dd>Pay at property</dd></div>
    </dl>
    <BookingTotal data={booking} />
    {showToken && <div className="lookup-code"><strong>Private lookup code</strong>
      <p>Save this code and your reference to view or cancel your booking later.</p>
      <code className="booking-identifier">{booking.lookup_token}</code>
    </div>}
  </section>;
}

export function Checkout({ search }) {
  const stay = useMemo(() => {
    const dates = stayFromSearch(search);
    const room = new URLSearchParams(search).get('room');
    return dates && room ? { ...dates, room_type: room } : null;
  }, [search]);
  const { data: quote, loading, error: quoteError, retry } = useBookingQuery(stay, bookingApi.quote);
  const [guest, setGuest] = useState({ name: '', email: '', phone: '' });
  const [submissionError, setSubmissionError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);
  const pending = useRef(null);
  const sending = useRef(false);
  const unresolved = Boolean(pending.current);
  const roomName = rooms.find(room => room.slug === stay?.room_type)?.name || 'Selected room';

  async function submit(event) {
    event.preventDefault();
    if (sending.current || !quote) return;
    sending.current = true;
    setSubmissionError(null);
    setSubmitting(true);
    try {
      if (!pending.current) {
        pending.current = { key: window.crypto.randomUUID(), data: { ...stay, guest, expected_total: quote.total } };
      }
      const { key, data } = pending.current;
      const booking = await bookingApi.book(data, key);
      if (!booking.reference || !booking.lookup_token) {
        throw new BookingError('We could not verify the response. Retry to recover your booking.', { retryable: true });
      }
      pending.current = null;
      if (saveConfirmation(booking)) {
        window.location.replace('/confirmation');
      } else {
        setConfirmed(booking);
      }
    } catch (error) {
      if (!error.retryable) pending.current = null;
      setSubmissionError(error);
      if (error.code === 'price_changed' || error.code === 'unavailable') retry();
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  }

  const searchLink = stay && <TextLink to={searchUrl('/availability', stay)}>Back to availability</TextLink>;
  if (!stay) return <main className="wrap section"><SectionTitle title="Checkout" />
    <Notice title="Choose a room and dates"><TextLink to="/#booking">Search rooms</TextLink></Notice>
  </main>;
  if (confirmed) return <main className="wrap section"><SectionTitle title="Booking confirmation" /><BookingReceipt booking={confirmed} showToken /></main>;

  return <main className="wrap section"><SectionTitle title="Review your stay" />
    {searchLink}
    <div className="split flow-content">
      <form className="panel form-stack" onSubmit={submit}>
        <h2>Guest details</h2>
        <label>Full name<input value={guest.name} maxLength={120} autoComplete="name" required readOnly={submitting || unresolved}
          onChange={e => setGuest({ ...guest, name: e.target.value })} /></label>
        <label>Email<input type="email" value={guest.email} maxLength={254} autoComplete="email" required readOnly={submitting || unresolved}
          onChange={e => setGuest({ ...guest, email: e.target.value })} /></label>
        <label>Phone (optional)<input type="tel" value={guest.phone} maxLength={32} autoComplete="tel" readOnly={submitting || unresolved}
          onChange={e => setGuest({ ...guest, phone: e.target.value })} /></label>
        <button className="button" disabled={!quote || submitting}>{unresolved ? 'Retry booking' : 'Confirm booking'} <ArrowRight size={17} /></button>
        {submitting && <Waiting title="Submitting your booking…" />}
        {submissionError && <Notice kind="error" title={submissionError.code === 'price_changed' ? 'Price changed' : 'Booking needs attention'}>
          {submissionError.message}
          {submissionError.retryable && ' Retry here to check the same booking request.'}
          {submissionError.code === 'price_changed' && ' Review the updated total before clicking Confirm booking again.'}
        </Notice>}
      </form>
      <aside className="panel summary"><h2>{roomName}</h2><p>{stay.check_in} to {stay.check_out} · {stay.guest_count} guest(s)</p>
        {loading && <Waiting title="Fetching your price…" />}
        {quoteError && <FailedQuery error={quoteError} retry={retry} alternative={searchLink} />}
        {quote && <><BookingTotal data={quote} /><p>Pay at property. No online payment is collected.</p><TextLink to="/policies">Read hotel policies</TextLink></>}
      </aside>
    </div>
  </main>;
}

export function Confirmation() {
  const [state, setState] = useState({ checked: false, booking: null });
  useEffect(() => setState({ checked: true, booking: readConfirmation() }), []);
  return <main className="wrap section">
    <SectionTitle title="Booking confirmation" />
    {!state.checked && <Notice title="Checking this session…" />}
    {state.booking && <BookingReceipt booking={state.booking} showToken />}
    {state.checked && !state.booking && <Notice title="No booking confirmation in this session">Use your reference and private code to look up a saved booking.</Notice>}
    <div className="flow-content"><TextLink to="/booking-lookup">Find a booking</TextLink></div>
  </main>;
}

export function BookingLookup() {
  const [credentials, setCredentials] = useState({ reference: '', lookup_token: '' });
  const [booking, setBooking] = useState(null);
  const [activity, setActivity] = useState('');
  const [error, setError] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const busy = useRef(false);

  async function run(action) {
    if (busy.current) return;
    busy.current = true;
    setActivity(action);
    setError(null);
    try {
      setBooking(await bookingApi[action]({
        reference: credentials.reference.trim(),
        lookup_token: credentials.lookup_token.trim(),
      }));
      setConfirmCancel(false);
    } catch (failure) {
      setError(failure);
    } finally {
      busy.current = false;
      setActivity('');
    }
  }

  function update(field, value) {
    setCredentials({ ...credentials, [field]: value });
    setBooking(null);
    setConfirmCancel(false);
    setError(null);
  }

  return <main className="wrap section"><SectionTitle title="Find a booking" copy="Enter the reference and private lookup code from your confirmation." />
    <form className="panel form-stack narrow" onSubmit={event => { event.preventDefault(); run('lookup'); }}>
      <label>Booking reference<input required autoComplete="off" maxLength={36} readOnly={Boolean(activity)}
        value={credentials.reference} onChange={e => update('reference', e.target.value)} /></label>
      <label>Private lookup code<input required autoComplete="off" maxLength={64} type="password" readOnly={Boolean(activity)}
        value={credentials.lookup_token} onChange={e => update('lookup_token', e.target.value)} /></label>
      <button className="button" disabled={Boolean(activity)}>Find booking <ArrowRight size={17} /></button>
      {activity && <Waiting title={activity === 'cancel' ? 'Cancelling booking…' : 'Looking up booking…'} />}
      {error && <Notice kind="error" title="Unable to complete the request">{error.message}</Notice>}
    </form>
    {booking && <div className="flow-content"><BookingReceipt booking={booking} />
      {booking.status === 'confirmed' && <div className="flow-content">
        {confirmCancel ? <>
          <p>Cancel this reservation and release the room?</p>
          <button className="button" type="button" disabled={Boolean(activity)} onClick={() => run('cancel')}>Yes, cancel booking</button>
        </> : <button className="button" type="button" disabled={Boolean(activity)} onClick={() => setConfirmCancel(true)}>Cancel booking</button>}
      </div>}
    </div>}
  </main>;
}
