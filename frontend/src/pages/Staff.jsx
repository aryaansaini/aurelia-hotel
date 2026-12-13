import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, LogOut } from 'lucide-react';
import { Wordmark } from '../components/Header.jsx';
import { Notice, SectionTitle } from '../components/UI.jsx';
import { links, money } from '../data/hotel.js';
import { bookingApi, staffApi } from '../lib/bookingApi.js';
import { StaffAction, StaffData, StaffLink, StaffTable, useStaffData } from './StaffUI.jsx';
import { ManageHotel } from './StaffManagement.jsx';

const receptionPaths = ['/staff', '/staff/reservations', '/staff/reservations/detail', '/staff/arrivals', '/staff/room-board'];
const labels = { confirmed: 'Confirmed', cancelled: 'Cancelled', checked_in: 'Checked in', checked_out: 'Checked out' };

function StaffLogin({ login, logoutError }) {
  const [values, setValues] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  return <main className="staff-login"><form className="panel form-stack" onSubmit={async event => {
    event.preventDefault();
    setError('');
    setWorking(true);
    try {
      await login(values);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setWorking(false);
    }
  }}>
    <Wordmark /><SectionTitle title="Staff sign in" />
    <label>Username<input autoComplete="username" required maxLength={150} value={values.username}
      onChange={e => setValues({ ...values, username: e.target.value })} /></label>
    <label>Password<input type="password" autoComplete="current-password" required maxLength={256} value={values.password}
      onChange={e => setValues({ ...values, password: e.target.value })} /></label>
    <button className="button" disabled={working}>{working ? 'Signing in…' : 'Sign in'} <ArrowRight size={17} /></button>
    {working && <Notice title="Connecting to the hotel…" >The booking service may take about a minute to start after inactivity.</Notice>}
    {error && <Notice title={error} kind="error" />}
    {logoutError && <Notice title={logoutError} kind="error" />}
    <a href="/">Return to the hotel website</a>
  </form></main>;
}

function ReservationsTable({ rows, navigate, title = 'Reservations' }) {
  return <StaffTable title={title} headings={['Reference', 'Guest', 'Room', 'Arrival', 'Departure', 'Status']}
    rows={rows.map(r => [r.reference,
      <StaffLink to={'/staff/reservations/detail?ref=' + r.reference} navigate={navigate} className="ref-link">{r.reference.slice(0, 8)}</StaffLink>,
      r.guest.name, r.room, r.check_in, r.check_out, labels[r.status]])} />;
}

function quoteFields({ room_type, check_in, check_out, guest_count }) {
  return { room_type, check_in, check_out, guest_count: Number(guest_count) };
}

function WalkIn({ api, onDone }) {
  const catalog = useStaffData(api, 'room-board/');
  const pending = useRef(null);
  const quoteAttempt = useRef(0);
  const [quote, setQuote] = useState(null);
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(false);

  function invalidate(event) {
    if (['room_type', 'check_in', 'check_out', 'guest_count'].includes(event.target.name) && !pending.current) {
      quoteAttempt.current += 1;
      setQuote(null);
      setChecking(false);
      setMessage('');
    }
  }

  async function checkPrice(event) {
    const query = quoteFields(Object.fromEntries(new FormData(event.currentTarget.form)));
    if (!query.check_in || !query.check_out || query.check_out <= query.check_in || query.guest_count < 1) {
      setMessage('Choose valid stay dates and a guest count.');
      return;
    }
    const attempt = ++quoteAttempt.current;
    setChecking(true);
    setQuote(null);
    setMessage('');
    try {
      const result = await bookingApi.quote(query);
      if (attempt === quoteAttempt.current) setQuote({ ...result, query });
    } catch (error) {
      if (attempt === quoteAttempt.current) setMessage(error.message);
    } finally {
      if (attempt === quoteAttempt.current) setChecking(false);
    }
  }

  return <StaffData state={catalog}>{({ rooms, date }) => {
    const types = [...new Map(rooms.filter(room => room.active && room.room_type_active).map(room => [room.room_type, room.room_type_name]))];
    if (!types.length) return <Notice title="No active rooms available to book" />;
    return <StaffAction title="Create walk-in" button={pending.current ? 'Retry booking' : 'Save walk-in'}
      onChange={invalidate} disabled={!quote && !pending.current} fields={[
        { name:'name', label:'Guest name', maxLength:120 }, { name:'email', label:'Guest email', type:'email' },
        { name:'room_type', label:'Room type', value:types[0][0], options:types },
        { name:'check_in', label:'Check-in', type:'date', value:date, min:date },
        { name:'check_out', label:'Check-out', type:'date', min:date },
        { name:'guest_count', label:'Guests', type:'number', min:1, max:20, value:1 },
      ]} beforeButton={<div className="walk-in-quote">
        <button className="button secondary" type="button" onClick={checkPrice} disabled={checking || Boolean(pending.current)}>
          {checking ? 'Checking…' : 'Check price and availability'}
        </button>
        {message && <Notice kind="error" title={message} />}
        {quote && <div role="status"><strong>Pay at property · {money(quote.total)}</strong>
          <dl>{quote.nightly_prices.map(night => <div key={night.date}><dt>{night.date}</dt><dd>{money(night.amount)}</dd></div>)}</dl>
        </div>}
      </div>} submit={async ({ name, email, ...dates }) => {
        const query = quoteFields(dates);
        if (!quote || JSON.stringify(quote.query) !== JSON.stringify(query)) {
          throw new Error('Check the price for these dates before saving.');
        }
        const data = { ...query, guest:{name,email}, expected_total:quote.total };
        const serialized = JSON.stringify(data);
        if (pending.current && pending.current.serialized !== serialized) {
          throw new Error('Retry the original details to resolve the previous booking request before changing them.');
        }
        pending.current ||= { serialized, key:crypto.randomUUID() };
        try {
          const result = await api('walk-ins/', { data, key:pending.current.key });
          pending.current = null;
          return result;
        } catch (error) {
          if (!error.retryable) pending.current = null;
          if (error.code === 'price_changed' || error.code === 'unavailable') {
            setQuote(null);
            setMessage('Inventory or price changed. Check availability again.');
          }
          throw error;
        }
      }} onDone={onDone} />;
  }}</StaffData>;
}

