import { useLiveQuery } from "dexie-react-hooks";
import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { db } from "@/db/database";
import {
  createHabit,
  setHabitCheckIn,
} from "@/db/queries/habits";
import { addCalendarDays } from "@/domain/habits/habit-schedule";
import { calculateHabitStreaks } from "@/domain/habits/habit-streaks";
import type { HabitSchedule } from "@/domain/schemas";
import { formatDateOnlyInTimezone } from "@/domain/shared/dates";
import { createId, nowIsoUtc } from "@/domain/shared/ids";

const WEEKDAYS = [
  { day: 1, label: "Mon", short: "M" },
  { day: 2, label: "Tue", short: "T" },
  { day: 3, label: "Wed", short: "W" },
  { day: 4, label: "Thu", short: "T" },
  { day: 5, label: "Fri", short: "F" },
  { day: 6, label: "Sat", short: "S" },
  { day: 7, label: "Sun", short: "S" },
];

export function HabitsPage() {
  const [showArchived, setShowArchived] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [scheduleType, setScheduleType] = useState<HabitSchedule["type"]>("daily");
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [weeklyTarget] = useState(3);
  const [error, setError] = useState("");

  const data = useLiveQuery(async () => {
    const [habits, settings] = await Promise.all([
      db.habits.toArray(),
      db.settings.get("local"),
    ]);
    const active = habits.filter((habit) => showArchived || !habit.archivedAt);
    const entries = await db.habitEntries.toArray();
    return {
      habits: active.sort((a, b) => a.name.localeCompare(b.name)),
      entries,
      timezone:
        settings?.timezone ??
        Intl.DateTimeFormat().resolvedOptions().timeZone ??
        "UTC",
      weekStartsOn: settings?.weekStartsOn ?? 1,
    };
  }, [showArchived]);

  const today = formatDateOnlyInTimezone(
    new Date(),
    data?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC",
  );

  async function submit(form: FormData) {
    try {
      const now = nowIsoUtc();
      const schedule: HabitSchedule =
        scheduleType === "daily"
          ? { type: "daily" }
          : scheduleType === "weekdays"
            ? { type: "weekdays", weekdays: selectedDays }
            : { type: "times_per_week", count: weeklyTarget };
      await createHabit({
        id: createId(),
        name: String(form.get("name")),
        description: String(form.get("description") ?? ""),
        schedule,
        createdAt: now,
        updatedAt: now,
      });
      setError("");
      setComposerOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create habit");
    }
  }

  async function toggle(habitId: string, date: string, completed: boolean) {
    try {
      await setHabitCheckIn(habitId, date, completed);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save check-in");
    }
  }

  if (!data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center bg-background p-12">
        <div className="flex items-center gap-3 font-mono-num text-xs uppercase tracking-wider text-text-muted">
          <span className="h-2 w-2 animate-pulse bg-accent" />
          Loading habits…
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Header Area - Rule line */}
      <header className="flex shrink-0 flex-col items-start gap-3 border-b border-border bg-background px-4 py-4 md:h-20 md:flex-row md:items-center md:justify-between md:px-10 md:py-0">
        <div className="flex w-full min-w-0 flex-wrap items-center gap-x-6 gap-y-2 md:w-auto">
          <h1 className="font-display text-4xl tracking-tighter">Habits</h1>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowArchived(!showArchived)}
            className="font-grotesk text-text-off hover:text-text-primary"
          >
            {showArchived ? "Hide Archived" : "Show Archived"}
          </Button>
        </div>
        <Button onClick={() => setComposerOpen(!composerOpen)} variant="bone" className="h-10 shrink-0 rounded-none">
          <Plus className="h-4 w-4" />
          Define Protocol
        </Button>
      </header>

      {/* Protocol Composer Area */}
      {composerOpen && (
        <div className="border-b border-border bg-surface p-4 md:p-10">
           <form action={(form) => void submit(form)} className="max-w-4xl space-y-6">
              <input name="name" required autoFocus placeholder="Protocol name (e.g., Cognitive Work)" className="h-12 w-full bg-background border border-border-strong px-4 text-base text-text-primary outline-none focus:border-primary" />
              <div className="flex flex-wrap items-center gap-6">
                <select
                  value={scheduleType}
                  onChange={(e) => setScheduleType(e.target.value as HabitSchedule["type"])}
                  className="h-10 bg-background border border-border-strong px-4 font-grotesk text-text-secondary outline-none focus:border-primary"
                >
                  <option value="daily">Daily</option>
                  <option value="weekdays">Selected Weekdays</option>
                  <option value="times_per_week">Frequency (Weekly)</option>
                </select>

                {scheduleType === "weekdays" && (
                   <div className="flex gap-1.5">
                     {WEEKDAYS.map(({ day, short }) => {
                       const active = selectedDays.includes(day);
                       return (
                         <button
                           key={day}
                           type="button"
                           onClick={() => setSelectedDays(active ? selectedDays.filter(d => d !== day) : [...selectedDays, day].sort())}
                           className={cn(
                             "h-8 w-8 rounded-full border text-[10px] font-mono transition-colors cursor-pointer",
                             active ? "bg-primary border-primary text-[#151515]" : "bg-transparent border-border-strong text-text-off hover:border-text-muted"
                           )}
                         >
                           {short}
                         </button>
                       );
                     })}
                   </div>
                )}

                <Button type="submit" size="lg" className="rounded-none ml-auto">Establish Protocol</Button>
              </div>
           </form>
        </div>
      )}

      {/* Main Grid - Table Style divide */}
      <div className="flex-1 divide-y divide-border">
         {data.habits.length === 0 ? (
           <div className="flex flex-col items-center justify-center gap-4 px-6 py-20 text-center">
             <p className="font-grotesk text-xs uppercase tracking-widest text-text-muted">No habits yet</p>
             <p className="max-w-md text-sm text-text-off">
               Track daily, weekday, or weekly routines to build streaks and monitor consistency in Analytics.
             </p>
             <Button type="button" variant="outline" size="sm" className="rounded-none" onClick={() => setComposerOpen(true)}>
               <Plus className="mr-2 h-3.5 w-3.5" />
               Define Protocol
             </Button>
           </div>
         ) : (
           data.habits.map((habit) => {
             const habitEntries = data.entries.filter((e) => e.habitId === habit.id);
             const dates = habitEntries.filter((e) => e.completed).map((e) => e.date);
             const streaks = calculateHabitStreaks({
               schedule: habit.schedule,
               completedDates: dates,
               createdAt: habit.createdAt,
               timezone: data.timezone,
               weekStartsOn: data.weekStartsOn,
             });
             const checkedToday = dates.includes(today);
             const recentDays = Array.from({ length: 14 }, (_, i) => addCalendarDays(today, i - 13));

             return (
               <div key={habit.id} className="flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-border bg-background group">
                  {/* Info Cell */}
                  <div className="md:w-1/3 p-8 space-y-4">
                    <div className="flex justify-between items-start">
                       <div className="space-y-1">
                         <h2 className="font-display text-2xl text-text-primary">{habit.name}</h2>
                         <p className="font-grotesk text-[10px] text-text-off uppercase tracking-widest">{habit.schedule.type.replace('_', ' ')}</p>
                       </div>
                       <Button
                         onClick={() => void toggle(habit.id, today, !checkedToday)}
                         variant={checkedToday ? "bone" : "outline"}
                         size="sm"
                         className="rounded-none"
                       >
                         {checkedToday ? <Check className="h-3.5 w-3.5" /> : "Verify"}
                       </Button>
                    </div>

                    <div className="flex gap-6 border-t border-border pt-4">
                       <div className="flex flex-col">
                         <span className="font-mono-num text-xl text-primary">{streaks.currentStreak}</span>
                         <span className="font-grotesk text-[9px] text-text-off">Streak</span>
                       </div>
                       <div className="flex flex-col">
                         <span className="font-mono-num text-xl text-text-secondary">{streaks.longestStreak}</span>
                         <span className="font-grotesk text-[9px] text-text-off">Record</span>
                       </div>
                    </div>
                  </div>

                  {/* History View Cell */}
                  <div className="flex-1 p-8">
                     <div className="flex justify-between items-center mb-6">
                        <span className="font-grotesk text-[10px] text-text-off tracking-widest">Protocol Fidelity (Last 14 Cycles)</span>
                     </div>
                     <div className="grid grid-cols-7 sm:grid-cols-14 gap-2">
                        {recentDays.map((date) => {
                          const active = dates.includes(date);
                          const isToday = date === today;
                          return (
                            <button
                              key={date}
                              onClick={() => void toggle(habit.id, date, !active)}
                              className={cn(
                                "flex flex-col items-center justify-center aspect-square border transition-all cursor-pointer",
                                active ? "bg-primary border-primary text-[#151515]" : "bg-transparent border-border hover:bg-surface-raised text-text-off",
                                isToday && !active && "border-accent shadow-[inset_0_0_8px_rgba(81,141,210,0.2)]"
                              )}
                            >
                               <span className="font-mono-num text-[11px]">{date.slice(8)}</span>
                            </button>
                          );
                        })}
                     </div>
                  </div>
               </div>
             );
           })
         )}
      </div>

      {error && <div className="fixed bottom-0 right-0 bg-danger text-primary p-4 font-grotesk text-xs">{error}</div>}
    </div>
  );
}

import { cn } from "@/lib/utils";
