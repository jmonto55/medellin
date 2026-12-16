import Link from "next/link";

export const metadata = { title: "Página no encontrada" };

export default function NotFound() {
  return (
    <main className="missing">
      <h1>Esta página no existe</h1>
      <Link href="/delitos">Ir al mapa de Medellín</Link>
    </main>
  );
}
