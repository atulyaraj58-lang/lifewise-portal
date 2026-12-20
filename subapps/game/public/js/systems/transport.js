/**
 * Module 8b — Transportation System (Vehicles, Fast Bus Commute, Fuel/Upgrades)
 */

export function createTransportSystem() {
  function buyHatchback(day, finance, world) {
    const car = world.getPlayerVehicle("hatchback");
    if (car && car.owned) return { ok: false, msg: "You already own the City Hatchback Car." };
    const price = 420000;
    const pay = finance.payUPI(day, "Purchased City Hatchback Car", price);
    if (!pay.ok) return pay;
    world.unlockHatchback();
    return { ok: true, msg: "Purchased City Hatchback Car! Parked near Shanti Residency." };
  }

  function boardBus(destX, destZ, destName, day, finance, playerCtrl, weather) {
    const pay = finance.paySmart(day, `City Bus to ${destName}`, 25, "cash");
    if (!pay.ok) return pay;
    playerCtrl.teleport(destX, destZ, 0);
    weather.advanceHours(0.3);
    return { ok: true, msg: `Commuted via City Bus to ${destName} for ₹25.` };
  }

  return {
    buyHatchback,
    boardBus,
  };
}
