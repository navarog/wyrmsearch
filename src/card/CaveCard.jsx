import "./CaveCard.css";
import { renderText } from "./Card";
import ExpansionIndicator from "./ExpansionIndicator";
import { printingsOf } from "../printings/printings.mjs";
import { Printings } from "../printings/Printings";
import { lookupFor, textMarks } from "../i18n/provenance.mjs";

const CaveCard = ({ data, t: shown }) => {
  // The ability carries what the card's note about its translation needs
  // of it (src/i18n/provenance.mjs): nothing, on a card that has no note.
  const marks = textMarks(data, "ability");
  const t = lookupFor(data, "ability", shown);
  // A cave that was printed twice with other words shows both printings,
  // one under the other, each under the name of its box (src/printings/).
  const printings = printingsOf(data);
  return (
    <div className={printings ? "cave-card printed-twice" : "cave-card"}>
      <div className="number">{data.number}</div>
      <div className="container">
        <img
          className="ability-icon"
          src={require(`../assets/icons/${data.abilityType}.svg`)}
          alt={t.symbol(data.abilityType)}
        />
        {printings ? (
          <Printings printings={printings} t={t} marks={marks} render={(ability) => renderText(ability, t)} />
        ) : (
          <div className="ability-text" {...marks}>{renderText(data.ability, t)}</div>
        )}
      </div>
      <ExpansionIndicator expansion={data.expansion} variant="cave" />
    </div>
  );
};

export default CaveCard;
