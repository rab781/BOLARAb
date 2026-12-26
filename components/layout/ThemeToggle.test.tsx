// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { THEME_COLOR, THEME_COLOR_LIGHT } from "@/lib/site";
import { setTheme, THEME_KEY } from "@/lib/theme";

import { ThemeToggle } from "./ThemeToggle";

const themeColor = () =>
  document.querySelector('meta[name="theme-color"]')?.getAttribute("content");

describe("ThemeToggle", () => {
  afterEach(() => {
    setTheme("dark");
    document.head.innerHTML = "";
  });

  it("berganti ke terang, menyimpannya, lalu kembali ke gelap", async () => {
    document.head.innerHTML = `<meta name="theme-color" content="${THEME_COLOR}">`;
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: "Tema terang", pressed: false });

    await userEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
    expect(themeColor()).toBe(THEME_COLOR_LIGHT);

    await userEvent.click(button);
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
    expect(themeColor()).toBe(THEME_COLOR);
  });
});
