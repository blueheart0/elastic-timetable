# Elastic Timetable Web Component

`@blueheart0/elastic-timetable-wc` provides a framework-free timetable whose rows grow to stack concurrent bookings.

```js
import { defineElasticTimetableElement } from "@blueheart0/elastic-timetable-wc";
import "@blueheart0/elastic-timetable-wc/styles.css";

defineElasticTimetableElement();

const timetable = document.createElement("elastic-timetable");
Object.assign(timetable, {
  start: "09:00",
  end: "17:00",
  step: 15,
  columns: [{ id: "studio", label: "Studio" }],
  items: [{ id: "session", column: "studio", start: "09:00", end: "09:30" }],
});
timetable.addEventListener("et-item-move", ({ detail }) => {
  console.log(detail);
});
document.body.append(timetable);
```

Set scalar options as HTML attributes or JavaScript properties. Set arrays, renderers, and guards as properties.
Renderers return a string, a DOM node, or `null`. Edit events report proposed changes. Update `items`,
`columns`, or `selectedIds` to apply them. Call `refresh()` after mutating data in place.

The element renders in light DOM. Set `--et-*` variables on the element or an ancestor, and import an Astryx
preset from `@blueheart0/elastic-timetable-wc/themes/` to apply it in the same way as with the core stylesheet.
Importing the package is safe in Node. Register the element in the browser with `defineElasticTimetableElement()`.
