import React, { useState } from 'react';
import { ArrowRight, BedDouble, CalendarDays, Coffee, ConciergeBell, Mail, MapPin, Navigation, Phone, Ruler, TrainFront, Users, Waves } from 'lucide-react';
import BookingForm from '../components/BookingForm.jsx';
import RoomGallery, { RoomCover } from '../components/RoomGallery.jsx';
import { Notice, Photo, SectionTitle, TextLink } from '../components/UI.jsx';
import { demoLocation, guestContact, mapDirectionsUrl, mapEmbedUrl, money, photos, rooms } from '../data/hotel.js';
import { trackPixel } from '../lib/metaPixel.js';
import { bookingApi } from '../lib/bookingApi.js';
import useBookingQuery from '../lib/useBookingQuery.js';

const fetchCatalog = (_, signal) => bookingApi.rooms(signal);
const roomUrl = slug => rooms.some(room => room.slug === slug)
  ? '/rooms/' + slug : '/rooms?' + new URLSearchParams({ room: slug });
const withPresentation = room => {
  const sample = rooms.find(item => item.slug === room.slug);
  return { photo: 'hero', alt: photos.hero, ...sample, ...room, size: room.size ?? sample?.size, bed: room.bed || sample?.bed };
};

export function RoomCard({ room, href, stay, detailHref, heading = 'h2' }) {
  const Heading = heading;
  return <article className="room-card">
    <a href={detailHref || href || roomUrl(room.slug)} aria-label={'View ' + room.name}><RoomCover room={room} /></a>
    <div className="room-body"><div className="room-heading"><Heading>{room.name}</Heading>{stay ? <span><strong>{money(room.total)}</strong> / stay</span> : room.base_rate != null && <span>From <strong>{money(room.base_rate)}</strong> / night</span>}</div>
      <p className="room-specs">{room.size && <span><Ruler size={16} /> {room.size} m²</span>}<span><Users size={16} /> Up to {room.capacity}</span>{room.bed && <span><BedDouble size={16} /> {room.bed}</span>}</p>
      <p>{room.description}</p>
      {stay && <p className="availability-count">{room.available_rooms} {room.available_rooms === 1 ? 'room' : 'rooms'} available for these dates</p>}
      <TextLink to={href || roomUrl(room.slug)}>{stay ? 'Select room' : 'Explore room'}</TextLink>
    </div>
  </article>;
}

export function Home() {
  return <>
    <section className="hero">
      <Photo name="hero" alt={photos.hero} eager className="hero-image" sizes="(max-width: 680px) 100vw, 66vw" />
      <div className="wrap hero-inner"><div className="hero-content"><p className="property-location"><MapPin size={15} /> New Delhi, India</p>
        <h1>Stay a little<br />slower in Delhi.</h1>
        <p>Thoughtfully appointed rooms and an unhurried base for exploring the capital.</p>
        <div className="hero-actions"><a className="button hero-book" href="#booking">Check availability <CalendarDays size={17} /></a><a className="hero-link" href="/rooms">Explore rooms &amp; suites <ArrowRight size={17} /></a></div>
      </div></div>
    </section>
    <section id="booking" aria-label="Plan your stay" className="wrap booking-strip"><BookingForm /></section>
    <section className="wrap section">
      <div className="section-title"><div><h2>Rooms &amp; suites</h2><p>Find the space that suits your stay.</p></div><TextLink to="/rooms">View all rooms</TextLink></div>
      <CatalogGrid featured />
    </section>
    <section className="experience-band"><div className="wrap feature">
      <Photo name="dining" alt={photos.dining} sizes="(max-width: 680px) 92vw, 48vw" /><div><h2>Make yourself at home</h2><p>Ease into breakfast, take a break between outings and let the concierge help you plan the rest of your day.</p><TextLink to="/amenities">Explore amenities</TextLink></div>
    </div></section>
    <section className="wrap location-teaser"><div><p className="location-kicker"><MapPin size={16} aria-hidden="true" /> Central Delhi</p>
      <h2>Discover Connaught Place</h2><p>Explore the area around our demo location and plan your route.</p></div>
      <TextLink to="/contact">Location &amp; directions</TextLink>
    </section>
  </>;
}

function CatalogGrid({ featured = false }) {
  const { data, error, retry } = useBookingQuery('rooms', fetchCatalog);
  const items = data ? data.rooms.map(withPresentation) : rooms;
  const visible = featured ? items.slice(0, 3) : items;
  return <>
    {error && !featured && <Notice kind="error" title="Live room prices are unavailable">
      Published room details are still available. <button className="button" type="button" onClick={retry}>Retry prices</button>
    </Notice>}
    {visible.length ? <div className="room-grid">{visible.map(room => <RoomCard key={room.slug} room={room} heading={featured ? 'h3' : 'h2'} />)}</div>
      : <Notice title="No room types are open for booking" />}
  </>;
}

