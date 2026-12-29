import type { WeekData } from "@/lib/weekly/types";
import week16 from "./week-16.json";
import week15 from "./week-15.json";
import week14 from "./week-14.json";
import week13 from "./week-13.json";
import week12 from "./week-12.json";
import week11 from "./week-11.json";
import week10 from "./week-10.json";
import week9 from "./week-9.json";
import week8 from "./week-8.json";
import week7 from "./week-7.json";
import week6 from "./week-6.json";
import week5 from "./week-5.json";
import week4 from "./week-4.json";
import week3 from "./week-3.json";
import week2 from "./week-2.json";
import week1 from "./week-1.json";

// One file per week of lineups, newest first. To publish a new weekly report,
// add week-N.json (same shape as week-14.json) and put it at the top of this list.
export const weeklyData: WeekData[] = [
  week16 as WeekData,
  week15 as WeekData,
  week14 as WeekData,
  week13 as WeekData,
  week12 as WeekData,
  week11 as WeekData,
  week10 as WeekData,
  week9 as WeekData,
  week8 as WeekData,
  week7 as WeekData,
  week6 as WeekData,
  week5 as WeekData,
  week4 as WeekData,
  week3 as WeekData,
  week2 as WeekData,
  week1 as WeekData,
];
