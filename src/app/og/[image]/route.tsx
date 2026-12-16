import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { compareTo, formatRate } from "@/modules/delitos/format";
import { CRIMES, HOMICIDE } from "@/modules/delitos/crimes";
import { LAST_FULL, placeAt, rateOf, yearOf } from "@/modules/delitos/data";
import { titleOf } from "@/modules/delitos/copy";
import { allViews, imageOf } from "@/modules/delitos/routes";
import { SITE } from "@/site";

export const dynamic = "force-static";
export const dynamicParams = false;

const fileOf = (path: string) => path.split("/").pop()!;
const views = new Map(allViews().map((view) => [fileOf(imageOf(view)), view]));

export const generateStaticParams = () => [...views.keys()].map((image) => ({ image }));

const font = (weight: number) =>
  readFile(join(process.cwd(), `node_modules/@fontsource/figtree/files/figtree-latin-${weight}-normal.woff`));

export async function GET(_: Request, { params }: { params: Promise<{ image: string }> }) {
  const view = views.get((await params).image)!;
  const index = view.crime ?? HOMICIDE;
  const crime = CRIMES[index];
  const area = placeAt(view.place);
  const years = Array.from({ length: LAST_FULL - crime.start + 1 }, (_, i) => i + crime.start);
  const rates = years.map((year) => rateOf(area, index, year));
  const top = Math.max(...rates, 1);
  const last = rates[rates.length - 1];
  const [strong, regular] = await Promise.all([font(900), font(600)]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          fontFamily: "Figtree",
          color: "#231a2e",
          background: `linear-gradient(135deg, ${crime.sky[0]}, #fbf5f2 45%, ${crime.sky[1]})`,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 30, fontWeight: 600, color: "#5d5368" }}>{SITE.name}</div>
          <div style={{ fontSize: 68, fontWeight: 900, letterSpacing: -2, lineHeight: 1.1 }}>{titleOf(view)}</div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", width: 480 }}>
            <div style={{ fontSize: 150, fontWeight: 900, letterSpacing: -7, lineHeight: 1 }}>{formatRate(last)}</div>
            <div style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.25 }}>
              {`${crime.plural} por cada 100.000 habitantes en ${yearOf(LAST_FULL)}`}
            </div>
            <div style={{ display: "flex", marginTop: 22 }}>
              <div
                style={{
                  padding: "12px 24px",
                  borderRadius: 24,
                  background: crime.deep,
                  color: "#fff",
                  fontSize: 32,
                  fontWeight: 900,
                }}
              >
                {compareTo(rates[0], last, yearOf(crime.start)).replace(/^▼ /, "↓ ").replace(/^▲ /, "↑ ")}
              </div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", width: 540 }}>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 5, height: 290 }}>
              {rates.map((rate, i) => (
                <div
                  key={years[i]}
                  style={{
                    flex: 1,
                    height: Math.max(4, (rate / top) * 290),
                    borderRadius: 6,
                    background: i === rates.length - 1 ? crime.deep : crime.color,
                    opacity: i === rates.length - 1 ? 1 : 0.55,
                  }}
                />
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, fontWeight: 600, marginTop: 10 }}>
              <span>{yearOf(crime.start)}</span>
              <span>{yearOf(LAST_FULL)}</span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Figtree", data: strong, weight: 900 },
        { name: "Figtree", data: regular, weight: 600 },
      ],
    },
  );
}
