// The credit of a dragon's silhouette: a small ⓘ on the card's top left
// corner that opens a panel with the credit, and from there the credits of
// all silhouettes. The same pattern as the credit of a plate on Wingsearch.
// The words say what a shape is and how it was made, name no owner of the
// art themselves and point to the footer's sentence, which does.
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

const theme = createTheme({
  typography: { fontFamily: "'Barlow Condensed', sans-serif" },
});

const dragonCount = entries.filter((entry) => entry.type === "Dragon").length;

// How the shapes were made, in the same words in the panel and in the list.
const HOW = "cut from the publisher's card art by a script, with no drawing";

export function SilhouetteCreditsDialog({ open, onClose }) {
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
          Silhouette credits ({silhouetteCount})
        </DialogTitle>
        {/* Beside the title, not in it: the dialog is named by the title. */}
        <IconButton aria-label="Close" onClick={onClose} className="silhouette-credits-close">
          <CloseIcon />
        </IconButton>
        <DialogContent dividers className="silhouette-credits">
          <p>
            The grey shapes on the dragon cards are silhouettes made for this
            site. Each one is the outline of the dragon on its card, {HOW},
            and softened at the edges as the bird silhouettes on Wingsearch
            are.
          </p>
          <p>
            The cards' own art is not shown, and no part of it is in the shapes.
            The note at the foot of the page, after the last card, says whose
            the game and its art are. The publisher's files of the art are
            not part of this site.
          </p>
          <p>
            {silhouetteCount} of the {dragonCount} dragon cards have a
            silhouette
            {without > 0 && `; the other ${without} have none yet`}.
          </p>
        </DialogContent>
      </Dialog>
    </ThemeProvider>
  );
}

export function SilhouetteCredit({ card }) {
  const withSilhouette = useSilhouette(card.id);
  const button = useRef(null);
  // "panel" is the credit of this card's shape, "list" the credits of all.
  const [shown, setShown] = useState(null);
  // Back and Forward change the list under the card, as for the rulings.
  useEffect(() => {
    if (!shown) return undefined;
    return onBackOrForward(() => setShown(null));
  }, [shown]);
  // No credit without a shape: the dragon has none, or its picture did not arrive.
  if (!withSilhouette) {
    return null;
  }
  const label = `Silhouette credit for ${card.name}`;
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
            The grey shape is a silhouette of this card's dragon: its outline,{" "}
            {HOW}, and softened at the edges.
          </p>
          <p>
            The card's own art is not shown. The note at the foot of the page says
            whose the game and its art are.
          </p>
          <button type="button" className="silhouette-credit-all" onClick={() => setShown("list")}>
            Silhouette credits
          </button>
        </Popover>
      )}
      {shown === "list" && <SilhouetteCreditsDialog open onClose={() => setShown(null)} />}
    </>
  );
}
