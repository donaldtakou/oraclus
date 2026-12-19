import { lazy, Suspense } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PageLoadBoundary from "./PageLoadBoundary";

afterEach(() => vi.restoreAllMocks());

describe("page loading recovery", () => {
  it("catches a rejected page import without automatically reloading or replaying actions", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const reload = vi.fn();
    const Page = lazy(() => Promise.reject(new TypeError("Importing a module script failed.")));
    render(<PageLoadBoundary onReload={reload}><Suspense fallback={null}><Page /></Suspense></PageLoadBoundary>);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Recharger la page" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("renders successful page content normally", () => {
    render(<PageLoadBoundary><input aria-label="Numéro" defaultValue="55834560" /></PageLoadBoundary>);
    expect(screen.getByRole("textbox")).toHaveValue("55834560");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("recovers when navigation creates a new boundary", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const Broken = () => { throw new Error("Page failed"); };
    const { rerender } = render(<PageLoadBoundary key="/failed"><Broken /></PageLoadBoundary>);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    rerender(<PageLoadBoundary key="/auth"><input aria-label="Numéro" /></PageLoadBoundary>);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });
});