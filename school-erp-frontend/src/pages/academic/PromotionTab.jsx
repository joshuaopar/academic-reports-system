import { useEffect, useState } from "react";
import { api } from "../../api/client";

const panel = "bg-surface border border-gray-200 rounded-xl p-4";
const box = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm";
const TONE = { promote: "bg-green-50 text-green-700", repeat: "bg-amber-50 text-amber-700", missing: "bg-gray-100 text-gray-600" };
const WORD = { promote: "Promote", repeat: "Repeat", missing: "No marks" };

export default function PromotionTab() {
  const [years, setYears] = useState([]);
  const [yearId, setYearId] = useState("");
  const [data, setData] = useState(null);
  const [note, setNote] = useState("");
  const [sure, setSure] = useState("");
  const [limit, setLimit] = useState("");

  useEffect(() => {
    api.get("/calendar").then((list) => {
      setYears(list);
      const pick = list.find((y) => y.is_current) || list[0];
      if (pick) setYearId(String(pick.id));
    }).catch((e) => setNote(e.message));
  }, []);
  const load = () => yearId && api.get(`/promotion/${yearId}`).then((d) => { setData(d); setLimit(String(d.pass_total)); }).catch((e) => setNote(e.message));
  useEffect(() => { setData(null); setSure(""); load(); }, [yearId]);

  const run = (request, ok) => { setNote(""); setSure(""); request.then(() => { load(); if (ok) setNote(ok); }).catch((e) => setNote(e.message)); };
  const nextYear = data && years.find((y) => y.year === data.year + 1);
  const groups = {};
  (data?.items || []).forEach((i) => (groups[`${i.class} ${i.stream}`] ||= []).push(i));
  const last = data?.last_run;

  return (
    <div className="p-4 sm:p-8 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h1 className="text-xl font-semibold text-ink">Promotion to the next class</h1>
          <p className="text-muted text-sm">Decided from the Term 3 end-of-term marks. Print all the reports before promoting, because reports use each learner's current class.</p>
        </div>
        <select className={box} value={yearId} onChange={(e) => setYearId(e.target.value)} aria-label="Year">
          {years.map((y) => <option key={y.id} value={y.id}>{y.year}</option>)}
        </select>
      </div>
      {note && <p className="text-sm mb-3 text-ink bg-gray-100 rounded-lg px-3 py-2">{note}</p>}

      {data && (
        <>
          <div className={`${panel} mb-4 text-sm space-y-3`}>
            <div className="flex flex-wrap items-center gap-2">
              A learner with a total below
              <input className={`${box} w-24`} type="number" min="0" value={limit} onChange={(e) => setLimit(e.target.value)}
                onBlur={() => limit !== String(data.pass_total) && run(api.post("/promotion/settings", { pass_total: limit }))} />
              repeats the class. Everyone else moves up, keeping the same stream letter where it exists.
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={data.auto_on} onChange={(e) => run(api.post("/promotion/settings", { auto_on: e.target.checked }))} />
                Promote automatically on opening day
              </label>
              <span className="text-muted">
                {data.opening ? `Next opening day: ${new Date(data.opening + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`
                  : `Set Term 1 of ${data.year + 1} in the Calendar to switch this on.`}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {[["To promote", data.counts.promote], ["To repeat", data.counts.repeat], ["Waiting for marks", data.counts.missing], ["Completing primary", data.counts.completing]].map(([label, value]) => (
              <div key={label} className={panel}>
                <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
                <p className="text-3xl font-semibold text-ink mt-1">{value}</p>
              </div>
            ))}
          </div>

          <div className={`${panel} mb-4 flex flex-wrap items-center gap-3 text-sm`}>
            {last && <span className="flex-1 min-w-[12rem]">{last.undone ? "Undone" : last.automatic ? "Promoted automatically" : "Promoted"} on {last.at}: {last.moved} moved up, {last.repeated} repeating, {last.completed} completed.</span>}
            {!last && <span className="flex-1 text-muted">Not promoted yet. Review the list, then promote.</span>}
            <button className="rounded-lg bg-school text-white px-4 py-2 font-medium" onClick={() => sure === "apply" ? run(api.post(`/promotion/${yearId}/apply`, {}), "Promotion done.") : setSure("apply")}>
              {sure === "apply" ? "Sure? Move the learners now" : "Promote now"}
            </button>
            {last && !last.undone && (
              <button className={box} onClick={() => sure === "undo" ? run(api.post(`/promotion/${yearId}/undo`, {}), "Promotion undone.") : setSure("undo")}>
                {sure === "undo" ? "Sure? Put them back" : "Undo last promotion"}
              </button>
            )}
          </div>
          {nextYear === undefined && <p className="text-xs text-muted mb-3">Tip: add {data.year + 1} in the Calendar so the new year is ready.</p>}

          {Object.entries(groups).map(([name, list]) => (
            <div key={name} className={`${panel} mb-3`}>
              <h2 className="font-semibold text-ink mb-1">{name}</h2>
              {list.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 border-t border-gray-100 text-sm">
                  <span className="flex-1 min-w-[9rem]"><b>{l.name}</b><span className="block text-xs text-muted">{l.adm}</span></span>
                  <span className="w-16 text-right">{l.total ?? "-"}</span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${TONE[l.final]}`}>{WORD[l.final]}{l.overridden ? " (chosen)" : ""}</span>
                  <span className="w-44 text-muted">{l.next}</span>
                  <select className={`${box} py-1`} aria-label={`Decision for ${l.name}`} value={l.overridden ? l.final : "auto"}
                    onChange={(e) => run(api.post("/promotion/override", { student_id: l.id, year_id: Number(yearId), decision: e.target.value }))}>
                    <option value="auto">Automatic</option>
                    <option value="promote">Promote</option>
                    <option value="repeat">Repeat</option>
                  </select>
                </div>
              ))}
            </div>
          ))}
          {!data.items.length && <p className="text-sm text-muted">No active learners found.</p>}
        </>
      )}
    </div>
  );
}
