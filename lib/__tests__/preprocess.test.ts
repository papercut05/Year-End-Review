import { describe, expect, it } from "vitest";
import {
  preprocessCsv,
  preprocessIcs,
  preprocessSourceForPrompt,
} from "@/lib/preprocess";
import { createSampleSources } from "@/lib/sample-data";

describe("preprocessCsv and preprocessIcs", () => {
  it("reduces sample expenses and calendar prompt characters by at least 50%", () => {
    const samples = createSampleSources();
    const expenses = samples.find((s) => s.name.endsWith(".csv"));
    const calendar = samples.find((s) => s.name.endsWith(".ics"));

    expect(expenses).toBeDefined();
    expect(calendar).toBeDefined();

    if (!expenses || !calendar) return;

    const compactExpenses = preprocessSourceForPrompt(expenses);
    const compactCalendar = preprocessSourceForPrompt(calendar);

    expect(compactExpenses.length).toBeLessThanOrEqual(
      expenses.content.length * 0.5,
    );
    expect(compactCalendar.length).toBeLessThanOrEqual(
      calendar.content.length * 0.5,
    );

    // Real largest row is preserved verbatim for evidence quoting
    expect(compactExpenses).toContain(
      "2026-08-14,Takeout,DoorDash,312.50,Migration week survival food",
    );
    expect(compactCalendar).toContain("CANCELED - Summer Beach PTO");
  });

  it("handles malformed CSV without throwing", () => {
    const malformed = [
      "date,category,amount",
      "not-a-date,Misc,abc",
      "2026-05-01,,",
      "2026-05-02,Food,45.50",
    ].join("\n");

    const summary = preprocessCsv(malformed);
    expect(summary).toContain("CSV Summary (1 rows):");
    expect(summary).toContain("2026-05=$46");
    expect(summary).toContain("2026-05-02,Food,45.50");

    const headerOnly = preprocessCsv("date,category,amount");
    expect(headerOnly).toContain("CSV Summary");
  });

  it("handles malformed ICS without throwing", () => {
    const malformed = `BEGIN:VCALENDAR
BEGIN:VEVENT
SUMMARY:Broken event without date
END:VEVENT
BEGIN:VEVENT
DTSTART:20260812T213000
RRULE:FREQ=WEEKLY
END:VEVENT
END:VCALENDAR`;

    const summary = preprocessIcs(malformed);
    expect(summary).toContain("ICS Summary (2 events):");
    expect(summary).toContain("Unknown: 1 evt");
    expect(summary).toContain("2026-08: 1 evt (1 rec, 1 after-hrs)");

    const noEvents = preprocessIcs("not an ics file");
    expect(noEvents).toContain("no valid VEVENT blocks");
  });
});
