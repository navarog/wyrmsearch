import "./DragonCard.css";
import { renderText, renderFledglingAbility } from "./Card";
import VP from "../assets/icons/VP.svg";
import EggCapacity from "../assets/icons/EggCapacity.svg";
import BlueStar from "../assets/icons/BlueStar.svg";
import ExpansionIndicator from "./ExpansionIndicator";
import { silhouetteMissing, silhouettePlace, silhouetteUrl, useSilhouette } from "../silhouettes/silhouettes";
import { printingsOf } from "../printings/printings.mjs";
import { Printings } from "../printings/Printings";
import { ENGLISH, plainPattern } from "../i18n/i18n.mjs";
import { lookupFor, textMarks } from "../i18n/provenance.mjs";
import { useFit } from "./fit";
import shyBackground from "../assets/card-backgrounds/dragon-card-background-shy.png";
import playfulBackground from "../assets/card-backgrounds/dragon-card-background-playful.png";
import helpfulBackground from "../assets/card-backgrounds/dragon-card-background-helpful.png";
import aggressiveBackground from "../assets/card-backgrounds/dragon-card-background-aggressive.png";

const backgroundMap = {
  shy: shyBackground,
  playful: playfulBackground,
  helpful: helpfulBackground,
  aggressive: aggressiveBackground
};

// The size as the card prints it, in the language shown.
const sizeNames = (t) => ({
  Hatchling: t("Hatchling"),
  Small: t("Small"),
  Medium: t("Medium"),
  Large: t("Large"),
  Fledgling: t("Fledgling"),
});

// A hatchling's ability has a sentence for each of its ability icons. Where a
// sentence ends is the language's to say (`sentenceEnd` in its file).
function sentences(text, t) {
  const end = plainPattern(t.sentenceEnd);
  return text.split(new RegExp(`([^${end}]+${end}?)`, "u")).filter(Boolean);
}

function costToIcons(data, t) {
  const costFields = ["Coin", "Meat", "Gold", "Crystal", "Egg", "Milk"];
  const finalCost = [];
  costFields.forEach((field) => {
    for (let i = 0; i < data[field]; i++) {
      finalCost.push(field);
    }
  });
  if (finalCost.length === 0) {
    finalCost.push("NoResourceCost");
  }
  
  const costIcons = finalCost.map((part, index) => {
    return (
      <img
        className="cost-icon"
        key={index}
        src={require(`../assets/icons/${part}.svg`)}
        alt={t.symbol(part)}
      />
    );
  });

  // Add slash and BlueStar if ignoreCost is "x"
  if (data.ignoreCost === "x") {
    return (
      <>
        {costIcons}
        <span className="cost-slash">/</span>
        <img
          className="cost-icon"
          src={BlueStar}
          alt={t("Ignore Cost")}
        />
      </>
    );
  }

  return costIcons;
}

function renderAbilityWithIgnoreCost(text, abilityType, ignoreCost, t) {
  if (ignoreCost === "x") {
    // Find the first sentence, up to where the language ends one
    const dotIndex = text.indexOf(t.sentenceEnd);
    if (dotIndex !== -1) {
      const afterFirst = dotIndex + t.sentenceEnd.length;
      const firstSentence = text.substring(0, afterFirst);
      const remainingText = text.substring(afterFirst).trim();
      
      return (
        <div className="ability-ignore-cost">
          <div className="ability-first-sentence">
            <img
              className="ability-star-icon"
              src={BlueStar}
              alt={t("Ignore Cost")}
            />
            <div className="first-sentence-text">{renderText(firstSentence, t)}</div>
          </div>
          {remainingText && (
            <div className="ability-remaining-text">
              <img
                className="ability-icon"
                src={require(`../assets/icons/${abilityType}.svg`)}
                alt={t.symbol(abilityType)}
              />
              <div>{renderText(remainingText, t)}</div>
            </div>
          )}
        </div>
      );
    }
  }
  
  // Default rendering for non-ignore cost or text without dots
  return (
    <div className="ability-default">
      <img
        className="ability-icon"
        src={require(`../assets/icons/${abilityType}.svg`)}
        alt={t.symbol(abilityType)}
      />
      <div>{renderText(text, t)}</div>
    </div>
  );
}

