import "./Printings.css";

// The box a printing came in, in the words of the expansion filter.
const boxNames = (t) => ({
  base: t("Base Game"),
  academy: t("Dragon Academy"),
});

/**
 * The printings of a card that was printed twice with other words
 * (printings.mjs), one under the other, each under the name of the box it
 * came in. `render` draws the words of one printing; `t` is the lookup of
 * the language shown.
 */
export function Printings({ printings, render, t }) {
  const names = boxNames(t);
  return (
    <dl className="printings">
      {printings.map((printing) => (
        <div className="printing" key={printing.expansion}>
          <dt className="printing-box">{t.upper(names[printing.expansion] || printing.expansion)}</dt>
          <dd className="printing-words">{render(printing.ability)}</dd>
        </div>
      ))}
    </dl>
  );
}
