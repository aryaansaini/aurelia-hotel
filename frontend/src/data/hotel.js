export const rooms = [
  { slug: 'deluxe-room', name: 'Deluxe Room', photo: 'deluxe', alt: 'Deluxe room with a neatly made bed and warm bedside lighting', rate: 8500, size: 32, capacity: 2, bed: 'King bed', description: 'A quiet retreat with soft linens, warm finishes and space to unwind after a day in Delhi.' },
  { slug: 'premier-suite', name: 'Premier Suite', photo: 'suite', alt: 'Premier suite with a bed, seating and soft natural light', rate: 14500, size: 48, capacity: 3, bed: 'King bed', description: 'Settle into a generous suite with a separate seating area and room for a slower morning.' },
  { slug: 'royal-residence', name: 'Royal Residence', photo: 'residence', alt: 'Spacious guest room with a king bed and lounge chairs', rate: 24000, size: 72, capacity: 4, bed: 'King bed + daybed', description: 'A spacious residence for longer stays, with an inviting lounge and room to spread out.' },
];

export const photos = {
  hero: 'Hotel exterior surrounded by greenery',
  dining: 'Dining room with warmly lit tables',
};

export const money = amount => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(amount);

export const links = {
  guest: [
    ['Rooms & suites', '/rooms'], ['Amenities', '/amenities'],
    ['Gallery', '/gallery'], ['Contact', '/contact'],
  ],
  staff: [
    ['Overview', '/staff'], ['Reservations', '/staff/reservations'],
    ['Arrivals & departures', '/staff/arrivals'], ['Room board', '/staff/room-board'],
    ['Rates & inventory', '/staff/rates'], ['Team', '/staff/team'], ['Guest records', '/staff/guests'],
    ['Audit history', '/staff/audit'], ['Settings', '/staff/settings'],
  ],
};

export const demoLocation = {
  landmark: 'Jantar Mantar',
  street: 'Sansad Marg, Connaught Place',
  cityLine: 'New Delhi, Delhi 110001, India',
  metro: 'Patel Chowk',
};

const landmarkAddress = [demoLocation.landmark, demoLocation.street, demoLocation.cityLine].join(', ');
export const mapEmbedUrl = 'https://www.google.com/maps?' + new URLSearchParams({ q: landmarkAddress, z: 16, output: 'embed' });
export const mapDirectionsUrl = 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: 1, destination: landmarkAddress });


const publicEmail = import.meta.env.VITE_HOTEL_EMAIL?.trim();
const publicPhone = import.meta.env.VITE_HOTEL_PHONE?.trim();
const phoneDigits = publicPhone?.replace(/[\s()-]/g, '');

export const guestContact = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(publicEmail || '') ? publicEmail : null,
  phone: /^\+[1-9]\d{7,14}$/.test(phoneDigits || '') ? publicPhone : null,
  phoneHref: /^\+[1-9]\d{7,14}$/.test(phoneDigits || '') ? 'tel:' + phoneDigits : null,
};
