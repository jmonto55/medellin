import { metadataOf } from "@/modules/delitos/copy";
import { Report } from "@/modules/delitos/Report";
import { WHOLE_CITY } from "@/modules/delitos/routes";

const view = { crime: null, place: WHOLE_CITY };

export const metadata = metadataOf(view);

export default function Page() {
  return <Report view={view} />;
}
