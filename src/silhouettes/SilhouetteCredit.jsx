// The credit of a dragon's silhouette: a small ⓘ on the card's top left
// corner that opens a panel with the credit, and from there the credits of
// all silhouettes. The same pattern as the credit of a plate on Wingsearch.
// The words say what a shape is and how it was made, name no owner of the
// art themselves and point to the footer's sentence, which does.
//
// Every text goes through the lookup (src/i18n/i18n.mjs), each sentence
// whole, so that a language can say it its own way. The sister site's name
// is put in as a value: it is written the same in every language.
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import CloseIcon from "@mui/icons-material/Close";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Popover,
  ThemeProvider,
  createTheme,
} from "@mui/material";
import { useEffect, useId, useRef, useState } from "react";
import "./Silhouettes.css";
import { silhouetteCount, useSilhouette } from "./silhouettes";
import { entries } from "../tiles/tiles";
import { onBackOrForward } from "../search/useViewInAddress";
import { useT } from "../i18n/language";

const theme = createTheme({
  typography: { fontFamily: "'Barlow Condensed', sans-serif" },
});

const dragonCount = entries.filter((entry) => entry.type === "Dragon").length;

// How the shapes were made is said in the same words in the panel and in the
// list: "cut from the publisher's card art by a script, with no drawing"
// (test/silhouettes.test.mjs holds both texts to them).

export function SilhouetteCreditsDialog({ open, onClose }) {
  const t = useT();
  const titleId = useId();
  const without = dragonCount - silhouetteCount;
  return (
    <ThemeProvider theme={theme}>
      <Dialog
        open={open}
        onClose={onClose}
        fullWidth
        maxWidth="sm"
        scroll="paper"
        aria-labelledby={titleId}
      >
        <DialogTitle id={titleId} className="silhouette-credits-title">
          {t("Silhouette credits ({count})", { count: silhouetteCount })}
        </DialogTitle>
        {/* Beside the title, not in it: the dialog is named by the title. */}
        <IconButton aria-label={t("Close")} onClick={onClose} className="silhouette-credits-close">
          <CloseIcon />
        </IconButton>
        <DialogContent dividers className="silhouette-credits">
          <p>
            {t("The grey shapes on the dragon cards are silhouettes made for this site. Each one is the outline of the dragon on its card, cut from the publisher's card art by a script, with no drawing, and softened at the edges as the bird silhouettes on {site} are.", { site: "Wingsearch" })}
          </p>
          <p>
            {t("The cards' own art is not shown, and no part of it is in the shapes. The note at the foot of the page, after the last card, says whose the game and its art are. The publisher's files of the art are not part of this site.")}
          </p>
          <p>
            {/* How many are left takes the form the language has for that
                number; the other two numbers are put in as they are. */}
            {without > 0
              ? t.plural(
                  without,
                  "{shown} of the {dragons} dragon cards have a silhouette; the other {count} has none yet.",
                  "{shown} of the {dragons} dragon cards have a silhouette; the other {count} have none yet.",
                  { shown: silhouetteCount, dragons: dragonCount }
                )
              : t("{shown} of the {dragons} dragon cards have a silhouette.", { shown: silhouetteCount, dragons: dragonCount })}
          </p>
        </DialogContent>
      </Dialog>
    </ThemeProvider>
  );
}

export function SilhouetteCredit({ card }) {
  const t = useT();
  const withSilhouette = useSilhouette(card.id);
  const button = useRef(null);
  // "panel" is the credit of this card's shape, "list" the credits of all.
  const [shown, setShown] = useState(null);
  // Back and Forward change the list under the card, as for the rulings.
  useEffect(() => {
    if (!shown) return undefined;
    return onBackOrForward(() => setShown(null));
  }, [shown]);
  // A credit that was open when the shape went is forgotten, so that it is
  // not open again, with nobody pressing, when the picture is tried again.
  useEffect(() => {
    if (!withSilhouette) setShown(null);
  }, [withSilhouette]);
  // No credit without a shape: the dragon has none, or its picture did not arrive.
  if (!withSilhouette) {
    return null;
  }
  const label = t("Silhouette credit for {name}", { name: card.name });
  return (
    <>
      <button
        type="button"
        ref={button}
        className="silhouette-info"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={shown === "panel"}
        onClick={() => setShown("panel")}
      >
        <InfoOutlinedIcon fontSize="inherit" aria-hidden="true" />
      </button>
      {/* Escape and a press elsewhere close the panel, and the focus goes
          back to the ⓘ: the Popover sees to both. */}
      {shown === "panel" && (
        <Popover
          open
          anchorEl={button.current}
          onClose={() => setShown(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
          transformOrigin={{ vertical: "top", horizontal: "left" }}
          slotProps={{
            paper: { className: "silhouette-credit", role: "dialog", "aria-label": label },
          }}
        >
          <p>
            {t("The grey shape is a silhouette of this card's dragon: its outline, cut from the publisher's card art by a script, with no drawing, and softened at the edges.")}
          </p>
          <p>
            {t("The card's own art is not shown. The note at the foot of the page says whose the game and its art are.")}
          </p>
          <button type="button" className="silhouette-credit-all" onClick={() => setShown("list")}>
            {t("Silhouette credits")}
          </button>
        </Popover>
      )}
      {shown === "list" && <SilhouetteCreditsDialog open onClose={() => setShown(null)} />}
    </>
  );
}
