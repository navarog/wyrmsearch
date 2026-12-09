import "./Tiles.css";
import { renderText } from "../card/Card";
import ExpansionIndicator from "../card/ExpansionIndicator";
import { sourceLabel } from "./tiles";
import { lookupFor, textMarks } from "../i18n/provenance.mjs";

const ObjectiveTile = ({ data, t }) => (
  <div className="objective-tile">
    <div className="tile-kind">{t("Objective")}</div>
    <div className="objective-body">
      {/* The name and the note carry what the tile's note about its
          translation needs of them, and a text the language left in English
          says that it is English (src/i18n/provenance.mjs): nothing, on the
          English page. */}
      <div className="objective-name" {...textMarks(data, "name")}>{renderText(data.name, lookupFor(data, "name", t))}</div>
      {data.note && <div className="objective-note" {...textMarks(data, "note")}>{renderText(data.note, lookupFor(data, "note", t))}</div>}
    </div>
    <div className="objective-automa" title={t("Automa's count in rounds 1 to 4 (solo games only)")}>
      {t("Automa: {counts}", { counts: data.automa.join("/") })}
    </div>
    <div className="tile-source">{sourceLabel(data.source, t)}</div>
    <ExpansionIndicator expansion={data.expansion} variant="dragon" />
  </div>
);

export default ObjectiveTile;
