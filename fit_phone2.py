import base64, gzip, hashlib, sys
SHA = "c4dfc39f3aefbdd1eafc569b34fdf65ecfa0c533"
DATA = """
H4sIAN5JIGsC/71WYW/bNhD9rl9xIxZEwkw5cRJgMBwPxTykQQfHWPfNCxpKoiw2EkmQVCwj
6H/fUbId23GHZiumL7KP5L13x/coikor40DZHtiidqLE98oGM7gGYtNCqZJyo2lulHRcZn1r
0r5mC277vGGV7X90hrPqY8G5iz/bhgQiB6l8wlgzV8S8EdbZcBYNA8AHc/uQC8kUJ+WqltkQ
TmwMf9QSXCEsIFKFvzi8oOO8MuMmJnACsyiwyE1pLsNZD7hMVSbk4prULqc/kyhGOlkYeRrE
VsNCZBmXYDVLOV3RC9KSExg55HMrrWNl2ULrQkkOJVupGkkKYx2EuXCf2nisV1HPT5Ng1qRj
sgZMjSpLWq3o4JIcRXlXen4rqPXCsIxnMWAfCiwA0oLJBQYwVXD76e73CVZ5mpbM2imr+PXz
w5LmNfIzvmc8o00JiTLYFtANvQCNmPEVON44mjDLu18px10zkAnLkpJnw2RBEXdFr87gx+fT
YLLBGWXiCV7ACM6ztcmxaVu8AQLagmVqSVNmMtD0cqet49Nguk2md1O1PBrb8alqxzMynogn
YYWSFpjBjS7UEvuo2tazrMK+MZlBgY3CVSwtuOnBslBgOQf+xM0KbJ185imqLO+k0oowHvU1
8rj5j0UpRMhLjDSU1U6R8V8Sts+oGLwqzlYoUIlvXokElQpVQgdkfOM32ILG/q/pjvrFYD+b
89uym3C9yXtN6zbRtzhXBiTO64GHwT6FIamYeUQlNKQHrWxQmyHJmC0ShRVhdLKNovRFyjE0
3YYWHcmWBw60vYvWXkVF2zjFTrkQ4SL44RrOu5EDJ9/9+f52egO/vn83vfltEsPBmYDyy3Nu
1tZeFszBLfBG+w0MT2zU+tqXhcr33rboYV3iNoVtQb2jNti12vf0RHRAYbKmcCCm54e3WgST
p0x65WccfgFCYAhkczxVw6RU6SP58vBl/IrCdENhz1cHS+H/9lkUsJalwNKbsBNOkOyEyKjf
ymqMumI41LLE4TkbJvfbv+17W+p38+xp71/6/8J39HjK6Kuk32ZjT+0fV8zPz3Rz74kcT/BV
IrvFrn1Az7vFJc8dOd3zEnnxyhnaBN1y3hW/swQq1tAlnV/GV4ZXLacuIv0X0uEHMGWO+/Cy
EI53apfKVKwkb+W5d4h+O9eDZW8D/WYYsrHlfMju4acuOb7tPBneB93VCQ9LvfK3khkOkDjh
eF5z2l4aBvhZ39xZyJIcu7gsDTYwtFGgjcAjl9x9eHWQbm4NECYsfaz18HDGPmaEoH8DfM2V
ReAJAAA=
"""
try:
    code = gzip.decompress(base64.b64decode("".join(DATA.split())))
except Exception:
    sys.exit("The paste was cut off. Nothing was changed. Paste the whole block again.")
if hashlib.sha1(code).hexdigest() != SHA:
    sys.exit("Check failed. Nothing was changed. Paste the whole block again.")
exec(compile(code, "phone_upgrade", "exec"))