export function CatalogRoom({ slug, search, fallback }) {
  const { data, error, retry } = useBookingQuery('rooms', fetchCatalog);
  const room = data?.rooms.find(item => item.slug === slug);
  if (room) return <RoomDetail room={withPresentation(room)} search={search} />;
  if (!data && fallback) return <RoomDetail room={fallback} search={search} />;
  return <main className="wrap section">
    {error ? <Notice title="Unable to load this room" kind="error"><p>{error.message}</p><button className="button" type="button" onClick={retry}>Retry</button></Notice>
      : <Notice title={data ? 'This room is unavailable' : 'Loading room details…'} />}
    <TextLink to="/rooms">All rooms</TextLink>
  </main>;
}

export function Rooms({ search }) {
  const slug = new URLSearchParams(search).get('room');
  if (slug) return <CatalogRoom slug={slug} search={search} />;
  return <main className="wrap section"><SectionTitle title="Rooms & suites" copy="Compare space, bedding and guest capacity before choosing your room." />
    <CatalogGrid />
  </main>;
}

export function RoomDetail({ room, search }) {
  return <main className="wrap section">
    <TextLink to="/rooms">All rooms</TextLink>
    <SectionTitle title={room.name} copy={room.description} />
    <div className="feature detail"><RoomGallery room={room} /><div>
      <h2>Check your dates</h2><p>{[room.size && room.size + ' m²', room.bed, 'Up to ' + room.capacity + ' guests'].filter(Boolean).join(' · ')}</p>
      {room.base_rate != null && <p className="room-rate">From {money(room.base_rate)} per night. Your quote uses the rates for your dates.</p>}
      {room.amenities && <p><strong>Amenities:</strong> {room.amenities}</p>}
      <BookingForm room={room.slug} search={search} />
      <TextLink to="/policies">Read hotel policies</TextLink>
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
  if (path === '/contact') return <Location />;
  return <main className="wrap section"><SectionTitle title="Amenities" copy="Spaces and services for a comfortable stay in Delhi." />
    <div className="feature"><Photo name="dining" alt={photos.dining} eager sizes="(max-width: 680px) 92vw, 48vw" /><div>{amenities.map(([Icon, title, copy]) => <div key={title} className="amenity"><Icon size={23} /><div><h2>{title}</h2><p>{copy}</p></div></div>)}</div></div>
  </main>;
}


function Location() {
  const [showMap, setShowMap] = useState(false);
  return <main className="wrap section">
    <SectionTitle title="Contact & directions" copy="Get in touch about a stay or explore the demo location in Central Delhi." />
    <div className="contact-channels" aria-label="Hotel contact details">
      <div className="panel contact-channel"><Mail size={22} aria-hidden="true" /><div><h2>Email reservations</h2>
        {guestContact.email ? <a href={'mailto:' + guestContact.email} onClick={() => trackPixel('Contact')}>{guestContact.email}</a> : <><p>reservations@aurelia.example</p><small>Demo email</small></>}
      </div></div>
      <div className="panel contact-channel"><Phone size={22} aria-hidden="true" /><div><h2>Call the hotel</h2>
        {guestContact.phone ? <a href={guestContact.phoneHref} onClick={() => trackPixel('Contact')}>{guestContact.phone}</a> : <><p>+91 11 XXXX XXXX</p><small>Demo phone</small></>}
      </div></div>
    </div>
    <div className="location-grid">
      <div className="panel location-card">
        <p className="location-kicker"><MapPin size={16} aria-hidden="true" /> Demo map location</p>
        <h2>{demoLocation.landmark}</h2>
        <address>{demoLocation.street}<br />{demoLocation.cityLine}</address>
        <p>The pin marks a public landmark for this demo. Aurelia’s hotel address is pending confirmation.</p>
        <div className="location-transit"><TrainFront size={20} aria-hidden="true" /><div><strong>Nearest metro to the map pin</strong><span>{demoLocation.metro}</span></div></div>
        <a className="button" href={mapDirectionsUrl} target="_blank" rel="noopener noreferrer">
          <Navigation size={17} aria-hidden="true" /> Get directions
        </a>
        <div className="location-lookup"><TextLink to="/booking-lookup">Find a booking</TextLink></div>
      </div>
      <div className="location-map">
        {showMap ? <iframe title="Google Map of Jantar Mantar, Aurelia demo location" src={mapEmbedUrl}
          loading="lazy" referrerPolicy="no-referrer" allowFullScreen /> :
          <div className="location-map-placeholder">
            <MapPin size={38} aria-hidden="true" />
            <p>Loading this map connects to Google Maps.</p>
            <button className="button" type="button" onClick={() => setShowMap(true)}>Load Google Map</button>
          </div>}
        <a className="location-map-link" href={mapDirectionsUrl} target="_blank" rel="noopener noreferrer">Open in Google Maps <ArrowRight size={15} aria-hidden="true" /></a>
      </div>
    </div>
  </main>;
}
