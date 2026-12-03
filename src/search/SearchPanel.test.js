import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import cards from "../assets/cards.json";
import { useState } from "react";
import Search from "./Search";
import { defaultQuery } from "./address.mjs";

const allCardsById = Object.fromEntries(cards.map((card) => [card.id, card]));
const cardState = {
  allCards: cards,
  allCardsById,
  filteredCardIds: cards.map((card) => card.id),
};

// App keeps the view (see useViewInAddress.js); this stands in for it.
function SearchWithView() {
  const [query, setQuery] = useState(defaultQuery);
  return (
    <Search cardState={cardState} triggerSearch={() => {}} query={query} setQuery={setQuery} />
  );
}

const renderSearch = () => {
  render(<SearchWithView />);
  // The filters sit in the collapsed part of the accordion: open it
  fireEvent.click(screen.getByRole("button", { expanded: false }));
};

test("the 'no resource cost' count only counts dragons", () => {
  renderSearch();
  expect(screen.getByRole("button", { name: "No Resource Cost (9)" })).toBeTruthy();
});

test("the When Played ability icon shows when it is turned off", () => {
  renderSearch();
  const icon = screen.getByRole("button", { name: "When Played" });
  expect(icon).toHaveClass("active");
  fireEvent.click(icon);
  expect(icon).not.toHaveClass("active");
});

test("the resource, ability and cave toggles are buttons that report their state", () => {
  renderSearch();
  const names = [
    "Egg", "Milk", "Meat", "Gold", "Crystal", "Coin", "No Resource Cost", "Ignore Cost",
    "When Played", "Adventurer", "Once Per Round", "End Game",
  ];
  names.forEach((name) => {
    const toggle = screen.getByRole("button", { name: new RegExp(`^${name}\\b`) });
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
  });
  ["Crimson", "Golden", "Amethyst"].forEach((name) => {
    const toggle = screen.getByRole("button", { name: new RegExp(`^${name} \\(`) });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
  });
});
