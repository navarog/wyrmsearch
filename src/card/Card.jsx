import React from "react";
import DragonCard from "./DragonCard";
import CaveCard from "./CaveCard";
import GuildTile from "../tiles/GuildTile";
import ObjectiveTile from "../tiles/ObjectiveTile";
import VP from "../assets/icons/VP.svg";
import Adventurer from "../assets/icons/Adventurer.svg";
import Book from "../assets/icons/Book.svg";
import FledglingArrow from "../assets/icons/FledglingArrow.svg";
import { plainPattern } from "../i18n/i18n.mjs";
import { useT } from "../i18n/language";

// The word a card's text has for each personality, in the language shown,
// and the personality whose colour it gets.
const personalityWords = (t) => ({
  [t("AGGRESSIVE")]: "aggressive",
  [t("PLAYFUL")]: "playful",
  [t("HELPFUL")]: "helpful",
  [t("SHY")]: "shy",
});

function highlightText(text, t) {
  const highlights = personalityWords(t);
  const words = Object.keys(highlights).map(plainPattern);
  let parts = text.split(new RegExp(`(${words.join("|")})`, "gi")).filter(Boolean);
  return (
    <>
      {parts.map((part, index) => {
        if (Object.prototype.hasOwnProperty.call(highlights, part)) {
          return (
            <span key={index} className={`highlight-${highlights[part]}`}>
              {part}
            </span>
          );
        } else {
          return part;
        }
      })}
    </>
  );
}

// `t` is the lookup of the language shown (src/i18n/i18n.mjs): it names the
// symbols for those who cannot see them, and the words to highlight.
export function renderText(text, t) {
  if (!text) {
    return text;
  }

  // First split by <br> tags to handle line breaks
  const lines = text.split('<br>');
  
  return lines.map((line, lineIndex) => (
    <React.Fragment key={lineIndex}>
      {lineIndex > 0 && <br />}
      {renderTextLine(line, t)}
    </React.Fragment>
  ));
}

function renderTextLine(text, t) {
  const parts = text.split(/(\[.*?\])|(\*.*?\*)/g).filter(Boolean);
  return parts.map((part, index) => {
    if (part.match(/^\[.*?\]$/)) {
      part = part.slice(1, -1);
      if (part.startsWith("VP")) {
        return (
          <span key={index} className="vp-span">
            {part.replace("VP-", "")}
            <img className="text-icon" key={index} src={VP} alt={t("VP")} />
          </span>
        );
      }
      return (
        <img
          className="text-icon"
          key={index}
          src={require(`../assets/icons/${part}.svg`)}
          alt={t.symbol(part)}
        />
      );
    }

    if (part.match(/^\*.*?\*$/)) {
      part = part.slice(1, -1);
      return <strong key={index}>{part}</strong>
    }

    return <span key={index}>{highlightText(part, t)}</span>;
  });
}

export function renderFledglingAbility(text, abilityType, t) {
  if (!text || !text.includes('<br>')) {
    return renderText(text, t);
  }

  const [resourceLine, effectLine] = text.split('<br>');
  
  // Extract resources from the first line
  const resourceMatches = resourceLine.match(/\[([^\]]+)\]/g) || [];
  const resources = resourceMatches.map(match => match.slice(1, -1));

  return (
    <div className="fledgling-ability">
      <div className="fledgling-resource-line">
        <img
          className="text-icon adventurer-icon"
          src={Adventurer}
          alt={t("Adventurer")}
        />
        <div className="right-aligned-icons">
          <img
            className="text-icon"
            src={Book}
            alt={t("Book")}
          />
          <img
            className="fletching-arrow"
            src={FledglingArrow}
            alt={t("Arrow")}
          />
          <div className="resource-chain">
            {resources.map((resource, index) => (
              <React.Fragment key={index}>
                {index > 0 && (
                  <img
                    className="fletching-arrow"
                    src={FledglingArrow}
                    alt={t("Arrow")}
                  />
                )}
                <div className="resource-item">
                  <img
                    className="text-icon"
                    src={require(`../assets/icons/${resource}.svg`)}
                    alt={t.symbol(resource)}
                  />
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
      <div className="fledgling-effect-line">
        <img
          className="text-icon ability-type-icon"
          src={require(`../assets/icons/${abilityType}.svg`)}
          alt={t.symbol(abilityType)}
        />
        <span className="effect-text">{renderTextLine(effectLine, t)}</span>
      </div>
    </div>
  );
}

const Card = ({ data }) => {
  const t = useT();

  if (data.type === "Dragon") {
    return DragonCard({ data, t });
  }

  if (data.type === "Cave") {
    return CaveCard({ data, t });
  }

  if (data.type === "Guild") {
    return GuildTile({ data, t });
  }

  if (data.type === "Objective") {
    return ObjectiveTile({ data, t });
  }
};

export default Card;
