import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import Page from "@/app/ausprobieren/licht-und-schatten/page";
import Home from "@/app/page";

const button = (name: string) => screen.getByRole("button", { name });
const image = () => screen.getByRole("img").innerHTML;
function selected(...names: string[]) {
  for (const name of names) expect(button(name)).toHaveAttribute("aria-pressed", "true");
}

it("links the experiment from the start page and back", () => {
  const home = render(<Home />);
  expect(screen.getByRole("link", { name: "Licht und Schatten ausprobieren" }))
    .toHaveAttribute("href", "/ausprobieren/licht-und-schatten/");
  home.unmount();
  render(<Page />);
  expect(screen.getByRole("link", { name: "Zurück" })).toHaveAttribute("href", "/");
});

it("changes one control at a time, remembers each view and resets both without WebGL", () => {
  const context = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  try {
    render(<Page />);
    const initial = image();
    selected("Tisch", "Links", "Tief");
    fireEvent.click(button("Rechts"));
    selected("Rechts", "Tief");
    expect(image()).not.toEqual(initial);
    expect(screen.getByRole("status")).toHaveTextContent("lange Schatten fällt nach links");
    fireEvent.click(button("Hoch"));
    selected("Rechts", "Hoch");
    expect(screen.getByRole("img")).toHaveAccessibleName(/kurze Schatten fällt nach links/);
    const high = image();
    fireEvent.click(button("Wand"));
    selected("Wand", "Weiter weg");
    expect(screen.queryByRole("button", { name: "Links" })).toBeNull();
    const far = image();
    fireEvent.click(button("Näher zur Lampe"));
    expect(screen.getByRole("status")).toHaveTextContent("Wand ist groß");
    expect(image()).not.toEqual(far);
    fireEvent.click(button("Tisch"));
    expect(image()).toEqual(high);
    fireEvent.click(button("Wand"));
    selected("Näher zur Lampe");
    fireEvent.click(button("Zurücksetzen"));
    expect(image()).toEqual(initial);
    fireEvent.click(button("Wand"));
    expect(image()).toEqual(far);
    expect(context).not.toHaveBeenCalled();
  } finally {
    context.mockRestore();
  }
});

it("restores the complete wall SVG after moving the cup near and back", () => {
  render(<Page />);
  for (const name of ["Rechts", "Hoch", "Wand"]) fireEvent.click(button(name));
  const scene = screen.getByRole("img");
  const far = scene.outerHTML;
  for (const name of ["Näher zur Lampe", "Weiter weg"]) {
    button(name).focus();
    fireEvent.click(button(name));
    selected("Wand", name);
    if (name === "Näher zur Lampe") expect(scene.outerHTML).not.toEqual(far);
  }
  expect(screen.getByRole("img").outerHTML).toEqual(far);
});

it("supports arrow keys without repeats, browser shortcuts or unintended changes in wall mode", () => {
  const { unmount } = render(<Page />);
  const key = (key: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key });
  key("ArrowUp");
  selected("Hoch", "Links");
  button("Hoch").focus();
  key("ArrowRight");
  selected("Hoch", "Rechts");
  expect(button("Hoch")).toHaveFocus();
  fireEvent.keyDown(button("Hoch"), { key: "ArrowLeft", altKey: true });
  fireEvent.keyDown(button("Hoch"), { key: "ArrowDown", repeat: true });
  selected("Hoch", "Rechts");
  key("ArrowDown");
  key("ArrowLeft");
  selected("Tief", "Links");
  button("Wand").focus();
  fireEvent.click(button("Wand"));
  key("ArrowLeft");
  selected("Näher zur Lampe");
  const near = image();
  key("ArrowUp");
  expect(image()).toEqual(near);
  key("ArrowRight");
  selected("Weiter weg");
  for (const activation of ["Enter", " "]) {
    expect(fireEvent.keyDown(button("Wand"), { key: activation })).toBe(true);
    expect(fireEvent.keyDown(button("Wand"), { key: activation, repeat: true })).toBe(false);
  }
  unmount();
  expect(fireEvent.keyDown(document.body, { key: "ArrowLeft" })).toBe(true);
});
