export * from "@blueheart0/elastic-timetable";

import RawElasticTimetable from "./ElasticTimetable.svelte";
import type { ElasticTimetableComponent } from "./types.js";

export const ElasticTimetable: ElasticTimetableComponent = RawElasticTimetable as unknown as ElasticTimetableComponent;
export type { ElasticTimetableComponent, ElasticTimetableProps } from "./types.js";
