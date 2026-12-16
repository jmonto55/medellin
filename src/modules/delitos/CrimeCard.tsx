import Link from "next/link";
import { CRIMES, HOMICIDE } from "./crimes";
import { CUTOFF_TEXT, LAST_FULL, PERIOD_TEXT, PROJECTED, placeAt, rateOf, yearOf } from "./data";
import { changeOf, formatInt, formatRate, formatTimes } from "./format";
import { hrefOf } from "./routes";

const SPREAD = 1.16 * 1.72;
const full = yearOf(LAST_FULL);

const perDot = (most: number) => [1, 2, 5, 10, 20, 50, 100].find((size) => most / size <= 130) ?? 200;
const oneIn = (rate: number) => (rate ? `1 por cada ${formatInt(1e5 / rate)} habitantes` : "ningún caso");

function cloud(count: number, centerX: number, radius: number) {
  let path = "";
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996;
    const reach = radius * SPREAD * Math.sqrt(i + 0.5);
    path += `M${(centerX + Math.cos(angle) * reach).toFixed(1)} ${(70 + Math.sin(angle) * reach).toFixed(1)}h0`;
  }
  return path;
}

function Arrow({ down, color }: { down: boolean; color: string }) {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r="22" fill={color} />
      <path
        d={down ? "M22 11v20M13 23l9 9 9-9" : "M22 33V13M13 21l9-9 9 9"}
        fill="none"
        stroke="#fff"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function periodText([past, current]: number[]) {
  if (Math.min(past, current) < 5) return `${current} ${current === 1 ? "caso" : "casos"}, antes ${past}`;
  const change = changeOf(past, current);
  if (!change.direction) return "casi igual";
  return `${change.arrow} ${change.text}${current / past >= 2 ? " lo de antes" : ""}`;
}

export function CrimeCard({ crime: index, place, large }: { crime: number; place: number; large: boolean }) {
  const crime = CRIMES[index];
  const area = placeAt(place);
  const first = yearOf(crime.start);
  const before = rateOf(area, index, crime.start);
  const after = rateOf(area, index, LAST_FULL);
  const change = changeOf(before, after);
  const size = perDot(Math.max(before, after));
  const dots = [before, after].map((rate) => Math.round(rate / size));
  const radius = Math.min(8, 66 / (SPREAD * Math.sqrt(Math.max(...dots, 1)) + 1));
  const suffix = change.direction && before ? ` que en ${first}` : "";
  const verdict = before && after / before >= 2 ? `${formatTimes(after / before)} veces lo de ${first}` : change.text + suffix;
  const tone = { color: crime.deep };

  return (
    <article className="card glass" data-large={large}>
      <div className="lead">
        <h3>
          <Link href={`${hrefOf({ crime: index, place })}#resultado`} prefetch={false}>
            {crime.name}
          </Link>
        </h3>
        <p className="verdict" style={tone}>
          {change.direction !== 0 && <Arrow down={change.direction < 0} color={crime.deep} />}
          <span>{verdict}</span>
        </p>
        <p className="today" style={{ ...tone, background: crime.pale }}>
          Este año: {periodText(area.samePeriod[index])}
          <small>
            {index === HOMICIDE && `hasta el ${CUTOFF_TEXT}`}
            {index !== HOMICIDE && PERIOD_TEXT}, {yearOf(PROJECTED)} frente a {full}
          </small>
        </p>
      </div>
      <div className="dots">
        <svg
          viewBox="0 0 300 140"
          role="img"
          aria-label={`${formatRate(before)} en ${first} y ${formatRate(after)} en ${full}`}
        >
          <path
            d={cloud(dots[0], 75, radius) + cloud(dots[1], 225, radius)}
            stroke={crime.color}
            strokeWidth={(radius * 2).toFixed(2)}
            strokeLinecap="round"
          />
        </svg>
        <div className="pair">
          {[
            [first, before],
            [full, after],
          ].map(([year, rate]) => (
            <div key={year}>
              <span>{year}</span>
              <b>{formatRate(rate)}</b>
              <small>{oneIn(rate)}</small>
            </div>
          ))}
        </div>
        <p className="key">
          Cada punto {size === 1 ? "es 1 caso" : `son ${size} casos`} por cada 100.000 habitantes
        </p>
      </div>
    </article>
  );
}
