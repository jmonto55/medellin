import datetime
import json
import os
import re
import sys
import tempfile
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pymupdf

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
HISTORY = HERE / "history.json"
STATE = HERE / "state.json"
OUTPUT = ROOT / "src" / "modules" / "delitos" / "data.json"

BASE = "http://informes.medellinsisc.com/informe/Dateo-casos-{}.pdf"
REPORTS = {
    0: "Medellin",
    1: "comuna-1-Popular",
    2: "comuna-2-Santa-Cruz",
    3: "comuna-3-Manrique",
    4: "comuna-4-Aranjuez",
    5: "comuna-5-Castilla",
    6: "comuna-6-Doce-de-octubre",
    7: "comuna-7-Robledo",
    8: "comuna-8-Villa-Hermosa",
    9: "comuna-9-Buenos-Aires",
    10: "comuna-10-Candelaria",
    11: "comuna-11-Laureles-Estadio",
    12: "comuna-12-America",
    13: "comuna-13-San-Javier",
    14: "comuna-14-Poblado",
    15: "comuna-15-Guayabal",
    16: "comuna-16-Belen",
    50: "corregimiento-50-Palmitas",
    60: "corregimiento-60-San-Cristobal",
    70: "corregimiento-70-Altavista",
    80: "corregimiento-80-San-Antonio-Prado",
    90: "corregimiento-90-Santa-Elena",
}

PAGES = {"hom": 2, "hur": 3, "mot": 4, "ext": 8, "les": 9}
TITLES = {"hom": "homicidio", "hur": "hurto a persona", "mot": "moto", "ext": "extorsi", "les": "lesiones"}
MONTHS = "Ene Feb Mar Abr May Jun Jul Ago Sep Oct Nov Dic".split()
MONTH_NAMES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
FIRST_YEAR = 2003
FIRST_REPORT_YEAR = 2019
LAST_YEAR = 2026
LATE_MONTHS = 3
MIN_MONTHS = 3


class BadReport(Exception):
    pass


def number(text):
    return int(text.replace(".", ""))


def request(url, method="GET"):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, method=method), timeout=90) as response:
                return response.headers.get("ETag", "").strip('"'), response.read()
        except OSError:
            if attempt == 3:
                raise
            time.sleep(5 * (attempt + 1))


def cutoff(document):
    match = re.search(r"(\d{1,2}) de (\w+) de (20\d\d)", document[1].get_text())
    if not match or match[2].lower() not in MONTH_NAMES:
        raise BadReport("no cut-off date")
    return datetime.date(int(match[3]), MONTH_NAMES.index(match[2].lower()) + 1, int(match[1]))


def yearly(page):
    width = page.rect.width
    words = page.get_text("words")
    labels = [
        ((w[0] + w[2]) / 2, w[1], int(w[4]))
        for w in words
        if re.fullmatch(r"20(19|[2-9]\d)", w[4]) and w[0] > width * 0.48
    ]
    axis = [y for _, y, year in labels if year == FIRST_REPORT_YEAR]
    if not axis:
        raise BadReport("no yearly chart")
    found = {}
    for x, y, year in labels:
        if abs(y - axis[0]) >= 3:
            continue
        values = [
            w[4]
            for w in words
            if re.fullmatch(r"[\d.]+", w[4])
            and not re.fullmatch(r"20(19|[2-9]\d)", w[4])
            and w[1] < axis[0] - 2
            and abs((w[0] + w[2]) / 2 - x) < 14
        ]
        if len(values) != 1:
            raise BadReport(f"{len(values)} values over {year}")
        found[year] = number(values[0])
    return found


def period(page, label):
    lines = [line.strip() for line in page.get_text().split("\n") if line.strip()]
    start = lines.index(label) + 1
    return [number(value) for value in lines[start : start + 2]]


def monthly(page):
    width = page.rect.width
    words = page.get_text("words")
    bottom = min(w[1] for w in words if w[4] in MONTHS and w[0] < width * 0.52)
    top = max(w[3] for w in words if w[0] < width * 0.3 and w[3] < bottom and w[4] in ("meses", "fuego"))
    values = sorted(
        ((w[0] + w[2]) / 2, number(w[4]))
        for w in words
        if re.fullmatch(r"[\d.]+", w[4]) and w[0] < width * 0.5 and top < w[1] < bottom
    )
    return [value for _, value in values]


