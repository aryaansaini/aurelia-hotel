import React, { useState } from 'react';
import { ArrowRight, BedDouble, CalendarDays, ClipboardList, DoorOpen, LayoutDashboard, Settings, Users } from 'lucide-react';
import { Wordmark } from '../components/Header.jsx';
import { Notice, SectionTitle, TextLink } from '../components/UI.jsx';
import { links, money, rooms } from '../data/hotel.js';

const icons = [LayoutDashboard, ClipboardList, CalendarDays, DoorOpen, BedDouble, Users, Settings];
const reservations = [
  { ref: 'AUR-DEMO-1042', guest: 'Sample Guest A', room: 'Deluxe Room', arrival: '14 Dec 2026', departure: '16 Dec 2026', status: 'Confirmed' },
  { ref: 'AUR-DEMO-1043', guest: 'Sample Guest B', room: 'Premier Suite', arrival: '13 Dec 2026', departure: '14 Dec 2026', status: 'Checked in' },
  { ref: 'AUR-DEMO-1044', guest: 'Sample Guest C', room: 'Royal Residence', arrival: '14 Dec 2026', departure: '17 Dec 2026', status: 'Confirmed' },
];

function StaffTable({ caption, headings, rows }) {
  return <div className="table-scroll" role="region" aria-label={caption} tabIndex={0}>
    <table><caption className="sr-only">{caption}</caption><thead><tr>{headings.map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>{rows.map(([key, ...cells]) => <tr key={key}>{cells.map((value, i) => <td key={headings[i]}>{value}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}

function Badge({ children }) {
  return <span className={'badge ' + children.toLowerCase().replaceAll(' ', '-')}>{children}</span>;
}

function ReservationsTable({ data, label = 'Reservations' }) {
  if (!data.length) return <Notice title="No reservations match">Update your search or status filter.</Notice>;
  return <StaffTable caption={label} headings={['Reference', 'Guest', 'Room type', 'Arrival', 'Departure', 'Status']}
    rows={data.map(r => [r.ref, <a className="ref-link" href={'/staff/reservations/detail?ref=' + r.ref}>{r.ref}</a>, r.guest, r.room, r.arrival, r.departure, <Badge>{r.status}</Badge>])} />;
}

function Reservations() {
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState('');
  const filtered = reservations.filter(r => (!status || r.status === status) &&
    [r.ref, r.guest, r.room].join(' ').toLowerCase().includes(keyword.trim().toLowerCase()));
  return <><SectionTitle title="Reservations" copy="Search and review sample hotel bookings." />
    <div className="filters"><label>Find reservation<input type="search" placeholder="Reference, guest or room" value={keyword} onChange={e => setKeyword(e.target.value)} /></label>
      <label>Status<select value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option><option>Confirmed</option><option>Checked in</option></select></label>
    </div><ReservationsTable data={filtered} /></>;
}

function ReservationDetail({ search }) {
  const reservation = reservations.find(r => r.ref === new URLSearchParams(search).get('ref'));
  return <><TextLink to="/staff/reservations">All reservations</TextLink><SectionTitle title="Reservation details" />
    {reservation ? <div className="panel details"><h2>{reservation.ref}</h2><Badge>{reservation.status}</Badge>
      <dl>{Object.entries({ Guest: reservation.guest, 'Room type': reservation.room, Arrival: reservation.arrival, Departure: reservation.departure, Payment: 'Pay at property' }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </div> : <Notice title="Choose a sample reservation">Open a reference from the reservation list.</Notice>}</>;
}

function Arrivals() {
  return <><SectionTitle title="Arrivals & departures" copy="Sample front desk schedule for 14 December 2026." />
    <h2>Arrivals</h2><ReservationsTable data={reservations.filter(r => r.arrival === '14 Dec 2026')} label="Arrivals" />
    <h2>Departures</h2><ReservationsTable data={reservations.filter(r => r.departure === '14 Dec 2026')} label="Departures" /></>;
}

const units = [
  ['101', 'Deluxe Room', 'Available', 'Clean'], ['102', 'Deluxe Room', 'Occupied', 'Clean'],
  ['201', 'Premier Suite', 'Available', 'Dirty'], ['202', 'Premier Suite', 'Reserved', 'Clean'],
  ['301', 'Royal Residence', 'Maintenance', 'Clean'], ['302', 'Royal Residence', 'Available', 'Clean'],
];

function RoomBoard() {
  const [status, setStatus] = useState('');
  const visible = units.filter(unit => !status || unit[2] === status);
  return <><SectionTitle title="Room board" copy="Room availability and housekeeping for the demo property." />
    <div className="filters"><label>Room status<select value={status} onChange={e => setStatus(e.target.value)}><option value="">All rooms</option>{['Available', 'Occupied', 'Reserved', 'Maintenance'].map(s => <option key={s}>{s}</option>)}</select></label></div>
    <div className="board">{visible.map(([number, room, state, cleaning]) => <article className="panel" key={number}><h2>{number}</h2><p>{room}</p><div className="badges"><Badge>{state}</Badge><Badge>{cleaning}</Badge></div></article>)}</div>
  </>;
}

function Overview() {
  return <><SectionTitle title="Hotel overview" copy="Front desk snapshot · 14 December 2026" />
    <div className="stats">{[['Arrivals', 2, '/staff/arrivals'], ['Departures', 1, '/staff/arrivals'],
      ['Available rooms', 3, '/staff/room-board'], ['Reservations', 3, '/staff/reservations']].map(([label, count, path]) =>
      <a className="panel stat" href={path} key={label}><span>{label}</span><strong>{count}</strong></a>)}</div>
    <div className="section-title staff-subtitle"><h2>Recent reservations</h2><TextLink to="/staff/reservations">View all</TextLink></div><ReservationsTable data={reservations} />
  </>;
}

function Rates() {
  return <><SectionTitle title="Rates & inventory" copy="Sample nightly rates and physical room counts." />
    <StaffTable caption="Rates and inventory" headings={['Room type', 'Nightly rate', 'Physical rooms', 'Guest capacity']}
      rows={rooms.map(r => [r.slug, r.name, money(r.rate), units.filter(unit => unit[1] === r.name).length, r.capacity])} /></>;
}

function Team() {
  return <><SectionTitle title="Team" copy="Example hotel roles and their responsibilities." />
    <StaffTable caption="Demo team" headings={['Name', 'Role', 'Access']}
      rows={[['admin', 'Demo Admin', 'Hotel Admin', 'Bookings, rates, rooms and team'], ['reception', 'Demo Reception', 'Reception', 'Reservations and front desk']]} /></>;
}

function HotelSettings() {
  return <><SectionTitle title="Settings" copy="Demo property configuration." />
    <div className="panel details"><dl>{Object.entries({ Property: 'Aurelia Hotel', Location: 'Delhi, India', Timezone: 'Asia/Kolkata', Currency: 'INR', 'Payment method': 'Pay at property' }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <p>BookingHours Channel Manager and PMS integration can be added on request.</p></div></>;
}

export function StaffLogin() {
  return <main className="staff-login"><div className="panel form-stack"><Wordmark /><SectionTitle title="Staff sign in" copy="Demo console with synthetic hotel records." />
    <label>Demo email<input type="email" readOnly value="staff@example.com" /></label>
    <label>Demo password<input type="password" readOnly value="preview-only" /></label>
    <a className="button" href="/staff">Open staff preview <ArrowRight size={17} /></a><TextLink to="/">Return to the hotel website</TextLink>
  </div></main>;
}

const staffPages = {
  '/staff': Overview, '/staff/reservations': Reservations, '/staff/reservations/detail': ReservationDetail,
  '/staff/arrivals': Arrivals, '/staff/room-board': RoomBoard, '/staff/rates': Rates, '/staff/team': Team, '/staff/settings': HotelSettings,
};

export function StaffConsole({ path, search }) {
  const Page = staffPages[path];
  if (!Page) return null;
  return <div className="staff-layout"><aside className="staff-nav"><Wordmark />
    <nav aria-label="Staff navigation">{links.staff.map(([label, href], index) => {
      const Icon = icons[index];
      const selected = href === path || (href !== '/staff' && path.startsWith(href + '/'));
      return <a key={href} href={href} aria-current={selected ? 'page' : undefined}><Icon size={18} /> {label}</a>;
    })}</nav><a className="staff-exit" href="/staff/login">Exit preview</a>
  </aside><main className="staff-main"><div className="staff-context">Aurelia Hotel · Demo workspace</div><Page search={search} /></main></div>;
}
