import { rooms, links } from './data/hotel.js';

const publicPages = {
  '/privacy': ['Privacy Policy | Aurelia Hotel', 'Learn what Aurelia stores for bookings and staff access, and how optional Meta Pixel and Google Maps are loaded.'],
  '/terms': ['Terms of Use | Aurelia Hotel', 'Read the terms for using the Aurelia hotel demonstration and its pay-at-property booking flow.'],
  '/policies': ['Hotel Policies | Aurelia Hotel', 'Read Aurelia’s demo booking, payment, cancellation and privacy information.'],
  '/': ['Aurelia Hotel, Delhi | Rooms & Suites', 'Explore Aurelia Hotel in Delhi, browse rooms and suites, and plan a pay-at-property stay.'],
  '/rooms': ['Rooms & Suites | Aurelia Hotel, Delhi', 'Compare Aurelia Hotel’s Deluxe Room, Premier Suite and Royal Residence by size and capacity, then check live rates for your dates.'],
  '/amenities': ['Hotel Amenities | Aurelia Hotel, Delhi', 'Explore the dining, wellness and guest services featured at Aurelia Hotel in Delhi.'],
  '/gallery': ['Hotel Gallery | Aurelia Hotel, Delhi', 'Explore photographs of the guest rooms, hotel exterior and dining spaces at Aurelia Hotel.'],
  '/contact': ['Contact & Directions | Aurelia Hotel, Delhi', 'Explore the Aurelia demo location in Connaught Place, New Delhi, with a Google Map and directions.'],
  ...Object.fromEntries(rooms.map(room => ['/rooms/' + room.slug, [
    room.name + ' | Aurelia Hotel, Delhi', room.description,
  ]])),
};

const privatePages = {
  '/availability': 'Room availability', '/checkout': 'Checkout', '/confirmation': 'Booking confirmation',
  '/booking-lookup': 'Find a booking', '/staff/login': 'Staff sign in',
  '/staff/reservations/detail': 'Reservation details',
  ...Object.fromEntries(links.staff.map(([label, path]) => [path, label])),
};

export const publicPaths = Object.keys(publicPages);
export const allPaths = [...publicPaths, ...Object.keys(privatePages)];
export const isStaffPath = path => path.startsWith('/staff') && allPaths.includes(path);
export const normalizePath = path => path.replace(/\/+$/, '') || '/';

export function getMetadata(path) {
  const page = publicPages[path];
  if (Array.isArray(page)) return { title: page[0], description: page[1], public: true };
  const label = Object.hasOwn(privatePages, path) ? privatePages[path] : 'Page unavailable';
  return { title: label + ' | Aurelia Hotel', description: 'Aurelia Hotel', public: false };
}
