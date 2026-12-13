import { getCurrentLanguage, translate } from "./translations.js";

const weatherForm = document.querySelector("#weather-form");
const weatherResult = document.querySelector("#weather-result");
let lastWeather = null;

function describeWeather(code, language) {
  const descriptions = {
    0: ["Clear sky", "ఆకాశం నిర్మలంగా ఉంది"],
    1: ["Mainly clear", "ఆకాశం ఎక్కువగా నిర్మలంగా ఉంది"],
    2: ["Partly cloudy", "కొంతవరకు మేఘావృతం"],
    3: ["Overcast", "మేఘావృతం"],
    45: ["Fog", "పొగమంచు"],
    48: ["Rime fog", "గడ్డకట్టే పొగమంచు"],
    51: ["Light drizzle", "తేలికపాటి చిరుజల్లులు"],
    53: ["Drizzle", "చిరుజల్లులు"],
    55: ["Heavy drizzle", "భారీ చినుకులు"],
    61: ["Light rain", "తేలికపాటి వర్షం"],
    63: ["Rain", "వర్షం"],
    65: ["Heavy rain", "భారీ వర్షం"],
    80: ["Rain showers", "వర్షపు జల్లులు"],
    81: ["Moderate showers", "మోస్తరు వర్షపు జల్లులు"],
    82: ["Heavy showers", "భారీ వర్షపు జల్లులు"],
    95: ["Thunderstorm", "ఉరుములతో కూడిన వర్షం"],
    96: ["Thunderstorm with hail", "వడగళ్లతో కూడిన ఉరుములు, వర్షం"],
    99: ["Severe thunderstorm", "తీవ్ర ఉరుములతో కూడిన వర్షం"]
  };
  return descriptions[code]?.[language === "te" ? 1 : 0] || translate("weather.unknown", language);
}

function renderWeather(place, current) {
  const language = getCurrentLanguage();
  const measurements = [
    current.temperature_2m,
    current.apparent_temperature,
    current.wind_speed_10m,
    current.relative_humidity_2m,
    current.weather_code
  ];
  if (measurements.some((value) => !Number.isFinite(value))) {
    throw new Error("The weather service returned incomplete current conditions.");
  }
  const description = describeWeather(current.weather_code, language);
  const temperature = Math.round(current.temperature_2m);
  const feelsLike = Math.round(current.apparent_temperature);
  const wind = Math.round(current.wind_speed_10m);
  const humidity = Math.round(current.relative_humidity_2m);
  weatherResult.textContent = language === "te"
    ? `${place} · ${description} · ${temperature}°C · అనిపించే ఉష్ణోగ్రత ${feelsLike}°C · గాలి వేగం ${wind} కి.మీ/గం · తేమ ${humidity}%`
    : `${place} · ${description} · ${temperature}°C · feels like ${feelsLike}°C · wind ${wind} km/h · humidity ${humidity}%`;
}

async function loadWeather(event) {
  event.preventDefault();
  const language = getCurrentLanguage();
  const placeName = document.querySelector("#weather-location").value.trim();
  const stateCode = document.querySelector("#weather-state").value;
  const stateName = stateCode === "TG" ? "Telangana" : "Andhra Pradesh";
  weatherResult.textContent = translate("weather.loading", language);

  try {
    const searchParams = new URLSearchParams({
      name: placeName,
      count: "10",
      language: "en",
      format: "json"
    });
    const geocodingResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${searchParams}`);
    if (!geocodingResponse.ok) throw new Error(`Geocoding request failed (${geocodingResponse.status}).`);
    const geocoding = await geocodingResponse.json();
    const place = geocoding.results?.find((result) =>
      result.country_code === "IN" && result.admin1?.toLocaleLowerCase() === stateName.toLocaleLowerCase()
    );
    if (!place) throw new Error(`No matching place found in ${stateName}.`);

    const forecastParams = new URLSearchParams({
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m",
      timezone: "auto"
    });
    const forecastResponse = await fetch(`https://api.open-meteo.com/v1/forecast?${forecastParams}`);
    if (!forecastResponse.ok) throw new Error(`Weather request failed (${forecastResponse.status}).`);
    const forecast = await forecastResponse.json();
    if (!forecast.current) throw new Error("The weather service returned no current conditions.");
    lastWeather = { place: place.name, current: forecast.current };
    renderWeather(lastWeather.place, lastWeather.current);
  } catch (error) {
    console.error("Could not load district weather:", error);
    weatherResult.textContent = translate("weather.failed", language);
  }
}

export function initWeather() {
  weatherForm.addEventListener("submit", loadWeather);
  window.addEventListener("real-ground-language-change", () => {
    if (lastWeather) renderWeather(lastWeather.place, lastWeather.current);
  });
}
