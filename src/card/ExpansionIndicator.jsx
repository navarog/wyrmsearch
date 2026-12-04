import "./ExpansionIndicator.css";
import { useT } from "../i18n/language";

const expansionAbbreviations = (t) => ({
  academy: t("DA")
});

const ExpansionIndicator = ({ expansion, variant = "dragon" }) => {
  const t = useT();
  if (!expansion || expansion === "base") {
    return null;
  }

  return (
    <div className={`expansion-indicator ${variant}`}>
      {expansionAbbreviations(t)[expansion] || expansion}
    </div>
  );
};

export default ExpansionIndicator;