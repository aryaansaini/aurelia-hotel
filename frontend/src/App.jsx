import React from 'react';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import { TextLink, SectionTitle } from './components/UI.jsx';
import { rooms } from './data/hotel.js';
import { allPaths } from './routes.js';
import { Availability, BookingLookup, Checkout, Confirmation, Home, HotelInfo, RoomDetail, Rooms } from './pages/Guest.jsx';
import { StaffConsole, StaffLogin } from './pages/Staff.jsx';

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
};

function Unavailable() {
  return <main className="wrap section"><SectionTitle title="Page unavailable" /><TextLink to="/">Return to Aurelia Hotel</TextLink></main>;
}

export default function App({ path, search = '' }) {
  if (path === '/staff/login') return <StaffLogin />;
  if (path.startsWith('/staff') && allPaths.includes(path)) return <StaffConsole path={path} search={search} />;

  const room = rooms.find(item => path === '/rooms/' + item.slug);
  const Page = Object.hasOwn(guestPages, path) ? guestPages[path] : Unavailable;
  return <><Header path={path} />{room ? <RoomDetail room={room} /> : <Page path={path} search={search} />}<Footer /></>;
}
