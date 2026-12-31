// Security posts (IT & System): who works where in Security, what each post opens, and the gate's own rules.
import { useState } from "react";
import type { AddToast } from "../../constants";
import { PLATE_KEEPING, carsInside, gateRules, plateDays, platesPast, setGateRules, setPlateDays, stoppedCards, type PlateDays } from "../../mock/gate";
import { PLACES, POSTS, outsidePosts, RIGHTS, placeNeed, setPlaceNeed, canSetPosts, postOf, postRights, securityPeople, setPost, setPostRight, type Post, type PostRight } from "../../mock/posts";
import { SHIFTS } from "../../mock/teams";
import { BRAND_COLOR, INK, SURFACE, TONE } from "../../tokens";
import { Field, controlClass, controlStyle } from "../../ui";
import { SettingsShell } from "../settingsPage";

const WHERE: Record<Post, string> = { "Gate officer": "The gate, on its own page", "Patrol officer": "Grounds and floors", "Control room": "Cameras and alarms", "Security supervisor": "Leads a shift", "Security manager": "Runs the department" };
const read = () => ({ needs: Object.fromEntries(PLACES.flatMap(p => SHIFTS.map(s => [`${p}|${s.name}`, String(placeNeed(p, s.name))]))) as Record<string, string>, plates: plateDays() as PlateDays, rights: Object.fromEntries(POSTS.map(p => [p, [...postRights(p)]])) as Record<Post, PostRight[]>, people: Object.fromEntries(securityPeople().map(p => [p.name, postOf(p.name)])) as Record<string, Post>, rules: Object.fromEntries(Object.entries(gateRules()).map(([k, v]) => [k, String(v)])) as Record<keyof ReturnType<typeof gateRules>, string> });
const whole = (s: string) => /^\d+$/.test(s.replace(/[₦,\s]/g, "")) ? Number(s.replace(/[₦,\s]/g, "")) : NaN;

