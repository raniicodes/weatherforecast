/**
 * APP STATE
 */
let currentUnit = 'C';
let weatherDataStore = { current: 0, feels: 0, hourly: [] };
let suggestions = [];
let selectedIndex = -1;

// DOM Elements
const cityInput = document.getElementById("city-input");
const suggestionsList = document.getElementById("suggestions");
const unitBtn = document.getElementById("unit-toggle");

/**
 * 1. SEARCH & AUTOCOMPLETE
 */
cityInput.addEventListener("input", async (e) => {
    const query = e.target.value.trim();
    if (query.length < 2) {
        suggestionsList.innerHTML = "";
        return;
    }

    try {
        const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${query}&count=5`);
        const data = await res.json();
        suggestions = data.results || [];
        renderSuggestions();
    } catch (err) {
        console.error("Geocoding error:", err);
    }
});

function renderSuggestions() {
    suggestionsList.innerHTML = suggestions.map((s, i) => `
        <div class="suggestion-item ${i === selectedIndex ? 'active' : ''}" 
             onclick="selectCityByIndex(${i})" role="option">
            ${s.name}, ${s.country}
        </div>
    `).join("");
}

/**
 * 2. KEYBOARD NAVIGATION
 */
cityInput.addEventListener("keydown", (e) => {
    if (!suggestions.length) return;

    if (e.key === "ArrowDown") {
        e.preventDefault();
        selectedIndex = (selectedIndex + 1) % suggestions.length;
        renderSuggestions();
    } 
    else if (e.key === "ArrowUp") {
        e.preventDefault();
        selectedIndex = (selectedIndex - 1 + suggestions.length) % suggestions.length;
        renderSuggestions();
    } 
    else if (e.key === "Enter" && selectedIndex > -1) {
        selectCityByIndex(selectedIndex);
    }
});

function selectCityByIndex(index) {
    const city = suggestions[index];
    cityInput.value = city.name;
    suggestionsList.innerHTML = "";
    selectedIndex = -1;
    fetchWeather(city.latitude, city.longitude, city.name, city.country);
}

/**
 * 3. WEATHER LOGIC & SYMBOLS
 */
function formatTime(isoString) {
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit', 
        hour12: true 
    }).toUpperCase();
}

async function fetchWeather(lat, lon, name, country) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code&hourly=temperature_2m&daily=sunrise,sunset,uv_index_max&timezone=auto`;
    
    try {
        const res = await fetch(url);
        const data = await res.json();

        weatherDataStore = {
            current: data.current.temperature_2m,
            feels: data.current.apparent_temperature,
            hourly: data.hourly.temperature_2m.slice(0, 24)
        };

        document.getElementById("city-name").innerText = `${name}, ${country}`;
        
        // Updated formatting for 12-hour clock with AM/PM
        document.getElementById("sunrise").innerText = formatTime(data.daily.sunrise[0]);
        document.getElementById("sunset").innerText = formatTime(data.daily.sunset[0]);
        
        document.getElementById("uv-index").innerText = data.daily.uv_index_max[0];
        
        const weatherInfo = getWeatherInfo(data.current.weather_code);
        document.getElementById("description").innerText = weatherInfo.desc;
        document.getElementById("weather-symbol").innerText = weatherInfo.symbol;
        
        updateUI();
    } catch (err) {
        console.error(err);
        alert("Failed to fetch weather data.");
    }
}

function getWeatherInfo(code) {
    // Mapping codes to your specific symbols
    // WMO Weather interpretation codes (WW)
    // 0: Clear sky
    // 1, 2, 3: Mainly clear, partly cloudy, and overcast
    // 45, 48: Fog
    // 51, 53, 55, 56, 57: Drizzle
    // 61, 63, 65, 66, 67: Rain
    // 71, 73, 75, 77: Snow
    // 80, 81, 82: Rain showers
    // 85, 86: Snow showers
    // 95, 96, 99: Thunderstorm

    let symbol = "☼"; // Default sunny
    let desc = "Clear Sky";

    if (code === 0) {
        symbol = "☼";
        desc = "Sunny";
    } else if (code >= 1 && code <= 3) {
        symbol = "☁";
        desc = "Cloudy";
    } else if (code === 45 || code === 48) {
        symbol = "🌫";
        desc = "Foggy";
    } else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
        symbol = "🌧";
        desc = "Raining";
    } else if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) {
        symbol = "☃";
        desc = "Snowing";
    } else if (code >= 95 && code <= 99) {
        symbol = "🌩";
        desc = "Thunderstorm";
    }

    return { symbol, desc };
}

/**
 * 4. UI RENDERING & UNITS
 */
function updateUI() {
    const isC = currentUnit === 'C';
    const convert = (val) => isC ? val : (val * 9/5 + 32);

    // Update main temperature with Unit (e.g., 25°C)
    document.getElementById("temp").innerText = `${Math.round(convert(weatherDataStore.current))}°${currentUnit}`;
    
    // Update Feels Like
    document.getElementById("feels-like").innerText = `${Math.round(convert(weatherDataStore.feels))}°${currentUnit}`;
    
    // Update Hourly Forecast
    const container = document.getElementById("hourly-forecast");
    container.innerHTML = weatherDataStore.hourly.map((temp, i) => `
        <div class="forecast-item">
            <small>${i}:00</small><br>
            <b>${Math.round(convert(temp))}°</b>
        </div>
    `).join("");
    
    // Update button text logic
    // If current is C, button offers F. If current is F, button offers C.
    unitBtn.innerText = `°${isC ? 'F' : 'C'}`;
    unitBtn.setAttribute("aria-label", `Switch temperature unit to ${isC ? 'Fahrenheit' : 'Celsius'}`);
}

// Unit Toggle Handler
unitBtn.onclick = () => {
    currentUnit = currentUnit === 'C' ? 'F' : 'C';
    updateUI();
};

// Initial Load: Lahore
fetchWeather(31.52, 74.35, "Lahore", "Pakistan");