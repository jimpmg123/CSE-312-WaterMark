import { LucideIcon, ShieldCheck } from "lucide-react";
import { ReactNode } from "react";

export type NavItem<T extends string> = {
  key: T;
  label: string;
  icon: LucideIcon;
};

type LayoutProps<T extends string> = {
  active: T;
  items: NavItem<T>[];
  onNavigate: (key: T) => void;
  children: ReactNode;
};

export default function Layout<T extends string>({ active, items, onNavigate, children }: LayoutProps<T>) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <ShieldCheck size={28} />
          <div>
            <strong>Media Provenance</strong>
            <span>CSE 312 Demo</span>
          </div>
        </div>
        <nav>
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                className={active === item.key ? "nav-item active" : "nav-item"}
                onClick={() => onNavigate(item.key)}
                type="button"
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}
