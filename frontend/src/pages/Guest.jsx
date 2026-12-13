import React, { useRef, useState } from 'react';
import { ArrowRight, BedDouble, Coffee, ConciergeBell, MapPin, Ruler, Users, Waves } from 'lucide-react';
import BookingForm, { getStay } from '../components/BookingForm.jsx';
import { Notice, Photo, SectionTitle, TextLink } from '../components/UI.jsx';
import { money, photos, rooms } from '../data/hotel.js';

function RoomCard({ room, href, stay }) {
  return <article className="room-card">
    <a href={'/rooms/' + room.slug} aria-label={'View ' + room.name}><Photo name={room.photo} alt={room.alt} /></a>
    <div className="room-body"><div className="room-heading"><h3>{room.name}</h3><span><strong>{money(room.rate)}</strong> / night</span></div>
      <p className="room-specs"><span><Ruler size={16} /> {room.size} m²</span><span><Users size={16} /> Up to {room.capacity}</span><span><BedDouble size={16} /> {room.bed}</span></p>
      <p>{room.description}</p>
      <TextLink to={href || '/rooms/' + room.slug}>{stay ? 'Select room' : 'Explore room'}</TextLink>
    </div>
  </article>;
}

export function Home() {
  return <>
    <section className="hero">
      <Photo name="hero" alt={photos.hero} eager className="hero-image" />
      <div className="wrap hero-inner"><div className="hero-content"><p className="property-location"><MapPin size={15} /> New Delhi, India</p>
        <h1>A quieter stay<br />in Delhi.</h1>
        <p>Settle into thoughtfully appointed rooms, discover Delhi at your own pace and come back to a place that feels yours.</p>
        <a className="hero-link" href="/rooms">Explore rooms &amp; suites <ArrowRight size={17} /></a>
      </div></div>
    </section>
    <div id="booking" className="wrap booking-strip"><BookingForm /></div>
    <section className="wrap section">
      <div className="section-title"><div><h2>Rooms &amp; suites</h2><p>Find the space that suits your stay.</p></div><TextLink to="/rooms">View all rooms</TextLink></div>
      <div className="room-grid">{rooms.map(room => <RoomCard key={room.slug} room={room} />)}</div>
    </section>
    <section className="wrap section feature"><Photo name="dining" alt={photos.dining} /><div><h2>Make yourself at home</h2><p>Ease into breakfast, take a break between outings and let the concierge help you plan the rest of your day.</p><TextLink to="/amenities">Explore amenities</TextLink></div></section>
  </>;
}

export function Rooms() {
  return <main className="wrap section"><SectionTitle title="Rooms & suites" copy="Compare space, bedding and guest capacity before choosing your room." />
    <div className="room-grid">{rooms.map(room => <RoomCard key={room.slug} room={room} />)}</div>
  </main>;
}

export function RoomDetail({ room }) {
  return <main className="wrap section">
    <TextLink to="/rooms">All rooms</TextLink>
    <SectionTitle title={room.name} copy={room.description} />
    <div className="feature detail"><Photo name={room.photo} alt={room.alt} eager /><div>
      <h2>{money(room.rate)} <small>/ night</small></h2><p>{room.size} m² · {room.bed} · Up to {room.capacity} guests</p>
      <BookingForm room={room.slug} />
    </div></div>
  </main>;
}

const amenities = [
  [Coffee, 'Dining', 'Start with breakfast and unwind with a relaxed meal after sightseeing.'],
  [Waves, 'Wellness', 'Leave time for a quiet break between outings. Ask the team about available wellness services.'],
  [ConciergeBell, 'Guest services', 'Get help with local suggestions, transport questions and planning your day.'],
];

export function HotelInfo({ path }) {
  if (path === '/gallery') return <main className="wrap section"><SectionTitle title="Hotel gallery" copy="Explore the rooms and spaces featured in the Aurelia demo." />
    <div className="gallery">{[['hero', photos.hero], ...rooms.map(room => [room.photo, room.alt]), ['dining', photos.dining]].map(([name, alt]) =>
      <figure key={name}><Photo name={name} alt={alt} /><figcaption>{alt}</figcaption></figure>)}</div></main>;
  if (path === '/contact') return <main className="wrap section"><SectionTitle title="Location & contact" copy="Plan a stay in New Delhi, India." />
    <div className="panel contact"><MapPin size={28} /><div><h2>Aurelia Hotel, Delhi</h2><p>Property address, phone and email will be added once confirmed.</p><TextLink to="/booking-lookup">Find a booking</TextLink></div></div></main>;
  return <main className="wrap section"><SectionTitle title="Amenities" copy="Spaces and services for a comfortable stay in Delhi." />
    <div className="feature"><Photo name="dining" alt={photos.dining} eager /><div>{amenities.map(([Icon, title, copy]) => <div key={title} className="amenity"><Icon size={23} /><div><h2>{title}</h2><p>{copy}</p></div></div>)}</div></div>
  </main>;
}

