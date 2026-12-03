import { fireEvent, render, screen } from "@testing-library/react";
import cards from "../assets/cards.json";
import Search from "./Search";

const allCardsById = Object.fromEntries(cards.map((card) => [card.id, card]));
const cardState = {
  allCards: cards,
  allCardsById,
  filteredCardIds: cards.map((card) => card.id),
};

const renderSearch = () =>
  render(<Search cardState={cardState} triggerSearch={() => {}} />);

test("the 'no resource cost' count only counts dragons", () => {
  renderSearch();
  const icon = screen.getByAltText("No Resource Cost").parentElement;
  expect(icon.textContent).toBe("(9)");
});

test("the When Played ability icon shows when it is turned off", () => {
  renderSearch();
  const icon = screen.getByAltText("When Played").parentElement;
  expect(icon.classList.contains("active")).toBe(true);
  fireEvent.click(icon);
  expect(icon.classList.contains("active")).toBe(false);
});