// The ability as the card's kind draws it: a hatchling's in a part for each
// sentence, a fledgling's under its training boxes, any other beside its
// symbol.
function renderAbility(data, ability, t) {
  if (data.size === "Hatchling") {
    return (
      <div>
        {sentences(ability.trim(), t)
          .map(
            (sentence, index) =>
              sentence && (
                <div key={index}>
                  {index > 0 && (
                    <div className="divider"></div>
                  )}
                   <div className="ability-hatchling">
                  {data.abilityType.split(", ").length > index && (
                    <img
                    className="hatchling-ability-icon"
                    src={require(`../assets/icons/${
                      data.abilityType.split(", ")[index]
                    }.svg`)}
                    alt={data.abilityType.split(", ").map(t.symbol).join(", ")}
                    />
                  )}
                  <div className="hatchling-ability-text">{renderText(sentence, t)}</div>
                  </div>
                </div>
              )
            )}
      </div>
    );
  }
  if (data.size === "Fledgling") {
    return renderFledglingAbility(ability, data.abilityType, t);
  }
  return renderAbilityWithIgnoreCost(ability, data.abilityType, data.ignoreCost, t);
}

// A card that was printed twice with other words shows both printings, one
// under the other, each under the name of its box (src/printings/). The
// printings differ in their words only, so where the ability stands beside
// one symbol the two share it.
function renderPrintings(data, printings, t) {
  const besideOneSymbol = data.size !== "Hatchling" && data.size !== "Fledgling" && data.ignoreCost !== "x";
  if (!besideOneSymbol) {
    return <Printings printings={printings} t={t} render={(ability) => renderAbility(data, ability, t)} />;
  }
  return (
    <div className="ability-default">
      <img
        className="ability-icon"
        src={require(`../assets/icons/${data.abilityType}.svg`)}
        alt={t.symbol(data.abilityType)}
      />
      <Printings printings={printings} t={t} render={(ability) => renderText(ability, t)} />
    </div>
  );
}

const DragonCard = ({ data, t }) => {
  const backgroundImage = backgroundMap[data.personality.toLowerCase()];
  const withSilhouette = useSilhouette(data.id);
  const printings = printingsOf(data);
  // The lookup the ability is drawn with: the language's, or English.
  const words = lookupFor(data, "ability", t);
  // The words a language gives are fitted to the ability's place, under
  // the torn line and the personality's band of the card's paper (fit.js).
  // The English words were set to the place and are drawn as before.
  const place = useFit(words.language !== ENGLISH, data);
  return (
    <div className="dragon-card" style={{ backgroundImage: `url("${backgroundImage}")` }}>
      {/* The dragon's silhouette, behind everything else on the card. It
          says nothing the name does not, hence the empty alt. The layer
          around it holds a second copy of the card's paper for the picture
          to be multiplied onto; DragonCard.css says why, and where the
          picture is put. A shape that does not sit in the middle of its
          picture is moved (silhouettePlace). A picture that does not
          arrive takes its layer with it, so no broken-picture box is drawn
          on the card. */}
      {withSilhouette && (
        <div className="silhouette-layer" style={{ backgroundImage: `url("${backgroundImage}")`, ...silhouettePlace(data.id) }}>
          <img
            className="silhouette"
            src={silhouetteUrl(data.id)}
            alt=""
            width="450"
            height="685"
            loading="lazy"
            decoding="async"
            onError={() => silhouetteMissing(data.id)}
          />
        </div>
      )}
      {/* The name and the ability carry what the card's note about its
          translation needs of them (src/i18n/provenance.mjs): nothing,
          on a card that has no note. */}
      <div className="upper-container" {...textMarks(data, "name")}>{lookupFor(data, "name", t).upper(data.name)}</div>
      <div className="middle-container">
        <div className="left-column">
          <div className="cost">{costToIcons(data, t)}</div>
          <div className="habitats">
            <div
              className={
                data["Crimson Cavern"] ? "crimson-habitat" : "empty-habitat"
              }
            />
            <div
              className={
                data["Golden Grotto"] ? "golden-habitat" : "empty-habitat"
              }
            />
            <div
              className={
                data["Amethyst Abyss"] ? "amethyst-habitat" : "empty-habitat"
              }
            />
          </div>
          <div className="number">{data.number}</div>
        </div>
        <div className="right-column">
          <div className="VP">
            <img src={VP} alt={t("VP")} />
            <div className="VP-value">{data.VP}</div>
          </div>
          {data.size === "Fledgling" && (
            <div className="per-text">{t("per")}</div>
          )}
          <div className="size">{t.upper(sizeNames(t)[data.size] || data.size)}</div>
          <div className="eggs">
            {Array(Number(data.capacity))
              .fill(0)
              .map((_, index) => (
                <img
                className="egg-icon"
                key={index}
                src={EggCapacity}
                alt={t("Egg")}
                />
              ))}
          </div>
        </div>
      </div>
      <div ref={place} className={["lower-container", data.size === "Fledgling" && "fledgling", printings && "printed-twice"].filter(Boolean).join(" ")}>
        <div className="ability" {...textMarks(data, "ability")}>
          {printings ? renderPrintings(data, printings, words) : renderAbility(data, data.ability, words)}
        </div>
      </div>
      <ExpansionIndicator expansion={data.expansion} variant="dragon" />
    </div>
  );
};

export default DragonCard;
