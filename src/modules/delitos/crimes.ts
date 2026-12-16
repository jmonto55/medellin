export type Crime = {
  slug: string;
  name: string;
  label: string;
  short: string;
  plural: string;
  article: "los" | "las";
  singular: string;
  start: number;
  palette: string[];
  cuts: number[];
  color: string;
  deep: string;
  pale: string;
  sky: [string, string, string];
};

export const CRIMES: Crime[] = [
  {
    slug: "homicidios",
    name: "Homicidios",
    label: "Homicidios",
    short: "Homicidios",
    plural: "homicidios",
    article: "los",
    singular: "homicidio",
    start: 0,
    palette: ["#f8e2d6", "#f6b497", "#ee7d63", "#cb3d50", "#7d1738"],
    cuts: [0, 10, 25, 70, 180],
    color: "#c93b4e",
    deep: "#8c1c3c",
    pale: "#fbd9cb",
    sky: ["#ffe3d6", "#d9ecf2", "#f4dcec"],
  },
  {
    slug: "hurtos",
    name: "Hurtos a personas",
    label: "Hurtos",
    short: "Hurtos",
    plural: "hurtos a personas",
    article: "los",
    singular: "hurto",
    start: 0,
    palette: ["#faf0cf", "#f9d36c", "#f0a02f", "#d4641b", "#7c3010"],
    cuts: [0, 200, 700, 2000, 6000],
    color: "#b95a0b",
    deep: "#8a3f08",
    pale: "#fbe3a6",
    sky: ["#ffefc9", "#d5ebe6", "#ffdccb"],
  },
  {
    slug: "robo-de-motos",
    name: "Robo de motos",
    label: "Robo de motos",
    short: "Motos",
    plural: "motos robadas",
    article: "las",
    singular: "moto robada",
    start: 0,
    palette: ["#e0f4ec", "#9fdccb", "#45b3a6", "#127d86", "#08404f"],
    cuts: [0, 80, 200, 400, 1000],
    color: "#127d86",
    deep: "#0a5560",
    pale: "#cdeee6",
    sky: ["#d6f3ea", "#dfe9fb", "#fdeeda"],
  },
  {
    slug: "extorsion",
    name: "Extorsión",
    label: "Extorsión",
    short: "Extorsión",
    plural: "extorsiones",
    article: "las",
    singular: "extorsión",
    start: 9,
    palette: ["#e9e6fb", "#bdb5f5", "#8d7de4", "#5f43c4", "#2f1b78"],
    cuts: [0, 10, 28, 60, 180],
    color: "#5f43c4",
    deep: "#41299a",
    pale: "#dcd8fb",
    sky: ["#e6e0ff", "#d3ecf1", "#ffdfea"],
  },
  {
    slug: "lesiones",
    name: "Lesiones personales",
    label: "Lesiones",
    short: "Lesiones",
    plural: "casos de lesiones personales",
    article: "los",
    singular: "caso de lesiones",
    start: 16,
    palette: ["#e3eefb", "#a9cdf4", "#5f9fe6", "#2c68c4", "#163a80"],
    cuts: [0, 130, 200, 350, 1000],
    color: "#2c68c4",
    deep: "#1c4590",
    pale: "#d6e6fb",
    sky: ["#d9e8ff", "#e2f3ec", "#fbe3ee"],
  },
];

export const HOMICIDE = 0;

export const theme = (crime: Crime) =>
  ({
    "--color": crime.color,
    "--deep": crime.deep,
    "--pale": crime.pale,
    "--sky1": crime.sky[0],
    "--sky2": crime.sky[1],
    "--sky3": crime.sky[2],
  }) as React.CSSProperties;
