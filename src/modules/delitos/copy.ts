import type { Metadata } from "next";
import { SITE } from "@/site";
import { CRIMES, HOMICIDE } from "./crimes";
import {
  CITY,
  CUTOFF,
  CUTOFF_TEXT,
  LAST_FULL,
  PERIOD_TEXT,
  PLACES,
  PROJECTED,
  casesOf,
  kindOf,
  placeAt,
  rateOf,
  yearOf,
} from "./data";
import { changeOf, compareTo, formatInt, formatRate, formatTimes } from "./format";
import { BASE, WHOLE_CITY, hrefOf, imageOf, type View } from "./routes";

const cityName = "Medellín";
const full = yearOf(LAST_FULL);
const now = yearOf(PROJECTED);

export const nameOf = (place: number) => PLACES[place]?.name ?? cityName;

export function titleOf({ crime, place }: View) {
  if (crime !== null) return `${CRIMES[crime].name} en ${nameOf(place)}`;
  if (place === WHOLE_CITY) return "Delitos en Medellín por comuna";
  return `Delitos en ${nameOf(place)}`;
}

export function headlineOf({ crime, place }: View) {
  const index = crime ?? HOMICIDE;
  const { start, article, plural, singular } = CRIMES[index];
  const area = placeAt(place);
  const name = nameOf(place);
  const before = rateOf(area, index, start);
  const after = rateOf(area, index, LAST_FULL);
  const first = yearOf(start);
  const change = changeOf(before, after);
  const count = casesOf(area, index, LAST_FULL);
  const noun = count === 1 ? singular : plural;
  if (!before && !after) return `En ${name} no hubo ${plural} ni en ${first} ni en ${full}`;
  if (!before) return `En ${name} hubo ${formatInt(count)} ${noun} en ${full} y ninguno en ${first}`;
  if (!change.direction) return `En ${name}, ${article} ${plural} están casi igual que en ${first}`;
  if (after / before >= 2)
    return `En ${full}, ${name} tuvo ${formatTimes(after / before)} veces ${article} ${plural} de ${first}`;
  return `En ${name} hubo ${change.text} ${plural} en ${full} que en ${first}`;
}

function placeSentence(place: number) {
  const area = placeAt(place);
  const people = formatInt(Math.round(area.people[PROJECTED] / 1000) * 1000);
  if (place === WHOLE_CITY)
    return `Medellín tiene cerca de ${people} habitantes en 16 comunas y 5 corregimientos.`;
  return `${area.name} es ${area.code < 50 ? `la comuna ${area.code}` : "un corregimiento"} de Medellín y tiene cerca de ${people} habitantes.`;
}

function tallySentence(place: number) {
  const area = placeAt(place);
  const directions = CRIMES.map(
    ({ start }, crime) => changeOf(rateOf(area, crime, start), rateOf(area, crime, LAST_FULL)).direction,
  );
  const down = directions.filter((value) => value < 0).length;
  const up = directions.filter((value) => value > 0).length;
  const fell = ["ninguno bajó", "1 bajó"][down] ?? `${down} bajaron`;
  const rose = ["ninguno subió", "1 subió"][up] ?? `${up} subieron`;
  return `De estos 5 delitos, ${fell} y ${rose}. Se compara el primer año con datos y ${full}, el último año completo.`;
}

