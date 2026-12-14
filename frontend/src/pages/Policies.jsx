import React from 'react';
import { SectionTitle, TextLink } from '../components/UI.jsx';

export default function Policies() {
  return <main className="wrap section">
    <SectionTitle title="Hotel policies" copy="Booking and stay information for the Aurelia demo." />
    <div className="policy-grid">
      <section className="panel"><h2>Reservations & payment</h2>
        <p>Choose dates and a room, then review your INR quote. Your confirmed booking reference identifies your reservation. Payment is due at the property. This demo does not collect online payment.</p>
      </section>
      <section className="panel"><h2>Arrival & departure</h2>
        <p>Stay dates are based on India Standard Time. The departure date is excluded from the nightly charge. Contact the property to confirm arrival times, identification requirements or special requests before travel.</p>
      </section>
      <section className="panel"><h2>Changes & cancellations</h2>
        <p>Use your booking reference and private lookup code to view your reservation or cancel an eligible confirmed booking. Contact the property for changes or help with a booking already checked in.</p>
        <TextLink to="/booking-lookup">Find a booking</TextLink>
      </section>
      <section className="panel"><h2>Guest information</h2>
        <p>Booking details are used to manage reservations and assist at the front desk. Keep your private lookup code confidential. Use sample guest details when testing this demo.</p>
        <TextLink to="/contact">Contact & directions</TextLink>
      </section>
    </div>
  </main>;
}
