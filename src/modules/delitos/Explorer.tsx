"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useMemo, useOptimistic, useRef, useState } from "react";
import { SITE } from "@/site";
import { Chart } from "./Chart";
import { CRIMES, HOMICIDE, theme } from "./crimes";
import { CITY, LAST_FULL, PLACES, PROJECTED, casesOf, placeAt, rateOf, yearOf } from "./data";
import { compareTo, formatInt, formatRate } from "./format";
import { Guide } from "./Guide";
import { PlaceSelect } from "./PlaceSelect";
import { BASE, WHOLE_CITY, hrefOf, viewOfPath, type View } from "./routes";
import type { MapScene } from "./scene";
import { titleOf } from "./copy";

const GUIDE_KEY = "mde-guia";
const PLAY_MS = 520;
const DEMO_MS = 2800;

const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function noteFor(place: number, crime: number, year: number) {
  if (PLACES[place]?.code === 10) return "Es el centro: pasa mucha gente que no vive allí.";
  if (crime === HOMICIDE && year < 6 && place >= 0) return "En estos años faltan casos sin comuna.";
  return "";
}

export function Explorer() {
  const router = useRouter();
  const path = usePathname();
  const routeView = useMemo(() => viewOfPath(path), [path]);
  const [view, setView] = useOptimistic(routeView);
  const [pickedYear, setYear] = useState(LAST_FULL);
  const [playing, setPlaying] = useState(false);
  const [guide, setGuide] = useState(false);
  const [noMap, setNoMap] = useState(false);

  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const scale = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const side = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const footer = useRef<HTMLElement>(null);
  const scene = useRef<MapScene>(null);

  const index = view.crime ?? HOMICIDE;
  const crime = CRIMES[index];
  const year = Math.max(pickedYear, crime.start);
  const place = placeAt(view.place);
  const rate = rateOf(place, index, year);
  const count = casesOf(place, index, year);
  const first = yearOf(crime.start);

  const go = useCallback(
    (next: View) =>
      startTransition(() => {
        setView(next);
        router.push(hrefOf(next), { scroll: false });
      }),
    [router, setView],
  );
  const pick = useCallback((next: number) => go({ ...view, place: next }), [go, view]);

  const latest = useRef({ view: { crime: index, place: view.place, year }, pick });
  useEffect(() => {
    latest.current = { view: { crime: index, place: view.place, year }, pick };
    scene.current?.show(latest.current.view);
  }, [index, view.place, year, pick]);

  useEffect(() => {
    let gone = false;
    let cleanup = () => {};
    import("./scene")
      .then(({ createScene }) => {
        if (gone) return;
        const map = createScene({
          canvas: canvas.current!,
          labels: labels.current!,
          view: latest.current.view,
          still: isStill(),
          onPick: (next) => latest.current.pick(next),
        });
        scene.current = map;
        const measure = () => {
          const home = section.current!.getBoundingClientRect();
          const from = (element: HTMLElement | null) => {
            const box = element!.getBoundingClientRect();
            return {
              left: box.left - home.left,
              right: box.right - home.left,
              top: box.top - home.top,
              bottom: box.bottom - home.top,
            };
          };
          const wide = home.width > 980;
          map.resize(
            home.width,
            home.height,
            wide
              ? [from(card.current).right + 14, from(scale.current).bottom + 10, from(side.current).left - 14, from(footer.current).top - 16]
              : [8, from(card.current).bottom + 10, home.width - 8, from(footer.current).top - 8],
          );
        };
        const resizes = new ResizeObserver(measure);
        resizes.observe(section.current!);
        resizes.observe(card.current!);
        const visibility = new IntersectionObserver(([entry]) => map.setActive(entry.isIntersecting));
        visibility.observe(section.current!);
        document.fonts.ready.then(() => !gone && measure());
        cleanup = () => {
          resizes.disconnect();
          visibility.disconnect();
          scene.current = null;
          map.destroy();
        };
      })
      .catch(() => setNoMap(true));
    return () => {
      gone = true;
      cleanup();
    };
  }, []);

  useEffect(() => {
    const chosen = list.current?.querySelector<HTMLElement>("[aria-current=true]");
    const box = list.current;
    if (!chosen || !box?.clientHeight) return;
    const offset = chosen.offsetTop - box.offsetTop;
    if (offset < box.scrollTop || offset + chosen.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = Math.max(0, offset - box.clientHeight / 2);
  }, [view.place, index]);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (year >= PROJECTED) setPlaying(false);
      else setYear(year + 1);
    }, PLAY_MS);
    return () => clearTimeout(timer);
  }, [playing, year]);

  useEffect(() => {
    if (location.pathname !== BASE || location.hash) return;
    try {
      if (localStorage.getItem(GUIDE_KEY)) return;
    } catch {}
    const timer = setTimeout(() => setGuide(true), 900);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !guide && view.place !== WHOLE_CITY) pick(WHOLE_CITY);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [guide, view.place, pick]);

  const closeGuide = useCallback(() => {
    setGuide(false);
    try {
      localStorage.setItem(GUIDE_KEY, "1");
    } catch {}
  }, []);

  const demo = useCallback(() => {
    if (isStill()) return () => {};
    const { start } = CRIMES[latest.current.view.crime];
    const begin = performance.now() + 300;
    let request = 0;
    const tick = (time: number) => {
      const progress = Math.max(0, Math.min(1, (time - begin) / DEMO_MS));
      const swing = 0.5 + 0.5 * Math.cos(progress * 2 * Math.PI);
      setYear(Math.round(start + swing * (LAST_FULL - start)));
      if (progress < 1) request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(request);
      setYear(LAST_FULL);
    };
  }, []);

  const play = () => {
    if (!playing && year >= LAST_FULL) setYear(crime.start);
    setPlaying(!playing);
  };
  const slide = (next: number) => {
    setPlaying(false);
    setYear(next);
  };
  const openGuide = () => {
    setPlaying(false);
    scrollTo({ top: 0 });
    setGuide(true);
  };

  const ranking = PLACES.map((entry, i) => ({ entry, i, rate: rateOf(entry, index, year) })).sort(
    (a, b) => b.rate - a.rate,
  );
  const rows = [{ entry: CITY, i: WHOLE_CITY, rate: rateOf(CITY, index, year) }, ...ranking];
  const most = ranking[0].rate || 1;

  return (
    <section className="explorer" id="mapa" ref={section} style={theme(crime)}>
      <div className="sky" />
      <canvas
        ref={canvas}
        hidden={noMap}
        role="img"
        aria-label="Mapa en 3D de las comunas de Medellín. Las comunas más altas tienen más casos por habitante."
      />
      <div className="labels" ref={labels} aria-hidden="true" />
      <div className="scale" ref={scale} aria-hidden="true">
        {noMap && "El mapa 3D no carga en este navegador. Las cifras sí funcionan."}
        {!noMap && (
          <>
            Menos
            <i style={{ background: `linear-gradient(90deg,${crime.palette})` }} />
            Más, y más alto
          </>
        )}
      </div>
      <div className="panels">
        <header>
          <div>
            <Link className="brand" href={BASE}>
              {SITE.name}
            </Link>
            <h1>{titleOf(view)}</h1>
          </div>
          <nav className="tabs glass" id="delitos" aria-label="Elige el delito">
            {CRIMES.map(({ slug, name, label, short }, i) => (
              <Link
                key={slug}
                href={hrefOf({ crime: i, place: view.place })}
                scroll={false}
                aria-label={name}
                aria-current={i === index}
                onNavigate={(event) => {
                  event.preventDefault();
                  go({ crime: i, place: view.place });
                }}
              >
                <span className="long">{label}</span>
                <span className="short">{short}</span>
              </Link>
            ))}
          </nav>
          <div className="tools">
            <button className="glass round zoom" aria-label="Alejar el mapa" onClick={() => scene.current?.zoomBy(1 / 1.4)}>
              −
            </button>
            <button className="glass round zoom" aria-label="Acercar el mapa" onClick={() => scene.current?.zoomBy(1.4)}>
              +
            </button>
            <button className="glass round" aria-label="Ver la guía otra vez" onClick={openGuide}>
              ?
            </button>
          </div>
        </header>

        <section className="figure glass" ref={card} aria-label="Cifra del año">
          <PlaceSelect id="donde" value={view.place} onChange={pick} />
          <p className="year">
            {yearOf(year)}
            {year === PROJECTED && <small>proyección</small>}
          </p>
          <p className="rate" data-long={rate >= 9999.5}>
            {formatRate(rate)}
          </p>
          <p className="unit">{crime.plural} por cada 100.000 habitantes</p>
          <p className="one">
            {count > 0 && `1 ${crime.singular} por cada ${formatInt(1e5 / rate)} habitantes`}
            {!count && "Ningún caso ese año"}
          </p>
          <p className="change">
            {year === crime.start && "Desliza para ver qué pasó después"}
            {year > crime.start && compareTo(rateOf(place, index, crime.start), rate, first)}
          </p>
          <p className="note">{noteFor(view.place, index, year)}</p>
        </section>

        <aside className="ranking glass" ref={side}>
          <h2>
            {crime.name} por comuna en {yearOf(year)}
          </h2>
          <div ref={list}>
            {rows.map(({ entry, i, rate: value }) => (
              <Link
                key={entry.code}
                href={hrefOf({ crime: view.crime, place: i })}
                scroll={false}
                prefetch={false}
                aria-current={i === view.place}
                onNavigate={(event) => {
                  event.preventDefault();
                  pick(i);
                }}
              >
                <span>
                  {entry.code > 0 && <em>{entry.code}</em>}
                  {entry.name}
                  <b>{formatRate(value)}</b>
                </span>
                <i style={{ transform: `scaleX(${(value / most).toFixed(3)})` }} />
              </Link>
            ))}
          </div>
        </aside>

        <footer className="glass" ref={footer}>
          <button className="play" onClick={play} aria-label={playing ? "Pausar" : "Reproducir los años"}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {playing && <path d="M6 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm9 0h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" />}
              {!playing && <path d="M7 4.500v15a1 1 0 0 0 1.500.9l12-7.500a1 1 0 0 0 0-1.800l-12-7.500A1 1 0 0 0 7 4.500Z" />}
            </svg>
          </button>
          <Chart
            crime={crime}
            index={index}
            place={place}
            year={year}
            onYear={slide}
            valueText={`${yearOf(year)}: ${formatRate(rate)} por cada 100.000 habitantes en ${place.name}`}
          />
          <a className="see" href="#resultado">
            Ver qué cambió
          </a>
        </footer>
      </div>
      {guide && <Guide onClose={closeGuide} onDemo={demo} />}
    </section>
  );
}
