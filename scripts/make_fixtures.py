"""
Generate reference values with SciPy/NumPy so the TypeScript statistics engine
can be checked independently.

Usage:  python3 scripts/make_fixtures.py
Writes: tests/fixtures/stats.json
"""
import json
import os

import numpy as np
from scipy import special, stats

rng = np.random.default_rng(20261208)

datasets = {
    "small": [2.0, 4.0, 4.0, 4.0, 5.0, 5.0, 7.0, 9.0],
    "skewed": [1.2, 1.5, 1.7, 2.0, 2.2, 2.9, 3.1, 4.8, 7.5, 15.0],
    "random50": [round(float(v), 6) for v in rng.normal(10, 3, 50)],
}

x = [round(float(v), 6) for v in rng.normal(0, 1, 40)]
y = [round(0.6 * xi + float(e), 6) for xi, e in zip(x, rng.normal(0, 0.8, 40))]
z = [round(float(v), 6) for v in rng.normal(5, 2, 40)]
y2 = [round(3 + 1.5 * a - 0.7 * b + float(e), 6) for a, b, e in zip(x, z, rng.normal(0, 1, 40))]
a = [round(float(v), 6) for v in rng.normal(20, 4, 30)]
b = [round(float(v), 6) for v in rng.normal(23, 6, 25)]

out = {"datasets": {}, "pairs": {}, "distributions": {}}

for name, d in datasets.items():
    arr = np.array(d)
    out["datasets"][name] = {
        "values": d,
        "mean": float(arr.mean()),
        "median": float(np.median(arr)),
        "sd": float(arr.std(ddof=1)),
        "q1": float(np.quantile(arr, 0.25)),
        "q3": float(np.quantile(arr, 0.75)),
        "q10": float(np.quantile(arr, 0.10)),
        "ci95": [float(v) for v in stats.t.interval(0.95, len(arr) - 1, loc=arr.mean(), scale=stats.sem(arr))],
    }

pr = stats.pearsonr(x, y)
ci = pr.confidence_interval(0.95)
sp = stats.spearmanr(x, y)
out["pairs"]["corr"] = {
    "x": x, "y": y,
    "r": float(pr.statistic), "p": float(pr.pvalue),
    "ci": [float(ci.low), float(ci.high)],
    "spearman": float(sp.statistic),
}

wt = stats.ttest_ind(a, b, equal_var=False)
out["pairs"]["welch"] = {"a": a, "b": b, "t": float(wt.statistic), "p": float(wt.pvalue), "df": float(wt.df)}

# Multiple regression y2 ~ x + z
X = np.column_stack([np.ones(len(x)), x, z])
beta, *_ = np.linalg.lstsq(X, y2, rcond=None)
resid = np.array(y2) - X @ beta
dfree = len(y2) - X.shape[1]
sigma2 = resid @ resid / dfree
se = np.sqrt(np.diag(sigma2 * np.linalg.inv(X.T @ X)))
tvals = beta / se
pvals = 2 * stats.t.sf(np.abs(tvals), dfree)
r2 = 1 - (resid @ resid) / np.sum((np.array(y2) - np.mean(y2)) ** 2)
out["pairs"]["regression"] = {
    "x": x, "z": z, "y": y2,
    "beta": beta.tolist(), "se": se.tolist(), "p": pvals.tolist(), "r2": float(r2),
}

dist = out["distributions"]
dist["tcdf"] = [[t, df, float(stats.t.cdf(t, df))] for t, df in [(-2.5, 5), (0.3, 12), (1.96, 30), (3.1, 3.5), (-0.7, 100)]]
dist["tppf"] = [[p, df, float(stats.t.ppf(p, df))] for p, df in [(0.975, 5), (0.975, 30), (0.95, 12), (0.995, 2)]]
dist["ncdf"] = [[v, float(stats.norm.cdf(v))] for v in [-3.2, -1.0, 0.0, 0.5, 1.96, 4.0]]
dist["nppf"] = [[p, float(stats.norm.ppf(p))] for p in [0.025, 0.5, 0.9, 0.975, 0.999]]
dist["chi2cdf"] = [[v, df, float(stats.chi2.cdf(v, df))] for v, df in [(3.84, 1), (10.0, 5), (0.5, 3), (25.0, 12)]]
dist["binom"] = [[k, n, p, float(stats.binom.pmf(k, n, p))] for k, n, p in [(3, 10, 0.5), (0, 20, 0.1), (7, 7, 0.9), (50, 100, 0.5)]]
dist["gammaln"] = [[v, float(special.gammaln(v))] for v in [0.5, 1.0, 3.7, 10.0, 52.3]]
dist["betainc"] = [[xx, aa, bb, float(special.betainc(aa, bb, xx))] for xx, aa, bb in [(0.3, 2, 5), (0.9, 0.5, 0.5), (0.5, 10, 10), (0.05, 1.5, 30)]]

# Paired t-test
pa = [round(float(v), 6) for v in rng.normal(50, 8, 25)]
pb = [round(v - 2 + float(e), 6) for v, e in zip(pa, rng.normal(0, 3, 25))]
pt = stats.ttest_rel(pa, pb)
pci = pt.confidence_interval(0.95)
out["pairs"]["paired"] = {"a": pa, "b": pb, "t": float(pt.statistic), "p": float(pt.pvalue), "ci": [float(pci.low), float(pci.high)]}

# Chi-square tests
table = [[45, 30, 25], [20, 35, 45]]
c2, cp, cdf, _ = stats.chi2_contingency(table, correction=False)
out["chi2"] = {"table": table, "chi2": float(c2), "p": float(cp), "df": int(cdf)}
obs = [315, 108, 101, 32]
gof = stats.chisquare(obs, f_exp=np.array([9, 3, 3, 1]) / 16 * sum(obs))
out["gof"] = {"observed": obs, "props": [9, 3, 3, 1], "chi2": float(gof.statistic), "p": float(gof.pvalue)}

# Wilson interval (statsmodels formula, computed directly)
def wilson(x, n, z=stats.norm.ppf(0.975)):
    ph = x / n
    d = 1 + z * z / n
    c = (ph + z * z / (2 * n)) / d
    h = z * np.sqrt(ph * (1 - ph) / n + z * z / (4 * n * n)) / d
    return [float(c - h), float(c + h)]
out["wilson"] = [[x, n, wilson(x, n)] for x, n in [(164, 400), (3, 50), (980, 1000)]]

os.makedirs("tests/fixtures", exist_ok=True)
with open("tests/fixtures/stats.json", "w") as f:
    json.dump(out, f, indent=1)
print("wrote tests/fixtures/stats.json")
