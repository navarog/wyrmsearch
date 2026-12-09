import "./Tiles.css";
import { renderText } from "../card/Card";
import ExpansionIndicator from "../card/ExpansionIndicator";
import VP from "../assets/icons/VP.svg";
import { sourceLabel } from "./tiles";
import { useT } from "../i18n/language";
import { lookupFor, textMarks } from "../i18n/provenance.mjs";

const Spaces = ({ count, wide = false }) => (
  <div className="tile-spaces">
    {Array.from({ length: count }, (_, i) => (
      <span key={i} className={`tile-space ${wide ? "wide" : ""}`} />
    ))}
  </div>
);

const VPLabel = ({ value }) => {
  const t = useT();
  return (
    <span className="vp-span">
      {value}
      <img className="text-icon" src={VP} alt={t("VP")} />
    </span>
  );
};

const GuildTile = ({ data, t }) => {
  const guild = data.id.replace(/^guild-/, "").replace(/-\d-\d$/, "");
  return (
    <div className={`guild-tile guild-${guild}`}>
      <div className="tile-header">
        <span className="tile-players">{t("{players} player", { players: data.players })}</span>
        {/* The name, the rows and the note carry what the tile's note about
            its translation needs of them, and a text the language left in
            English says that it is English (src/i18n/provenance.mjs):
            nothing, on the English page. */}
        <h2 className="tile-name" {...textMarks(data, "name")}>{data.name}</h2>
      </div>
      <div className="tile-rows" {...textMarks(data, "rows")}>
        {data.rows.map((row, i) => (
          <div className="tile-row" key={i}>
            <Spaces count={row.spaces} />
            <div className="tile-text">{renderText(row.text, lookupFor(data, "rows", t))}</div>
          </div>
        ))}
      </div>
      <div className="tile-end-game">
        {data.endGame.length > 0 && (
          <div className="tile-end-game-label">
            <strong>{t("END GAME:")}</strong> <em>{t("Gain printed VP")}</em>
          </div>
        )}
        <div className="tile-end-game-spaces">
          {data.endGame.map((vp) => (
            <div className="tile-end-game-space" key={vp}>
              <span className="tile-space" />
              <VPLabel value={vp} />
            </div>
          ))}
          <div className="tile-end-game-space unlimited">
            <span className="tile-space wide" />
            <span>
              <VPLabel value={data.endGameUnlimited} /> <em>{t("(unlimited)")}</em>
            </span>
          </div>
        </div>
        {data.note && <div className="tile-note" {...textMarks(data, "note")}>{renderText(data.note, lookupFor(data, "note", t))}</div>}
      </div>
      <div className="tile-source">{sourceLabel(data.source, t)}</div>
      <ExpansionIndicator expansion={data.expansion} variant="dragon" />
    </div>
  );
};

export default GuildTile;
