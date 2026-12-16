import raw from "./data.json";

export type Place = {
  code: number;
  name: string;
  slug: string;
  rings: number[][];
  people: number[];
  cases: (number | null)[][];
  samePeriod: number[][];
};

type RawPlace = { c: number; n: string; r?: number[][]; p: number[]; v: (number | null)[][]; e: number[][] };

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, "-");

const slugOf = (place: RawPlace) => {
  if (!place.c) return "medellin";
  if (place.c < 50) return `comuna-${place.c}-${plain(place.n)}`;
  return `corregimiento-${plain(place.n)}`;
};

const toPlace = (place: RawPlace): Place => ({
  code: place.c,
  name: place.n,
  slug: slugOf(place),
  rings: place.r ?? [],
  people: place.p,
  cases: place.v,
  samePeriod: place.e,
});

export const FIRST_YEAR = 2003;
export const PLACES = (raw.com as RawPlace[]).map(toPlace);
export const CITY = toPlace(raw.tot as RawPlace);
export const PROJECTED = CITY.people.length - 1;
export const LAST_FULL = PROJECTED - 1;
export const CUTOFF = raw.cutoff;

const MONTHS =
  "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ");
const [, cutMonth, cutDay] = CUTOFF.split("-").map(Number);

export const CUTOFF_TEXT = `${cutDay} de ${MONTHS[cutMonth - 1]}`;
export const PERIOD_TEXT = `enero a ${MONTHS[raw.months - 1]}`;

export const yearOf = (index: number) => FIRST_YEAR + index;
export const placeAt = (index: number) => PLACES[index] ?? CITY;
export const casesOf = (place: Place, crime: number, year: number) => place.cases[crime][year] ?? 0;
export const rateOf = (place: Place, crime: number, year: number) =>
  (casesOf(place, crime, year) / place.people[year]) * 1e5;

export const kindOf = (place: Place) => {
  if (place.code < 50) return `comuna ${place.code}`;
  return "corregimiento";
};
