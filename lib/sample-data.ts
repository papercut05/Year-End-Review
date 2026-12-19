import type { SourceItem } from "./types";

const SAMPLE_JOURNAL = `# 2026 Monthly Journal

## January
Started the year with a 30-day morning writing streak. Energy felt steady and unhurried. Turned down two freelance inquiries to keep evenings free for strength training.

## February
Shipped the internal analytics dashboard at work ahead of schedule. Slept 7.5 hours most nights and cooked dinner 5 nights a week.

## March
Picked up a side advisory gig for a friend's seed startup. Felt energizing at first, though Saturday mornings started disappearing into Slack threads.

## April
Spring allergies hit hard and I caught a two-week cold. Missed four gym sessions and started ordering late-night takeout whenever a sprint ran past 7pm.

## May
Turning point: presented our Q2 architecture redesign to leadership and got greenlit to lead the platform team of four. Big confidence boost, but I noticed I stopped journaling for three weeks.

## June
First month managing the platform team. Loved the mentoring, hated the calendar fragmentation—18 recurring meetings a week.

## July
Took on a second advisory client because I felt guilty saying no. Evenings blurred into work; skipped my annual checkup and pushed my August vacation back by two weeks.

## August
Exhausted. Canceled the rescheduled beach trip to handle a production migration. Coffee and DoorDash spending jumped, sleep dropped under 6 hours, and I snapped at a teammate during retro.

## September
Still running on fumes. Realized I had said yes to three conference talks I hadn't written yet. Took a sick day just to stare at the ceiling.

## October
Hard reset. Handed off both advisory gigs, blocked 9–11am daily for deep work, and restarted therapy. Felt awkward saying no at first, then immediate relief.

## November
Best focus month since February. Finished the migration cleanly, went for four-mile runs on crisp mornings, and cooked real meals again.

## December
Wrapped the year feeling grounded instead of depleted. Learned that my energy crashes two months after overcommitting, not immediately—so I need guardrails before I feel tired.`;

const SAMPLE_EXPENSES_CSV = `date,category,merchant,amount_usd,notes
2026-01-05,Groceries,Trader Joes,94.20,First week meal prep
2026-01-12,Fitness,Neighborhood Gym,65.00,Monthly membership
2026-01-19,Books,City Lights,28.00,Writing craft notebook
2026-01-24,Groceries,Trader Joes,118.40,Weekly meal prep
2026-02-07,Groceries,Whole Foods,86.10,Sunday batch cooking
2026-02-12,Fitness,Neighborhood Gym,65.00,Monthly membership
2026-02-14,Books,Bookshop.org,42.00,System design & essays
2026-03-08,Groceries,Trader Joes,91.00,Home cooked dinners
2026-03-12,Fitness,Neighborhood Gym,65.00,Monthly membership
2026-03-19,Coffee,Blue Bottle,38.50,Saturday advisory prep
2026-04-10,Takeout,Sweetgreen,44.00,Busy sprint lunch
2026-04-12,Fitness,Neighborhood Gym,65.00,Monthly membership
2026-04-22,Takeout,DoorDash,146.00,Late sprint dinners
2026-05-09,Groceries,Trader Joes,79.50,Weeknight stir-fries
2026-05-18,Celebration,Osteria Mozza,132.00,Platform lead promotion dinner
2026-06-12,Fitness,Neighborhood Gym,65.00,Monthly membership
2026-06-25,Coffee,Local Espresso,74.00,Between back-to-back meetings
2026-07-14,Takeout,DoorDash,118.00,Skipped cooking during advisory sprint
2026-07-29,Takeout,Uber Eats,215.00,Zero time to cook
2026-08-05,Coffee,Blue Bottle,84.00,Double espresso mornings
2026-08-14,Takeout,DoorDash,312.50,Migration week survival food
2026-08-21,Travel Refund,Coastal Rail,-180.00,Canceled August PTO trip
2026-09-11,Coffee,Blue Bottle,96.00,3pm survival lattes
2026-09-20,Takeout,Uber Eats,164.00,Talk prep late nights
2026-10-08,Health,Mindful Therapy,160.00,Restarted biweekly sessions
2026-10-22,Health,Mindful Therapy,160.00,Biweekly session #2
2026-11-10,Groceries,Trader Joes,108.00,Back to cooking real meals
2026-11-16,Fitness,Running Store,135.00,New running shoes
2026-12-09,Gifts,Local Ceramics,145.00,Holiday gifts for team & family
2026-12-18,Groceries,Whole Foods,98.00,Year-end dinner with friends`;

const SAMPLE_CALENDAR_ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//YearInReviewAnalyst//Sample2026//EN
BEGIN:VEVENT
DTSTART:20260115T073000
SUMMARY:Morning Writing & Gym
DESCRIPTION:Protected 90-minute morning routine
END:VEVENT
BEGIN:VEVENT
DTSTART:20260307T100000
SUMMARY:Startup Advisory Sync #1
DESCRIPTION:Weekend product & infra review
END:VEVENT
BEGIN:VEVENT
DTSTART:20260514T140000
SUMMARY:Q2 Architecture Review with Leadership
DESCRIPTION:Greenlit to lead 4-person platform team
END:VEVENT
BEGIN:VEVENT
DTSTART:20260618T090000
SUMMARY:18th Recurring Meeting of the Week
DESCRIPTION:Calendar fragmentation peak
END:VEVENT
BEGIN:VEVENT
DTSTART:20260810T090000
SUMMARY:CANCELED - Summer Beach PTO
DESCRIPTION:Canceled to cover production database migration
END:VEVENT
BEGIN:VEVENT
DTSTART:20260812T213000
SUMMARY:Late-Night Migration Cutover
DESCRIPTION:Working past 9:30pm all week
END:VEVENT
BEGIN:VEVENT
DTSTART:20260922T150000
SUMMARY:Conference Talk Prep (Overcommitted)
DESCRIPTION:3rd talk deadline in 4 weeks
END:VEVENT
BEGIN:VEVENT
DTSTART:20261005T090000
SUMMARY:Daily Deep Work Block (9-11am)
DESCRIPTION:Declined recurring status meetings; handed off advisory gigs
END:VEVENT
BEGIN:VEVENT
DTSTART:20261112T070000
SUMMARY:Morning 4-Mile Run
DESCRIPTION:Consistent 3x/week outdoor runs
END:VEVENT
BEGIN:VEVENT
DTSTART:20261215T160000
SUMMARY:Year-End Team Retro & Gratitude
DESCRIPTION:Closed migration with zero incidents
END:VEVENT
END:VCALENDAR`;

export function createSampleSources(): SourceItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: "sample-journal-2026",
      name: "12-Month Journal (2026).md",
      content: SAMPLE_JOURNAL,
      isPrivate: false,
      kind: "file",
      sizeBytes: new TextEncoder().encode(SAMPLE_JOURNAL).length,
      addedAt: now,
    },
    {
      id: "sample-expenses-2026",
      name: "Expenses (2026).csv",
      content: SAMPLE_EXPENSES_CSV,
      isPrivate: true,
      kind: "file",
      sizeBytes: new TextEncoder().encode(SAMPLE_EXPENSES_CSV).length,
      addedAt: now,
    },
    {
      id: "sample-calendar-2026",
      name: "Calendar (2026).ics",
      content: SAMPLE_CALENDAR_ICS,
      isPrivate: false,
      kind: "file",
      sizeBytes: new TextEncoder().encode(SAMPLE_CALENDAR_ICS).length,
      addedAt: now,
    },
  ];
}
