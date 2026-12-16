const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE = {
  name: "Medellín por comunas",
  url: host ? `https://${host}` : "http://localhost:3000",
};
