import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Page from "@/app/ausprobieren/waschmaschine-3d/page";

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => vi.restoreAllMocks());

it("opens the cutaway only on request, with the approved still as the alternative", async () => {
  render(<Page />);
  expect(screen.getByRole("img", { name: /geschlossene Waschmaschine/i })).toBeVisible();
  const inside = screen.getByRole("button", { name: "Innen" });
  fireEvent.click(inside);
  expect(inside).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("img", { name: /Schnitt.*Bottich/ })).toBeVisible();
  expect(await screen.findByText(/Standbilder:/)).toBeVisible();
});

it("remains a usable explanation without WebGL: shows lifting/falling on request and then follows the water out", async () => {
  render(<Page />);
  fireEvent.click(screen.getByRole("button", { name: "Innen" }));
  expect(await screen.findByText(/Standbilder:/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Drehen" })).not.toBeInTheDocument();
  expect(screen.queryByRole("img", { name: /Schema:/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Waschen" }));
  expect(screen.getByRole("img", { name: /Schema:.*hinauf.*fällt/ })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Schleudern" }));
  expect(screen.getByRole("img", { name: /Schema:.*Löcher.*Bottich.*Pumpe/ })).toBeVisible();
  expect(screen.getByText("Die Wäsche bleibt feucht.")).toBeVisible();
  expect(screen.queryByRole("img", { name: /Schema:.*fällt/ })).not.toBeInTheDocument();
});
