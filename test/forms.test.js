import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { cleanForm, createForms, FORM, modalPayload, panelPayload, reviewPayload } from "../src/forms.js";

function harness() {
    const db = openDb(":memory:"), posts = [], edits = [], roles = [], dms = [];
    let t = 1_000_000;
    const forms = createForms({ db, now: () => t, api: {
        post: async (c, p) => { posts.push([c, p]); return { id: "m" + posts.length }; }, edit: async (c, m, p) => { edits.push([c, m, p]); },
        addRole: async (g, u, r) => { if (r === "bad") throw new Error("Missing Permissions"); roles.push([g, u, r]); }, dm: async (u, p) => { dms.push([u, p]); }, guildName: () => "Game Junkies"
    } });
    const f = forms.save("g", { title: "Staff application", description: "Help out", questions: [{ label: "Age", required: true }, { label: "Why?", long: true, required: true }, { label: "Anything else", long: true, required: false }], review_channel: "rev", role_id: "staff", cooldown_days: 7 });
    return { db, forms, f, posts, edits, roles, dms, tick: ms => { t += ms; } };
}

test("a form posts an Apply button and opens a pop-up with its questions", async () => {
    const { forms, f, posts } = harness();
    const r = await forms.postPanel("g", f.id, "apply");
    assert.match(r.link, /\/g\/apply\/m1/);
    assert.equal(posts[0][1].components[0].components[0].custom_id, FORM.open + f.id);
    const m = modalPayload(forms.startApply(f.id, "u1"));
    assert.equal(m.components.length, 3); assert.equal(m.components[1].components[0].style, 2, "long answers get a big box");
    assert.equal(m.components[2].components[0].required, false);
});

test("answers go to the review channel; accepting gives the role and DMs them", async () => {
    const { forms, f, posts, roles, dms, edits } = harness();
    const sub = await forms.submit(f.id, "u1", ["19", "I love this server", ""]);
    assert.equal(posts[0][0], "rev");
    const card = posts[0][1];
    assert.deepEqual(card.embeds[0].fields.map(x => x.value), ["19", "I love this server", "*No answer*"]);
    assert.deepEqual(card.components[0].components.map(b => b.custom_id), [FORM.ok + sub.id, FORM.no + sub.id]);
    await assert.rejects(forms.submit(f.id, "u1", ["19", "again", ""]), /already applied/);
    const r = await forms.decide("g", sub.id, "accepted", "mod1");
    assert.equal(r.sub.status, "accepted"); assert.deepEqual(roles, [["g", "u1", "staff"]]);
    assert.match(dms[0][1].embeds[0].description, /Game Junkies.*accepted.*You've got the role/s);
    assert.equal(edits.at(-1)[2].components.length, 0, "the review card loses its buttons");
    await assert.rejects(forms.decide("g", sub.id, "denied", "mod2"), /already decided/);
    await assert.rejects(forms.decide("other", sub.id, "denied", "mod2"), /isn't in this server/);
});

test("denying tells them when they can try again, and the cooldown holds", async () => {
    const { forms, f, dms, tick } = harness();
    const sub = await forms.submit(f.id, "u2", ["20", "pls", ""]);
    await forms.decide("g", sub.id, "denied", "mod1", "Try again after a bit more time here");
    assert.match(dms[0][1].embeds[0].description, /apply again in 7 days[\s\S]*> Try again after/);
    assert.throws(() => forms.startApply(f.id, "u2"), /apply again in 7 days/);
    tick(7 * 86400_000);
    assert.ok(forms.startApply(f.id, "u2"));
});

test("required answers, closed forms, role trouble, and building a form", async () => {
    const { forms, f, db } = harness();
    await assert.rejects(forms.submit(f.id, "u3", ["", "x", ""]), /every required question/);
    forms.save("g", { id: f.id, ...f, open: false });
    assert.throws(() => forms.startApply(f.id, "u3"), /closed/);
    assert.equal(panelPayload(forms.form("g", f.id)).components[0].components[0].disabled, true);
    forms.save("g", { id: f.id, ...f, open: true, role_id: "bad" });
    const sub = await forms.submit(f.id, "u3", ["1", "2", ""]);
    const r = await forms.decide("g", sub.id, "accepted", "mod1");
    assert.match(r.roleNote, /couldn't give the role/);
    assert.throws(() => cleanForm({ title: "x", questions: [], review_channel: "c" }), /at least one question/);
    assert.throws(() => cleanForm({ title: "x", questions: Array.from({ length: 6 }, (_, i) => ({ label: "q" + i })), review_channel: "c" }), /fits 5 questions/);
    assert.throws(() => cleanForm({ title: "x", questions: [{ label: "q" }] }), /answers go for review/);
    assert.equal(cleanForm({ title: "x", questions: [{ label: "a".repeat(80) }], review_channel: "c" }).questions[0].label.length, 45, "Discord's label limit");
    const decided = reviewPayload(forms.form("g", f.id), db.getSub(sub.id), { decider: "mod1" });
    assert.match(decided.embeds[0].title, /✅/); assert.deepEqual(decided.allowedMentions, { parse: [] });
    forms.remove("g", f.id);
    assert.equal(db.getSub(sub.id), null, "answers go with the form");
});
