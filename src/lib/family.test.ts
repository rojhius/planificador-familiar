import { describe, expect, it } from "vitest";
import { ADULT_IDS, MEMBERS, occursOn, PET_IDS, reminderTime, pushReminderTime, duePushReminders, RESPONSIBLES, type Activity } from "./family";

const a = (over: Partial<Activity>): Activity => ({
  id: "x", title: "t", date: "2026-10-20", responsible: "adult2", participants: [], category: "otros",
  reminders: [], recurrence: { freq: "none" }, completedDates: [], ...over,
});

describe("recurrence", () => {
  it("weekly repeats every 7 days", () => {
    const w = a({ recurrence: { freq: "weekly" } });
    expect(occursOn(w, "2026-10-27")).toBe(true);
    expect(occursOn(w, "2026-10-26")).toBe(false);
  });
  it("custom every 3 days", () => {
    const c = a({ recurrence: { freq: "custom", interval: 3 } });
    expect(occursOn(c, "2026-10-23")).toBe(true);
    expect(occursOn(c, "2026-10-22")).toBe(false);
  });
  it("stops after until date", () => {
    expect(occursOn(a({ recurrence: { freq: "daily", until: "2026-10-21" } }), "2026-10-22")).toBe(false);
  });
});

describe("reminders", () => {
  it("one hour before 17:00 fires at 16:00", () => {
    const t = reminderTime({ type: "before", minutes: 60 }, "2026-10-20", "17:00");
    expect(t.getHours()).toBe(16);
  });
  it("15 minutes before 09:30 fires at 09:15", () => {
    const t = reminderTime({ type: "before", minutes: 15 }, "2026-10-20", "09:30");
    expect([t.getHours(), t.getMinutes()]).toEqual([9, 15]);
  });
  it("day before fires the previous day", () => {
    expect(reminderTime({ type: "dayBefore" }, "2026-10-20", "17:00").getDate()).toBe(19);
  });
});

describe("family members", () => {
  it("fictional pets preserve the existing identifiers", () => {
    expect(MEMBERS.map((m) => m.id)).toContain("pet1");
    expect(MEMBERS.map((m) => m.id)).toContain("pet2");
    expect(MEMBERS.find((m) => m.id === "pet1")?.name).toBe("Toby");
    expect(MEMBERS.find((m) => m.id === "pet2")?.name).toBe("Luna");
  });
  it("only the adult identifiers can be responsible", () => {
    expect(ADULT_IDS).toEqual(["adult1", "adult2"]);
    expect(RESPONSIBLES.map((m) => m.id)).toEqual(["adult1", "adult2"]);
  });
  it("the little ones are recipients only", () => {
    expect(MEMBERS.map((m) => m.id)).toContain("child1");
    expect(MEMBERS.map((m) => m.id)).toContain("child2");
    expect(RESPONSIBLES.map((m) => m.id)).not.toContain("child1");
    expect(RESPONSIBLES.map((m) => m.id)).not.toContain("child2");
    expect(RESPONSIBLES.map((m) => m.id)).not.toContain("pet1");
    expect(RESPONSIBLES.map((m) => m.id)).not.toContain("pet2");
  });
  it("the whole family is not a member of its own", () => {
    expect(MEMBERS.map((m) => m.id)).not.toContain("familia");
    expect(MEMBERS).toHaveLength(6);
  });
});

describe("push reminders", () => {
  it("uses Madrid winter time for a 15 minute reminder", () => {
    expect(pushReminderTime({ type: "before", minutes: 15 }, "2026-10-27", "14:00").toISOString()).toBe("2026-10-27T12:45:00.000Z");
  });
  it("uses Madrid summer time", () => {
    expect(pushReminderTime({ type: "before", minutes: 60 }, "2026-07-20", "17:00").toISOString()).toBe("2026-07-20T14:00:00.000Z");
  });
  it("keeps same day at 08:00 and previous day at 19:00 Madrid", () => {
    expect(pushReminderTime({ type: "sameDay" }, "2026-10-27").toISOString()).toBe("2026-10-27T07:00:00.000Z");
    expect(pushReminderTime({ type: "dayBefore" }, "2026-10-27").toISOString()).toBe("2026-10-26T18:00:00.000Z");
  });
  it("reminders are eligible regardless of responsible or recipients", () => {
    const activity = a({ date: "2026-10-27", start: "14:00", responsible: "adult1", participants: ["child2"], reminders: [{ type: "before", minutes: 15 }] });
    expect(duePushReminders([activity], new Date("2026-10-27T12:45:30Z"))).toHaveLength(1);
  });
  it("does not send completed occurrences or future reminders", () => {
    const activity = a({ date: "2026-10-27", start: "14:00", reminders: [{ type: "before", minutes: 15 }] });
    expect(duePushReminders([{ ...activity, completedDates: ["2026-10-27"] }], new Date("2026-10-27T12:45:30Z"))).toHaveLength(0);
    expect(duePushReminders([activity], new Date("2026-10-27T12:44:30Z"))).toHaveLength(0);
  });
  it("includes reminders seven days before recurring activities", () => {
    const activity = a({ date: "2026-11-03", start: "14:00", reminders: [{ type: "before", minutes: 10080 }] });
    expect(duePushReminders([activity], new Date("2026-10-27T13:00:30Z"))).toHaveLength(1);
  });
  it("daily catch-up delivers day-before and same-day reminders in the morning", () => {
    const activity = a({ date: "2026-10-27", start: "14:00", reminders: [{ type: "dayBefore" }, { type: "sameDay" }] });
    expect(duePushReminders([activity], new Date("2026-10-27T07:00:30Z"), 24 * 3_600_000)).toHaveLength(2);
  });
  it("daily catch-up skips reminders whose event already started", () => {
    const activity = a({ date: "2026-10-27", start: "07:00", reminders: [{ type: "dayBefore" }] });
    expect(duePushReminders([activity], new Date("2026-10-27T07:00:30Z"), 24 * 3_600_000)).toHaveLength(0);
  });
  it("daily catch-up still skips short-notice reminders", () => {
    const activity = a({ date: "2026-10-27", start: "20:00", reminders: [{ type: "before", minutes: 15 }] });
    expect(duePushReminders([activity], new Date("2026-10-27T07:00:30Z"), 24 * 3_600_000)).toHaveLength(0);
  });
});

import { duePushReminders as dueAt } from "./family";
describe("custom day-and-time reminder", () => {
  it("goes out in the morning check of the chosen day, once", () => {
    const a = { id: "x", title: "T", date: "2026-11-05", start: "18:00", responsible: "adult2", participants: [], category: "otros",
      reminders: [{ type: "at", at: "2026-11-04T16:30" }], recurrence: { freq: "daily" }, completedDates: [] } as unknown as import("./family").Activity;
    expect(dueAt([a], new Date("2026-11-04T07:00:00Z"), 24 * 3_600_000)).toHaveLength(1);
    expect(dueAt([a], new Date("2026-11-03T07:00:00Z"), 24 * 3_600_000)).toHaveLength(0);
  });
});