export function Availability({ search }) {
  const stay = getStay(search);
  const query = new URLSearchParams(search);
  const preferred = query.get('room');
  const available = rooms.filter(room => room.capacity >= stay.guests && (!preferred || room.slug === preferred));
  return <main className="wrap section"><SectionTitle title="Room availability" copy="Preview results use sample rates and inventory." /><BookingForm search={search} room={preferred} />
    <div className="flow-content">{!stay.valid ? <Notice title="Choose your stay">Enter your dates and guest count to see the preview.</Notice>
      : !available.length ? <Notice title="No rooms match your search"><TextLink to={'/availability?' + new URLSearchParams({ arrival: stay.arrival, departure: stay.departure, guests: stay.guests })}>Search all rooms</TextLink></Notice>
      : <div className="room-grid">{available.map(room => {
        const params = new URLSearchParams({ arrival: stay.arrival, departure: stay.departure, guests: stay.guests, room: room.slug });
        return <RoomCard key={room.slug} room={room} stay={stay} href={'/checkout?' + params} />;
      })}</div>}</div>
  </main>;
}

export function Checkout({ search }) {
  const stay = getStay(search);
  const room = rooms.find(item => item.slug === new URLSearchParams(search).get('room'));
  if (!room || !stay.valid || stay.guests > room.capacity) return <main className="wrap section"><SectionTitle title="Checkout" /><Notice title="Choose a room and dates"><TextLink to="/#booking">Search rooms</TextLink></Notice></main>;
  return <main className="wrap section"><SectionTitle title="Review your stay" copy="Demo checkout. Use sample details only." />
    <div className="split">
      <form className="panel form-stack" onSubmit={event => {
        event.preventDefault();
        window.location.assign('/confirmation');
      }}>
        <h2>Guest details</h2><label>Sample guest name<input placeholder="Demo Guest" required /></label>
        <label>Sample email<input type="email" placeholder="guest@example.com" required /></label>
        <label className="checkbox"><input type="checkbox" required /> I understand this is a demo reservation.</label>
        <button className="button">Preview confirmation <ArrowRight size={17} /></button>
      </form>
      <aside className="panel summary"><h2>{room.name}</h2><p>{stay.arrival} → {stay.departure} · {stay.guests} guest(s)</p>
        <dl><div><dt>{money(room.rate)} × {stay.nights} night(s)</dt><dd>{money(room.rate * stay.nights)}</dd></div>
          <div><dt>Demo fees</dt><dd>{money(0)}</dd></div><div className="total"><dt>Total</dt><dd>{money(room.rate * stay.nights)}</dd></div></dl>
        <p>Pay at property · No payment is collected in this preview.</p>
      </aside>
    </div>
  </main>;
}

export function Confirmation() {
  return <main className="wrap section"><SectionTitle title="Booking confirmation preview" />
    <Notice title="Sample reference: AUR-DEMO-1042">This example illustrates the confirmation screen. Rooms and payments are unaffected.</Notice>
    <div className="flow-content"><TextLink to="/booking-lookup">Preview booking lookup</TextLink></div>
  </main>;
}

export function BookingLookup() {
  const [state, setState] = useState('idle');
  const codeField = useRef(null);
  return <main className="wrap section"><SectionTitle title="Find a booking" copy="Use the private lookup code from your confirmation. For this prototype, try AURELIA-DEMO." />
    <form className="panel form-stack narrow" onSubmit={event => {
      event.preventDefault();
      const code = codeField.current.value.trim();
      setState('loading');
      setTimeout(() => setState(code === 'AURELIA-DEMO' ? 'found' : 'empty'), 450);
    }}>
      <label>Private lookup code<input required ref={codeField} autoComplete="off" placeholder="Enter lookup code" /></label>
      <button className="button" disabled={state === 'loading'}>Find booking <ArrowRight size={17} /></button>
      {state === 'loading' && <Notice title="Looking up booking…" />}
      {state === 'found' && <Notice title="AUR-DEMO-1042 · Confirmed">Sample reservation · Deluxe Room · Pay at property</Notice>}
      {state === 'empty' && <Notice title="No matching demo booking" kind="error">Check your code and try again.</Notice>}
    </form>
  </main>;
}
