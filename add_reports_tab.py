import base64, gzip, hashlib, io, os, shutil, sys, tarfile
EX = "school-erp-frontend/src/pages/exams"
HUB = "school-erp-frontend/src/pages/academic/AcademicHub.jsx"
for p in (EX, HUB):
    if not os.path.exists(p):
        sys.exit("Run this from the school-erp folder (the one that contains school-erp-frontend).")
if not os.path.exists(EX + "/reportParts.jsx"):
    sys.exit("reportParts.jsx is missing. Run install_reports.py first.")
SHA = "4ad87415979b55f04235ab5cf3f5d7e8c72635b6"
DATA = """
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
p/8PPI3TOI3TOI3TOI3T+AuMfwOMdDFYACgAAA==
"""
try:
    raw = gzip.decompress(base64.b64decode("".join(DATA.split())))
    with tarfile.open(fileobj=io.BytesIO(raw)) as t:
        code = t.extractfile("ReportsTab.jsx").read()
except Exception:
    sys.exit("The paste was cut off. Nothing was changed. Paste the whole block again.")
if hashlib.sha1(code).hexdigest() != SHA:
    sys.exit("Check failed. Nothing was changed. Paste the whole block again.")
hub = open(HUB, encoding="utf-8").read()
IMP = 'import ExamsPage from "../exams/ExamsPage";\n'
TAB = '  { key: "exams", label: "Exams & Results", roles: TEACHING, Component: ExamsPage },\n'
if "ReportsTab" not in hub:
    if hub.count(IMP) != 1 or hub.count(TAB) != 1:
        sys.exit("AcademicHub.jsx looks different from what I expect. Nothing was changed. Send me that file.")
    shutil.copy(HUB, HUB + ".before-reportstab")
    hub = hub.replace(IMP, IMP + 'import ReportsTab from "../exams/ReportsTab";\n')
    hub = hub.replace(TAB, TAB + '  { key: "reports", label: "Reports", roles: TEACHING, Component: ReportsTab },\n')
    open(HUB, "w", encoding="utf-8").write(hub)
    print("OK AcademicHub.jsx now has a Reports tab")
else:
    print("AcademicHub.jsx already has the Reports tab")
open(EX + "/ReportsTab.jsx", "wb").write(code)
print("OK ReportsTab.jsx", len(code.decode().splitlines()), "lines")
print("Done. Reload the page and open Academic, then Reports.")
