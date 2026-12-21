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

export function Privacy() {
  return <main className="wrap section">
    <SectionTitle title="Privacy policy" copy="How the Aurelia demonstration handles information." />
    <div className="policy-grid">
      <section className="panel"><h2>Reservations</h2>
        <p>The booking form collects the guest name, email, phone number, stay dates, room selection and guest count. The reservation system stores these details for booking and front desk operations. The confirmation is stored in the current browser tab’s session storage so you can reopen it during that session.</p>
      </section>
      <section className="panel"><h2>Staff and administration</h2>
        <p>Staff accounts use a username and a protected password. The system records staff actions and sign-in attempts for operational and security purposes. The administration area uses cookies for sign-in and request protection.</p>
      </section>
      <section className="panel"><h2>Third-party services</h2>
        <p>If the operator configures Meta Pixel, it loads on selected public hotel pages only after you allow optional marketing tracking. Meta may receive browser, cookie, page URL and campaign attribution information, and events for page views, room views, availability searches and contact link clicks. We do not explicitly send guest form details, stay dates, private booking references or lookup codes to Meta. You can decline or change your choice using Marketing privacy settings. Booking works without marketing tracking. If you load the map or follow a directions link, Google receives a request from your browser and processes it under Google’s own privacy terms.</p>
      </section>
      <section className="panel"><h2>Retention and requests</h2>
        <p>The operator’s identity, retention periods and privacy contact are pending confirmation before public launch. Use sample details in the demo. Contact the operator to request access, correction or deletion once its contact details are published.</p>
        <TextLink to="/contact">Contact details</TextLink>
      </section>
    </div>
  </main>;
}

export function Terms() {
  return <main className="wrap section">
    <SectionTitle title="Terms of use" copy="Terms for using the Aurelia hotel demonstration." />
    <div className="policy-grid">
      <section className="panel"><h2>Using the demo</h2>
        <p>Use sample guest details and only access staff features with credentials issued to you. Keep staff credentials and booking lookup codes private. Do not submit abusive requests or attempt to access another person’s reservation.</p>
      </section>
      <section className="panel"><h2>Bookings and payment</h2>
        <p>Demo confirmations are for testing. The booking flow shows payment due at the property and does not take online payments. See Hotel policies for the current cancellation flow.</p>
        <TextLink to="/policies">Hotel policies</TextLink>
      </section>
      <section className="panel"><h2>Public launch details</h2>
        <p>The hotel operator must confirm its legal name, contact details, content rights, commercial booking terms, suspension rules, liability terms and dispute process before using this website for real reservations.</p>
      </section>
    </div>
  </main>;
}
