/**
 * Weather and atmosphere presets for a shot (rain, fog, snow, haze ...), with stable ids, aliases and the phrase added to the picture
 * prompt. Plain data with no asset imports.
 */
export type WeatherPreset = { id: string; label: string; aliases: string[]; prompt: string };

export const WEATHER_PRESETS: WeatherPreset[] = [
  { id: 'clear', label: 'Clear Sky', aliases: ['sunny', 'fair', 'blue sky'], prompt: 'clear sky, dry air' },
  { id: 'overcast', label: 'Overcast', aliases: ['cloudy', 'grey sky', 'gray sky'], prompt: 'overcast sky, flat soft daylight' },
  { id: 'light_rain', label: 'Light Rain', aliases: ['drizzle', 'rain', 'shower'], prompt: 'light rain falling, wet surfaces catching reflections' },
  { id: 'heavy_rain', label: 'Heavy Rain', aliases: ['downpour', 'pouring rain', 'monsoon'], prompt: 'heavy rain, dense streaks of water, soaked surfaces' },
  { id: 'storm', label: 'Storm', aliases: ['thunderstorm', 'stormy', 'lightning'], prompt: 'storm weather, dark churning clouds, gusting wind' },
  { id: 'fog', label: 'Fog', aliases: ['foggy', 'mist', 'misty'], prompt: 'thick fog softening the distance' },
  { id: 'haze', label: 'Haze', aliases: ['hazy', 'dust haze', 'smog'], prompt: 'warm atmospheric haze, soft contrast in the distance' },
  { id: 'snow', label: 'Snowfall', aliases: ['snowing', 'snowy', 'falling snow'], prompt: 'snow falling gently, cold muted air' },
  { id: 'blizzard', label: 'Blizzard', aliases: ['whiteout', 'snowstorm'], prompt: 'blizzard, driving snow and low visibility' },
  { id: 'wind', label: 'Windy', aliases: ['gale', 'breezy', 'gusts'], prompt: 'strong wind moving hair, cloth and foliage' },
  { id: 'dust', label: 'Dust / Sandstorm', aliases: ['sandstorm', 'dusty', 'desert wind'], prompt: 'dust and sand blowing through the air' },
  { id: 'heat_shimmer', label: 'Heat Shimmer', aliases: ['heat haze', 'mirage', 'scorching'], prompt: 'heat shimmer rising from the ground, harsh dry light' },
  { id: 'after_rain', label: 'After the Rain', aliases: ['petrichor', 'wet after rain', 'puddles'], prompt: 'just after rain, puddles and dripping leaves, clearing clouds' },
  { id: 'smoke', label: 'Smoke / Smoky Air', aliases: ['smoky', 'smoke filled', 'burning'], prompt: 'smoke drifting through the air, light shafts catching it' },
];
