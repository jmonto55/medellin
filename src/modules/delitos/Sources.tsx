import { CUTOFF_TEXT, PERIOD_TEXT, PROJECTED, yearOf } from "./data";

const now = yearOf(PROJECTED);

export function Sources() {
  return (
    <>
      <details className="glass">
        <summary>De dónde salen los datos</summary>
        <ul>
          <li>
            <b>Casos 2019 a {now}:</b> informes del SISC, la oficina de datos de seguridad de la Alcaldía de Medellín,
            con corte al {CUTOFF_TEXT} de {now}.
          </li>
          <li>
            <b>Casos 2003 a 2018:</b>{" "}
            <a href="https://medata.app.medellin.gov.co/">datos abiertos de la Alcaldía (MEData)</a>. Ese archivo repite
            filas cuando a una persona le roban varias cosas, así que aquí se cuenta una sola vez cada caso. En los años
            en que las dos fuentes coinciden, 2019 a 2022, los totales de hurtos y motos casi no se diferencian.
          </li>
          <li>
            <b>{now} es una proyección.</b> Las denuncias de los últimos meses todavía están entrando. Por eso se usan
            los casos de {PERIOD_TEXT} y se supone que el año termina como terminó {now - 1}. En homicidios se usan los
            casos hasta el {CUTOFF_TEXT}.
          </li>
          <li>
            <b>Extorsión empieza en 2012</b> porque antes faltaba la comuna en muchos casos.{" "}
            <b>Lesiones empieza en 2019</b>, el primer año de los informes.
          </li>
          <li>
            <b>Son casos denunciados o registrados.</b> Si la gente denuncia más, la cifra también sube.
          </li>
          <li>
            <b>Violencia intrafamiliar</b> no está, aunque es de las más denunciadas: en 2024 casi 4 de cada 10 casos no
            dicen en qué comuna pasaron.
          </li>
          <li>
            <b>Habitantes:</b> proyecciones del DANE y la Alcaldía desde 2018. Por comuna, de 2003 a 2017 es un cálculo
            propio entre los datos de 1993, 2005 y 2018, así que es aproximado.
          </li>
          <li>
            <b>Homicidios sin comuna:</b> entre 2003 y 2008, del 7 % al 19 % no dice en qué comuna pasó. En esos años las
            cifras por comuna se quedan cortas.
          </li>
          <li>
            <b>La Candelaria</b> es el centro: mucha gente pasa por allí sin vivir allí, y eso sube su cifra por
            habitante. En lugares pequeños como Palmitas, un solo caso mueve mucho la cifra.
          </li>
        </ul>
      </details>
      <p className="credit">
        Datos hasta el {CUTOFF_TEXT} de {now}. Sitio independiente, no pertenece a la Alcaldía de Medellín.
      </p>
    </>
  );
}
