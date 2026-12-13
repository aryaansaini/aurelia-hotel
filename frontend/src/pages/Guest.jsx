import React from 'react';
import { ArrowRight, BedDouble, Coffee, ConciergeBell, MapPin, Ruler, Users, Waves } from 'lucide-react';
import BookingForm from '../components/BookingForm.jsx';
import { Photo, SectionTitle, TextLink } from '../components/UI.jsx';
import { money, photos, rooms } from '../data/hotel.js';

export function RoomCard({ room, href, stay, detailHref }) {
  return <article className="room-card">
    <a href={detailHref || href || '/rooms/' + room.slug} aria-label={'View ' + room.name}><Photo name={room.photo} alt={room.alt} /></a>
    <div className="room-body"><div className="room-heading"><h3>{room.name}</h3>{stay && <span><strong>{money(room.total)}</strong> / stay</span>}</div>
      <p className="room-specs">{room.size && <span><Ruler size={16} /> {room.size} m²</span>}<span><Users size={16} /> Up to {room.capacity}</span>{room.bed && <span><BedDouble size={16} /> {room.bed}</span>}</p>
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

export function RoomDetail({ room, search }) {
  return <main className="wrap section">
    <TextLink to="/rooms">All rooms</TextLink>
    <SectionTitle title={room.name} copy={room.description} />
    <div className="feature detail"><Photo name={room.photo} alt={room.alt} eager /><div>
      <h2>Check your dates</h2><p>{room.size} m² · {room.bed} · Up to {room.capacity} guests</p>
      <BookingForm room={room.slug} search={search} />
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
