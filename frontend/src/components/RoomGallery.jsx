import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Photo } from './UI.jsx';
import { roomPhotoUrl } from '../lib/bookingApi.js';

export function RoomCover({ room }) {
  const url = room.photos?.map(roomPhotoUrl).find(Boolean);
  return url ? <img src={url} alt={room.name} loading="lazy" decoding="async" />
    : <Photo name={room.photo} alt={room.alt} />;
}

export default function RoomGallery({ room }) {
  const track = useRef(null);
  const images = room.photos?.map(roomPhotoUrl).filter(Boolean) || [];
  const slides = images.length
    ? images.map((url, index) => ({ url, alt: room.name + ' · photo ' + (index + 1) }))
    : [
      { name: room.photo, alt: room.alt },
      { name: 'hero', alt: 'Demo hotel exterior' },
      { name: 'dining', alt: 'Demo hotel dining area' },
    ].filter((photo, index, all) => all.findIndex(item => item.name === photo.name) === index);

  function move(direction) {
    track.current.scrollBy({ left: direction * track.current.clientWidth });
  }

  return <section className="room-gallery" aria-label={room.name + ' photo gallery'}>
    <div className="room-gallery-track" ref={track} tabIndex={0} aria-label="Room photos, scroll horizontally">
      {slides.map(({ url, name, alt }, index) => <figure key={url || name}>
        {url ? <img src={url} alt={alt} loading={index ? 'lazy' : 'eager'} decoding="async" />
          : <Photo name={name} alt={alt} eager={index === 0} sizes="(max-width: 680px) 92vw, 48vw" />}
        {!images.length && <figcaption>{index === 0 ? 'Demo image' : alt}</figcaption>}
      </figure>)}
    </div>
    {slides.length > 1 && <div className="room-gallery-controls">
      <small>Swipe or use the arrows</small>
      <button type="button" aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft size={19} /></button>
      <button type="button" aria-label="Next photo" onClick={() => move(1)}><ChevronRight size={19} /></button>
    </div>}
  </section>;
}
