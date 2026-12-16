import { PLACES } from "./data";
import { WHOLE_CITY } from "./routes";

type Props = { id?: string; value: number; onChange: (place: number) => void };

const options = (from: number, to: number) =>
  PLACES.map((place, index) => ({ ...place, index }))
    .filter(({ code }) => code >= from && code < to)
    .map(({ code, name, index }) => (
      <option key={code} value={index}>
        {code} · {name}
      </option>
    ));

export function PlaceSelect({ id, value, onChange }: Props) {
  return (
    <label className="select" id={id}>
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label="Elige toda la ciudad o una comuna"
      >
        <option value={WHOLE_CITY}>Toda Medellín</option>
        <optgroup label="Comunas">{options(1, 50)}</optgroup>
        <optgroup label="Corregimientos">{options(50, 100)}</optgroup>
      </select>
    </label>
  );
}
