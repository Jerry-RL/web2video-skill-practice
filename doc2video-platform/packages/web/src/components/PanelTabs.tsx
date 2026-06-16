interface PanelTab {
  id: string;
  label: string;
}

interface PanelTabsProps {
  tabs: PanelTab[];
  active: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
}

export const PanelTabs = ({
  tabs,
  active,
  onChange,
  ariaLabel = "面板切换",
}: PanelTabsProps) => (
  <div
    className="flex items-center gap-1 rounded-lg bg-[var(--surface-elevated)] p-1"
    role="tablist"
    aria-label={ariaLabel}
  >
    {tabs.map((tab) => {
      const selected = tab.id === active;
      return (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={selected}
          onClick={() => onChange(tab.id)}
          className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
            selected
              ? "bg-[var(--accent)] text-white shadow-sm"
              : "text-[var(--text-muted)] hover:text-[var(--text)]"
          }`}
        >
          {tab.label}
        </button>
      );
    })}
  </div>
);
