// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import "@/lib/i18n";
import {
  Avatar,
  Button,
  Chip,
  EmptyState,
  ErrorBanner,
  IconButton,
  Modal,
  ProgressRing,
  SaveStatusIndicator,
  SegmentedControl,
  TabBar,
  TextField,
} from "@/components/ui";
import { ConfirmModal } from "@/web/components/ConfirmModal";

describe("Button", () => {
  it("appelle onClick, et pas quand il est désactivé", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<Button onClick={onClick}>Go</Button>);
    await user.click(screen.getByRole("button", { name: "Go" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(
      <Button onClick={onClick} disabled>
        Go
      </Button>,
    );
    await user.click(screen.getByRole("button", { name: "Go" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Go" })).toBeDisabled();
  });

  it("en chargement : focalisable, occupé, clics ignorés, libellé de chargement", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <Button loading loadingLabel="Saving" onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Saving" });
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toBeDisabled();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(button).toHaveFocus();
  });

  it("type=button par défaut (ne soumet pas un formulaire)", () => {
    render(<Button>Go</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
  });

  it("IconButton exige un nom accessible", () => {
    render(<IconButton label="Close" icon="×" />);
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });
});

describe("TextField", () => {
  it("associe label, aide et erreur", () => {
    render(<TextField label="Name" hint="Hint" error="Bad" />);
    const input = screen.getByLabelText("Name");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Bad Hint");
  });

  it("état chargement et désactivé", () => {
    render(<TextField label="Name" loading disabled />);
    const input = screen.getByLabelText("Name");
    expect(input).toHaveAttribute("aria-busy", "true");
    expect(input).toBeDisabled();
  });

  it("mode multiligne", () => {
    render(<TextField label="Notes" multiline />);
    expect(screen.getByLabelText("Notes").tagName).toBe("TEXTAREA");
  });
});

describe("Chip", () => {
  it("statique : pas un bouton ; interactif : aria-pressed", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<Chip>Tag</Chip>);
    expect(screen.queryByRole("button")).toBeNull();
    rerender(
      <Chip selected onClick={onClick}>
        Tag
      </Chip>,
    );
    const chip = screen.getByRole("button", { name: "Tag" });
    expect(chip).toHaveAttribute("aria-pressed", "true");
    await user.click(chip);
    expect(onClick).toHaveBeenCalled();
  });
});

describe("SegmentedControl", () => {
  it("choix exclusif au clavier (flèches)", async () => {
    const user = userEvent.setup();
    function Harness() {
      const [value, setValue] = useState<"a" | "b">("a");
      return (
        <SegmentedControl
          ariaLabel="View"
          value={value}
          onChange={setValue}
          options={[
            { value: "a", label: "A" },
            { value: "b", label: "B" },
          ]}
        />
      );
    }
    render(<Harness />);
    const group = screen.getByRole("radiogroup", { name: "View" });
    expect(within(group).getByRole("radio", { name: "A" })).toBeChecked();
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(within(group).getByRole("radio", { name: "B" })).toBeChecked();
  });
});

function ModalHarness({ withInitial = false }: { withInitial?: boolean }) {
  const [open, setOpen] = useState(false);
  const initial = useRef<HTMLInputElement>(null);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <Modal
        open={open}
        title="Title"
        onClose={() => setOpen(false)}
        initialFocusRef={withInitial ? initial : undefined}
        footer={<Button onClick={() => setOpen(false)}>Done</Button>}
      >
        <input ref={initial} aria-label="Field" />
      </Modal>
    </>
  );
}

describe("Modal", () => {
  it("rôle dialog, nommé par son titre, focus initial sur le premier élément", async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByRole("dialog", { name: "Title" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(within(dialog).getByRole("button", { name: "Fermer" })).toHaveFocus();
  });

  it("focus initial personnalisé", async () => {
    const user = userEvent.setup();
    render(<ModalHarness withInitial />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByLabelText("Field")).toHaveFocus();
  });

  it("Échap ferme et rend le focus au déclencheur", async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);
    const opener = screen.getByRole("button", { name: "Open" });
    await user.click(opener);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  it("piège le focus (Tab et Maj+Tab bouclent)", async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByRole("dialog");
    const close = within(dialog).getByRole("button", { name: "Fermer" });
    const done = within(dialog).getByRole("button", { name: "Done" });
    await user.tab();
    await user.tab();
    expect(done).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus();
    await user.tab({ shift: true });
    expect(done).toHaveFocus();
  });

  it("clic sur le fond ferme ; clic dans la boîte non ; défilement du fond bloqué", async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(document.body.style.overflow).toBe("hidden");
    await user.click(screen.getByRole("dialog"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(screen.getByRole("dialog").parentElement!);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
  });

  it("la feuille (sheet) reste un dialogue accessible", async () => {
    render(
      <Modal open variant="sheet" title="Sheet" onClose={() => {}}>
        x
      </Modal>,
    );
    expect(screen.getByRole("dialog", { name: "Sheet" })).toHaveClass("ui-modal--sheet");
  });
});

describe("ConfirmModal (construit sur le kit)", () => {
  it("alertdialog : confirmer, annuler et Échap", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(
      <ConfirmModal
        title="Sure?"
        message="Message"
        confirmLabel="Yes"
        danger
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByRole("alertdialog", { name: "Sure?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Yes" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    await user.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});

describe("EmptyState, ErrorBanner, SaveStatusIndicator", () => {
  it("EmptyState : titre, texte et action", () => {
    render(<EmptyState title="Empty" description="Nothing" action={<Button>Add</Button>} />);
    expect(screen.getByRole("heading", { name: "Empty" })).toBeInTheDocument();
    expect(screen.getByText("Nothing")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
  });

  it("ErrorBanner : alerte, réessai et fermeture avec libellés par défaut", async () => {
    const onRetry = vi.fn();
    const onDismiss = vi.fn();
    const user = userEvent.setup();
    render(<ErrorBanner message="Oops" onRetry={onRetry} onDismiss={onDismiss} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Oops");
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    await user.click(screen.getByRole("button", { name: "Fermer" }));
    expect(onRetry).toHaveBeenCalled();
    expect(onDismiss).toHaveBeenCalled();
  });

  it("SaveStatusIndicator : région status, libellés de l'app, réessai en erreur", async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<SaveStatusIndicator status="saving" />);
    expect(screen.getByRole("status")).toHaveTextContent("Enregistrement…");
    rerender(<SaveStatusIndicator status="saved" />);
    expect(screen.getByRole("status")).toHaveTextContent("Enregistré");
    rerender(<SaveStatusIndicator status="error" onRetry={onRetry} />);
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(onRetry).toHaveBeenCalled();
    rerender(<SaveStatusIndicator status="idle" />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});

describe("ProgressRing et Avatar", () => {
  it("ProgressRing : progressbar bornée", () => {
    render(<ProgressRing value={9} max={7} label="Week" />);
    const ring = screen.getByRole("progressbar", { name: "Week" });
    expect(ring).toHaveAttribute("aria-valuenow", "7");
    expect(ring).toHaveAttribute("aria-valuemax", "7");
  });

  it("Avatar : initiale par défaut, repli sur l'initiale si l'image échoue", () => {
    const { container } = render(<Avatar name="chef" src="/missing.png" />);
    const img = container.querySelector("img")!;
    expect(img).toBeInTheDocument();
    img.dispatchEvent(new Event("error"));
    return screen.findByText("C");
  });
});

describe("TabBar", () => {
  it("navigation nommée, liens réels, page courante signalée", () => {
    render(
      <MemoryRouter initialEntries={["/planner"]}>
        <TabBar
          ariaLabel="Main"
          items={[
            { to: "/home", label: "Home", icon: "H" },
            { to: "/planner", label: "Planner", icon: "P" },
          ]}
        />
      </MemoryRouter>,
    );
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Planner" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
    expect(within(nav).getByRole("link", { name: "Home" })).toHaveAttribute("href", "/home");
  });
});
