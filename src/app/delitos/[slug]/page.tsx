import { notFound } from "next/navigation";
import { metadataOf } from "@/modules/delitos/copy";
import { CRIMES } from "@/modules/delitos/crimes";
import { PLACES } from "@/modules/delitos/data";
import { Report } from "@/modules/delitos/Report";
import { parseView } from "@/modules/delitos/routes";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => [...CRIMES, ...PLACES].map(({ slug }) => ({ slug }));

async function viewOf({ params }: Props) {
  return parseView([(await params).slug]) ?? notFound();
}

export const generateMetadata = async (props: Props) => metadataOf(await viewOf(props));

export default async function Page(props: Props) {
  return <Report view={await viewOf(props)} />;
}
