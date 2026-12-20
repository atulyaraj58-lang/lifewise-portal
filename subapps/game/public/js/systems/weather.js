/**
 * Module 17 — Dynamic Day/Night Cycle & Weather System
 * Sunrise, Morning, Afternoon, Evening, Sunset, Night + Clear, Cloudy, Rain, Heavy Rain, Fog.
 */

import { clamp, lerp, lerpColor } from "../engine/math.js";

export const WEATHER_TYPES = ["Clear", "Cloudy", "Rain", "Heavy Rain", "Fog"];

export function createWeatherSystem() {
  const state = {
    hour: 9.0, // Start at 9:00 AM Morning
    day: 1,
    season: "Monsoon-End",
    weather: "Clear",
    nextWeatherTimer: 160, // game minutes until next shift
    rainIntensity: 0,
    rainWetness: 0,
    indoors: false,
  };

  function getTimePhase(h) {
    if (h >= 5.5 && h < 7.5) return "Sunrise";
    if (h >= 7.5 && h < 12.0) return "Morning";
    if (h >= 12.0 && h < 16.5) return "Afternoon";
    if (h >= 16.5 && h < 18.2) return "Evening";
    if (h >= 18.2 && h < 19.6) return "Sunset";
    return "Night";
  }

  function update(dtSec, onNewDay) {
    // 1 real second = 1.0 in-game minute (24 real minutes = full 24h day)
    state.hour += dtSec / 60;
    if (state.hour >= 24) {
      state.hour -= 24;
      state.day += 1;
      if (onNewDay) onNewDay(state.day);
    }

    state.nextWeatherTimer -= dtSec;
    if (state.nextWeatherTimer <= 0) {
      state.nextWeatherTimer = 95 + Math.random() * 140;
      const roll = Math.random();
      if (roll < 0.48) state.weather = "Clear";
      else if (roll < 0.7) state.weather = "Cloudy";
      else if (roll < 0.84) state.weather = "Rain";
      else if (roll < 0.93) state.weather = "Heavy Rain";
      else state.weather = "Fog";
    }

    const targetRain = state.weather === "Heavy Rain" ? 1.0 : state.weather === "Rain" ? 0.55 : 0.0;
    state.rainIntensity = lerp(state.rainIntensity, targetRain, clamp(dtSec * 0.6, 0, 1));
    const targetWet = targetRain > 0 ? 0.88 : 0.0;
    state.rainWetness = lerp(state.rainWetness, targetWet, clamp(dtSec * (targetRain > 0 ? 0.25 : 0.08), 0, 1));
  }

  function getRenderEnv() {
    const h = state.hour;
    const angle = ((h - 6.0) / 24.0) * Math.PI * 2.0;
    const sunY = Math.sin(angle);
    const sunX = Math.cos(angle);
    const sunZ = 0.38;

    const isDay = sunY > 0.02;
    const dir = isDay ? [sunX, Math.max(sunY, 0.08), sunZ] : [-sunX, 0.45, -sunZ];
    const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const sunDir = [dir[0] / len, dir[1] / len, dir[2] / len];

    const daylight = clamp((sunY + 0.12) / 0.55, 0, 1);
    const sunsetBand = clamp(1.0 - Math.abs(sunY - 0.08) * 5.0, 0, 1);

    let skyTop = lerpColor([0.04, 0.06, 0.12], [0.22, 0.48, 0.82], daylight);
    let skyHorizon = lerpColor([0.09, 0.11, 0.17], [0.68, 0.80, 0.90], daylight);
    skyHorizon = lerpColor(skyHorizon, [0.92, 0.52, 0.28], sunsetBand * 0.72);

    let sunColor = lerpColor([0.22, 0.28, 0.44], [1.45, 1.38, 1.24], daylight);
    sunColor = lerpColor(sunColor, [1.35, 0.72, 0.38], sunsetBand * 0.75);

    const cloudDim =
      state.weather === "Heavy Rain" ? 0.48 : state.weather === "Rain" ? 0.62 : state.weather === "Cloudy" ? 0.75 : state.weather === "Fog" ? 0.7 : 1.0;

    skyTop = lerpColor(skyTop, [0.34, 0.38, 0.43], 1 - cloudDim);
    skyHorizon = lerpColor(skyHorizon, [0.56, 0.60, 0.64], 1 - cloudDim);
    sunColor = sunColor.map((c) => c * cloudDim);

    const fogDensity =
      state.indoors
        ? 0.004
        : state.weather === "Fog"
        ? 0.022
        : state.weather === "Heavy Rain"
        ? 0.011
        : state.weather === "Rain"
        ? 0.0075
        : 0.0036;

    const skyAmbient = skyHorizon.map((c) => c * lerp(0.32, 0.52, daylight));
    const groundAmbient = [0.14 * daylight + 0.04, 0.13 * daylight + 0.04, 0.12 * daylight + 0.04];

    return {
      sunDir,
      sunColor,
      sunIntensity: daylight * cloudDim,
      skyTop,
      skyHorizon,
      skyAmbient,
      groundAmbient,
      fogColor: skyHorizon,
      fogDensity,
      rainIntensity: state.rainIntensity,
      rainWetness: state.rainWetness,
      lampGlow: clamp(1.0 - daylight * 1.4, 0.0, 1.0),
      indoors: state.indoors,
    };
  }

  function formatClock() {
    const hrs24 = Math.floor(state.hour);
    const mins = Math.floor((state.hour - hrs24) * 60);
    const ampm = hrs24 >= 12 ? "PM" : "AM";
    const h12 = hrs24 % 12 || 12;
    return `${String(h12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${ampm}`;
  }

  return {
    state,
    update,
    getRenderEnv,
    getTimePhase: () => getTimePhase(state.hour),
    formatClock,
    setWeather: (w) => {
      if (WEATHER_TYPES.includes(w)) state.weather = w;
    },
    advanceHours: (hrs, onNewDay) => {
      state.hour += hrs;
      while (state.hour >= 24) {
        state.hour -= 24;
        state.day += 1;
        if (onNewDay) onNewDay(state.day);
      }
    },
  };
}
