import { tool } from "ai";
import { z } from "zod";

const DEFAULT_DAILY = [
  "temperature_2m_max",
  "temperature_2m_min",
  "precipitation_sum",
  "windspeed_10m_max",
  "weathercode",
] as const;

export const weatherTool = tool({
  description:
    "Get weather forecast data for a location. Use this when the user asks about weather, temperature, rain, wind, or forecasts for any location.",
  parameters: z.object({
    latitude: z.number().min(-90).max(90).describe("Latitude of the location"),
    longitude: z
      .number()
      .min(-180)
      .max(180)
      .describe("Longitude of the location"),
    forecast_days: z
      .number()
      .int()
      .min(1)
      .max(16)
      .default(3)
      .describe("Number of days to forecast (1-16)"),
    daily: z
      .array(z.string())
      .min(1)
      .optional()
      .describe(
        "Daily variables to include (e.g., temperature_2m_max, temperature_2m_min, precipitation_sum, windspeed_10m_max, weathercode)"
      ),
    timezone: z
      .string()
      .optional()
      .default("auto")
      .describe("Timezone for the returned data (default: auto)"),
  }),
  execute: async ({ latitude, longitude, forecast_days, daily, timezone }) => {
    const vars = daily?.length ? daily : [...DEFAULT_DAILY];

    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", String(latitude));
    url.searchParams.set("longitude", String(longitude));
    url.searchParams.set("daily", vars.join(","));
    url.searchParams.set("forecast_days", String(forecast_days));
    url.searchParams.set("timezone", timezone ?? "auto");

    try {
      const res = await fetch(url.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        return {
          error: "Open-Meteo request failed",
          status: res.status,
          statusText: res.statusText,
          body: text.slice(0, 2000),
          url: url.toString(),
        };
      }

      const json = await res.json();

      // Minimal sanity check
      if (!json || typeof json !== "object" || !("daily" in json)) {
        return {
          error: "Invalid Open-Meteo response format",
          url: url.toString(),
          response: json,
        };
      }

      return {
        latitude: json.latitude,
        longitude: json.longitude,
        timezone: json.timezone,
        timezone_abbreviation: json.timezone_abbreviation,
        elevation: json.elevation,
        generationtime_ms: json.generationtime_ms,
        daily_units: json.daily_units,
        daily: json.daily,
        requested: {
          forecast_days,
          daily: vars,
        },
      };
    } catch (err: any) {
      return {
        error: "Network or parsing error",
        message: err?.message ?? String(err),
        url: url.toString(),
      };
    }
  },
});