export function SecurityPostsPage({ add, role, staffName }: { add: AddToast; role: string; staffName: string }) {
  const by = { name: staffName, role };
  const may = canSetPosts(role), [saved, setSaved] = useState(read), [d, setD] = useState(read), [err, setErr] = useState<string | null>(null);
  const moved = POSTS.flatMap(p => RIGHTS.filter(r => d.rights[p].includes(r.id) !== saved.rights[p].includes(r.id)).map(r => ({ p, r: r.id, on: d.rights[p].includes(r.id) })));
  const people = Object.keys(d.people).filter(n => d.people[n] !== saved.people[n]), rules = (Object.keys(d.rules) as (keyof typeof d.rules)[]).filter(k => d.rules[k] !== saved.rules[k]);
  const needs = PLACES.flatMap(p => SHIFTS.map(s => ({ p, s: s.name, k: `${p}|${s.name}` }))).filter(n => d.needs[n.k] !== saved.needs[n.k]);
  const plates = d.plates !== saved.plates, going = plates ? platesPast(d.plates).length : 0;
  const save = () => {
    const problem = (rules.length ? setGateRules(by, { firstCard: whole(d.rules.firstCard), lastCard: whole(d.rules.lastCard), lostCardFee: whole(d.rules.lostCardFee), answerMinutes: whole(d.rules.answerMinutes), visitorsLeaveBy: d.rules.visitorsLeaveBy.trim() }) : null)
      ?? needs.reduce<string | null>((why, n) => why ?? setPlaceNeed(by, n.p, n.s, whole(d.needs[n.k])), null)
      // Rights given come before rights taken away, so the rule that one post can always let a car out holds on the way.
      ?? [...moved].sort((a, b) => Number(b.on) - Number(a.on)).reduce<string | null>((why, m) => why ?? setPostRight(by, m.p, m.r, m.on), null)
      ?? people.reduce<string | null>((why, n) => why ?? setPost(by, n, d.people[n]), null)
      // Last, because it deletes old plates for good: nothing else on the page may still be refused after it.
      ?? (plates ? setPlateDays(by, d.plates) : null);
    setErr(problem); const next = read(); setSaved(next); if (problem) return; setD(next); add({ type: "success", title: "Security posts saved", body: "Each person sees the change at their next sign-in." });
  };
  const rule = (k: keyof typeof d.rules, label: string) => <Field label={label} htmlFor={`post-${k}`}><input id={`post-${k}`} disabled={!may} value={d.rules[k]} onChange={e => setD(x => ({ ...x, rules: { ...x.rules, [k]: e.target.value } }))} className={controlClass} style={controlStyle()} /></Field>;
  return <SettingsShell title="Security posts" sub="Each person in Security has a post. The post decides what they see." changed={moved.length + people.length + rules.length + needs.length + Number(plates)} err={err} onDiscard={() => { setD(read()); setErr(null); }} onSave={save} sections={[
    { title: "What each post opens", sub: "A gate officer never sees a guest's name, room or bill.", body: <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-[13px]"><thead><tr style={{ color: INK.secondary }}><th className="py-2 pr-3 font-semibold">Post</th>{RIGHTS.map(r => <th key={r.id} title={r.what} className="w-[88px] px-1 py-2 text-center text-[12px] font-semibold leading-4">{r.name}</th>)}</tr></thead>
      <tbody>{POSTS.map(p => <tr key={p} className="border-t" style={{ borderColor: SURFACE.line }}><th scope="row" className="py-3 pr-3 font-semibold" style={{ color: INK.primary }}>{p}<span className="block text-[12px] font-normal" style={{ color: INK.caption }}>{WHERE[p]}</span></th>{RIGHTS.map(r => <td key={r.id} className="px-1 text-center"><input type="checkbox" aria-label={`${p}: ${r.name}`} disabled={!may} checked={d.rights[p].includes(r.id)} onChange={e => setD(x => ({ ...x, rights: { ...x.rights, [p]: e.target.checked ? [...x.rights[p], r.id] : x.rights[p].filter(i => i !== r.id) } }))} className="h-5 w-5 align-middle" style={{ accentColor: BRAND_COLOR.solid }} /></td>)}</tr>)}</tbody></table></div> },
    { title: "Who works where", sub: "Someone new to Security starts as a gate officer, which opens the least.", body: Object.keys(d.people).length ? <ul className="m-0 list-none divide-y p-0" style={{ borderColor: SURFACE.line }}>{securityPeople().map(p => <li key={p.name} className="flex flex-wrap items-center justify-between gap-3 py-2.5" style={{ borderColor: SURFACE.line }}><span className="text-[14px] font-semibold" style={{ color: INK.primary }}>{p.name}<span className="block text-[12px] font-normal" style={{ color: INK.caption }}>{p.role}</span></span>
      <select aria-label={`Post of ${p.name}`} disabled={!may} value={d.people[p.name]} onChange={e => setD(x => ({ ...x, people: { ...x.people, [p.name]: e.target.value as Post } }))} className={`${controlClass} !w-[220px]`} style={controlStyle()}>{(p.agency ? outsidePosts() : POSTS).map(o => <option key={o}>{o}</option>)}</select></li>)}</ul> : <p className="m-0 text-[13px]" style={{ color: INK.secondary }}>Nobody works in Security yet. HR adds staff.</p> },
    { title: "People each post needs", sub: "The roster warns when a post has fewer. 0 means nobody is needed on that shift.", body: <div className="overflow-x-auto"><table className="w-full min-w-[460px] text-left text-[13px]"><thead><tr style={{ color: INK.secondary }}><th className="py-2 pr-3 font-semibold">Post</th>{SHIFTS.map(s => <th key={s.name} className="px-2 py-2 font-semibold">{s.name}<span className="block text-[12px] font-normal">{s.start} to {s.end}</span></th>)}</tr></thead>
      <tbody>{PLACES.map(p => <tr key={p} className="border-t" style={{ borderColor: SURFACE.line }}><th scope="row" className="py-2.5 pr-3 font-semibold" style={{ color: INK.primary }}>{p}</th>{SHIFTS.map(s => { const k = `${p}|${s.name}`; return <td key={k} className="px-2 py-2.5"><input aria-label={`People at ${p.toLowerCase()}, ${s.name.toLowerCase()}`} inputMode="numeric" disabled={!may} value={d.needs[k]} onChange={e => setD(x => ({ ...x, needs: { ...x.needs, [k]: e.target.value } }))} className={`${controlClass} !w-[84px]`} style={controlStyle()} /></td>; })}</tr>)}</tbody></table></div> },
    { title: "Gate cards", sub: `${carsInside().length} cards are out now.${stoppedCards().length ? ` Lost: ${stoppedCards().join(", ")}.` : ""}`, body: <div className="grid gap-4 sm:grid-cols-3">{rule("firstCard", "First card")}{rule("lastCard", "Last card")}{rule("lostCardFee", "Lost card fee (₦)")}</div> },
    { title: "Alerts from the gate", body: <div className="grid gap-4 sm:grid-cols-2">{rule("answerMinutes", "Tell the supervisor after (minutes)")}{rule("visitorsLeaveBy", "Visitors should leave by")}</div> },
    { title: "Plate numbers", sub: "A plate can lead to a person, so keep it only as long as the hotel needs it.", body: <div className="grid gap-4 sm:grid-cols-2"><Field label="Keep plate numbers for" htmlFor="post-plates" hint="Counted from the day the car leaves. The visit stays in the vehicle log without its plate. A guest's own booking keeps the plate they gave.">
      <select id="post-plates" disabled={!may} value={d.plates} onChange={e => setD(x => ({ ...x, plates: Number(e.target.value) as PlateDays }))} className={controlClass} style={controlStyle()}>{PLATE_KEEPING.map(o => <option key={o.days} value={o.days}>{o.name}</option>)}</select></Field>
      {going > 0 && <p role="status" className="m-0 self-center rounded-xl px-4 py-3 text-[13px]" style={{ backgroundColor: TONE.warning.bg, color: TONE.warning.ink }}>Saving removes {going} older plate {going === 1 ? "number" : "numbers"} now. This cannot be undone.</p>}</div> },
  ]} />;
}