function Reservations({ api, navigate }) {
  const state = useStaffData(api, 'reservations/', 10000);
  const [keyword, setKeyword] = useState('');
  return <><SectionTitle title="Reservations" />
    <label className="narrow">Find reservation<input type="search" value={keyword} onChange={e => setKeyword(e.target.value)} placeholder="Reference, guest or room" /></label>
    <div className="flow-content"><StaffData state={state}>{data => <ReservationsTable navigate={navigate}
      rows={data.reservations.filter(r => [r.reference, r.guest.name, r.room].join(' ').toLowerCase().includes(keyword.trim().toLowerCase()))} />}
    </StaffData></div>
    <div className="flow-content"><WalkIn api={api} onDone={r => navigate('/staff/reservations/detail?ref=' + r.reference)} /></div>
  </>;
}

function ReservationDetail({ api, navigate, reference }) {
  const state = useStaffData(api, 'reservations/' + encodeURIComponent(reference) + '/');
  const board = useStaffData(api, 'room-board/');
  return <><StaffLink to="/staff/reservations" navigate={navigate}>All reservations</StaffLink><SectionTitle title="Reservation details" />
    <StaffData state={state}>{r => {
      const base = 'reservations/' + r.reference + '/';
      const mutation = (path, data) => api(base + path + '/', { data });
      const today = board.data?.date;
      const editable = r.status === 'confirmed' && today && r.check_in >= today;
      const matchingRooms = board.data?.rooms.filter(room => room.active && room.room_type === r.room_type) || [];
      return <>
        <div className="panel details"><h2 className="booking-identifier">{r.reference}</h2><p>{labels[r.status]} · {r.source.replace('_', ' ')}</p>
          <dl>{Object.entries({ Guest:r.guest.name, Email:r.guest.email, Phone:r.guest.phone || '—', Room:r.room,
            Arrival:r.check_in, Departure:r.check_out, Guests:r.guest_count, Total:money(r.total) }).map(([label,value]) =>
            <div key={label}><dt>{label}</dt><dd className="booking-identifier">{value}</dd></div>)}</dl>
        </div>
        <div className="staff-card-grid flow-content">
          {editable && <StaffAction key={'dates-' + r.check_in + r.check_out} title="Amend dates" fields={[
            { name:'check_in', label:'Check-in', type:'date', value:r.check_in, min:today },
            { name:'check_out', label:'Check-out', type:'date', value:r.check_out, min:today },
          ]} submit={data => mutation('amend',data)} onDone={state.reload} />}
          {editable && matchingRooms.length > 0 && <StaffAction key={'room-' + r.room} title="Assign room" fields={[
            { name:'room', label:'Physical room', value:r.room, options:matchingRooms.map(room => [room.number, room.number]) },
          ]} submit={data => mutation('assign',data)} onDone={state.reload} />}
          {r.status === 'confirmed' && today && r.check_in <= today && today < r.check_out && <StaffAction title="Check in guest" fields={[]} button="Check in"
            submit={() => mutation('lifecycle',{action:'check_in'})} onDone={state.reload} />}
          {r.status === 'checked_in' && <StaffAction title="Check out guest" fields={[]} button="Check out"
            confirm="Check out the guest and release unused room nights?" submit={() => mutation('lifecycle',{action:'check_out'})} onDone={state.reload} />}
          {editable && <StaffAction title="Cancel reservation" fields={[]} button="Cancel reservation" confirm="Cancel this reservation?"
            submit={() => mutation('cancel',{})} onDone={state.reload} />}
        </div>
      </>;
    }}</StaffData>
  </>;
}

function Arrivals({ api, navigate }) {
  const state = useStaffData(api, 'schedule/', 10000);
  return <><SectionTitle title="Arrivals & departures" /><StaffData state={state}>{data => <>
    <p>Hotel date: {data.date}</p><h2>Expected arrivals</h2><ReservationsTable rows={data.arrivals} navigate={navigate} title="Arrivals" />
    <h2>Due departures</h2><ReservationsTable rows={data.departures} navigate={navigate} title="Departures" />
  </>}</StaffData></>;
}

