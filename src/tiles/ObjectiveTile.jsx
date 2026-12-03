import "./Tiles.css";
import { renderText } from "../card/Card";
import ExpansionIndicator from "../card/ExpansionIndicator";
import { sourceLabel } from "./tiles";

const ObjectiveTile = ({ data }) => (
  <div className="objective-tile">
    <div className="tile-kind">Objective</div>
    <div className="objective-body">
      <div className="objective-name">{renderText(data.name)}</div>
      {data.note && <div className="objective-note">{renderText(data.note)}</div>}
    </div>
    <div className="objective-automa" title="Automa's count in rounds 1 to 4 (solo games only)">
      Automa: {data.automa.join("/")}
    </div>
    <div className="tile-source">{sourceLabel(data.source)}</div>
    <ExpansionIndicator expansion={data.expansion} variant="dragon" />
  </div>
);

export default ObjectiveTile;
