import { useSearchParams } from "react-router";

export interface Tab {
  id: string;
  label: string;
}

/** The active tab lives in the URL, so refresh and back behave as expected. */
export function Tabs({ tabs, active }: { tabs: Tab[]; active: string }) {
  const [, setParams] = useSearchParams();
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-current={tab.id === active ? "page" : undefined}
          onClick={() => setParams({ tab: tab.id }, { replace: true })}
          className={`border-b-3 px-4 py-2 font-semibold whitespace-nowrap ${
            tab.id === active ? "border-brand text-ink" : "border-transparent text-muted"
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
