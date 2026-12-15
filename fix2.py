import shutil, time
p = "school-erp-frontend/src/pages/exams/StreamSheet.jsx"
s = open(p).read()
mark = '        <div className="flex flex-wrap gap-2">\n'
box = """        <div className="bg-surface rounded-2xl shadow-card p-4 overflow-x-auto">
          <h2 className="text-sm font-semibold mb-2">Grades per subject</h2>
          <table className="w-full text-xs text-center">
            <thead><tr><th className="border p-1 text-left">Subject</th>
              {["D1","D2","C3","C4","C5","C6","P7","P8","F9","Total"].map((g) => <th key={g} className="border p-1">{g}</th>)}
            </tr></thead>
            <tbody>{data.subjects.map((s) => {
              const got = data.learners.map((l) => cell(s.id, l.id)).filter(valid).map(gradeFor);
              return (<tr key={s.id}><td className="border p-1 text-left">{s.name}</td>
                {["D1","D2","C3","C4","C5","C6","P7","P8","F9"].map((g) => <td key={g} className="border p-1">{got.filter((x) => x === g).length}</td>)}
                <td className="border p-1 font-semibold">{got.length}</td></tr>);
            })}</tbody>
          </table>
        </div>

"""
if "Grades per subject" in s:
    print("ALREADY ADDED")
elif s.count(mark) != 1:
    print("NOT CHANGED: tell Claude")
else:
    shutil.copy(p, "StreamSheet.bak" + time.strftime("%H%M%S"))
    open(p, "w").write(s.replace(mark, box + mark))
    print("COLUMNS DONE")
