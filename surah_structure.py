"""Surah-level structure from meaning and vocabulary, with length controlled.

Used by build_fingerprint.py. Every surah gets two profiles that do not
depend on how long it is:

* a meaning profile: the mean share of each of the 11 meaning categories
  over its verses (proportions, so a long surah weighs the same as a short one);
* a vocabulary profile: TF-IDF over its content stems, with TF as a
  proportion of the surah's content words.

Similarity between two surahs is the mean of the two cosines (the meaning
profile is z-scored across surahs first, then its cosine is rescaled to 0..1).

The ordering test asks whether neighbouring surahs in the mushaf are more
alike than chance. Because the mushaf is roughly ordered by length, and
length alone could make neighbours alike, the main null shuffles surahs only
within length bins (quintiles of verse count), so every shuffled order keeps
the same length sequence. A free shuffle is reported next to it.
"""
import math

import numpy as np

# Surahs counted as Madinan in the Tanzil.net metadata (surah level).
MADANI = {2, 3, 4, 5, 8, 9, 13, 22, 24, 33, 47, 48, 49, 55, 57, 58, 59, 60, 61, 62,
          63, 64, 65, 66, 76, 98, 99, 110}


def meaning_matrix(meaning, num_verses, keys):
    """114 x K mean category shares (0..1); rows of surahs without data are NaN-free zeros."""
    m = np.zeros((114, len(keys)))
    per_verse = {}
    for s in range(1, 115):
        rows = []
        for v in range(1, num_verses[s] + 1):
            rec = meaning.get(f"{s}:{v}")
            if rec:
                rows.append([rec["scores"].get(k, 0) / 100.0 for k in keys])
        per_verse[s] = np.array(rows) if rows else np.zeros((0, len(keys)))
        if rows:
            m[s - 1] = per_verse[s].mean(axis=0)
    return m, per_verse


def vocab_matrix(surah_stem_counts, stem_surah_freq):
    stems = sorted(stem_surah_freq)
    col = {st: i for i, st in enumerate(stems)}
    x = np.zeros((114, len(stems)))
    for s in range(1, 115):
        counts = surah_stem_counts.get(s, {})
        total = sum(counts.values()) or 1
        for st, c in counts.items():
            idf = math.log(115 / (len(stem_surah_freq[st]) + 1))
            x[s - 1, col[st]] = (c / total) * idf
    return x


def cosine_matrix(x):
    n = np.linalg.norm(x, axis=1, keepdims=True)
    n[n == 0] = 1
    y = x / n
    return y @ y.T


def zscore_cols(x):
    sd = x.std(axis=0)
    sd[sd == 0] = 1
    return (x - x.mean(axis=0)) / sd


def similarity(meaning_m, vocab_m):
    sim_meaning = (cosine_matrix(zscore_cols(meaning_m)) + 1) / 2
    sim_vocab = cosine_matrix(vocab_m)
    return (sim_meaning + sim_vocab) / 2, sim_meaning, sim_vocab