def read(data):
    document = pymupdf.open(stream=data, filetype="pdf")
    date = cutoff(document)
    crimes = {}
    for crime, index in PAGES.items():
        page = document[index]
        if TITLES[crime] not in page.get_text().lower():
            raise BadReport(f"page {index + 1} is not about {TITLES[crime]}")
        years = yearly(page)
        months = monthly(page)
        expected = list(range(FIRST_REPORT_YEAR, date.year + 1))
        if sorted(years) != expected:
            raise BadReport(f"{crime}: years {sorted(years)}")
        if len(months) != 12 + date.month:
            raise BadReport(f"{crime}: {len(months)} months")
        to_date = period(page, "Año corrido")
        this_month = period(page, "Mes corrido")
        if sum(months[:12]) != years[date.year - 1]:
            raise BadReport(f"{crime}: {date.year - 1} months do not add up to the year")
        if sum(months[12:-1]) + this_month[1] != to_date[1]:
            raise BadReport(f"{crime}: {date.year} months do not add up to the year to date")
        crimes[crime] = {"years": years, "to_date": to_date, "months": months}
    return date, crimes


def check_totals(reports):
    for crime in PAGES:
        for year in range(FIRST_REPORT_YEAR, LAST_YEAR + 1):
            city = reports[0][crime]["years"][year]
            parts = sum(report[crime]["years"][year] for code, report in reports.items() if code)
            if parts > city or parts < city * 0.85:
                raise BadReport(f"{crime} {year}: comunas add up to {parts}, city says {city}")


def check_drift(new, old):
    for crime in range(len(PAGES)):
        for index in range(FIRST_REPORT_YEAR - FIRST_YEAR, LAST_YEAR - FIRST_YEAR):
            before = old["tot"]["v"][crime][index]
            after = new["tot"]["v"][crime][index]
            if abs(after - before) > max(20, before * 0.1):
                raise BadReport(f"crime {crime} in {FIRST_YEAR + index} moved from {before} to {after}")


def build(reports, date):
    history = json.loads(HISTORY.read_text())
    months = date.month - 1 - LATE_MONTHS
    if months < MIN_MONTHS:
        raise BadReport("too early in the year to project")

    def area(entry):
        values = []
        same_period = []
        for crime in PAGES:
            report = reports[entry["c"]][crime]
            city = reports[0][crime]

            def pair(source):
                if crime == "hom":
                    return source["to_date"]
                return [sum(source["months"][:months]), sum(source["months"][12 : 12 + months])]

            years = [report["years"][year] for year in range(FIRST_REPORT_YEAR, LAST_YEAR)]
            factor = city["years"][LAST_YEAR - 1] / pair(city)[0]
            values.append(entry["v"][len(values)] + years + [round(pair(report)[1] * factor, 1)])
            same_period.append(pair(report))
        size = LAST_YEAR - FIRST_YEAR + 1
        result = {key: entry[key] for key in ("c", "n", "r") if key in entry}
        return {**result, "p": entry["p"][:size], "v": values, "e": same_period}

    return {
        "cutoff": date.isoformat(),
        "months": months,
        "com": [area(entry) for entry in history["com"]],
        "tot": area(history["tot"]),
    }


def note(name, value):
    if "GITHUB_OUTPUT" in os.environ:
        with open(os.environ["GITHUB_OUTPUT"], "a") as output:
            output.write(f"{name}={value}\n")


def update(folder):
    urls = {code: BASE.format(name) for code, name in REPORTS.items()}
    state = json.loads(STATE.read_text()) if STATE.exists() else {}
    with ThreadPoolExecutor(6) as pool:
        tags = dict(zip(urls, pool.map(lambda url: request(url, "HEAD")[0], urls.values())))
    if state.get("etags") == {str(code): tag for code, tag in tags.items()} and "--force" not in sys.argv:
        print("No new reports.")
        return

    def load(code):
        if folder:
            cached = Path(folder) / f"{tags[code]}.pdf"
            if not cached.exists():
                cached.write_bytes(request(urls[code])[1])
            return cached.read_bytes()
        return request(urls[code])[1]

    dates = {}
    reports = {}
    for code in REPORTS:
        try:
            dates[code], reports[code] = read(load(code))
        except (BadReport, ValueError, IndexError) as error:
            raise BadReport(f"{REPORTS[code]}: {error}") from error

    if len(set(dates.values())) > 1:
        print("The reports are still being uploaded, trying again later.")
        return
    date = dates[0]
    if date.year != LAST_YEAR:
        raise BadReport(f"first reports of {date.year}: the new year has to be added by hand")
    check_totals(reports)
    data = build(reports, date)
    if OUTPUT.exists():
        check_drift(data, json.loads(OUTPUT.read_text()))
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
    STATE.write_text(json.dumps({"cutoff": date.isoformat(), "etags": tags}, indent=2) + "\n")
    note("cutoff", date.isoformat())
    print(f"Updated with cases up to {date}.")


if __name__ == "__main__":
    try:
        update(os.environ.get("REPORTS_CACHE"))
    except (BadReport, OSError) as error:
        print(f"Kept the last good data. {error}")
        note("problem", str(error).replace("\n", " "))
