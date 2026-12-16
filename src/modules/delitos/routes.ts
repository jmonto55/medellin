import { CRIMES } from "./crimes";
import { CITY, PLACES } from "./data";

export type View = { crime: number | null; place: number };

export const BASE = "/delitos";
export const WHOLE_CITY = -1;

export function hrefOf({ crime, place }: View) {
  const parts = [BASE];
  if (PLACES[place]) parts.push(PLACES[place].slug);
  if (crime !== null) parts.push(CRIMES[crime].slug);
  return parts.join("/");
}

export function parseView(parts: string[]): View | null {
  const view: View = { crime: null, place: WHOLE_CITY };
  const rest = [...parts];
  const place = PLACES.findIndex(({ slug }) => slug === rest[0]);
  if (place >= 0) {
    view.place = place;
    rest.shift();
  }
  const crime = CRIMES.findIndex(({ slug }) => slug === rest[0]);
  if (crime >= 0) {
    view.crime = crime;
    rest.shift();
  }
  if (rest.length) return null;
  return view;
}

export const viewOfPath = (path: string) =>
  parseView(path.replace(BASE, "").split("/").filter(Boolean)) ?? { crime: null, place: WHOLE_CITY };

export const allViews = (): View[] =>
  [WHOLE_CITY, ...PLACES.keys()].flatMap((place) =>
    [null, ...CRIMES.keys()].map((crime) => ({ crime, place })),
  );

export const imageOf = ({ crime, place }: View) => {
  const name = [PLACES[place]?.slug ?? CITY.slug];
  if (crime !== null) name.push(CRIMES[crime].slug);
  return `/og/${name.join("--")}.png`;
};
