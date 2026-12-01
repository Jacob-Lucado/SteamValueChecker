// The Apply button, the questions pop-up, and Accept / Deny on the review card.
import { MessageFlags, PermissionFlagsBits } from "discord.js";
import { UserError } from "./errors.js";
import { FORM, modalPayload, reviewPayload } from "./forms.js";

export function createFormHandlers({ db, forms }) {
    const eph = (i, content) => i.reply({ content, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
    async function failed(i, err) {
        if (!(err instanceof UserError)) console.error(`[forms] ${err.name}: ${err.message}`);
        const content = err instanceof UserError ? err.message : "Something went wrong. Try again in a moment.";
        if (i.deferred || i.replied) await i.followUp({ content, flags: MessageFlags.Ephemeral }).catch(() => {}); else await eph(i, content).catch(() => {});
    }
    const canReview = i => Boolean(i.memberPermissions?.has(PermissionFlagsBits.ManageGuild));
    const idOf = (id, prefix) => Number(id.slice(prefix.length));

    async function handleComponent(i) {
        const id = i.customId;
        try {
            if (id.startsWith(FORM.open)) return void await i.showModal(modalPayload(forms.startApply(idOf(id, FORM.open), i.user.id)));
            if (id.startsWith(FORM.ok) || id.startsWith(FORM.no)) {
                if (!canReview(i)) return void await eph(i, "Only people with Manage Server can review applications.");
                if (id.startsWith(FORM.no)) {
                    const subId = idOf(id, FORM.no);
                    return void await i.showModal({ custom_id: `${FORM.noModal}${subId}`, title: "Deny this application",
                        components: [{ type: 1, components: [{ type: 4, custom_id: "note", style: 2, required: false, max_length: 500, label: "Reason (they'll see it, optional)" }] }] });
                }
                const r = await forms.decide(i.guildId, idOf(id, FORM.ok), "accepted", i.user.id);
                await i.update(reviewPayload(forms.form(i.guildId, r.sub.form_id), r.sub, { decider: i.user.id }));
                if (r.roleNote) await i.followUp({ content: r.roleNote, flags: MessageFlags.Ephemeral });
            }
        } catch (err) { await failed(i, err); }
    }
    async function handleModal(i) {
        const id = i.customId;
        try {
            if (id.startsWith(FORM.modal)) {
                const formId = idOf(id, FORM.modal), f = forms.startApply(formId, i.user.id);
                await forms.submit(formId, i.user.id, f.questions.map((_, n) => i.fields.getTextInputValue("q" + n) ?? ""));
                return void await eph(i, `✅ Sent! The team will look at your **${f.title}** soon, and I'll DM you when they decide.`);
            }
            if (id.startsWith(FORM.noModal)) {
                if (!canReview(i)) return void await eph(i, "Only people with Manage Server can review applications.");
                const r = await forms.decide(i.guildId, idOf(id, FORM.noModal), "denied", i.user.id, i.fields.getTextInputValue("note"));
                const f = forms.form(i.guildId, r.sub.form_id);
                if (i.message) await i.update(reviewPayload(f, r.sub, { decider: i.user.id })); else await eph(i, "Denied.");
            }
        } catch (err) { await failed(i, err); }
    }
    return { handleComponent, handleModal, isMine: id => id.startsWith(FORM.open) || id.startsWith(FORM.ok) || id.startsWith(FORM.no), isMyModal: id => id.startsWith(FORM.modal) || id.startsWith(FORM.noModal) };
}
