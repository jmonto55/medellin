"use client";

import { useRouter } from "next/navigation";
import { PlaceSelect } from "./PlaceSelect";
import { hrefOf, type View } from "./routes";

export function PlaceFilter({ view }: { view: View }) {
  const router = useRouter();
  return (
    <PlaceSelect
      value={view.place}
      onChange={(place) => router.push(`${hrefOf({ ...view, place })}#resultado`)}
    />
  );
}
