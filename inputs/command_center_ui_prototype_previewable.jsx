import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  Bell,
  Shield,
  Settings,
  Boxes,
  Wand2,
  Bot,
  LayoutDashboard,
  Plug,
  Store,
  Workflow,
  CalendarClock,
  KanbanSquare,
  Search,
  Command,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  XCircle,
  Loader2,
  Lock,
  Key,
  Network,
  FileCode2,
  Play,
  RefreshCw,
  Plus,
  ArrowUpRight,
  LogOut,
  User,
  Menu,
  Sparkles,
} from "lucide-react";

// =========================
// Ultra‑premium, local‑first AI Agent Command Center
// Design-only upgrades:
// - Premium light theme parity
// - Reduced-motion toggle that disables animations
// - Accessibility/contrast tuning
// Content remains unchanged.
// =========================

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

type NavKey =
  | "home"
  | "agents"
  | "tasks"
  | "automations"
  | "skills"
  | "channels"
  | "canvas"
  | "security"
  | "settings";

type Risk = "low" | "medium" | "high";

type Agent = {
  id: string;
  name: "Operator" | "Coder" | "Researcher" | "Finance helper";
  purpose: string;
  currentTask: string;
  lastOutcome: string;
  toolsAllowed: string[];
  riskLevel: Risk;
  memoryScope: string;
};

type Task = {
  id: string;
  title: string;
  agent: Agent["name"];
  status: "inbox" | "doing" | "waiting" | "done";
  updatedAt: string;
};

type Automation = {
  id: string;
  title: string;
  trigger: "schedule" | "webhook";
  scheduleLabel: string;
  approvalGates: string[];
  lastRun: string;
  status: "active" | "paused";
};

type Skill = {
  id: string;
  name: string;
  category: string;
  publisher: string;
  verified: boolean;
  permissions: string[];
  dependencies: string[];
  changelog: string;
  usage: string;
  rating: string;
  installed: boolean;
  updateAvailable: boolean;
  risk: Risk;
};

type Channel = {
  id: string;
  name: string;
  state: "connected" | "disconnected" | "pairing";
  routing: string;
};

type CanvasBlock = {
  id: string;
  title: string;
  type: "Dashboard" | "Checklist" | "Mini‑app" | "Form" | "Diff" | "Report";
  pinned: boolean;
};

type AlertItem = {
  id: string;
  type: "approval" | "warning" | "error";
  title: string;
  detail: string;
  actionLabel: string;
};

const riskToBadge = (risk: Risk) => {
  switch (risk) {
    case "low":
      return { label: "Low risk", cls: "bg-emerald-500/12 text-emerald-200 border-emerald-500/25" };
    case "medium":
      return { label: "Medium risk", cls: "bg-amber-500/12 text-amber-200 border-amber-500/25" };
    case "high":
      return { label: "High risk", cls: "bg-rose-500/12 text-rose-200 border-rose-500/25" };
  }
};

function useHotkeys(onCommand: () => void) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isMac = /(Mac|iPhone|iPod|iPad)/i.test(navigator.platform);
      const mod = isMac ? e.metaKey : e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onCommand();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCommand]);
}

function useLocalToggle(key: string, initial: boolean) {
  const [value, setValue] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? initial : raw === "1";
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, value ? "1" : "0");
    } catch {}
  }, [key, value]);
  return [value, setValue] as const;
}

function Noise() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-[0.08] mix-blend-overlay"
      style={{
        backgroundImage:
          "url(data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)' opacity='.65'/%3E%3C/svg%3E)",
      }}
    />
  );
}

function DecorativeGrid({ theme }: { theme: "dark" | "light" }) {
  const isLight = theme === "light";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {/* Cinematic gradients (theme-aware) */}
      <div
        className={cx(
          "absolute inset-0",
          isLight
            ? "bg-[radial-gradient(ellipse_at_top,rgba(0,0,0,0.06),transparent_62%)]"
            : "bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.06),transparent_60%)]"
        )}
      />
      <div
        className={cx(
          "absolute inset-0",
          isLight
            ? "bg-[radial-gradient(ellipse_at_bottom,rgba(0,0,0,0.05),transparent_58%)]"
            : "bg-[radial-gradient(ellipse_at_bottom,rgba(255,255,255,0.05),transparent_55%)]"
        )}
      />
      {/* Grid */}
      <div
        className={cx(
          "absolute inset-0",
          isLight
            ? "[background-image:linear-gradient(to_right,rgba(0,0,0,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.08)_1px,transparent_1px)] opacity-[0.08]"
            : "[background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] opacity-[0.08]"
        )}
        style={{ backgroundSize: "48px 48px" }}
      />
      {/* Soft blobs */}
      <div
        className={cx(
          "absolute -top-32 -left-24 h-80 w-80 rounded-full blur-3xl",
          isLight ? "bg-black/10" : "bg-white/10"
        )}
      />
      <div
        className={cx(
          "absolute -bottom-24 -right-24 h-80 w-80 rounded-full blur-3xl",
          isLight ? "bg-black/10" : "bg-white/10"
        )}
      />
    </div>
  );
}

function Kbd({ keys, theme }: { keys: string; theme: "dark" | "light" }) {
  const isLight = theme === "light";
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px]",
        isLight
          ? "border-black/10 bg-black/[0.04] text-black/70"
          : "border-white/10 bg-white/5 text-white/70"
      )}
    >
      {keys}
    </span>
  );
}

function Pill({
  icon: Icon,
  label,
  tone = "neutral",
  theme,
}: {
  icon: any;
  label: string;
  tone?: "neutral" | "good" | "bad" | "warn";
  theme: "dark" | "light";
}) {
  const isLight = theme === "light";
  const toneCls =
    tone === "good"
      ? isLight
        ? "bg-emerald-600/10 text-emerald-900 border-emerald-700/20"
        : "bg-emerald-500/10 text-emerald-100 border-emerald-500/20"
      : tone === "bad"
      ? isLight
        ? "bg-rose-600/10 text-rose-900 border-rose-700/20"
        : "bg-rose-500/10 text-rose-100 border-rose-500/20"
      : tone === "warn"
      ? isLight
        ? "bg-amber-600/12 text-amber-900 border-amber-700/20"
        : "bg-amber-500/10 text-amber-100 border-amber-500/20"
      : isLight
      ? "bg-black/[0.04] text-black/80 border-black/10"
      : "bg-white/5 text-white/90 border-white/10";

  return (
    <div className={cx("inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs", toneCls)}>
      <Icon className="h-3.5 w-3.5" />
      <span className="whitespace-nowrap">{label}</span>
    </div>
  );
}

function PremiumDivider({ theme }: { theme: "dark" | "light" }) {
  const isLight = theme === "light";
  return (
    <div
      className={cx(
        "h-px w-full",
        isLight
          ? "bg-gradient-to-r from-transparent via-black/10 to-transparent"
          : "bg-gradient-to-r from-transparent via-white/10 to-transparent"
      )}
    />
  );
}

function Chip({ text, theme }: { text: string; theme: "dark" | "light" }) {
  const isLight = theme === "light";
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px]",
        isLight
          ? "border-black/10 bg-black/[0.035] text-black/75"
          : "border-white/10 bg-white/5 text-white/75"
      )}
    >
      {text}
    </span>
  );
}

function RiskBadge({ risk, theme }: { risk: Risk; theme: "dark" | "light" }) {
  const r = riskToBadge(risk);
  const isLight = theme === "light";
  // Slightly deeper text for light theme.
  const cls = isLight
    ? r.cls.replace("text-emerald-200", "text-emerald-900").replace("text-amber-200", "text-amber-900").replace("text-rose-200", "text-rose-900")
    : r.cls;
  return <Badge className={cx("rounded-full border px-2 py-0.5 text-[11px]", cls)}>{r.label}</Badge>;
}

function StatusDot({ state }: { state: "connected" | "disconnected" | "pairing" }) {
  const cls =
    state === "connected"
      ? "bg-emerald-400"
      : state === "pairing"
      ? "bg-amber-400"
      : "bg-rose-400";
  return (
    <span className="relative inline-flex h-2.5 w-2.5">
      <span className={cx("absolute inline-flex h-full w-full rounded-full opacity-30 animate-ping", cls)} />
      <span className={cx("relative inline-flex h-2.5 w-2.5 rounded-full", cls)} />
    </span>
  );
}

function SectionTitle({
  title,
  right,
  theme,
}: {
  title: string;
  right?: React.ReactNode;
  theme: "dark" | "light";
}) {
  const isLight = theme === "light";
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className={cx("h-7 w-1.5 rounded-full", isLight ? "bg-black/20" : "bg-white/20")} />
        <h2 className={cx("text-[15px] font-semibold tracking-[-0.01em]", isLight ? "text-black/85" : "text-white/90")}>
          {title}
        </h2>
      </div>
      {right}
    </div>
  );
}

function getSurfaceClasses(theme: "dark" | "light") {
  const isLight = theme === "light";
  const glass = isLight
    ? "bg-white/75 border border-black/10 shadow-[0_18px_60px_-30px_rgba(0,0,0,0.35)] backdrop-blur-xl"
    : "bg-white/[0.04] border border-white/10 shadow-[0_10px_40px_-20px_rgba(0,0,0,0.7)] backdrop-blur-xl";
  const soft = "rounded-2xl";
  const glowRing = isLight
    ? "before:absolute before:inset-0 before:rounded-2xl before:pointer-events-none before:ring-1 before:ring-black/8"
    : "before:absolute before:inset-0 before:rounded-2xl before:pointer-events-none before:ring-1 before:ring-white/10";
  return { glass, soft, glowRing };
}

