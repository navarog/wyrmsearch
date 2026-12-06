import "./CaveCard.css";
import { renderText } from "./Card";
import ExpansionIndicator from "./ExpansionIndicator";
import { printingsOf } from "../printings/printings.mjs";
import { Printings } from "../printings/Printings";

const CaveCard = ({ data, t }) => {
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
          <Printings printings={printings} t={t} render={(ability) => renderText(ability, t)} />
        ) : (
          <div className="ability-text">{renderText(data.ability, t)}</div>
        )}
      </div>
      <ExpansionIndicator expansion={data.expansion} variant="cave" />
    </div>
  );
};

export default CaveCard;
