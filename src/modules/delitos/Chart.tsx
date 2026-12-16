"use client";

import { useEffect, useRef, useState } from "react";
import type { Crime } from "./crimes";
import { CITY, PROJECTED, rateOf, yearOf, type Place } from "./data";

type Props = { crime: Crime; index: number; place: Place; year: number; onYear: (year: number) => void; valueText: string };
type Point = [x: number, y: number];

const EDGE = 22;
const FLOOR = 44;

const curve = (points: Point[]) =>
  points.reduce((path, [x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const [lastX, lastY] = points[i - 1];
    const bend = (x - lastX) * 0.42;
    return `${path}C${lastX + bend} ${lastY} ${x - bend} ${y} ${x} ${y}`;
  }, "");

function ticksFor(start: number, width: number) {
  if (PROJECTED - start < 9) return Array.from({ length: PROJECTED - start + 1 }, (_, i) => i + start);
  if (width < 520) return [start, start ? 16 : 11, PROJECTED];
  if (start) return [9, 12, 15, 18, 21, PROJECTED];
  return [0, 4, 8, 12, 16, 20, PROJECTED];
}

export function Chart({ crime, index, place, year, onYear, valueText }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const { start, color, deep } = crime;
  const years = Array.from({ length: PROJECTED - start + 1 }, (_, i) => i + start);
  const rates = years.map((y) => rateOf(place, index, y));
  const cityRates = years.map((y) => rateOf(CITY, index, y));
  const isCity = place === CITY;
  const top = Math.max(...rates, ...(isCity ? [] : cityRates), 1);
  const xOf = (y: number) => EDGE + ((y - start) / (PROJECTED - start)) * (width - EDGE * 2);
  const yOf = (rate: number) => height - FLOOR - 2 - (rate / top) * (height - 76);
  const points = rates.map((rate, i): Point => [xOf(years[i]), yOf(rate)]);
  const solid = curve(points.slice(0, -1));
  const end = points[points.length - 1];
  const beforeEnd = points[points.length - 2];
  const base = height - FLOOR;
  const area = `${solid}L${end[0]} ${end[1]}L${end[0]} ${base}L${xOf(start)} ${base}Z`;
  const [x, y] = points[year - start];

  return (
    <div className="chart" id="linea" ref={box}>
      {width > 0 && (
        <svg aria-hidden="true">
          <defs>
            <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity=".62" />
              <stop offset="1" stopColor={color} stopOpacity=".1" />
            </linearGradient>
            <clipPath id="past">
              <rect x="0" y="-9" width={x} height={height + 9} />
            </clipPath>
          </defs>
          <path d={area} fill={color} opacity=".14" />
          {!isCity && (
            <path
              d={curve(cityRates.map((rate, i) => [xOf(years[i]), yOf(rate)]))}
              fill="none"
              stroke="#5d5368"
              strokeWidth="2.5"
              strokeDasharray="7 6"
            />
          )}
          <g clipPath="url(#past)">
            <path d={area} fill="url(#fill)" />
            <path d={solid} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" />
          </g>
          <path
            d={`M${beforeEnd.join(" ")}L${end.join(" ")}`}
            stroke={color}
            strokeWidth="4"
            strokeDasharray="2 8"
            strokeLinecap="round"
          />
          <path d={`M${xOf(start)} ${base}H${xOf(PROJECTED)}`} stroke={deep} strokeOpacity=".25" strokeWidth="2" />
          <path d={`M${x} ${y}V${base}`} stroke={deep} strokeWidth="3" />
          {ticksFor(start, width).map((tick) => (
            <text key={tick} x={xOf(tick)} y={height - 6} textAnchor="middle" data-current={tick === year}>
              {yearOf(tick)}
            </text>
          ))}
        </svg>
      )}
      {!isCity && (
        <div className="legend" aria-hidden="true">
          <span>
            <i />
            {place.name}
          </span>
          <span>
            <i className="city" />
            Medellín
          </span>
        </div>
      )}
      <input
        type="range"
        min={start}
        max={PROJECTED}
        step={1}
        value={year}
        onChange={(event) => onYear(Number(event.target.value))}
        aria-label="Año"
        aria-valuetext={valueText}
      />
      <span className="focus" />
      {width > 0 && (
        <span className="knob" style={{ left: x, top: y }}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M8 6 3 12l5 6M16 6l5 6-5 6" />
          </svg>
        </span>
      )}
    </div>
  );
}
