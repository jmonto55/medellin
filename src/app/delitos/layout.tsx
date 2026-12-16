import { Explorer } from "@/modules/delitos/Explorer";
import "@/modules/delitos/delitos.css";

export default function DelitosLayout({ children }: { children: React.ReactNode }) {
  return (
    <main>
      <Explorer />
      {children}
    </main>
  );
}
