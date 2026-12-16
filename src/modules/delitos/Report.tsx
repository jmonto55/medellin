import Link from "next/link";
import { CrimeCard } from "./CrimeCard";
import { headlineOf, introOf, nameOf, structuredDataOf } from "./copy";
import { CRIMES, HOMICIDE, theme } from "./crimes";
import { CITY, LAST_FULL, PLACES, PROJECTED, casesOf, placeAt, rateOf, yearOf } from "./data";
import { changeOf, formatInt, formatRate } from "./format";
import { PlaceFilter } from "./PlaceFilter";
import { WHOLE_CITY, hrefOf, type View } from "./routes";
import { Sources } from "./Sources";

function YearTable({ crime, place }: { crime: number; place: number }) {
  const area = placeAt(place);
  const years = Array.from({ length: PROJECTED - CRIMES[crime].start + 1 }, (_, i) => PROJECTED - i);
  return (
    <details className="glass">
      <summary>
        {CRIMES[crime].name} en {nameOf(place)}, año por año
      </summary>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Año</th>
              <th scope="col">Casos</th>
              <th scope="col">Por cada 100.000 habitantes</th>
              {place !== WHOLE_CITY && <th scope="col">Toda Medellín</th>}
            </tr>
          </thead>
          <tbody>
            {years.map((year) => (
              <tr key={year}>
                <th scope="row">
                  {yearOf(year)}
                  {year === PROJECTED && " (proyección)"}
                </th>
                <td>{formatInt(casesOf(area, crime, year))}</td>
                <td>{formatRate(rateOf(area, crime, year))}</td>
                {place !== WHOLE_CITY && <td>{formatRate(rateOf(CITY, crime, year))}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function Comparison({ view, crime: index }: { view: View; crime: number }) {
  const crime = CRIMES[index];
  const rows = PLACES.map((place, i) => ({
    place,
    i,
    before: rateOf(place, index, crime.start),
    after: rateOf(place, index, LAST_FULL),
  }));
  const most = Math.max(...rows.flatMap(({ before, after }) => [before, after]));
  return (
    <section className="comparison">
      <h2>Compara las comunas</h2>
      <nav className="tabs glass" aria-label="Delito para comparar">
        {CRIMES.map(({ slug, label, short }, i) => (
          <Link
            key={slug}
            href={hrefOf({ crime: i, place: view.place })}
            scroll={false}
            prefetch={false}
            aria-current={i === index}
          >
            <span className="long">{label}</span>
            <span className="short">{short}</span>
          </Link>
        ))}
      </nav>
      <ul>
        {rows.map(({ place, i, before, after }) => {
          const change = changeOf(before, after);
          const few = casesOf(place, index, crime.start) < 5;
          return (
            <li key={place.code}>
              <Link
                className="glass"
                href={`${hrefOf({ crime: view.crime, place: i })}#resultado`}
                prefetch={false}
                aria-current={i === view.place}
              >
                <span className="name">
                  <span>
                    {place.code} · {place.name}
                  </span>
                  <span style={{ color: crime.deep }}>{few ? "pocos casos" : `${change.arrow} ${change.text}`}</span>
                </span>
                {[
                  { year: yearOf(crime.start), rate: before, opacity: 0.45 },
                  { year: yearOf(LAST_FULL), rate: after, opacity: 1 },
                ].map(({ year, rate, opacity }) => (
                  <span className="bar" key={year}>
                    <span>{year}</span>
                    <i style={{ width: `${((rate / most) * 100).toFixed(1)}%`, opacity }} />
                    <b>{formatRate(rate)}</b>
                  </span>
                ))}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Report({ view }: { view: View }) {
  const index = view.crime ?? HOMICIDE;
  const others = [...CRIMES.keys()].filter((crime) => crime !== index);
  return (
    <section className="report" id="resultado" style={theme(CRIMES[index])}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredDataOf(view)).replace(/</g, "\\u003c") }}
      />
      <div className="actions">
        <a className="back" href="#mapa">
          ↑ Volver al mapa
        </a>
        <PlaceFilter view={view} />
      </div>
      <h2 className="headline">{headlineOf(view)}</h2>
      <p className="intro">{introOf(view)}</p>
      <CrimeCard crime={index} place={view.place} large />
      <div className="four">
        {others.map((crime) => (
          <CrimeCard key={crime} crime={crime} place={view.place} large={false} />
        ))}
      </div>
      <YearTable crime={index} place={view.place} />
      <Comparison view={view} crime={index} />
      <Sources />
    </section>
  );
}