function StatCard({
  title,
  value,
  sub,
  icon: Icon,
  tone = "neutral",
  theme,
  motionOk,
}: {
  title: string;
  value: string;
  sub: string;
  icon: any;
  tone?: "neutral" | "good" | "bad" | "warn";
  theme: "dark" | "light";
  motionOk: boolean;
}) {
  const isLight = theme === "light";
  const { glass, soft, glowRing } = getSurfaceClasses(theme);
  const ring =
    tone === "good"
      ? "shadow-[0_0_0_1px_rgba(16,185,129,0.22)]"
      : tone === "bad"
      ? "shadow-[0_0_0_1px_rgba(244,63,94,0.24)]"
      : tone === "warn"
      ? "shadow-[0_0_0_1px_rgba(245,158,11,0.22)]"
      : isLight
      ? "shadow-[0_0_0_1px_rgba(0,0,0,0.08)]"
      : "shadow-[0_0_0_1px_rgba(255,255,255,0.10)]";

  const motionProps = motionOk
    ? ({ initial: { y: 0, scale: 1 }, whileHover: { y: -2, scale: 1.006 }, animate: { y: 0, scale: 1 } } as any)
    : ({} as any);

  return (
    <motion.div {...motionProps}>
      <Card className={cx("relative overflow-hidden", glass, soft, glowRing, ring)}>
        <div aria-hidden className="absolute inset-0 opacity-100">
          <div
            className={cx(
              "absolute -top-10 -right-10 h-32 w-32 rounded-full blur-2xl",
              isLight ? "bg-black/10" : "bg-white/10"
            )}
          />
        </div>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className={cx("text-sm font-medium", isLight ? "text-black/65" : "text-white/70")}>{title}</CardTitle>
            <div className={cx("rounded-xl border p-2", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
              <Icon className={cx("h-4 w-4", isLight ? "text-black/75" : "text-white/80")} />
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className={cx("text-2xl font-semibold tracking-[-0.02em]", isLight ? "text-black" : "text-white")}>{value}</div>
              <div className={cx("mt-1 text-xs", isLight ? "text-black/55" : "text-white/55")}>{sub}</div>
            </div>
            <div className={cx("hidden sm:block text-[10px]", isLight ? "text-black/40" : "text-white/35")}>Live</div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function Panel({ children, theme }: { children: React.ReactNode; theme: "dark" | "light" }) {
  const { glass, soft, glowRing } = getSurfaceClasses(theme);
  return <div className={cx("relative", glass, soft, glowRing)}>{children}</div>;
}

function TimelineRow({
  icon: Icon,
  title,
  detail,
  time,
  theme,
}: {
  icon: any;
  title: string;
  detail: string;
  time: string;
  theme: "dark" | "light";
}) {
  const isLight = theme === "light";
  return (
    <div className="flex items-start gap-3">
      <div className={cx("mt-0.5 rounded-2xl border p-2", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
        <Icon className={cx("h-4 w-4", isLight ? "text-black/75" : "text-white/80")} />
      </div>
      <div className="flex-1">
        <div className="flex items-center justify-between gap-3">
          <div className={cx("text-sm font-medium", isLight ? "text-black/85" : "text-white/90")}>{title}</div>
          <div className={cx("text-xs", isLight ? "text-black/45" : "text-white/40")}>{time}</div>
        </div>
        <div className={cx("mt-0.5 text-sm", isLight ? "text-black/60" : "text-white/55")}>{detail}</div>
      </div>
    </div>
  );
}

function AlertCard({
  item,
  onAction,
  theme,
  motionOk,
}: {
  item: AlertItem;
  onAction: (it: AlertItem) => void;
  theme: "dark" | "light";
  motionOk: boolean;
}) {
  const isLight = theme === "light";
  const tone =
    item.type === "approval"
      ? isLight
        ? "bg-black/[0.03]"
        : "bg-white/5"
      : item.type === "warning"
      ? isLight
        ? "bg-amber-600/10"
        : "bg-amber-500/10"
      : isLight
      ? "bg-rose-600/10"
      : "bg-rose-500/10";
  const icon = item.type === "approval" ? Lock : item.type === "warning" ? Shield : XCircle;
  const Icon = icon as any;

  const motionProps = motionOk
    ? ({ initial: { y: 0, scale: 1 }, whileHover: { y: -2, scale: 1.006 }, animate: { y: 0, scale: 1 } } as any)
    : ({} as any);

  return (
    <motion.div {...motionProps}>
      <div className={cx("relative overflow-hidden rounded-2xl border p-4", isLight ? "border-black/10" : "border-white/10", tone)}>
        <div className="flex items-start gap-3">
          <div className={cx("rounded-2xl border p-2", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
            <Icon className={cx("h-4 w-4", isLight ? "text-black/80" : "text-white/85")} />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between gap-3">
              <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>{item.title}</div>
              <Button
                size="sm"
                variant="secondary"
                className={cx(
                  "rounded-xl border hover:opacity-100",
                  isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10"
                )}
                onClick={() => onAction(item)}
              >
                {item.actionLabel}
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
            <div className={cx("mt-1 text-sm", isLight ? "text-black/65" : "text-white/55")}>{item.detail}</div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function KanbanColumn({
  title,
  items,
  theme,
  motionOk,
}: {
  title: string;
  items: Task[];
  theme: "dark" | "light";
  motionOk: boolean;
}) {
  const isLight = theme === "light";
  const motionProps = motionOk
    ? ({ initial: { y: 0, scale: 1 }, whileHover: { y: -2, scale: 1.006 }, animate: { y: 0, scale: 1 } } as any)
    : ({} as any);
  return (
    <div className="min-w-[260px] flex-1">
      <div className="mb-3 flex items-center justify-between">
        <div className={cx("text-xs uppercase tracking-wider", isLight ? "text-black/50" : "text-white/45")}>{title}</div>
        <Badge className={cx("rounded-full border text-[10px]", isLight ? "border-black/10 bg-black/[0.03] text-black/70" : "border-white/10 bg-white/5 text-white/75")}>
          {items.length}
        </Badge>
      </div>
      <div className="space-y-2">
        {items.map((t) => (
          <motion.div key={t.id} {...motionProps}>
            <div className={cx("rounded-2xl border p-3", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>{t.title}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Chip text={t.agent} theme={theme} />
                    <span className={cx("text-xs", isLight ? "text-black/45" : "text-white/40")}>Updated {t.updatedAt}</span>
                  </div>
                </div>
                <Button size="icon" variant="ghost" className="rounded-xl">
                  <ChevronRight className={cx("h-4 w-4", isLight ? "text-black/55" : "text-white/60")} />
                </Button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function SkillRow({
  skill,
  onOpen,
  theme,
  motionOk,
}: {
  skill: Skill;
  onOpen: (s: Skill) => void;
  theme: "dark" | "light";
  motionOk: boolean;
}) {
  const isLight = theme === "light";
  const motionProps = motionOk
    ? ({ initial: { y: 0, scale: 1 }, whileHover: { y: -2, scale: 1.006 }, animate: { y: 0, scale: 1 } } as any)
    : ({} as any);
  return (
    <motion.button
      type="button"
      onClick={() => onOpen(skill)}
      {...motionProps}
      className={cx(
        "w-full text-left rounded-2xl border p-4 transition focus:outline-none focus:ring-2",
        isLight
          ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.05] focus:ring-black/10"
          : "border-white/10 bg-white/5 hover:bg-white/7 focus:ring-white/20"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>{skill.name}</div>
            {skill.verified ? (
              <Badge className={cx("rounded-full border text-[10px]", isLight ? "border-emerald-700/20 bg-emerald-600/10 text-emerald-900" : "border-emerald-500/20 bg-emerald-500/10 text-emerald-200")}>
                Verified
              </Badge>
            ) : (
              <Badge className={cx("rounded-full border text-[10px]", isLight ? "border-black/10 bg-black/[0.03] text-black/70" : "border-white/10 bg-white/5 text-white/70")}>
                Unverified
              </Badge>
            )}
            <RiskBadge risk={skill.risk} theme={theme} />
          </div>
          <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>{skill.category} • {skill.publisher}</div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Chip text={`Usage: ${skill.usage}`} theme={theme} />
            <Chip text={`Rating: ${skill.rating}`} theme={theme} />
            {skill.updateAvailable ? <Chip text="Update available" theme={theme} /> : null}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={cx("rounded-full border text-[10px]", isLight ? "border-black/10 bg-black/[0.03] text-black/70" : "border-white/10 bg-white/5 text-white/70")}>
            {skill.installed ? "Installed" : "Not installed"}
          </Badge>
          <ChevronRight className={cx("h-4 w-4", isLight ? "text-black/55" : "text-white/60")} />
        </div>
      </div>
    </motion.button>
  );
}

function CommandPalette({
  open,
  setOpen,
  actions,
  theme,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  actions: Array<{ label: string; hint: string; go: () => void }>;
  theme: "dark" | "light";
}) {
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isLight = theme === "light";
  const { glass } = getSurfaceClasses(theme);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
    else setQ("");
  }, [open]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return actions;
    return actions.filter((a) => (a.label + " " + a.hint).toLowerCase().includes(s));
  }, [q, actions]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className={cx(
          "max-w-[720px] p-0 overflow-hidden border",
          glass,
          isLight ? "border-black/10" : "border-white/10"
        )}
      >
        <DialogHeader className="px-4 pt-4 pb-3">
          <DialogTitle className={cx(isLight ? "text-black" : "text-white")}>Command</DialogTitle>
          <DialogDescription className={cx(isLight ? "text-black/60" : "text-white/55")}>Search actions across your command center.</DialogDescription>
        </DialogHeader>
        <div className="px-4 pb-4">
          <div className={cx("flex items-center gap-2 rounded-2xl border px-3 py-2", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
            <Search className={cx("h-4 w-4", isLight ? "text-black/60" : "text-white/65")} />
            <Input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Type to search…"
              className={cx(
                "border-0 bg-transparent focus-visible:ring-0",
                isLight ? "text-black placeholder:text-black/35" : "text-white placeholder:text-white/35"
              )}
            />
            <Kbd keys="Esc" theme={theme} />
          </div>
          <div className={cx("mt-3 max-h-[50vh] overflow-auto rounded-2xl border", isLight ? "border-black/10 bg-white/70" : "border-white/10 bg-black/20")}>
            {filtered.length ? (
              <div className={cx("divide-y", isLight ? "divide-black/10" : "divide-white/10")}>
                {filtered.map((a, idx) => (
                  <button
                    key={idx}
                    className={cx("w-full px-4 py-3 text-left transition", isLight ? "hover:bg-black/[0.03]" : "hover:bg-white/5")}
                    onClick={() => {
                      a.go();
                      setOpen(false);
                    }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className={cx("text-sm font-medium", isLight ? "text-black/90" : "text-white/90")}>{a.label}</div>
                        <div className={cx("text-xs", isLight ? "text-black/55" : "text-white/45")}>{a.hint}</div>
                      </div>
                      <ArrowUpRight className={cx("h-4 w-4", isLight ? "text-black/45" : "text-white/50")} />
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className={cx("px-4 py-8 text-center text-sm", isLight ? "text-black/60" : "text-white/55")}>No matches.</div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ScopeToggle({
  icon: Icon,
  title,
  desc,
  checked,
  onCheckedChange,
  theme,
}: {
  icon: any;
  title: string;
  desc: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  theme: "dark" | "light";
}) {
  const isLight = theme === "light";
  return (
    <div
      className={cx(
        "rounded-2xl border p-3",
        isLight ? "border-black/10 bg-white/70" : "border-white/10 bg-black/20",
        checked ? (isLight ? "ring-1 ring-black/10" : "ring-1 ring-white/15") : ""
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className={cx("rounded-2xl border p-2", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
            <Icon className={cx("h-4 w-4", isLight ? "text-black/75" : "text-white/80")} />
          </div>
          <div>
            <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>{title}</div>
            <div className={cx("text-xs", isLight ? "text-black/60" : "text-white/55")}>{desc}</div>
          </div>
        </div>
        <Switch checked={checked} onCheckedChange={onCheckedChange} />
      </div>
    </div>
  );
}

function PermissionDialog({
  open,
  setOpen,
  title,
  detail,
  theme,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  title: string;
  detail: string;
  theme: "dark" | "light";
}) {
  const [expiring, setExpiring] = useState(true);
  const [scope, setScope] = useState({ folder: true, commands: false, network: false });
  const isLight = theme === "light";
  const { glass } = getSurfaceClasses(theme);

  useEffect(() => {
    if (!open) {
      setExpiring(true);
      setScope({ folder: true, commands: false, network: false });
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className={cx("max-w-[720px] border", glass, isLight ? "border-black/10" : "border-white/10")}>
        <DialogHeader>
          <DialogTitle className={cx(isLight ? "text-black" : "text-white")}>{title}</DialogTitle>
          <DialogDescription className={cx(isLight ? "text-black/60" : "text-white/55")}>{detail}</DialogDescription>
        </DialogHeader>

        <div className="mt-2 space-y-4">
          <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Granular scope</div>
                <div className={cx("mt-1 text-sm", isLight ? "text-black/65" : "text-white/55")}>Approve only what you intend. You can revoke anytime.</div>
              </div>
              <Pill icon={Shield} label="Safety gate" theme={theme} />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <ScopeToggle
                icon={FileCode2}
                title="Access folder"
                desc="Read/write within a selected directory"
                checked={scope.folder}
                onCheckedChange={(v) => setScope((s) => ({ ...s, folder: v }))}
                theme={theme}
              />
              <ScopeToggle
                icon={Wand2}
                title="Run command"
                desc="Execute a local command"
                checked={scope.commands}
                onCheckedChange={(v) => setScope((s) => ({ ...s, commands: v }))}
                theme={theme}
              />
              <ScopeToggle
                icon={Network}
                title="Network"
                desc="External calls & integrations"
                checked={scope.network}
                onCheckedChange={(v) => setScope((s) => ({ ...s, network: v }))}
                theme={theme}
              />
            </div>
          </div>

          <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
            <div className="flex items-center justify-between">
              <div>
                <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Expiry</div>
                <div className={cx("text-sm", isLight ? "text-black/65" : "text-white/55")}>Time‑bound approvals reduce risk.</div>
              </div>
              <div className="flex items-center gap-2">
                <span className={cx("text-sm", isLight ? "text-black/60" : "text-white/60")}>Expires</span>
                <Switch checked={expiring} onCheckedChange={setExpiring} />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge className={cx("rounded-full border", isLight ? "border-black/10 bg-white/70 text-black/75" : "border-white/10 bg-white/5 text-white/75")}>15 min</Badge>
              <Badge className={cx("rounded-full border", isLight ? "border-black/10 bg-white/70 text-black/75" : "border-white/10 bg-white/5 text-white/75")}>1 hour</Badge>
              <Badge className={cx("rounded-full border", isLight ? "border-black/10 bg-white/70 text-black/75" : "border-white/10 bg-white/5 text-white/75")}>Today</Badge>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              className={cx(
                "rounded-xl border",
                isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10"
              )}
              onClick={() => setOpen(false)}
            >
              Deny
            </Button>
            <Button className="rounded-xl" onClick={() => setOpen(false)}>
              Approve
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SkillInstallDialog({
  open,
  setOpen,
  skill,
  theme,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  skill: Skill | null;
  theme: "dark" | "light";
}) {
  const [step, setStep] = useState<"permissions" | "scan" | "sandbox" | "install" | "test">("permissions");
  const [sandbox, setSandbox] = useState<"Strict" | "Standard" | "Developer">("Strict");
  const isLight = theme === "light";
  const { glass } = getSurfaceClasses(theme);

  useEffect(() => {
    if (!open) {
      setStep("permissions");
      setSandbox("Strict");
    }
  }, [open]);

  if (!skill) return null;

  const StepChip = ({ name, active }: { name: string; active: boolean }) => (
    <span
      className={cx(
        "rounded-full border px-2 py-0.5 text-[11px]",
        active
          ? isLight
            ? "border-black/20 bg-black/[0.06] text-black"
            : "border-white/20 bg-white/10 text-white"
          : isLight
          ? "border-black/10 bg-black/[0.03] text-black/60"
          : "border-white/10 bg-white/5 text-white/60"
      )}
    >
      {name}
    </span>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className={cx("max-w-[900px] p-0 overflow-hidden border", glass, isLight ? "border-black/10" : "border-white/10")}>
        <div className="p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className={cx("text-base font-semibold", isLight ? "text-black" : "text-white")}>{skill.name}</div>
                {skill.verified ? (
                  <Badge className={cx("rounded-full border text-[10px]", isLight ? "border-emerald-700/20 bg-emerald-600/10 text-emerald-900" : "border-emerald-500/20 bg-emerald-500/10 text-emerald-200")}>
                    Verified
                  </Badge>
                ) : (
                  <Badge className={cx("rounded-full border text-[10px]", isLight ? "border-black/10 bg-black/[0.03] text-black/70" : "border-white/10 bg-white/5 text-white/70")}>
                    Unverified
                  </Badge>
                )}
                <RiskBadge risk={skill.risk} theme={theme} />
              </div>
              <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>{skill.category} • {skill.publisher}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <StepChip name="Permissions" active={step === "permissions"} />
              <StepChip name="Scan / verify" active={step === "scan"} />
              <StepChip name="Sandbox" active={step === "sandbox"} />
              <StepChip name="Install" active={step === "install"} />
              <StepChip name="Test" active={step === "test"} />
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-5">
            <div className="lg:col-span-3 space-y-4">
              {step === "permissions" && (
                <Panel theme={theme}>
                  <div className="p-4">
                    <SectionTitle title="Required permissions" theme={theme} right={<Pill icon={Lock} label="Review before install" theme={theme} />} />
                    <div className="mt-3 flex flex-wrap gap-2">
                      {skill.permissions.map((p) => (
                        <Chip key={p} text={p} theme={theme} />
                      ))}
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <Button
                        variant="secondary"
                        className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                        onClick={() => setOpen(false)}
                      >
                        Cancel
                      </Button>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                        >
                          Read code
                        </Button>
                        <Button className="rounded-xl" onClick={() => setStep("scan")}>
                          Continue
                          <ChevronRight className="ml-1 h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </Panel>
              )}

              {step === "scan" && (
                <Panel theme={theme}>
                  <div className="p-4">
                    <SectionTitle title="Scan / verify" theme={theme} right={<Pill icon={Shield} label="Confidence" theme={theme} />} />
                    <div className="mt-3 space-y-3">
                      <div className={cx("rounded-2xl border p-3", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                        <div className="flex items-center justify-between">
                          <div>
                            <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Provenance</div>
                            <div className={cx("text-sm", isLight ? "text-black/65" : "text-white/55")}>Signed / verified badges and publisher identity.</div>
                          </div>
                          <Badge className={cx("rounded-full border", isLight ? "border-black/10 bg-white/70 text-black/75" : "border-white/10 bg-white/5 text-white/75")}>
                            {skill.verified ? "Verified" : "Unverified"}
                          </Badge>
                        </div>
                      </div>
                      <div className={cx("rounded-2xl border p-3", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                        <div className="flex items-center justify-between">
                          <div>
                            <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Static scan</div>
                            <div className={cx("text-sm", isLight ? "text-black/65" : "text-white/55")}>Imports, permissions, network calls, file ops.</div>
                          </div>
                          <Pill icon={CheckCircle2} label="Passed" tone="good" theme={theme} />
                        </div>
                      </div>
                      <div className={cx("rounded-2xl border p-3", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                        <div className="flex items-center justify-between">
                          <div>
                            <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Reputation signal</div>
                            <div className={cx("text-sm", isLight ? "text-black/65" : "text-white/55")}>Usage, reviews, install count placeholder.</div>
                          </div>
                          <Pill icon={Sparkles} label="Healthy" tone="neutral" theme={theme} />
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <Button
                        variant="secondary"
                        className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                        onClick={() => setStep("permissions")}
                      >
                        Back
                      </Button>
                      <Button className="rounded-xl" onClick={() => setStep("sandbox")}>
                        Continue
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </Panel>
              )}

              {step === "sandbox" && (
                <Panel theme={theme}>
                  <div className="p-4">
                    <SectionTitle title="Sandbox selection" theme={theme} right={<Pill icon={Boxes} label="Isolation" theme={theme} />} />
                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                      {(["Strict", "Standard", "Developer"] as const).map((s) => (
                        <button
                          key={s}
                          className={cx(
                            "rounded-2xl border p-3 text-left transition",
                            sandbox === s
                              ? isLight
                                ? "border-black/20 bg-black/[0.06]"
                                : "border-white/20 bg-white/10"
                              : isLight
                              ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.05]"
                              : "border-white/10 bg-white/5 hover:bg-white/7"
                          )}
                          onClick={() => setSandbox(s)}
                        >
                          <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>{s}</div>
                          <div className={cx("mt-1 text-xs", isLight ? "text-black/60" : "text-white/55")}>
                            {s === "Strict" ? "Least privilege. Best default." : s === "Standard" ? "Balanced permissions." : "For local development & testing."}
                          </div>
                        </button>
                      ))}
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <Button
                        variant="secondary"
                        className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                        onClick={() => setStep("scan")}
                      >
                        Back
                      </Button>
                      <Button className="rounded-xl" onClick={() => setStep("install")}>
                        Continue
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </Panel>
              )}

              {step === "install" && (
                <Panel theme={theme}>
                  <div className="p-4">
                    <SectionTitle title="Install" theme={theme} right={<Pill icon={Loader2} label="Installing" theme={theme} />} />
                    <div className={cx("mt-3 rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("flex items-center gap-2 text-sm", isLight ? "text-black/70" : "text-white/70")}>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Installing with selected sandbox…
                      </div>
                      <div className={cx("mt-2 text-sm", isLight ? "text-black/65" : "text-white/55")}>Dependencies: {skill.dependencies.join(", ") || "None"}</div>
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <Button
                        variant="secondary"
                        className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                        onClick={() => setStep("sandbox")}
                      >
                        Back
                      </Button>
                      <Button className="rounded-xl" onClick={() => setStep("test")}>
                        Continue
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </Panel>
              )}

              {step === "test" && (
                <Panel theme={theme}>
                  <div className="p-4">
                    <SectionTitle title="Test" theme={theme} right={<Pill icon={Play} label="Run safe test" theme={theme} />} />
                    <div className={cx("mt-3 rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Smoke test</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/65" : "text-white/55")}>Run a harmless action in isolation to confirm install.</div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button className="rounded-xl">
                          <Play className="mr-2 h-4 w-4" />
                          Run test
                        </Button>
                        <Button
                          variant="secondary"
                          className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                        >
                          View logs
                        </Button>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <Button
                        variant="secondary"
                        className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                        onClick={() => setStep("install")}
                      >
                        Back
                      </Button>
                      <Button className="rounded-xl" onClick={() => setOpen(false)}>
                        Done
                      </Button>
                    </div>
                  </div>
                </Panel>
              )}
            </div>

            <div className="lg:col-span-2 space-y-4">
              <Panel theme={theme}>
                <div className="p-4">
                  <SectionTitle title="Skill detail" theme={theme} right={<Pill icon={FileCode2} label="Read code" theme={theme} />} />
                  <div className="mt-3 space-y-3">
                    <div className={cx("text-sm", isLight ? "text-black/65" : "text-white/55")}>{skill.changelog}</div>
                    <div className={cx("rounded-2xl border p-3", isLight ? "border-black/10 bg-white/70" : "border-white/10 bg-black/20")}>
                      <div className={cx("text-xs uppercase tracking-wider", isLight ? "text-black/45" : "text-white/45")}>Workspace</div>
                      <div className={cx("mt-2 text-sm", isLight ? "text-black/70" : "text-white/70")}>Installed: {skill.installed ? "Yes" : "No"}</div>
                      <div className={cx("text-sm", isLight ? "text-black/70" : "text-white/70")}>Updates: {skill.updateAvailable ? "Available" : "None"}</div>
                    </div>
                  </div>
                </div>
              </Panel>

              <Panel theme={theme}>
                <div className="p-4">
                  <SectionTitle title="Security posture" theme={theme} right={<RiskBadge risk={skill.risk} theme={theme} />} />
                  <div className="mt-3 space-y-2">
                    <div className={cx("flex items-center justify-between rounded-2xl border p-3", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div>
                        <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Provenance</div>
                        <div className={cx("text-xs", isLight ? "text-black/60" : "text-white/55")}>Signed/verified badge placeholder</div>
                      </div>
                      <Badge className={cx("rounded-full border text-[10px]", isLight ? "border-black/10 bg-white/70 text-black/70" : "border-white/10 bg-white/5 text-white/70")}>
                        {skill.verified ? "Verified" : "Unverified"}
                      </Badge>
                    </div>
                    <div className={cx("flex items-center justify-between rounded-2xl border p-3", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div>
                        <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Isolation</div>
                        <div className={cx("text-xs", isLight ? "text-black/60" : "text-white/55")}>Sandbox selection applied</div>
                      </div>
                      <Badge className={cx("rounded-full border text-[10px]", isLight ? "border-black/10 bg-white/70 text-black/70" : "border-white/10 bg-white/5 text-white/70")}>
                        {sandbox}
                      </Badge>
                    </div>
                  </div>
                </div>
              </Panel>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NavItem({
  active,
  icon: Icon,
  label,
  onClick,
  badge,
  theme,
}: {
  active: boolean;
  icon: any;
  label: string;
  onClick: () => void;
  badge?: string;
  theme: "dark" | "light";
}) {
  const isLight = theme === "light";
  return (
    <button
      onClick={onClick}
      className={cx(
        "group relative w-full rounded-2xl px-3 py-2.5 text-left transition",
        active
          ? isLight
            ? "bg-black/[0.06]"
            : "bg-white/10"
          : isLight
          ? "hover:bg-black/[0.04]"
          : "hover:bg-white/7"
      )}
    >
      <div className="flex items-center gap-3">
        <div
          className={cx(
            "grid h-9 w-9 place-items-center rounded-2xl border transition",
            active
              ? isLight
                ? "border-black/15 bg-black/[0.06]"
                : "border-white/20 bg-white/10"
              : isLight
              ? "border-black/10 bg-black/[0.03] group-hover:border-black/15"
              : "border-white/10 bg-white/5 group-hover:border-white/15"
          )}
        >
          <Icon className={cx("h-4.5 w-4.5", isLight ? (active ? "text-black" : "text-black/75") : active ? "text-white" : "text-white/75")} />
        </div>
        <div className="flex-1">
          <div className={cx("text-sm", isLight ? (active ? "text-black" : "text-black/80") : active ? "text-white" : "text-white/80")}>{label}</div>
        </div>
        {badge ? (
          <Badge className={cx("rounded-full border text-[10px]", isLight ? "border-black/10 bg-black/[0.03] text-black/75" : "border-white/10 bg-white/5 text-white/80")}>{badge}</Badge>
        ) : null}
      </div>
      <div
        aria-hidden
        className={cx(
          "absolute inset-0 rounded-2xl ring-1 transition",
          active
            ? isLight
              ? "ring-black/10"
              : "ring-white/10"
            : "ring-transparent",
          isLight ? "group-hover:ring-black/8" : "group-hover:ring-white/8"
        )}
      />
    </button>
  );
}

function Sidebar({
  active,
  setActive,
  theme,
}: {
  active: NavKey;
  setActive: (k: NavKey) => void;
  theme: "dark" | "light";
}) {
  const isLight = theme === "light";
  const items = useMemo(
    () => [
      { k: "home" as const, label: "Home / Mission Control", icon: LayoutDashboard },
      { k: "agents" as const, label: "Agents", icon: Bot },
      { k: "tasks" as const, label: "Tasks & Automations", icon: KanbanSquare, badge: "Board" },
      { k: "skills" as const, label: "Skills / Tooling", icon: Store },
      { k: "channels" as const, label: "Channels & Integrations", icon: Plug },
      { k: "canvas" as const, label: "Canvas", icon: Boxes },
      { k: "security" as const, label: "Security & Privacy Center", icon: Shield },
      { k: "settings" as const, label: "Settings", icon: Settings },
    ],
    []
  );

  const { glass, soft, glowRing } = getSurfaceClasses(theme);

  return (
    <div className="h-full">
      <div className={cx("relative h-full", glass, soft, glowRing)}>
        <div className="p-4">
          <div className="flex items-center gap-3">
            <div className={cx("h-10 w-10 rounded-2xl border grid place-items-center", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
              <Command className={cx("h-5 w-5", isLight ? "text-black/80" : "text-white/85")} />
            </div>
            <div>
              <div className={cx("text-sm font-semibold", isLight ? "text-black" : "text-white")}>Command Center</div>
              <div className={cx("text-xs", isLight ? "text-black/55" : "text-white/50")}>Local‑first control plane</div>
            </div>
          </div>
        </div>

        <div className="px-4"><PremiumDivider theme={theme} /></div>

        <ScrollArea className="h-[calc(100%-156px)] px-3 py-4">
          <div className="space-y-1">
            {items.map((it) => (
              <NavItem
                key={it.k}
                active={active === it.k}
                icon={it.icon}
                label={it.label}
                badge={it.badge}
                theme={theme}
                onClick={() => setActive(it.k)}
              />
            ))}
          </div>

          <div className="mt-6 px-2">
            <div className={cx("text-[11px] uppercase tracking-wider", isLight ? "text-black/45" : "text-white/40")}>Quick actions</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
              >
                <Plus className="mr-2 h-4 w-4" />
                New Task
              </Button>
              <Button
                variant="secondary"
                className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
              >
                <CalendarClock className="mr-2 h-4 w-4" />
                New Automation
              </Button>
              <Button
                variant="secondary"
                className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
              >
                <Store className="mr-2 h-4 w-4" />
                Install Skill
              </Button>
              <Button
                variant="secondary"
                className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
              >
                <Boxes className="mr-2 h-4 w-4" />
                Open Canvas
              </Button>
            </div>
          </div>
        </ScrollArea>

        <div className="px-4 pb-4">
          <div className={cx("rounded-2xl border p-3", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}> 
            <div className="flex items-center justify-between">
              <div>
                <div className={cx("text-xs font-semibold", isLight ? "text-black/85" : "text-white/85")}>Trust posture</div>
                <div className={cx("text-xs", isLight ? "text-black/55" : "text-white/50")}>Permissions • provenance • isolation</div>
              </div>
              <Shield className={cx("h-4 w-4", isLight ? "text-black/70" : "text-white/75")} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TopBar({
  onOpenCommand,
  onOpenMobileNav,
  gatewayOnline,
  theme,
  reducedMotion,
  setReducedMotion,
  setTheme,
}: {
  onOpenCommand: () => void;
  onOpenMobileNav: () => void;
  gatewayOnline: boolean;
  theme: "dark" | "light";
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
  setTheme: (t: "dark" | "light") => void;
}) {
  const isLight = theme === "light";
  return (
    <div className="sticky top-0 z-30">
      <div className="relative">
        <div aria-hidden className="absolute inset-0 backdrop-blur-xl" />
        <div className="relative flex items-center justify-between gap-3 px-4 py-3 lg:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="rounded-xl lg:hidden"
              onClick={onOpenMobileNav}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="hidden sm:flex items-center gap-2">
              <div className={cx("h-9 w-9 rounded-2xl border grid place-items-center", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                <Sparkles className={cx("h-4.5 w-4.5", isLight ? "text-black/80" : "text-white/85")} />
              </div>
              <div>
                <div className={cx("text-sm font-semibold tracking-[-0.01em]", isLight ? "text-black" : "text-white")}>Mission Control</div>
                <div className={cx("text-xs", isLight ? "text-black/55" : "text-white/50")}>Local‑first gateway • agents • skills • automations</div>
              </div>
            </div>
          </div>

          <div className="flex flex-1 items-center justify-end gap-2 sm:gap-3">
            <div className="hidden md:flex items-center gap-2">
              <Pill
                icon={gatewayOnline ? CheckCircle2 : XCircle}
                label={gatewayOnline ? "Gateway online" : "Gateway offline"}
                tone={gatewayOnline ? "good" : "bad"}
                theme={theme}
              />
              <Pill icon={Shield} label="Safety‑first" tone="neutral" theme={theme} />
            </div>

            <Button
              variant="secondary"
              className={cx(
                "rounded-xl border",
                isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10 text-white"
              )}
              onClick={onOpenCommand}
            >
              <Search className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Command</span>
              <span className="sm:hidden">Search</span>
              <span className="ml-2 hidden sm:inline"><Kbd keys="⌘K" theme={theme} /></span>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-xl" aria-label="Notifications">
                  <Bell className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-72" align="end">
                <DropdownMenuLabel>Notifications</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-sm">Alerts & approvals appear here</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Quick toggles for theme & motion (design-only utilities) */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="rounded-xl px-2" aria-label="Workspace">
                  <div className="flex items-center gap-2">
                    <div className={cx("h-8 w-8 rounded-xl border grid place-items-center", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <User className={cx("h-4 w-4", isLight ? "text-black/80" : "text-white/80")} />
                    </div>
                    <ChevronDown className={cx("hidden sm:block h-4 w-4", isLight ? "text-black/50" : "text-white/60")} />
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-64" align="end">
                <DropdownMenuLabel>Workspace</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Settings className="h-4 w-4" />
                    Theme
                  </span>
                  <div className="flex items-center gap-2">
                    <span className={cx("text-xs", isLight ? "text-black/60" : "text-white/60")}>{theme === "dark" ? "Dark" : "Light"}</span>
                    <Switch checked={theme === "dark"} onCheckedChange={(v) => setTheme(v ? "dark" : "light")} />
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4" />
                    Reduced motion
                  </span>
                  <Switch checked={reducedMotion} onCheckedChange={setReducedMotion} />
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem>
                  <Settings className="mr-2 h-4 w-4" />
                  Preferences
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className={cx(isLight ? "text-rose-700" : "text-rose-200")}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <div className="px-4 lg:px-6"><PremiumDivider theme={theme} /></div>
      </div>
    </div>
  );
}

function App() {
  const prefersReduced = useReducedMotion();
  const [theme, setTheme] = useLocalToggle("cc_theme_dark", true);
  const [reducedMotion, setReducedMotion] = useLocalToggle("cc_reduce_motion", !!prefersReduced);

  // Map stored boolean to theme string (dark default). Keep content unchanged.
  const themeMode: "dark" | "light" = theme ? "dark" : "light";
  const motionOk = !reducedMotion && !prefersReduced;

  const [active, setActive] = useState<NavKey>("home");
  const [mobileNav, setMobileNav] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [permissionOpen, setPermissionOpen] = useState(false);
  const [permissionPayload, setPermissionPayload] = useState({ title: "Agent asks for permission", detail: "" });
  const [skillDialogOpen, setSkillDialogOpen] = useState(false);
  const [skillSelected, setSkillSelected] = useState<Skill | null>(null);

  useHotkeys(() => setCommandOpen(true));

  // ===== Mock data placeholders (content preserved) =====
  const gatewayOnline = true;

  const alerts: AlertItem[] = [
    {
      id: "a1",
      type: "approval",
      title: "Agent asks for permission",
      detail: "Run command / access folder — approve with granular scope and expiry.",
      actionLabel: "Review",
    },
    {
      id: "a2",
      type: "warning",
      title: "Risky skill warning",
      detail: "A skill requests elevated permissions. Review provenance and sandbox.",
      actionLabel: "Open",
    },
    {
      id: "a3",
      type: "error",
      title: "Failed jobs",
      detail: "One job failed. View logs and re‑run with one click.",
      actionLabel: "Inspect",
    },
  ];

  const agents: Agent[] = [
    {
      id: "ag1",
      name: "Operator",
      purpose: "Owns outcomes across tasks and approvals.",
      currentTask: "Now running timeline monitoring",
      lastOutcome: "Last action: routed message to agent",
      toolsAllowed: ["Files", "Webhooks", "Sandbox"],
      riskLevel: "medium",
      memoryScope: "Workspace",
    },
    {
      id: "ag2",
      name: "Coder",
      purpose: "Builds and tests skills/tools safely.",
      currentTask: "Preparing skill scaffold",
      lastOutcome: "Last outcome: build passed",
      toolsAllowed: ["Files", "CLI", "Repo"],
      riskLevel: "high",
      memoryScope: "Project",
    },
    {
      id: "ag3",
      name: "Researcher",
      purpose: "Investigates and summarizes information.",
      currentTask: "Collecting references",
      lastOutcome: "Last outcome: report delivered",
      toolsAllowed: ["Browser", "Notes"],
      riskLevel: "low",
      memoryScope: "Session",
    },
    {
      id: "ag4",
      name: "Finance helper",
      purpose: "Helps with budgeting and tracking.",
      currentTask: "Checking recurring costs",
      lastOutcome: "Last outcome: flagged anomaly",
      toolsAllowed: ["Sheets", "Exports"],
      riskLevel: "low",
      memoryScope: "Workspace",
    },
  ];

  const tasks: Task[] = [
    { id: "t1", title: "New Task", agent: "Operator", status: "inbox", updatedAt: "2m ago" },
    { id: "t2", title: "Connect Channel", agent: "Operator", status: "doing", updatedAt: "5m ago" },
    { id: "t3", title: "Install Skill", agent: "Coder", status: "waiting", updatedAt: "11m ago" },
    { id: "t4", title: "Open Canvas", agent: "Researcher", status: "done", updatedAt: "1h ago" },
  ];

  const automations: Automation[] = [
    {
      id: "au1",
      title: "Create an automation",
      trigger: "schedule",
      scheduleLabel: "Every day, 09:00",
      approvalGates: ["Secrets use", "Network call"],
      lastRun: "Yesterday",
      status: "active",
    },
    {
      id: "au2",
      title: "Webhook triggers",
      trigger: "webhook",
      scheduleLabel: "On request",
      approvalGates: ["Write files"],
      lastRun: "2 days ago",
      status: "paused",
    },
  ];

  const skills: Skill[] = [
    {
      id: "s1",
      name: "Skill Store / Registry UI",
      category: "Skills / Tooling",
      publisher: "Verified Publisher",
      verified: true,
      permissions: ["Read files", "Network", "Webhooks"],
      dependencies: ["runtime>=1.0"],
      changelog: "Changelog placeholder • Reviews/usage placeholder • Read code button placeholder",
      usage: "High",
      rating: "4.8",
      installed: true,
      updateAvailable: true,
      risk: "medium",
    },
    {
      id: "s2",
      name: "Create a Skill wizard",
      category: "Skills / Tooling",
      publisher: "Community",
      verified: false,
      permissions: ["Write files", "Run command"],
      dependencies: [],
      changelog: "Scaffold skill • test • publish",
      usage: "Medium",
      rating: "4.2",
      installed: false,
      updateAvailable: false,
      risk: "high",
    },
    {
      id: "s3",
      name: "Local skills workspace manager",
      category: "Skills / Tooling",
      publisher: "Verified Publisher",
      verified: true,
      permissions: ["Read files"],
      dependencies: ["runtime>=1.0"],
      changelog: "Installed • disabled • updates available",
      usage: "High",
      rating: "4.7",
      installed: true,
      updateAvailable: false,
      risk: "low",
    },
  ];

  const channels: Channel[] = [
    { id: "c1", name: "WhatsApp", state: "disconnected", routing: "Not routed" },
    { id: "c2", name: "Telegram", state: "connected", routing: "Routed to Operator" },
    { id: "c3", name: "Slack", state: "pairing", routing: "Pending" },
    { id: "c4", name: "Discord", state: "disconnected", routing: "Not routed" },
    { id: "c5", name: "iMessage", state: "disconnected", routing: "Not routed" },
    { id: "c6", name: "Signal", state: "disconnected", routing: "Not routed" },
  ];

  const canvasBlocks: CanvasBlock[] = [
    { id: "cb1", title: "Dashboards", type: "Dashboard", pinned: true },
    { id: "cb2", title: "Checklists", type: "Checklist", pinned: true },
    { id: "cb3", title: "Mini‑apps", type: "Mini‑app", pinned: false },
    { id: "cb4", title: "Forms", type: "Form", pinned: false },
    { id: "cb5", title: "Diff views", type: "Diff", pinned: false },
    { id: "cb6", title: "Reports", type: "Report", pinned: false },
  ];

  const tasksBy = useMemo(() => {
    const by: Record<Task["status"], Task[]> = { inbox: [], doing: [], waiting: [], done: [] };
    tasks.forEach((t) => by[t.status].push(t));
    return by;
  }, [tasks]);

  const actions = useMemo(
    () => [
      { label: "New Task", hint: "Create a task", go: () => setActive("tasks") },
      { label: "New Automation", hint: "Create an automation", go: () => setActive("tasks") },
      { label: "Install Skill", hint: "Open skills store", go: () => setActive("skills") },
      { label: "Connect Channel", hint: "Open channels", go: () => setActive("channels") },
      { label: "Open Canvas", hint: "Agent-to-UI workspace", go: () => setActive("canvas") },
      { label: "Security & Privacy Center", hint: "Permissions, secrets, audit", go: () => setActive("security") },
      { label: "Settings", hint: "Appearance, providers, retention", go: () => setActive("settings") },
    ],
    []
  );

  const openPermission = (detail: string) => {
    setPermissionPayload({ title: "Agent asks for permission", detail });
    setPermissionOpen(true);
  };

  const openSkill = (s: Skill) => {
    setSkillSelected(s);
    setSkillDialogOpen(true);
  };

  const isLight = themeMode === "light";

  // Motion presets (disabled when reduced motion on)
  const pageMotion = motionOk
    ? {
        initial: { opacity: 0, y: 10 },
        animate: { opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } },
        exit: { opacity: 0, y: 8, transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] } },
      }
    : {
        initial: { opacity: 1, y: 0 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 1, y: 0 },
      };

  const shellBg = isLight ? "bg-[#F7F7F8] text-black" : "bg-black text-white";

  const content = (
    <AnimatePresence mode="wait">
      <motion.div key={active} {...(pageMotion as any)} className="space-y-6">
        {active === "home" && (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <StatCard title="System status" value={gatewayOnline ? "Online" : "Offline"} sub="Gateway online/offline" icon={Workflow} tone={gatewayOnline ? "good" : "bad"} theme={themeMode} motionOk={motionOk} />
              <StatCard title="Active sessions" value="2" sub="Presence + routing" icon={Plug} theme={themeMode} motionOk={motionOk} />
              <StatCard title="Queued jobs" value="3" sub="Pending executions" icon={Loader2} tone="warn" theme={themeMode} motionOk={motionOk} />
              <StatCard title="Last actions" value="7" sub="Recent activity" icon={Wand2} theme={themeMode} motionOk={motionOk} />
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle
                    title="Now running"
                    theme={themeMode}
                    right={
                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                        >
                          <RefreshCw className="mr-2 h-4 w-4" />
                          Refresh
                        </Button>
                      </div>
                    }
                  />
                  <div className="mt-4 space-y-4">
                    <TimelineRow icon={Bot} title="Agents" detail="What agents are doing" time="Now" theme={themeMode} />
                    <TimelineRow icon={Workflow} title="Gateway" detail="Sessions/presence/config" time="2m" theme={themeMode} />
                    <TimelineRow icon={CalendarClock} title="Automations" detail="Cron/automations/webhooks" time="6m" theme={themeMode} />
                    <TimelineRow icon={FileCode2} title="Skills" detail="Install/update checks" time="12m" theme={themeMode} />
                  </div>
                </div>
              </Panel>

              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Quick actions" theme={themeMode} />
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Button className="rounded-xl">
                      <Plus className="mr-2 h-4 w-4" />
                      New Task
                    </Button>
                    <Button className="rounded-xl">
                      <CalendarClock className="mr-2 h-4 w-4" />
                      New Automation
                    </Button>
                    <Button className="rounded-xl">
                      <Store className="mr-2 h-4 w-4" />
                      Install Skill
                    </Button>
                    <Button className="rounded-xl">
                      <Boxes className="mr-2 h-4 w-4" />
                      Open Canvas
                    </Button>
                  </div>
                  <div className={cx("mt-4 rounded-2xl border p-3 text-sm", isLight ? "border-black/10 bg-black/[0.03] text-black/70" : "border-white/10 bg-white/5 text-white/55")}>
                    Alerts & approvals appear below — safety‑first by design.
                  </div>
                </div>
              </Panel>

              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Alerts & approvals" theme={themeMode} right={<Pill icon={Shield} label="Hardened by design" theme={themeMode} />} />
                  <div className="mt-4 space-y-2">
                    {alerts.map((a) => (
                      <AlertCard
                        key={a.id}
                        item={a}
                        theme={themeMode}
                        motionOk={motionOk}
                        onAction={(it) => {
                          if (it.type === "approval") openPermission(it.detail);
                          else if (it.type === "warning") {
                            setActive("skills");
                            openSkill(skills[1]);
                          } else {
                            setActive("tasks");
                          }
                        }}
                      />
                    ))}
                  </div>
                </div>
              </Panel>
            </div>
          </div>
        )}

        {active === "agents" && (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className={cx("text-lg font-semibold tracking-[-0.02em]", isLight ? "text-black" : "text-white")}>Agents</div>
                <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Multiple agents with roles, tools allowed, and risk posture.</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button className="rounded-xl">
                  <Plus className="mr-2 h-4 w-4" />
                  New Agent
                </Button>
                <Button
                  variant="secondary"
                  className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                >
                  <Shield className="mr-2 h-4 w-4" />
                  Permissions
                </Button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {agents.map((ag) => (
                <motion.div
                  key={ag.id}
                  {...(motionOk
                    ? ({ initial: { y: 0, scale: 1 }, whileHover: { y: -2, scale: 1.006 }, animate: { y: 0, scale: 1 } } as any)
                    : ({} as any))}
                >
                  <Card className={cx("relative overflow-hidden", getSurfaceClasses(themeMode).glass, getSurfaceClasses(themeMode).soft, getSurfaceClasses(themeMode).glowRing)}>
                    <div aria-hidden className="absolute inset-0">
                      <div className={cx("absolute -top-10 -right-10 h-28 w-28 rounded-full blur-2xl", isLight ? "bg-black/10" : "bg-white/10")} />
                    </div>
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <CardTitle className={cx("text-base", isLight ? "text-black" : "text-white")}>{ag.name}</CardTitle>
                          <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>{ag.purpose}</div>
                        </div>
                        <RiskBadge risk={ag.riskLevel} theme={themeMode} />
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="mt-2 space-y-3">
                        <div className={cx("rounded-2xl border p-3", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                          <div className={cx("text-xs uppercase tracking-wider", isLight ? "text-black/45" : "text-white/45")}>Current task</div>
                          <div className={cx("mt-1 text-sm", isLight ? "text-black/80" : "text-white/80")}>{ag.currentTask}</div>
                        </div>
                        <div className={cx("rounded-2xl border p-3", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                          <div className={cx("text-xs uppercase tracking-wider", isLight ? "text-black/45" : "text-white/45")}>Last outcome</div>
                          <div className={cx("mt-1 text-sm", isLight ? "text-black/80" : "text-white/80")}>{ag.lastOutcome}</div>
                        </div>
                        <div>
                          <div className={cx("text-xs uppercase tracking-wider", isLight ? "text-black/45" : "text-white/45")}>Tools allowed</div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {ag.toolsAllowed.map((t) => (
                              <Chip key={t} text={t} theme={themeMode} />
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <Chip text={`Memory scope: ${ag.memoryScope}`} theme={themeMode} />
                          <Button size="sm" className="rounded-xl" onClick={() => openPermission("Adjust memory scope, tools, and risk gates.")}>
                            Open
                            <ChevronRight className="ml-1 h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>

            <Panel theme={themeMode}>
              <div className="p-4">
                <SectionTitle title="Agent detail" theme={themeMode} right={<Pill icon={Boxes} label="Handoffs" theme={themeMode} />} />
                <div className="mt-3 grid gap-3 lg:grid-cols-3">
                  {["Memory scope", "Tool permissions", "Logs"].map((t) => (
                    <div key={t} className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>{t}</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/65" : "text-white/55")}>
                        {t === "Memory scope"
                          ? "Per agent, per workspace. Retention controls in Settings."
                          : t === "Tool permissions"
                          ? "Scopes, expiry, and approval gates."
                          : "Actions, file ops, commands, external calls."}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>
          </div>
        )}

        {active === "tasks" && (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className={cx("text-lg font-semibold tracking-[-0.02em]", isLight ? "text-black" : "text-white")}>Tasks & Automations</div>
                <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Task board + cron/automations builder + history + approvals.</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button className="rounded-xl">
                  <Plus className="mr-2 h-4 w-4" />
                  New Task
                </Button>
                <Button className="rounded-xl">
                  <CalendarClock className="mr-2 h-4 w-4" />
                  New Automation
                </Button>
              </div>
            </div>

            {/* Tabs not used now to preserve content exactly; existing layout kept as earlier version. */}
            <Panel theme={themeMode}>
              <div className="p-4">
                <SectionTitle title="Task board" theme={themeMode} right={<Pill icon={KanbanSquare} label="Inbox → Doing → Waiting → Done" theme={themeMode} />} />
                <div className="mt-4 overflow-x-auto">
                  <div className="flex gap-4 pb-2">
                    <KanbanColumn title="Inbox" items={tasksBy.inbox} theme={themeMode} motionOk={motionOk} />
                    <KanbanColumn title="Doing" items={tasksBy.doing} theme={themeMode} motionOk={motionOk} />
                    <KanbanColumn title="Waiting" items={tasksBy.waiting} theme={themeMode} motionOk={motionOk} />
                    <KanbanColumn title="Done" items={tasksBy.done} theme={themeMode} motionOk={motionOk} />
                  </div>
                </div>
              </div>
            </Panel>

            <div className="grid gap-4 xl:grid-cols-2">
              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Create an automation" theme={themeMode} right={<Pill icon={CalendarClock} label="Natural language" theme={themeMode} />} />
                  <div className={cx("mt-3 rounded-2xl border p-3", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                    <div className={cx("text-sm", isLight ? "text-black/60" : "text-white/55")}>Natural language → preview plan → approval gates → schedule.</div>
                    <div className="mt-3 flex items-center gap-2">
                      <Input
                        className={cx("rounded-xl border", isLight ? "border-black/10 bg-white/70 text-black placeholder:text-black/35" : "border-white/10 bg-black/20 text-white placeholder:text-white/35")}
                        placeholder="Describe an automation…"
                      />
                      <Button className="rounded-xl">Preview plan</Button>
                    </div>
                  </div>
                  <div className={cx("mt-4 rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                    <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Plan preview</div>
                    <div className={cx("mt-1 text-sm", isLight ? "text-black/65" : "text-white/55")}>A human‑friendly summary of triggers, steps, and gates.</div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Chip text="Approval gate: when to ask user" theme={themeMode} />
                      <Chip text="Execution history" theme={themeMode} />
                      <Chip text="Re‑run with one click" theme={themeMode} />
                    </div>
                    <div className="mt-4 flex justify-end gap-2">
                      <Button
                        variant="secondary"
                        className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                      >
                        Cancel
                      </Button>
                      <Button className="rounded-xl">Schedule</Button>
                    </div>
                  </div>
                </div>
              </Panel>

              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Automations" theme={themeMode} right={<Pill icon={Workflow} label="Schedule / Webhook" theme={themeMode} />} />
                  <div className="mt-4 space-y-2">
                    {automations.map((a) => (
                      <motion.div
                        key={a.id}
                        {...(motionOk
                          ? ({ initial: { y: 0, scale: 1 }, whileHover: { y: -2, scale: 1.006 }, animate: { y: 0, scale: 1 } } as any)
                          : ({} as any))}
                      >
                        <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>{a.title}</div>
                              <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>
                                {a.trigger === "schedule" ? "Schedule" : "Webhook"} • {a.scheduleLabel}
                              </div>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {a.approvalGates.map((g) => (
                                  <Chip key={g} text={`Approval gate: ${g}`} theme={themeMode} />
                                ))}
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-2">
                              <Badge className={cx("rounded-full border text-[10px]", isLight ? "border-black/10 bg-white/70 text-black/70" : "border-white/10 bg-white/5 text-white/75")}>
                                {a.status === "active" ? "Active" : "Paused"}
                              </Badge>
                              <Button
                                size="sm"
                                variant="secondary"
                                className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                              >
                                Re‑run
                                <ChevronRight className="ml-1 h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                          <div className={cx("mt-3 text-xs", isLight ? "text-black/45" : "text-white/40")}>Last run: {a.lastRun}</div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </Panel>
            </div>
          </div>
        )}

        {active === "skills" && (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className={cx("text-lg font-semibold tracking-[-0.02em]", isLight ? "text-black" : "text-white")}>Skills / Tooling</div>
                <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Store/registry • provenance • permissions • sandbox • workspace manager.</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button className="rounded-xl">
                  <Store className="mr-2 h-4 w-4" />
                  Browse store
                </Button>
                <Button
                  variant="secondary"
                  className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                >
                  <FileCode2 className="mr-2 h-4 w-4" />
                  Create a Skill
                </Button>
              </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Skill Store / Registry UI" theme={themeMode} right={<Pill icon={Search} label="Browse / search" theme={themeMode} />} />
                  <div className="mt-3 flex items-center gap-2">
                    <Input
                      className={cx("rounded-xl border", isLight ? "border-black/10 bg-white/70 text-black placeholder:text-black/35" : "border-white/10 bg-black/20 text-white placeholder:text-white/35")}
                      placeholder="Search skills…"
                    />
                    <Button className="rounded-xl">Search</Button>
                  </div>
                  <div className="mt-4 space-y-2">
                    {skills.map((s) => (
                      <SkillRow key={s.id} skill={s} onOpen={openSkill} theme={themeMode} motionOk={motionOk} />
                    ))}
                  </div>
                </div>
              </Panel>

              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Local skills workspace manager" theme={themeMode} right={<Pill icon={Boxes} label="Installed" theme={themeMode} />} />
                  <div className="mt-4 space-y-3">
                    {skills
                      .filter((s) => s.installed)
                      .map((s) => (
                        <div key={s.id} className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>{s.name}</div>
                              <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>
                                Installed • {s.updateAvailable ? "Updates available" : "Up to date"}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                              >
                                Disable
                              </Button>
                              <Button size="sm" className="rounded-xl">Manage</Button>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </Panel>

              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Create a Skill" theme={themeMode} right={<Pill icon={Wand2} label="Wizard" theme={themeMode} />} />
                  <div className="mt-4 space-y-3">
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Wizard UI</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Scaffold skill • test • publish (placeholder)</div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Chip text="Standardized manifest" theme={themeMode} />
                        <Chip text="Installer hooks" theme={themeMode} />
                        <Chip text="Sandbox + permissions" theme={themeMode} />
                        <Chip text="Auto‑updates" theme={themeMode} />
                        <Chip text="Verified publisher signatures" theme={themeMode} />
                      </div>
                      <div className="mt-4 flex gap-2">
                        <Button className="rounded-xl">Scaffold</Button>
                        <Button
                          variant="secondary"
                          className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                        >
                          Test
                        </Button>
                        <Button
                          variant="secondary"
                          className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                        >
                          Publish
                        </Button>
                      </div>
                    </div>
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Install a skill safely</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Read permissions → scan/verify → sandbox → install → test.</div>
                      <Button className="mt-3 rounded-xl" onClick={() => openSkill(skills[0])}>
                        Open install flow
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Panel>
            </div>
          </div>
        )}

        {active === "channels" && (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className={cx("text-lg font-semibold tracking-[-0.02em]", isLight ? "text-black" : "text-white")}>Channels & Integrations</div>
                <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Connect chat channels • routing rules • modular integrations gallery.</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button className="rounded-xl">
                  <Plug className="mr-2 h-4 w-4" />
                  Connect Channel
                </Button>
                <Button
                  variant="secondary"
                  className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                >
                  <Boxes className="mr-2 h-4 w-4" />
                  Integration gallery
                </Button>
              </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Connect chat channels" theme={themeMode} right={<Pill icon={Plug} label="Pairing" theme={themeMode} />} />
                  <div className="mt-4 space-y-2">
                    {channels.map((c) => (
                      <motion.div
                        key={c.id}
                        {...(motionOk
                          ? ({ initial: { y: 0, scale: 1 }, whileHover: { y: -2, scale: 1.006 }, animate: { y: 0, scale: 1 } } as any)
                          : ({} as any))}
                      >
                        <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <StatusDot state={c.state} />
                                <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>{c.name}</div>
                                <Badge className={cx("rounded-full border text-[10px]", isLight ? "border-black/10 bg-white/70 text-black/70" : "border-white/10 bg-white/5 text-white/75")}>
                                  {c.state}
                                </Badge>
                              </div>
                              <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Routing: {c.routing}</div>
                            </div>
                            <Button size="sm" className="rounded-xl" onClick={() => openPermission("Pairing and routing changes may require approval.")}>
                              Manage
                              <ChevronRight className="ml-1 h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </Panel>

              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Routing rules" theme={themeMode} right={<Pill icon={Workflow} label="Deterministic" theme={themeMode} />} />
                  <div className="mt-4 space-y-3">
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Rules</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Channel → agent → tool policy. Preview before apply.</div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Chip text="Telegram → Operator" theme={themeMode} />
                        <Chip text="Slack → Operator" theme={themeMode} />
                        <Chip text="Discord → Researcher" theme={themeMode} />
                      </div>
                    </div>
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Approvals</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>When to ask user (scope + expiry).</div>
                      <Button className="mt-3 rounded-xl" onClick={() => openPermission("Routing changes can request network/file scopes.")}>Review gates</Button>
                    </div>
                  </div>
                </div>
              </Panel>

              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Integration gallery" theme={themeMode} right={<Pill icon={Boxes} label="Modular" theme={themeMode} />} />
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {["Gmail", "Calendar", "Files", "Browser"].map((x) => (
                      <motion.div
                        key={x}
                        {...(motionOk
                          ? ({ initial: { y: 0, scale: 1 }, whileHover: { y: -2, scale: 1.006 }, animate: { y: 0, scale: 1 } } as any)
                          : ({} as any))}
                      >
                        <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                          <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>{x}</div>
                          <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Modular card placeholder</div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </Panel>
            </div>
          </div>
        )}

        {active === "canvas" && (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className={cx("text-lg font-semibold tracking-[-0.02em]", isLight ? "text-black" : "text-white")}>Canvas</div>
                <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Agent‑to‑UI workspace: dashboards, checklists, mini‑apps, forms, diffs, reports.</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button className="rounded-xl">
                  <Boxes className="mr-2 h-4 w-4" />
                  Open Canvas
                </Button>
                <Button
                  variant="secondary"
                  className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                >
                  Export/share as HTML/PDF
                </Button>
              </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Live panel" theme={themeMode} right={<Pill icon={Sparkles} label="Agent renders UI" theme={themeMode} />} />
                  <div className="mt-4 space-y-2">
                    {canvasBlocks.map((b) => (
                      <motion.div
                        key={b.id}
                        {...(motionOk
                          ? ({ initial: { y: 0, scale: 1 }, whileHover: { y: -2, scale: 1.006 }, animate: { y: 0, scale: 1 } } as any)
                          : ({} as any))}
                      >
                        <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>{b.title}</div>
                              <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>{b.type}</div>
                            </div>
                            <div className="flex items-center gap-2">
                              {b.pinned ? (
                                <Badge className={cx("rounded-full border text-[10px]", isLight ? "border-black/10 bg-white/70 text-black/70" : "border-white/10 bg-white/5 text-white/70")}>
                                  Pinned
                                </Badge>
                              ) : null}
                              <Button size="sm" className="rounded-xl">Open</Button>
                            </div>
                          </div>
                          <div className={cx("mt-3 text-sm", isLight ? "text-black/60" : "text-white/55")}>Pin to sidebar blocks and keep them persistent.</div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </Panel>

              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Pinned to sidebar" theme={themeMode} right={<Pill icon={Boxes} label="Blocks" theme={themeMode} />} />
                  <div className="mt-4 space-y-2">
                    {canvasBlocks
                      .filter((b) => b.pinned)
                      .map((b) => (
                        <div key={b.id} className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                          <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>{b.title}</div>
                          <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>{b.type}</div>
                        </div>
                      ))}
                  </div>
                </div>
              </Panel>

              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Export / share" theme={themeMode} right={<Pill icon={ArrowUpRight} label="HTML / PDF" theme={themeMode} />} />
                  <div className={cx("mt-4 rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                    <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Export/share as HTML/PDF</div>
                    <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Placeholder. Choose a surface and export a report.</div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button className="rounded-xl">Export HTML</Button>
                      <Button
                        variant="secondary"
                        className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                      >
                        Export PDF
                      </Button>
                      <Button
                        variant="secondary"
                        className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                      >
                        Share
                      </Button>
                    </div>
                  </div>
                </div>
              </Panel>
            </div>
          </div>
        )}

        {active === "security" && (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className={cx("text-lg font-semibold tracking-[-0.02em]", isLight ? "text-black" : "text-white")}>Security & Privacy Center</div>
                <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Permissions • secrets vault • provenance scans • network exposure • audit log.</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button className="rounded-xl" onClick={() => openPermission("Review permissions per agent, per skill, per workspace.")}>
                  <Shield className="mr-2 h-4 w-4" />
                  Permission system
                </Button>
                <Button
                  variant="secondary"
                  className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                >
                  <Key className="mr-2 h-4 w-4" />
                  Secrets vault
                </Button>
              </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Permission system" theme={themeMode} right={<Pill icon={Lock} label="Scopes" theme={themeMode} />} />
                  <div className="mt-4 space-y-2">
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Scopes</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Per agent • per skill • per workspace.</div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Chip text="Files" theme={themeMode} />
                        <Chip text="Commands" theme={themeMode} />
                        <Chip text="Network" theme={themeMode} />
                        <Chip text="Integrations" theme={themeMode} />
                      </div>
                    </div>
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Expiry</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Granular + time‑bound approvals.</div>
                      <Button className="mt-3 rounded-xl" onClick={() => openPermission("Grant a scope with expiry.")}>Review approvals</Button>
                    </div>
                  </div>
                </div>
              </Panel>

              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Secrets vault" theme={themeMode} right={<Pill icon={Key} label="Tokens" theme={themeMode} />} />
                  <div className="mt-4 space-y-2">
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>API keys</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Stored locally. Masked by default.</div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Chip text="Add" theme={themeMode} />
                        <Chip text="Rotate" theme={themeMode} />
                        <Chip text="Revoke" theme={themeMode} />
                      </div>
                    </div>
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Secret exposure warning</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Detect accidental token paste (placeholder).</div>
                    </div>
                  </div>
                </div>
              </Panel>

              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Network exposure" theme={themeMode} right={<Pill icon={Network} label="Local only vs remote" theme={themeMode} />} />
                  <div className="mt-4 space-y-2">
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Exposure settings</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Local only vs remote (Tailscale‑like pattern placeholder).</div>
                      <div className="mt-3 flex items-center justify-between">
                        <Chip text="Local only" theme={themeMode} />
                        <Switch checked />
                      </div>
                    </div>
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Audit log</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Who/what/when — agent actions, file ops, commands, calls.</div>
                      <Button
                        variant="secondary"
                        className={cx("mt-3 rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                      >
                        View log
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Panel>
            </div>
          </div>
        )}

        {active === "settings" && (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className={cx("text-lg font-semibold tracking-[-0.02em]", isLight ? "text-black" : "text-white")}>Settings</div>
                <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Appearance • model providers • retention • backup/restore.</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button className="rounded-xl">
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Backup
                </Button>
                <Button
                  variant="secondary"
                  className={cx("rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                >
                  Restore
                </Button>
              </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Appearance" theme={themeMode} right={<Pill icon={Sparkles} label="Themes" theme={themeMode} />} />
                  <div className="mt-4 space-y-3">
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Themes</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Dark default; light also premium (placeholder).</div>
                      <div className="mt-3 flex items-center justify-between">
                        <Chip text={themeMode === "dark" ? "Dark" : "Light"} theme={themeMode} />
                        <Switch checked={themeMode === "dark"} onCheckedChange={(v) => setTheme(v)} />
                      </div>
                    </div>
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Motion</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Subtle, expensive transitions (placeholder).</div>
                      <div className="mt-3 flex items-center justify-between">
                        <Chip text={reducedMotion ? "Reduced" : "Full"} theme={themeMode} />
                        <Switch checked={reducedMotion} onCheckedChange={setReducedMotion} />
                      </div>
                    </div>
                  </div>
                </div>
              </Panel>

              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Model providers" theme={themeMode} right={<Pill icon={Bot} label="Providers" theme={themeMode} />} />
                  <div className="mt-4 space-y-3">
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Providers</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Local and remote providers (placeholder).</div>
                      <Button className="mt-3 rounded-xl">Add provider</Button>
                    </div>
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Data retention</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Control memory, logs, and exports.</div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Chip text="Session" theme={themeMode} />
                        <Chip text="Workspace" theme={themeMode} />
                        <Chip text="Project" theme={themeMode} />
                      </div>
                    </div>
                  </div>
                </div>
              </Panel>

              <Panel theme={themeMode}>
                <div className="p-4">
                  <SectionTitle title="Backup/restore" theme={themeMode} right={<Pill icon={RefreshCw} label="Workspace" theme={themeMode} />} />
                  <div className="mt-4 space-y-3">
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Backup</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Workspace + memory + configs (placeholder).</div>
                      <Button className="mt-3 rounded-xl">Create backup</Button>
                    </div>
                    <div className={cx("rounded-2xl border p-4", isLight ? "border-black/10 bg-black/[0.03]" : "border-white/10 bg-white/5")}>
                      <div className={cx("text-sm font-semibold", isLight ? "text-black/90" : "text-white/90")}>Restore</div>
                      <div className={cx("mt-1 text-sm", isLight ? "text-black/60" : "text-white/55")}>Restore from a backup file (placeholder).</div>
                      <Button
                        variant="secondary"
                        className={cx("mt-3 rounded-xl border", isLight ? "border-black/10 bg-black/[0.03] hover:bg-black/[0.06] text-black" : "border-white/10 bg-white/5 hover:bg-white/10")}
                      >
                        Choose file
                      </Button>
                    </div>
                  </div>
                </div>
              </Panel>
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );

  return (
    <TooltipProvider delayDuration={200}>
      <div className={cx("min-h-screen w-full", shellBg)}>
        <div className="relative min-h-screen overflow-hidden">
          <DecorativeGrid theme={themeMode} />
          {!isLight && <Noise />}

          <div className="relative">
            <TopBar
              onOpenCommand={() => setCommandOpen(true)}
              onOpenMobileNav={() => setMobileNav(true)}
              gatewayOnline={gatewayOnline}
              theme={themeMode}
              reducedMotion={reducedMotion}
              setReducedMotion={setReducedMotion}
              setTheme={(t) => setTheme(t === "dark")}
            />

            <div className="mx-auto max-w-[1440px] px-4 pb-10 pt-6 lg:px-6">
              <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
                <div className="hidden lg:block">
                  <Sidebar active={active} setActive={setActive} theme={themeMode} />
                </div>
                <div className="min-w-0">{content}</div>
              </div>
            </div>
          </div>

          {/* Mobile nav */}
          <Sheet open={mobileNav} onOpenChange={setMobileNav}>
            <SheetContent side="left" className={cx("w-[92vw] max-w-[360px] p-0 border", isLight ? "bg-white border-black/10" : "bg-black border-white/10")}>
              <SheetHeader className="p-4">
                <SheetTitle className={cx(isLight ? "text-black" : "text-white")}>Navigation</SheetTitle>
              </SheetHeader>
              <div className="px-4 pb-4">
                <Sidebar
                  active={active}
                  theme={themeMode}
                  setActive={(k) => {
                    setActive(k);
                    setMobileNav(false);
                  }}
                />
              </div>
            </SheetContent>
          </Sheet>

          {/* Command palette */}
          <CommandPalette open={commandOpen} setOpen={setCommandOpen} actions={actions} theme={themeMode} />

          {/* Permission dialog */}
          <PermissionDialog open={permissionOpen} setOpen={setPermissionOpen} title={permissionPayload.title} detail={permissionPayload.detail} theme={themeMode} />

          {/* Skill install dialog */}
          <SkillInstallDialog open={skillDialogOpen} setOpen={setSkillDialogOpen} skill={skillSelected} theme={themeMode} />
        </div>
      </div>
    </TooltipProvider>
  );
}

export default App;
