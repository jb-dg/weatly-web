import { useRef, useState, type ReactNode } from "react";
import { FiBookOpen, FiCalendar, FiHome, FiShoppingCart } from "react-icons/fi";

import { useT } from "@/lib/i18n/useT";

import "./demo.css";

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
  Skeleton,
  Spinner,
  TabBar,
  TextField,
  type SaveStatus,
} from "..";

// Page de démonstration du kit, réservée au développement (route /__ui, absente
// du build de production). Les intitulés de section sont des noms techniques de
// composants, pas du texte produit : ils ne passent pas par les locales. Tous les
// libellés d'interface montrés viennent de `common:` / `planner:` / `web:nav`.

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="ui-demo__section">
      <h2 id={id} className="ui-demo__title">
        {title}
      </h2>
      <div className="ui-demo__row">{children}</div>
    </section>
  );
}

export function UiKitDemo() {
  const { t } = useT();
  const [view, setView] = useState<"day" | "week">("day");
  const [chipOn, setChipOn] = useState(true);
  const [modal, setModal] = useState<null | "dialog" | "sheet">(null);
  const [save, setSave] = useState<SaveStatus>("saved");
  const [bannerOpen, setBannerOpen] = useState(true);
  const saveRef = useRef<HTMLButtonElement>(null);

  return (
    <main className="ui-demo">
      <h1 className="ui-demo__h1">UI kit</h1>

      <Section id="demo-button" title="Button">
        <Button>{t("common:actions.save")}</Button>
        <Button variant="secondary">{t("common:actions.cancel")}</Button>
        <Button variant="danger">{t("common:actions.delete")}</Button>
        <Button variant="text">{t("common:actions.later")}</Button>
        <Button size="sm">{t("common:actions.done")}</Button>
        <Button disabled>{t("common:actions.continue")}</Button>
        <Button loading loadingLabel={t("common:saving")}>
          {t("common:actions.save")}
        </Button>
        <IconButton label={t("common:actions.close")} icon="×" />
        <IconButton label={t("common:actions.close")} icon="×" disabled />
        <IconButton label={t("common:loading")} icon="×" loading />
      </Section>

      <Section id="demo-field" title="TextField">
        <TextField label="Default" placeholder={t("common:actions.copy")} />
        <TextField label="Disabled" disabled defaultValue={t("common:actions.copied")} />
        <TextField label="Loading" loading defaultValue={t("common:loading")} />
        <TextField label="Error" error={t("common:error")} defaultValue={t("common:actions.clear")} />
        <TextField label="Multiline" multiline defaultValue={t("common:actions.share")} />
      </Section>

      <Section id="demo-chip" title="Chip">
        <Chip>{t("common:meals.lunch")}</Chip>
        <Chip tone="accent">{t("common:meals.dinner")}</Chip>
        <Chip selected={chipOn} onClick={() => setChipOn((value) => !value)}>
          {t("common:meals.note")}
        </Chip>
        <Chip disabled onClick={() => {}} selected={false}>
          {t("common:today")}
        </Chip>
      </Section>

      <Section id="demo-segmented" title="SegmentedControl">
        <SegmentedControl
          ariaLabel="View"
          value={view}
          onChange={setView}
          options={[
            { value: "day", label: t("common:tabs.planner") },
            { value: "week", label: t("common:tabs.shopping") },
          ]}
        />
        <SegmentedControl
          ariaLabel="View (disabled)"
          disabled
          value="day"
          onChange={() => {}}
          options={[
            { value: "day", label: t("common:meals.lunch") },
            { value: "week", label: t("common:meals.dinner") },
          ]}
        />
      </Section>

      <Section id="demo-modal" title="Modal">
        <Button variant="secondary" onClick={() => setModal("dialog")}>
          dialog
        </Button>
        <Button variant="secondary" onClick={() => setModal("sheet")}>
          sheet
        </Button>
        <Modal
          open={modal !== null}
          variant={modal ?? "dialog"}
          title={t("common:actions.share")}
          onClose={() => setModal(null)}
          initialFocusRef={saveRef}
          footer={
            <>
              <Button variant="secondary" onClick={() => setModal(null)}>
                {t("common:actions.cancel")}
              </Button>
              <Button ref={saveRef} onClick={() => setModal(null)}>
                {t("common:actions.save")}
              </Button>
            </>
          }
        >
          <TextField label={t("common:actions.copy")} />
        </Modal>
      </Section>

      <Section id="demo-feedback" title="EmptyState, ErrorBanner, SaveStatusIndicator">
        <EmptyState
          headingLevel={3}
          title={t("common:today")}
          description={t("common:loading")}
          action={<Button size="sm">{t("common:actions.continue")}</Button>}
        />
        {bannerOpen ? (
          <ErrorBanner
            message={t("planner:errors.saveFailed")}
            onRetry={() => {}}
            onDismiss={() => setBannerOpen(false)}
          />
        ) : null}
        <SaveStatusIndicator status={save} onRetry={() => setSave("saving")} />
        {(["idle", "saving", "saved", "error"] as const).map((status) => (
          <Button key={status} size="sm" variant="text" onClick={() => setSave(status)}>
            {status}
          </Button>
        ))}
      </Section>

      <Section id="demo-misc" title="ProgressRing, Avatar, Spinner, Skeleton">
        <ProgressRing value={3} max={7} label={t("common:tabs.planner")} valueText="3 / 7">
          3
        </ProgressRing>
        <Avatar name={t("common:tabs.profile")} />
        <Avatar name={t("common:tabs.profile")} size="lg" />
        <Avatar name={t("common:tabs.profile")} size="sm" loading />
        <Spinner />
        <Skeleton width={160} height={20} />
      </Section>

      <Section id="demo-tabbar" title="TabBar">
        <TabBar
          ariaLabel={t("web:nav.mainLabel")}
          items={[
            { to: "/__ui", label: t("common:tabs.home"), icon: <FiHome />, end: true },
            { to: "/planner", label: t("common:tabs.planner"), icon: <FiCalendar /> },
            { to: "/recipes", label: t("common:tabs.recipes"), icon: <FiBookOpen /> },
            { to: "/shopping-list", label: t("common:tabs.shopping"), icon: <FiShoppingCart /> },
          ]}
        />
      </Section>
    </main>
  );
}
