import { useEffect, useState } from "react";
import { api } from "../../api/client";

const box = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm";
const number = (t) => (t.name.match(/[123]/) || [t.name])[0];

export default function TermPicker({ value, onChange }) {
  const [all, setAll] = useState([]);
  useEffect(() => {
    api.get("/academics/term-years").then((list) => {
      setAll(list);
      if (!value) onChange(String((list.find((t) => t.is_current) || list[0])?.id || ""));
    }).catch(() => {});
  }, []);
  const chosen = all.find((t) => String(t.id) === String(value));
  const termsOf = (year) => {
    const found = {};
    all.filter((t) => String(t.year) === year).sort((a, b) => a.id - b.id).forEach((t) => {
      if (!found[number(t)]?.is_current) found[number(t)] = t;
    });
    if (chosen && String(chosen.year) === year) found[number(chosen)] = chosen;
    return Object.keys(found).sort().map((n) => ({ ...found[n], n }));
  };
  const year = chosen ? String(chosen.year) : "";
  const years = [...new Set(all.map((t) => String(t.year)))].sort().reverse();
  return (
    <>
      <select className={box} aria-label="Year" value={year} onChange={(e) => {
        const list = termsOf(e.target.value);
        onChange(String((list.find((t) => chosen && t.n === number(chosen)) || list[0])?.id || ""));
      }}>
        {years.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
      <select className={box} aria-label="Term" value={value} onChange={(e) => onChange(e.target.value)}>
        {termsOf(year).map((t) => <option key={t.id} value={t.id}>Term {t.n}</option>)}
      </select>
    </>
  );
}
