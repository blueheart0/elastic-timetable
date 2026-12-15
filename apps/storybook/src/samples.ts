import type { ColumnDef } from "@blueheart0/elastic-timetable-react";
import type { TitledItem } from "./helpers";

/** A morning at a photo studio: short bookings pile up at opening time, a few long sessions run across rows. */
export interface Booking extends TitledItem {
  readonly customer: string;
  readonly service: string;
}

const booking = (
  id: string,
  column: string,
  start: string,
  end: string,
  customer: string,
  service: string,
  order?: number,
): Booking => ({
  id,
  column,
  start,
  end,
  customer,
  service,
  title: `${customer} · ${service}`,
  ...(order === undefined ? {} : { order }),
});

export const studioColumns: ColumnDef[] = [
  { id: "studio-a", label: "Studio A" },
  { id: "studio-b", label: "Studio B" },
  { id: "fitting", label: "Fitting room" },
];

export const studioBookings: Booking[] = [
  booking("1", "studio-a", "09:00", "09:40", "Kim", "Profile shoot", 1),
  booking("2", "studio-a", "09:00", "09:10", "Park", "Check-in", 2),
  booking("3", "studio-a", "09:05", "09:15", "Cho", "Consult", 3),
  booking("4", "studio-b", "09:00", "09:20", "Lee", "Family shoot", 1),
  booking("5", "fitting", "09:00", "09:10", "Han", "Fitting", 1),
  booking("6", "fitting", "09:00", "09:10", "Oh", "Fitting", 2),
  booking("7", "studio-a", "09:10", "09:20", "Jung", "Review"),
  booking("8", "studio-b", "09:30", "10:10", "Kang", "Product shoot"),
  booking("9", "fitting", "09:30", "09:40", "Yoon", "Fitting"),
  booking("10", "studio-a", "10:00", "10:10", "Lim", "Wrap-up"),
];

/** The same rooms on three days (nested columns: day → room). */
export const weekColumns: ColumnDef[] = ["Mon 12/14", "Tue 12/15", "Wed 12/16"].map((day) => ({
  id: day,
  label: day,
  children: [
    { id: `${day}/a`, label: "Studio A" },
    { id: `${day}/b`, label: "Studio B" },
  ],
}));

export const weekBookings: Booking[] = [
  booking("w1", "Mon 12/14/a", "09:00", "09:30", "Kim", "Profile shoot", 1),
  booking("w2", "Mon 12/14/a", "09:00", "09:10", "Park", "Check-in", 2),
  booking("w3", "Mon 12/14/b", "09:10", "09:20", "Lee", "Consult"),
  booking("w4", "Tue 12/15/a", "09:20", "09:40", "Cho", "Review"),
  booking("w5", "Tue 12/15/b", "09:00", "09:10", "Han", "Check-in", 1),
  booking("w6", "Tue 12/15/b", "09:00", "09:50", "Oh", "Family shoot", 2),
  booking("w7", "Wed 12/16/a", "09:30", "09:40", "Jung", "Fitting"),
];