function RoomBoard({ api }) {
  const state = useStaffData(api, 'room-board/', 10000);
  return <><SectionTitle title="Room board" /><StaffData state={state}>{data => <div className="staff-card-grid">
    {data.rooms.map(room => <StaffAction key={room.number + room.housekeeping} title={room.number + ' · ' + room.room_type_name}
      fields={[{ name:'housekeeping', label:'Housekeeping', value:room.housekeeping, options:[['clean','Clean'],['dirty','Dirty']] }]}
      button="Update housekeeping" submit={payload => api('rooms/' + encodeURIComponent(room.number) + '/housekeeping/', {method:'PATCH',data:payload})}
      onDone={state.reload} confirm={undefined} />)}
  </div>}</StaffData>
    <StaffData state={state}>{data => <div className="flow-content"><StaffTable title="Room status" headings={['Room','Inventory','Reservation','Housekeeping','Maintenance']}
      rows={data.rooms.map(r => [r.number,r.number,r.active ? 'Active' : 'Inactive',r.occupied ? 'Occupied' : r.reserved ? 'Reserved' : 'Unassigned',
        r.housekeeping,r.maintenance ? 'Blocked today' : 'Clear'])} /></div>}</StaffData>
  </>;
}

function Overview({ api }) {
  const state = useStaffData(api, 'overview/', 10000);
  return <><SectionTitle title="Hotel overview" /><StaffData state={state}>{data => <div className="stats">
    {Object.entries({ 'Arrivals today':data.arrivals, 'Due departures':data.departures, 'Active rooms':data.active_rooms,
      'Occupied rooms':data.occupied_rooms, Occupancy:data.occupancy_percent + '%', 'Confirmed bookings':data.confirmed_bookings,
      'Total booking value':money(data.booking_total) }).map(([label,value]) => <div key={label} className="panel stat"><span>{label}</span><strong>{value}</strong></div>)}
  </div>}</StaffData><p className="flow-content">Booking value includes non-cancelled reservations. It does not represent payments collected.</p></>;
}

export function StaffConsole({ path, search }) {
  const [location, setLocation] = useState(path + search);
  const [session, setSession] = useState(null);
  const [logoutError, setLogoutError] = useState('');
  const token = session?.token;
  const clear = useCallback(() => setSession(null), []);
  const api = useCallback(async (endpoint, options) => {
    try {
      return await staffApi(token, endpoint, options);
    } catch (error) {
      if (error.status === 401) clear();
      throw error;
    }
  }, [token, clear]);

  const navigate = useCallback((to, replace = false) => {
    window.history[replace ? 'replaceState' : 'pushState'](null, '', to);
    setLocation(to);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const onPop = () => setLocation(window.location.pathname + window.location.search);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  if (!session) return <StaffLogin logoutError={logoutError} login={async credentials => {
    const { access_token: token } = await staffApi(null, 'login/', { data:credentials });
    const identity = await staffApi(token, 'session/');
    setLogoutError('');
    setSession({ token, ...identity });
    if (location.split('?')[0].replace(/\/+$/, '') === '/staff/login') navigate('/staff', true);
  }} />;

  const current = location.split('?')[0].replace(/\/+$/, '');
  const admin = session.member.role === 'admin';
  const tabs = links.staff.filter(([, href]) => admin || receptionPaths.includes(href));
  let screen;
  if (current === '/staff' || current === '/staff/login') screen = admin ? <Overview api={api} /> : <Arrivals api={api} navigate={navigate} />;
  else if (current === '/staff/reservations') screen = <Reservations api={api} navigate={navigate} />;
  else if (current === '/staff/reservations/detail') {
    const reference = new URLSearchParams(location.split('?')[1]).get('ref');
    screen = reference ? <ReservationDetail key={reference} api={api} navigate={navigate} reference={reference} />
      : <Notice title="Choose a reservation from the list." />;
  } else if (current === '/staff/arrivals') screen = <Arrivals api={api} navigate={navigate} />;
  else if (current === '/staff/room-board') screen = <RoomBoard api={api} />;
  else if (admin && tabs.some(([, href]) => href === current)) screen = <ManageHotel key={current} path={current} api={api} />;
  else screen = <Notice title="This page is unavailable to your role" kind="error" />;

  return <div className="staff-layout"><aside className="staff-nav"><Wordmark />
    <nav aria-label="Staff navigation">{tabs.map(([label, href]) =>
      <StaffLink key={href} to={href} navigate={navigate} aria-current={href === current ? 'page' : undefined}>{label}</StaffLink>)}</nav>
    <button className="staff-signout" type="button" onClick={async () => {
      try { await api('session/', {method:'DELETE'}); } catch { setLogoutError('Local session closed. The server could not confirm revocation.'); }
      finally { clear(); navigate('/staff/login', true); }
    }}><LogOut size={16} /> Sign out</button>
  </aside><main className="staff-main">
    <div className="staff-context">{session.property.name} · {admin ? 'Hotel Admin' : 'Reception'}</div>
    {screen}
  </main></div>;
}
