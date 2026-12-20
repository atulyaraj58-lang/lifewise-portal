/**
 * Module 9 — Playable Travel Simulation
 * Smartphone Booking -> Physical Terminal Check-In -> Baggage & Security -> Boarding -> Arrival.
 */

const TRIPS = [
  { id: "pune_train", mode: "Train (IRCTC 3A)", dest: "Pune", fare: 950, hotel: 1400, requiresPassport: false, hours: 4 },
  { id: "goa_flight", mode: "Domestic Flight", dest: "Goa", fare: 4800, hotel: 3200, requiresPassport: false, hours: 5 },
  { id: "singapore_intl", mode: "International Flight", dest: "Singapore", fare: 24500, hotel: 8500, requiresPassport: true, hours: 8 },
];

export function createTravelSystem() {
  const state = {
    activeBooking: null, // { trip, checkedIn, securityCleared, boarded, hotelBooked }
    completedTrips: [],
    forexBalanceUSD: 0,
    firstFlightEduShown: false,
  };

  function bookTrip(tripId, includeHotel, day, finance, inventory) {
    const trip = TRIPS.find((t) => t.id === tripId);
    if (!trip) return { ok: false, msg: "Trip option not found." };
    if (trip.requiresPassport && !inventory.hasItem("passport")) {
      return { ok: false, msg: "International flights require a Passport! Apply via Passport/Terminal desk or Inventory." };
    }
    const total = trip.fare + (includeHotel ? trip.hotel : 0);
    const pay = finance.payUPI(day, `Booking: ${trip.mode} to ${trip.dest}`, total);
    if (!pay.ok) return pay;

    state.activeBooking = {
      ...trip,
      hotelBooked: includeHotel,
      checkedIn: false,
      securityCleared: false,
      boarded: false,
    };
    return {
      ok: true,
      msg: `Booked ${trip.mode} to ${trip.dest}! Now head to Naya Nagar Terminal (SE) to check in and board.`,
    };
  }

  function advanceTerminalStep(step, weather, health) {
    if (!state.activeBooking) return { ok: false, msg: "No active ticket. Book a trip via Smartphone → Travel first." };
    const b = state.activeBooking;
    if (step === "checkin") {
      b.checkedIn = true;
      return { ok: true, msg: "Web/Counter Check-In complete! Baggage tagged & Boarding Pass issued." };
    }
    if (step === "security") {
      if (!b.checkedIn) return { ok: false, msg: "Complete Check-In first." };
      b.securityCleared = true;
      return { ok: true, msg: "CISF/Security screening cleared (power bank kept in cabin bag)." };
    }
    if (step === "board") {
      if (!b.securityCleared) return { ok: false, msg: "Clear Security check first." };
      b.boarded = true;
      const showEdu = !state.firstFlightEduShown && b.mode.includes("Flight");
      state.firstFlightEduShown = true;
      state.completedTrips.push({ dest: b.dest, mode: b.mode, day: weather.state.day });
      const tripLabel = `${b.mode} to ${b.dest}`;
      const hrs = b.hours;
      state.activeBooking = null;
      weather.advanceHours(hrs);
      health.state.stress = Math.max(0, health.state.stress - 24);
      return {
        ok: true,
        showTravelEdu: showEdu,
        msg: `Boarded & completed trip (${tripLabel})! Returned refreshed — Stress -24.`,
      };
    }
    return { ok: false, msg: "Unknown step." };
  }

  function exchangeForex(usdAmount, day, finance) {
    const inr = Math.round(usdAmount * 85);
    const pay = finance.payUPI(day, `Forex Exchange ($${usdAmount} USD)`, inr);
    if (!pay.ok) return pay;
    state.forexBalanceUSD += usdAmount;
    return { ok: true, msg: `Loaded $${usdAmount} USD onto Forex Card for ₹${inr.toLocaleString("en-IN")}.` };
  }

  return {
    state,
    trips: TRIPS,
    bookTrip,
    advanceTerminalStep,
    exchangeForex,
    serialize: () => JSON.parse(JSON.stringify(state)),
    restore: (saved) => {
      if (saved && typeof saved === "object") Object.assign(state, saved);
    },
  };
}
