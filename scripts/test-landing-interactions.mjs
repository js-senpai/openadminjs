import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync("site/assets/js/landing-story.js", "utf8");
const element = (textContent = "") => {
  const handlers = new Map();
  const classes = new Set();
  return {
    textContent, hidden: true, value: "", focused: false,
    classList: { toggle: (name, on) => on ? classes.add(name) : classes.delete(name), contains: name => classes.has(name) },
    addEventListener: (event, handler) => handlers.set(event, handler),
    fire: (event, payload = {}) => handlers.get(event)?.(payload),
    focus() { this.focused = true; },
  };
};
const component = (selectors, all = {}) => ({
  querySelector: selector => selectors[selector] ?? null,
  querySelectorAll: selector => all[selector] ?? [],
});
const search = element(), status = element(), reset = element(), count = element(), controls = element();
const rows = [["Product update", "Published"], ["Release notes", "Draft"], ["Getting started", "Published"]].map(([title, state]) => ({ ...element(title + " " + state), hidden: false, lastElementChild: element(state) }));
const sample = component({ ".oc-sample-controls": controls, input: search, select: status, "[data-oc-reset]": reset, "[role=status]": count }, { "tbody tr": rows });
const role = element(), read = element(), update = element(), policyNote = element(), policyControls = element();
role.value = "viewer";
const policy = component({ ".oc-policy-controls": policyControls, select: role, '[data-oc-permission="read"]': read, '[data-oc-permission="update"]': update, "[role=status]": policyNote });
const title = element(), formStatus = element(), formNote = element(), formEvents = element();
const form = { ...formEvents, ...component({ input: title, select: formStatus, "[role=status]": formNote }) };
const document = component({ "[data-oc-sample]": sample, "[data-oc-policy]": policy, "[data-oc-form]": form });
runInNewContext(source, { document, window: {} });
assert.equal(controls.hidden, false);
search.value = "  UPDATE ";
search.fire("input");
assert.deepEqual(rows.map(row => row.hidden), [false, true, true]);
status.value = "draft";
status.fire("change");
assert.match(count.textContent, /0 of 3.*no matches/);
reset.fire("click");
assert.deepEqual(rows.map(row => row.hidden), [false, false, false]);
assert.equal(status.value, "");
assert.equal(search.focused, true);
assert.equal(policyControls.hidden, false);
assert.equal(read.textContent, "Allowed");
assert.equal(update.textContent, "Denied");
role.value = "editor"; role.fire("change");
assert.equal(update.textContent, "Allowed");
assert.equal(update.classList.contains("oc-denied"), false);
role.value = "guest"; role.fire("change");
assert.equal(read.textContent, "Denied");
assert.equal(update.textContent, "Denied");
assert.equal(form.hidden, false);
let prevented = false;
title.value = "<script>sample</script>";
formStatus.value = "Draft";
form.fire("submit", { preventDefault() { prevented = true; } });
assert.equal(prevented, true);
assert.match(formNote.textContent, /<script>sample<\/script>.*Nothing saved/);
title.value = "   ";
form.fire("submit", { preventDefault() {} });
assert.equal(formNote.textContent, "Enter a non-empty title.");
console.log("Landing interaction tests passed (DOM harness, not a browser).");
