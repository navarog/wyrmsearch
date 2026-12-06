import "./Tiles.css";
import { renderText } from "../card/Card";
import ExpansionIndicator from "../card/ExpansionIndicator";
import { sourceLabel } from "./tiles";

const ObjectiveTile = ({ data, t }) => (
  <div className="objective-tile">
    <div className="tile-kind">{t("Objective")}</div>
    <div className="objective-body">
      <div className="objective-name">{renderText(data.name, t)}</div>
      {data.note && <div className="objective-note">{renderText(data.note, t)}</div>}
    </div>
    <div className="objective-automa" title={t("Automa's count in rounds 1 to 4 (solo games only)")}>
      {t("Automa: {counts}", { counts: data.automa.join("/") })}
    </div>
    <div className="tile-source">{sourceLabel(data.source, t)}</div>
    <ExpansionIndicator expansion={data.expansion} variant="dragon" />
  </div>
);

export default ObjectiveTile;
