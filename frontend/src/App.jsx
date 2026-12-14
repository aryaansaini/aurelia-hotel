import React from 'react';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import { TextLink, SectionTitle } from './components/UI.jsx';
import { rooms } from './data/hotel.js';
import { allPaths } from './routes.js';
import { CatalogRoom, Home, HotelInfo, Rooms } from './pages/Guest.jsx';
import { Availability, BookingLookup, Checkout, Confirmation } from './pages/Booking.jsx';
import Policies, { Privacy, Terms } from './pages/Policies.jsx';
import { StaffConsole } from './pages/Staff.jsx';

const guestPages = {
  '/': () => <main><Home /></main>,
  '/rooms': Rooms,
  '/availability': Availability,
  '/checkout': Checkout,
  '/confirmation': Confirmation,
  '/booking-lookup': BookingLookup,
  '/amenities': HotelInfo,
  '/gallery': HotelInfo,
  '/contact': HotelInfo,
  '/policies': Policies, '/privacy': Privacy, '/terms': Terms,
};

function Unavailable() {
  return <main className="wrap section"><SectionTitle title="Page unavailable" /><p>This page may have moved or the address may be incorrect.</p><div className="location-lookup"><TextLink to="/">Return to Aurelia Hotel</TextLink></div><TextLink to="/rooms">Browse rooms</TextLink></main>;
}

export default function App({ path, search = '' }) {
  if (path.startsWith('/staff') && allPaths.includes(path)) return <StaffConsole path={path} search={search} />;

  const room = rooms.find(item => path === '/rooms/' + item.slug);
  const Page = Object.hasOwn(guestPages, path) ? guestPages[path] : Unavailable;
  return <><Header path={path} />{room ? <CatalogRoom slug={room.slug} fallback={room} search={search} /> : <Page path={path} search={search} />}<Footer /></>;
}