function crimeSentences(crime: number, place: number) {
  const { plural, singular } = CRIMES[crime];
  const area = placeAt(place);
  const count = casesOf(area, crime, LAST_FULL);
  const noun = count === 1 ? singular : plural;
  const rate = formatRate(rateOf(area, crime, LAST_FULL));
  const period = crime === HOMICIDE ? `hasta el ${CUTOFF_TEXT}` : `de ${PERIOD_TEXT}`;
  const [past, current] = area.samePeriod[crime];
  const sentences = [
    `En ${full} hubo ${formatInt(count)} ${noun} en ${nameOf(place)}: ${rate} por cada 100.000 habitantes.`,
  ];
  if (place !== WHOLE_CITY) {
    const rank =
      1 +
      PLACES.filter((other) => rateOf(other, crime, LAST_FULL) > rateOf(area, crime, LAST_FULL)).length;
    sentences.push(
      `En toda Medellín fueron ${formatRate(rateOf(CITY, crime, LAST_FULL))}. De mayor a menor, ocupa el puesto ${rank} entre las 21 comunas y corregimientos.`,
    );
  }
  sentences.push(
    `En ${now}, ${period}, se registraron ${formatInt(current)}; en las mismas fechas de ${full} fueron ${formatInt(past)}.`,
  );
  if (count && count < 10) sentences.push("Son pocos casos: uno solo mueve mucho la cifra.");
  return sentences.join(" ");
}

export function introOf({ crime, place }: View) {
  if (crime === null) return `${placeSentence(place)} ${tallySentence(place)}`;
  return crimeSentences(crime, place);
}

function metaTitle({ crime, place }: View) {
  const area = placeAt(place);
  if (crime === null && place === WHOLE_CITY) return `Delitos en Medellín por comuna: mapa y cifras ${now}`;
  if (crime === null) return `Seguridad en ${area.name}, ${kindOf(area)} de Medellín: cifras ${now}`;
  if (place === WHOLE_CITY) return `${CRIMES[crime].name} en Medellín: mapa por comuna y cifras ${now}`;
  return `${CRIMES[crime].name} en ${area.name}, ${kindOf(area)} de Medellín (${yearOf(CRIMES[crime].start)}–${now})`;
}

function metaDescription({ crime, place }: View) {
  const area = placeAt(place);
  if (crime === null) {
    const start = CRIMES[HOMICIDE].start;
    const homicide = compareTo(rateOf(area, HOMICIDE, start), rateOf(area, HOMICIDE, LAST_FULL), yearOf(start));
    return `Homicidios, hurtos, robo de motos, extorsión y lesiones en ${nameOf(place)}, año por año. Homicidios en ${full}: ${homicide.replace(/^[▲▼] /, "")}. Mapa interactivo con datos oficiales.`;
  }
  return `${crimeSentences(crime, place).split(". ").slice(0, 1)[0]}. Mira cómo cambió desde ${yearOf(CRIMES[crime].start)} y compáralo con las demás comunas en el mapa.`;
}

export function metadataOf(view: View): Metadata {
  const title = metaTitle(view);
  const description = metaDescription(view);
  const url = hrefOf(view);
  const images = [{ url: imageOf(view), width: 1200, height: 630, alt: titleOf(view) }];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, images, siteName: SITE.name, locale: "es_CO", type: "website" },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export function structuredDataOf(view: View) {
  const url = SITE.url + hrefOf(view);
  const trail = [{ name: "Delitos en Medellín", item: SITE.url + BASE }];
  if (view.place !== WHOLE_CITY)
    trail.push({ name: nameOf(view.place), item: SITE.url + hrefOf({ crime: null, place: view.place }) });
  if (view.crime !== null) trail.push({ name: CRIMES[view.crime].name, item: url });
  const start = CRIMES[view.crime ?? HOMICIDE].start;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: trail.map((step, index) => ({ "@type": "ListItem", position: index + 1, ...step })),
      },
      {
        "@type": "Dataset",
        name: titleOf(view),
        description: metaDescription(view),
        url,
        inLanguage: "es",
        isAccessibleForFree: true,
        dateModified: CUTOFF,
        temporalCoverage: `${yearOf(start)}/${CUTOFF}`,
        spatialCoverage: { "@type": "Place", name: [...new Set([nameOf(view.place), "Medellín, Colombia"])].join(", ") },
        variableMeasured: "Casos por cada 100.000 habitantes",
        creator: { "@type": "Organization", name: SITE.name, url: SITE.url },
        isBasedOn: [
          "http://informes.medellinsisc.com/informe/Dateo-casos-Medellin.pdf",
          "https://medata.app.medellin.gov.co/",
        ],
      },
    ],
  };
}