def length_bins(num_verses, k=5):
    order = sorted(range(1, 115), key=lambda s: num_verses[s])
    bins = {}
    for rank, s in enumerate(order):
        bins[s] = min(k - 1, rank * k // 114)
    return bins


def sequential_test(sim, num_verses, trials=10000, seed=42):
    """Observed mean neighbour similarity vs a free and a length-binned shuffle."""
    rng = np.random.default_rng(seed)
    idx = np.arange(114)
    observed = float(sim[idx[:-1], idx[1:]].mean())

    def stat(order):
        return sim[order[:-1], order[1:]].mean()

    free = np.array([stat(rng.permutation(114)) for _ in range(trials)])

    bins = length_bins(num_verses)
    groups = {}
    for s in range(1, 115):
        groups.setdefault(bins[s], []).append(s - 1)
    binned = np.empty(trials)
    for t in range(trials):
        order = idx.copy()
        for members in groups.values():
            order[members] = rng.permutation(members)
        binned[t] = stat(order)

    def summary(null):
        p = (np.sum(null >= observed) + 1) / (trials + 1)
        sd = float(null.std())
        return {
            "null_mean": round(float(null.mean()), 4),
            "null_sd": round(sd, 4),
            "z": round((observed - float(null.mean())) / sd, 2) if sd else None,
            "p": round(float(p), 5),
        }

    return {"observed": round(observed, 4), "trials": trials,
            "free_shuffle": summary(free), "length_controlled": summary(binned)}


def change_point(scores, trials=500, seed=0, min_seg=2):
    """Verse where the mix of meaning categories changes most (CUSUM-style
    statistic over the split point), with a permutation p-value from shuffling
    the verse order. Returns (first verse of the new segment, p) or (None, None)."""
    n = len(scores)
    if n < 2 * min_seg + 1:
        return None, None
    rng = np.random.default_rng(seed)

    def best(x):
        csum = np.cumsum(x, axis=0)
        total = csum[-1]
        best_k, best_d = None, -1.0
        for k in range(min_seg, n - min_seg + 1):
            a = csum[k - 1] / k
            b = (total - csum[k - 1]) / (n - k)
            d = math.sqrt(k * (n - k) / n) * float(np.linalg.norm(a - b))
            if d > best_d:
                best_k, best_d = k, d
        return best_k, best_d

    k, d = best(scores)
    exceed = sum(1 for _ in range(trials) if best(scores[rng.permutation(n)])[1] >= d)
    p = (exceed + 1) / (trials + 1)
    return k + 1, round(p, 4)


def group_comparison(meaning_m, keys, trials=10000, seed=7):
    """Makkan vs Madinan: difference in mean share per category, permutation p
    (two-sided), plus Bonferroni-adjusted p over the categories."""
    rng = np.random.default_rng(seed)
    is_md = np.array([s in MADANI for s in range(1, 115)])
    obs = meaning_m[is_md].mean(axis=0) - meaning_m[~is_md].mean(axis=0)
    count = np.zeros(len(keys))
    for _ in range(trials):
        perm = rng.permutation(is_md)
        diff = meaning_m[perm].mean(axis=0) - meaning_m[~perm].mean(axis=0)
        count += np.abs(diff) >= np.abs(obs)
    p = (count + 1) / (trials + 1)
    out = []
    for i, k in enumerate(keys):
        out.append({
            "key": k,
            "makki_mean": round(float(meaning_m[~is_md, i].mean()) * 100, 1),
            "madani_mean": round(float(meaning_m[is_md, i].mean()) * 100, 1),
            "diff": round(float(obs[i]) * 100, 1),
            "p": round(float(p[i]), 5),
            "p_bonferroni": round(min(1.0, float(p[i]) * len(keys)), 5),
        })
    return out


def kmeans(x, k, seed=0, restarts=50, iters=100):
    rng = np.random.default_rng(seed)
    best_labels, best_inertia = None, float("inf")
    for _ in range(restarts):
        centers = x[rng.choice(len(x), k, replace=False)]
        for _ in range(iters):
            d = ((x[:, None, :] - centers[None, :, :]) ** 2).sum(axis=2)
            labels = d.argmin(axis=1)
            new = np.array([x[labels == j].mean(axis=0) if np.any(labels == j) else centers[j] for j in range(k)])
            if np.allclose(new, centers):
                break
            centers = new
        inertia = float(((x - centers[labels]) ** 2).sum())
        if inertia < best_inertia:
            best_labels, best_inertia, best_centers = labels, inertia, centers
    return best_labels, best_centers


def clusters(meaning_m, keys, k=4):
    """k-means on z-scored meaning profiles. Each cluster is described by the
    categories most above the Quran-wide average."""
    z = zscore_cols(meaning_m)
    labels, centers = kmeans(z, k)
    out = []
    for j in range(k):
        members = [s + 1 for s in range(114) if labels[s] == j]
        top = np.argsort(-centers[j])[:3]
        out.append({
            "members": members,
            "madani": sum(1 for s in members if s in MADANI),
            "makki": sum(1 for s in members if s not in MADANI),
            "signature": [keys[i] for i in top],
        })
    out.sort(key=lambda c: -len(c["members"]))
    return out
