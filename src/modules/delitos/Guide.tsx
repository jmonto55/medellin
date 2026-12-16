"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

const STEPS = [
  { target: "delitos", text: "Elige qué delito quieres ver" },
  { target: "donde", text: "Elige una comuna, o tócala en el mapa" },
  { target: "linea", text: "Desliza para ver cómo cambió cada año" },
];

type Props = { onClose: () => void; onDemo: () => () => void };
type Spot = { hole: React.CSSProperties; bubble: React.CSSProperties };

export function Guide({ onClose, onDemo }: Props) {
  const [step, setStep] = useState(0);
  const [spot, setSpot] = useState<Spot>();
  const bubble = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const last = step === STEPS.length - 1;

  const locate = useCallback(() => {
    const area = document.getElementById(STEPS[step].target)!.getBoundingClientRect();
    const { offsetWidth, offsetHeight } = bubble.current!;
    const left = Math.max(16, Math.min(innerWidth - offsetWidth - 16, area.left + area.width / 2 - offsetWidth / 2));
    const above = area.top > innerHeight / 2;
    setSpot({
      hole: { left: area.left - 8, top: area.top - 8, width: area.width + 16, height: area.height + 16 },
      bubble: { left, top: above ? area.top - offsetHeight - 28 : area.bottom + 28 },
    });
  }, [step]);

  useLayoutEffect(() => {
    locate();
    next.current?.focus({ preventScroll: true });
    addEventListener("resize", locate);
    return () => removeEventListener("resize", locate);
  }, [locate]);

  useEffect(() => {
    if (last) return onDemo();
  }, [last, onDemo]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.documentElement.classList.add("locked");
    addEventListener("keydown", onKey);
    return () => {
      document.documentElement.classList.remove("locked");
      removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const advance = () => {
    if (last) onClose();
    else setStep(step + 1);
  };

  const onBackdrop = (event: React.MouseEvent) => {
    if (event.target !== event.currentTarget) return;
    const { clientX: x, clientY: y } = event;
    const area = document.getElementById(STEPS[step].target)!.getBoundingClientRect();
    if (x < area.left || x > area.right || y < area.top || y > area.bottom) return;
    const link = document.elementsFromPoint(x, y).find((element) => element.closest("#delitos a"));
    if (link) (link.closest("a") as HTMLAnchorElement).click();
    advance();
  };

  return (
    <div className="guide" role="dialog" aria-modal="true" aria-labelledby="guia" onClick={onBackdrop}>
      <div className="hole" style={spot?.hole} />
      <div className="bubble" ref={bubble} style={spot?.bubble}>
        <p id="guia">{STEPS[step].text}</p>
        <div>
          <button className="skip" onClick={onClose}>
            Saltar
          </button>
          <small>
            {step + 1} de {STEPS.length}
          </small>
          <button className="next" ref={next} onClick={advance}>
            {last && "Empezar"}
            {!last && "Siguiente"}
          </button>
        </div>
      </div>
    </div>
  );
}
