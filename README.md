# medellin

Open data about Medellín, by comuna. The first module is `delitos`: homicides, theft, motorbike theft, extortion and assault per 100,000 people, from 2003 to today, on a 3D map.

## Run it

```sh
pnpm install
pnpm dev
```

Open http://localhost:3000.

## How the data stays fresh

1. Every hour, `.github/workflows/update-delitos.yml` asks the city's security office (SISC) if any of its 22 PDF reports changed.
2. If one did, `pipeline/delitos/update.py` reads them all and checks that months add up to years and comunas add up to the city.
3. If the numbers hold, it commits `src/modules/delitos/data.json` and the site rebuilds.
4. If they don't, the site keeps the last good data and the job opens an issue.

Run it by hand:

```sh
pip install -r pipeline/requirements.txt
python pipeline/delitos/update.py
```

Figures for 2003 to 2018 and the population live in `pipeline/delitos/history.json`. They come from MEData and DANE and do not change.

The reports only cover two years month by month, so each January the new year has to be added by hand in `update.py`.

## Add a module

- Code and data in `src/modules/<name>`
- Pages in `src/app/<name>`
- Its update job in `pipeline/<name>` and `.github/workflows`
- Its pages in `src/app/sitemap.ts`
