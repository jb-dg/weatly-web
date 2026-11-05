// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import "@/lib/i18n";
import { UiKitDemo } from "@/components/ui/demo/UiKitDemo";

import { runAxe, violationsSummary } from "./axe";

const renderDemo = () =>
  render(
    <MemoryRouter initialEntries={["/__ui"]}>
      <UiKitDemo />
    </MemoryRouter>,
  );

describe("page de démonstration du kit : axe-core", () => {
  it("sans violation au repos", async () => {
    const { container } = renderDemo();
    expect(violationsSummary(await runAxe(container))).toEqual([]);
  });

  it("sans violation avec la modale et la feuille ouvertes", async () => {
    const user = userEvent.setup();
    renderDemo();
    for (const name of ["dialog", "sheet"]) {
      await user.click(screen.getByRole("button", { name }));
      expect(violationsSummary(await runAxe(document.body))).toEqual([]);
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).toBeNull();
    }
  });
});
