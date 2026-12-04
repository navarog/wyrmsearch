import "./CaveCard.css";
import { renderText } from "./Card";
import ExpansionIndicator from "./ExpansionIndicator";

const CaveCard = ({ data, t }) => {
  return (
    <div className="cave-card">
      <div className="number">{data.number}</div>
      <div className="container">
        <img
          className="ability-icon"
          src={require(`../assets/icons/${data.abilityType}.svg`)}
          alt={t.symbol(data.abilityType)}
        />
        <div className="ability-text">{renderText(data.ability, t)}</div>
      </div>
      <ExpansionIndicator expansion={data.expansion} variant="cave" />
    </div>
  );
};

export default CaveCard;
